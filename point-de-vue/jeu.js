/* Point de Vue — règles de la chasse aux photos (fonctions pures sur l'état, testées par tests/point-de-vue.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).
   Les heures (now, t, end…) sont celles du serveur Firebase, communes à tous les appareils.

   L'organisateur crée la chasse, décrit la zone et ajoute des photos (prises sur place ou captures Street View).
   Les équipes (ou chacun pour soi) doivent retrouver l'endroit de chaque photo et la reprendre sous le même angle.
   Une photo reprise est validée par l'organisateur (ou par les autres équipes), ou toute seule au GPS si on le permet.
   Trois formats : une seule photo, toutes en même temps, ou en chaîne (valider une photo débloque la suivante,
   le même lot dans un ordre différent pour chaque équipe). */
(function (root) {
  const MAXP = 30, MAXPH = 30, MAXSUBS = 240, LOGMAX = 60;
  const TEAMS = [
    { n: 'Renards', c: '#ff8a3d', e: '🦊' }, { n: 'Hiboux', c: '#b9a3ff', e: '🦉' }, { n: 'Écureuils', c: '#ffcf3f', e: '🐿️' },
    { n: 'Hérissons', c: '#7fe0a8', e: '🦔' }, { n: 'Blaireaux', c: '#7fc8ff', e: '🦡' }, { n: 'Lièvres', c: '#ff9fbf', e: '🐇' }
  ];
  const SOLO_C = ['#ff8a3d', '#b9a3ff', '#ffcf3f', '#7fe0a8', '#7fc8ff', '#ff9fbf', '#e8e08a', '#8fe3ee', '#ffc58a', '#c4ccff'];
  const DEF = { format: 'chaine', ordre: 'decale', equipes: 'equipes', nt: 2, dur: 60, valid: 'orga', radar: 'chaud', auto: false, pen: 3 };
  const FORMATS = { une: 'Une seule photo', libre: 'Toutes d’un coup', chaine: 'En chaîne' };
  const FORMAT_D = {
    une: 'Une photo pour tout le monde : la première équipe qui la reprend gagne.',
    libre: 'Toutes les photos sont visibles dès le départ, dans l’ordre qu’on veut.',
    chaine: 'Une photo à la fois : la valider débloque la suivante.'
  };
  const ORDRES = { decale: 'Décalé par équipe', hasard: 'Au hasard par équipe', meme: 'Le même pour tous' };
  const DURS = [0, 20, 30, 45, 60, 90, 120];
  const NTS = [2, 3, 4, 5, 6];
  const VALIDS = { orga: 'L’organisateur', tous: 'Orga ou autres équipes' };
  const RADARS = { non: 'Aucune', chaud: 'Chaud / froid', distance: 'Distance exacte' };
  const PENS = [0, 3, 5];
  const BASE = 10, FIRST = 5, AUTO_M = 40;
  const WHY = ['Pas le bon endroit', 'Pas le même angle', 'Trop loin / trop près', 'Photo floue'];

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const low = n => clean(n).toLowerCase();
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };
  const cfg = s => Object.assign({}, DEF, s.settings);
  const num = v => (v == null || v === '' || !isFinite(+v)) ? null : +v;

  /* ---------- Géographie ---------- */
  function dist(a, b, c, d) {
    const R = 6371000, r = x => x * Math.PI / 180;
    const dl = r(c - a), dg = r(d - b);
    const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dg / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
  }
  // « Brûlant ! », « Chaud »… selon la distance en mètres
  function heat(d) {
    if (d == null) return null;
    if (d < 30) return { k: 5, t: 'Brûlant !', e: '🔥' };
    if (d < 80) return { k: 4, t: 'Très chaud', e: '🌶️' };
    if (d < 200) return { k: 3, t: 'Chaud', e: '☀️' };
    if (d < 500) return { k: 2, t: 'Tiède', e: '🌤️' };
    if (d < 1200) return { k: 1, t: 'Froid', e: '🌥️' };
    return { k: 0, t: 'Glacial', e: '🧊' };
  }
  const fmtDist = d => d == null ? '' : d < 1000 ? d + ' m' : (d / 1000).toFixed(d < 10000 ? 1 : 0).replace('.', ',') + ' km';
  // « 45.7640, 4.8357 », un lien Google Maps (…/@45.76,4.83,17z, ?q=45.76,4.83) ou OpenStreetMap (mlat=…&mlon=…)
  function parseCoords(str) {
    const t = String(str || '');
    let m = t.match(/mlat=(-?\d+(?:\.\d+)?).*?mlon=(-?\d+(?:\.\d+)?)/) || t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
      || t.match(/(-?\d{1,2}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})/) || t.match(/(-?\d{1,2}(?:[.,]\d+)?)\s*[;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)/);
    if (!m) return null;
    const lat = +String(m[1]).replace(',', '.'), lng = +String(m[2]).replace(',', '.');
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
    return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
  }

  /* ---------- Photos de rue Panoramax (libres, sans clé) ---------- */
  const PMX_API = 'https://api.panoramax.xyz/api/search';
  const RADII = [300, 600, 1000, 2000];
  // le carré de recherche autour d'un point (minLng, minLat, maxLng, maxLat)
  function bbox(lat, lng, r) {
    const dl = r / 111320, dg = r / (111320 * Math.max(.2, Math.cos(lat * Math.PI / 180)));
    return [lng - dg, lat - dl, lng + dg, lat + dl].map(v => +v.toFixed(6));
  }
  const pmxUrl = (lat, lng, r, n) => PMX_API + '?bbox=' + bbox(lat, lng, r).join(',') + '&limit=' + (n || 400);
  // réponse GeoJSON de /api/search → photos à plat (les 360° sont écartées : déformées, et elles montrent tout autour)
  function pmxParse(js) {
    const out = [];
    ((js && js.features) || []).forEach(f => {
      const pr = f.properties || {}, a = f.assets || {}, g = f.geometry || {};
      const io = pr['pers:interior_orientation'] || {};
      const fov = +io.field_of_view, dim = io.sensor_array_dimensions;
      if (fov >= 180) return;
      if (Array.isArray(dim) && dim[1] && dim[0] / dim[1] >= 1.9) return;
      if (/equirectangular/i.test(String(pr['pers:projection'] || pr.projection || ''))) return;
      const u = (a.sd && a.sd.href) || (a.hd && a.hd.href);
      const c = g.coordinates;
      if (!u || !Array.isArray(c) || !isFinite(c[0]) || !isFinite(c[1])) return;
      out.push({ id: String(f.id), u, th: (a.thumb && a.thumb.href) || u, lat: +(+c[1]).toFixed(6), lng: +(+c[0]).toFixed(6), az: pr['view:azimuth'] == null ? null : +pr['view:azimuth'], t: pr.datetime || '' });
    });
    return out;
  }
  // n photos dans le cercle, bien réparties (pas trois photos de la même rue à 5 m d'écart)
  function spread(list, n, lat, lng, r, rnd, avoid) {
    rnd = rnd || Math.random; avoid = avoid || [];
    const ok = list.filter(p => dist(lat, lng, p.lat, p.lng) <= r && !avoid.some(q => q.id === p.id));
    for (let i = ok.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [ok[i], ok[j]] = [ok[j], ok[i]]; }
    const pick = [];
    let gap = Math.max(40, r / Math.sqrt(n + 1));
    while (pick.length < n && gap >= 10) {
      for (const p of ok) {
        if (pick.length >= n) break;
        if (pick.includes(p)) continue;
        if (pick.concat(avoid).every(q => q.lat == null || dist(p.lat, p.lng, q.lat, q.lng) >= gap)) pick.push(p);
      }
      gap = Math.floor(gap / 2);
    }
    return pick;
  }

  /* ---------- Salle ---------- */
  function newRoom(code, hostId, name, now) {
    return {
      v: 1, ts: now, code, hostId, hostPlays: false, parties: 0,
      players: [{ id: hostId, name: clean(name), team: null, at: now }],
      settings: Object.assign({}, DEF), zone: { txt: '', lat: null, lng: null }, photos: [], game: null
    };
  }
  const plays = (s, id) => !!player(s, id) && (id !== s.hostId || !!s.hostPlays);
  // les équipes : en mode équipes t0…t5, en solo une équipe par joueur (son id)
  function teams(s) {
    const c = cfg(s), ps = s.players.filter(p => plays(s, p.id));
    if (c.equipes === 'solo') {
      const g = s.game, ids = ps.map(p => p.id);
      // un joueur parti garde sa place au classement s'il avait commencé
      if (g) Object.keys(g.order || {}).forEach(id => { if (!ids.includes(id) && g.names && g.names[id]) ids.push(id); });
      return ids.map((id, i) => ({ id, name: player(s, id) ? player(s, id).name : ((g && g.names || {})[id] || '?'), c: SOLO_C[i % SOLO_C.length], e: '', members: player(s, id) && plays(s, id) ? [id] : [] }));
    }
    return TEAMS.slice(0, c.nt).map((t, i) => ({ id: 't' + i, name: t.n, c: t.c, e: t.e, members: ps.filter(p => p.team === 't' + i).map(p => p.id) }));
  }
  const team = (s, tid) => teams(s).find(t => t.id === tid) || null;
  function teamOf(s, id) {
    if (!plays(s, id)) return null;
    if (cfg(s).equipes === 'solo') return id;
    const p = player(s, id); return p.team && +p.team.slice(1) < cfg(s).nt ? p.team : null;
  }
  // équipes qui jouent : au moins un membre, ou déjà engagées dans la partie
  const live = s => teams(s).filter(t => t.members.length || (s.game && s.game.order[t.id] && Object.keys((s.game.prog || {})[t.id] || {}).length));
  function smallest(s) {
    const ts = teams(s); let best = ts[0];
    ts.forEach(t => { if (t.members.length < best.members.length) best = t; });
    return best ? best.id : null;
  }

  function join(s, id, name, now) {
    if (player(s, id)) return s;
    if (s.players.length >= MAXP) throw uerr('La chasse est complète (' + MAXP + ' joueurs).');
    if (s.players.some(p => low(p.name) === low(name))) throw uerr('Ce prénom est déjà pris.');
    const p = { id, name: clean(name), team: null, at: now || 0 };
    s.players.push(p);
    if (cfg(s).equipes === 'equipes') p.team = smallest(s);
    if (s.game) ensureOrder(s);
    return s;
  }
  function rename(s, id, name) {
    const p = player(s, id); if (!p) return s;
    if (s.players.some(q => q.id !== id && low(q.name) === low(name))) throw uerr('Ce prénom est déjà pris.');
    p.name = clean(name); return s;
  }
  function removePlayer(s, id) {
    const p = player(s, id); if (!p) return s;
    if (s.game && cfg(s).equipes === 'solo') { s.game.names = s.game.names || {}; s.game.names[id] = p.name; }
    s.players = s.players.filter(q => q.id !== id);
    if (s.hostId === id && s.players.length) { s.hostId = s.players[0].id; }
    return s;
  }
  function setTeam(s, id, tid) {
    const p = player(s, id); if (!p) return s;
    if (cfg(s).equipes !== 'equipes') return s;
    if (!/^t\d$/.test(tid) || +tid.slice(1) >= cfg(s).nt) throw uerr('Équipe inconnue.');
    if (s.game && s.game.phase === 'play' && p.team && p.team !== tid && Object.keys(s.game.prog[p.team] || {}).length) {
      // changer d'équipe en pleine chasse reste possible : on suit simplement la nouvelle équipe
    }
    p.team = tid;
    if (s.game) ensureOrder(s);
    return s;
  }
  function shuffleTeams(s, rnd) {
    rnd = rnd || Math.random;
    const c = cfg(s); if (c.equipes !== 'equipes') return s;
    const ps = s.players.filter(p => plays(s, p.id));
    for (let i = ps.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [ps[i], ps[j]] = [ps[j], ps[i]]; }
    ps.forEach((p, i) => { p.team = 't' + (i % c.nt); });
    return s;
  }
  function setHostPlays(s, on) {
    s.hostPlays = !!on;
    const h = player(s, s.hostId);
    if (h && on && cfg(s).equipes === 'equipes' && !h.team) h.team = smallest(s);
    return s;
  }
  function setSettings(s, o) {
    if (s.game && s.game.phase === 'play') throw uerr('La chasse est en cours.');
    const st = s.settings = cfg(s);
    if (o.format in FORMATS) st.format = o.format;
    if (o.ordre in ORDRES) st.ordre = o.ordre;
    if (o.equipes === 'solo' || o.equipes === 'equipes') st.equipes = o.equipes;
    if (NTS.includes(+o.nt)) st.nt = +o.nt;
    if (o.dur != null && DURS.includes(+o.dur)) st.dur = +o.dur;
    if (o.valid in VALIDS) st.valid = o.valid;
    if (o.radar in RADARS) st.radar = o.radar;
    if (o.auto != null) st.auto = o.auto === true || o.auto === 'true' || o.auto === 1;
    if (o.pen != null && PENS.includes(+o.pen)) st.pen = +o.pen;
    if (st.equipes === 'equipes') s.players.forEach(p => {
      if (plays(s, p.id) && (!p.team || +p.team.slice(1) >= st.nt)) p.team = null;
    });
    if (st.equipes === 'equipes') s.players.forEach(p => { if (plays(s, p.id) && !p.team) p.team = smallest(s); });
    return s;
  }
  function setZone(s, o) {
    s.zone = s.zone || { txt: '', lat: null, lng: null };
    if (o.txt != null) s.zone.txt = String(o.txt).replace(/\s+/g, ' ').trim().slice(0, 160);
    if ('lat' in o) { s.zone.lat = num(o.lat); s.zone.lng = num(o.lng); if (s.zone.lat == null || s.zone.lng == null) s.zone.lat = s.zone.lng = null; }
    return s;
  }

  /* ---------- Photos ---------- */
  const photo = (s, pid) => s.photos.find(p => p.id === pid) || null;
  function addPhoto(s, o) {
    if (s.photos.length >= MAXPH) throw uerr('Maximum ' + MAXPH + ' photos.');
    if (!o || !o.id || photo(s, o.id)) throw uerr('Photo invalide.');
    const p = { id: String(o.id), hint: '', lat: null, lng: null, w: +o.w || 0, h: +o.h || 0, src: ['cam', 'pmx'].includes(o.src) ? o.src : 'gal' };
    if (o.src === 'pmx' && o.pmx) p.pmx = String(o.pmx).slice(0, 80);
    s.photos.push(p);
    editPhoto(s, p.id, o);
    if (s.game && s.game.phase === 'play' && cfg(s).format !== 'une') { s.game.ids.push(p.id); Object.keys(s.game.order).forEach(t => s.game.order[t].push(p.id)); }
    return s;
  }
  function editPhoto(s, pid, o) {
    const p = photo(s, pid); if (!p) throw uerr('Photo introuvable.');
    if (o.pmx != null && p.src === 'pmx') p.pmx = String(o.pmx).slice(0, 80);
    if (o.hint != null) p.hint = String(o.hint).replace(/\s+/g, ' ').trim().slice(0, 140);
    if ('lat' in o) { p.lat = num(o.lat); p.lng = num(o.lng); p.acc = num(o.acc); if (p.lat == null || p.lng == null) p.lat = p.lng = p.acc = null; }
    return s;
  }
  function removePhoto(s, pid) {
    if (s.game && s.game.phase === 'play' && s.game.ids.includes(pid)) throw uerr('Cette photo est en jeu.');
    s.photos = s.photos.filter(p => p.id !== pid); return s;
  }
  function movePhoto(s, pid, dir) {
    const i = s.photos.findIndex(p => p.id === pid), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= s.photos.length) return s;
    [s.photos[i], s.photos[j]] = [s.photos[j], s.photos[i]];
    return s;
  }

  /* ---------- La chasse ---------- */
  function makeOrder(ids, k, T, ordre, rnd) {
    const a = ids.slice();
    if (ordre === 'meme' || a.length < 2) return a;
    if (ordre === 'hasard') { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
    // décalé : chaque équipe commence ailleurs dans le lot, le plus loin possible des autres
    const sh = Math.round(k * a.length / Math.max(1, T)) % a.length;
    return a.slice(sh).concat(a.slice(0, sh));
  }
  function ensureOrder(s, rnd) {
    const g = s.game; if (!g) return;
    const c = cfg(s), ts = live(s);
    ts.forEach(t => {
      if (g.order[t.id]) return;
      const k = Object.keys(g.order).length;
      g.order[t.id] = makeOrder(g.ids, k, Math.max(ts.length, k + 1), c.ordre, rnd || Math.random);
      g.prog[t.id] = g.prog[t.id] || {};
    });
  }
  function start(s, now, rnd) {
    rnd = rnd || Math.random;
    const c = cfg(s);
    if (!s.photos.length) throw uerr('Ajoute au moins une photo.');
    const ts = teams(s).filter(t => t.members.length);
    if (!ts.length) throw uerr('Personne ne joue encore.');
    const ids = c.format === 'une' ? [s.photos[0].id] : s.photos.map(p => p.id);
    s.parties = (s.parties || 0) + 1;
    s.game = { phase: 'play', n: s.parties, start: now, end: c.dur ? now + c.dur * 60000 : 0, ids, order: {}, prog: {}, hints: {}, subs: [], log: [], li: 0, si: 0, names: {} };
    ts.forEach((t, k) => { s.game.order[t.id] = makeOrder(ids, k, ts.length, c.ordre, rnd); s.game.prog[t.id] = {}; });
    return s;
  }
  const playing = (s, now) => !!(s.game && s.game.phase === 'play' && (!s.game.end || now < s.game.end));
  const done = (s, tid) => { const g = s.game; return !!(g && g.order[tid] && g.order[tid].every(pid => (g.prog[tid] || {})[pid])); };
  // la photo à chercher en chaîne (null si tout est trouvé)
  function current(s, tid) {
    const g = s.game; if (!g || !g.order[tid]) return null;
    return g.order[tid].find(pid => !(g.prog[tid] || {})[pid]) || null;
  }
  // les photos que l'équipe a sous les yeux, dans son ordre
  function visible(s, tid) {
    const g = s.game; if (!g || !g.order[tid]) return [];
    if (cfg(s).format !== 'chaine') return g.order[tid].slice();
    const out = []; for (const pid of g.order[tid]) { out.push(pid); if (!(g.prog[tid] || {})[pid]) break; }
    return out;
  }
  const pending = (s, tid, pid) => (s.game ? s.game.subs : []).find(x => x.tm === tid && x.p === pid && x.st === 'wait') || null;
  function status(s, tid, pid) {
    const g = s.game; if (!g) return '';
    if ((g.prog[tid] || {})[pid]) return 'ok';
    if (pending(s, tid, pid)) return 'wait';
    const last = g.subs.filter(x => x.tm === tid && x.p === pid).pop();
    return last && last.st === 'no' ? 'no' : '';
  }
  const hinted = (s, tid, pid) => !!(s.game && (s.game.hints[tid] || {})[pid]);
  function useHint(s, id, pid) {
    const tid = teamOf(s, id), g = s.game;
    if (!g || !tid || !visible(s, tid).includes(pid)) throw uerr('Photo indisponible.');
    const p = photo(s, pid); if (!p || !p.hint) throw uerr('Pas d’indice pour cette photo.');
    (g.hints[tid] = g.hints[tid] || {})[pid] = true;
    return s;
  }
  function addLog(g, e) { g.li = (g.li || 0) + 1; e.i = g.li; g.log.push(e); if (g.log.length > LOGMAX) g.log.splice(0, g.log.length - LOGMAX); }

  // o : { i (id de la photo reprise, déjà publiée sur le canal s-i), p (photo visée), lat, lng, acc }
  function submit(s, id, o, now) {
    const g = s.game, tid = teamOf(s, id);
    if (!g || !playing(s, now)) throw uerr('La chasse est terminée.');
    if (!tid) throw uerr('Tu ne joues pas dans cette chasse.');
    ensureOrder(s);
    if (!visible(s, tid).includes(o.p)) throw uerr('Cette photo n’est pas encore débloquée.');
    if ((g.prog[tid] || {})[o.p]) throw uerr('Déjà trouvée !');
    if (pending(s, tid, o.p)) throw uerr('Une photo attend déjà d’être validée.');
    g.si = (g.si || 0) + 1;
    const sub = { i: String(o.i || ('s' + g.si)), n: g.si, tm: tid, p: o.p, by: id, t: now, st: 'wait' };
    const lat = num(o.lat), lng = num(o.lng);
    if (lat != null && lng != null) { sub.lat = lat; sub.lng = lng; sub.acc = num(o.acc); }
    const ph = photo(s, o.p);
    if (ph && ph.lat != null && sub.lat != null) sub.d = dist(ph.lat, ph.lng, sub.lat, sub.lng);
    g.subs.push(sub);
    if (g.subs.length > MAXSUBS) { const k = g.subs.findIndex(x => x.st === 'no'); g.subs.splice(k >= 0 ? k : 0, 1); }
    addLog(g, { k: 'sub', tm: tid, p: o.p, by: id, s: sub.i, t: now });
    if (cfg(s).auto && sub.d != null && sub.d <= AUTO_M + Math.min(sub.acc || 0, 30)) accept(s, sub, 'gps', now);
    return s;
  }
  function cancel(s, id, sid) {
    const g = s.game; if (!g) return s;
    const sub = g.subs.find(x => x.i === sid);
    if (!sub || sub.st !== 'wait' || sub.tm !== teamOf(s, id)) return s;
    g.subs = g.subs.filter(x => x !== sub);
    return s;
  }
  // qui peut valider cette photo : jamais quelqu'un de l'équipe, sauf s'il n'y a personne d'autre
  function canValidate(s, id, sub) {
    if (!player(s, id) || !sub) return false;
    const tid = sub.tm, mine = teamOf(s, id) === tid;
    const orgaFree = s.hostId && teamOf(s, s.hostId) !== tid && player(s, s.hostId);
    if (!mine && id === s.hostId) return true;
    if (!mine && cfg(s).valid === 'tous') return true;
    if (!mine && !orgaFree && plays(s, id)) return true; // l'organisateur est dans cette équipe : les autres prennent le relais
    if (mine) {
      // personne d'autre ne peut valider : l'équipe se fait confiance
      return !s.players.some(p => teamOf(s, p.id) !== tid && (p.id === s.hostId || cfg(s).valid === 'tous' || (!orgaFree && plays(s, p.id))));
    }
    return false;
  }
  function accept(s, sub, by, now) {
    const g = s.game;
    if ((g.prog[sub.tm] || {})[sub.p]) { sub.st = 'no'; sub.why = 'Déjà trouvée'; return; }
    sub.st = 'ok'; sub.vby = by; sub.vt = now;
    (g.prog[sub.tm] = g.prog[sub.tm] || {})[sub.p] = { t: sub.t, s: sub.i };
    addLog(g, { k: 'ok', tm: sub.tm, p: sub.p, s: sub.i, by, t: now });
    if (done(s, sub.tm)) {
      const fin = live(s).filter(t => done(s, t.id)).length;
      addLog(g, { k: 'done', tm: sub.tm, r: fin, t: now });
      const ts = live(s).filter(t => t.members.length);
      if (g.phase === 'play' && ts.length && ts.every(t => done(s, t.id))) { g.phase = 'end'; g.endAt = now; g.why = 'all'; }
    }
  }
  function judge(s, id, sid, ok, why, now) {
    const g = s.game; if (!g) throw uerr('Pas de chasse en cours.');
    const sub = g.subs.find(x => x.i === sid);
    if (!sub) throw uerr('Photo introuvable.');
    if (sub.st !== 'wait') throw uerr('Déjà jugée.');
    if (!canValidate(s, id, sub)) throw uerr('Ce n’est pas à toi de valider cette photo.');
    if (g.phase === 'end' && g.endAt && sub.t > g.endAt) throw uerr('Envoyée après la fin.');
    if (ok) accept(s, sub, id, now);
    else { sub.st = 'no'; sub.vby = id; sub.vt = now; sub.why = String(why || '').slice(0, 60); addLog(g, { k: 'no', tm: sub.tm, p: sub.p, s: sub.i, by: id, t: now }); }
    return s;
  }
  const toJudge = (s, id) => (s.game ? s.game.subs : []).filter(x => x.st === 'wait' && canValidate(s, id, x));

  /* ---------- Points et classement ---------- */
  // 10 par photo, +5 pour la première équipe qui l'a reprise (heure d'envoi), −indice
  function score(s, tid) {
    const g = s.game, c = cfg(s), r = { pts: 0, n: 0, last: 0, first: 0 };
    if (!g) return r;
    Object.keys(g.prog[tid] || {}).forEach(pid => {
      const e = g.prog[tid][pid];
      const first = !Object.keys(g.prog).some(t => t !== tid && g.prog[t][pid] && (g.prog[t][pid].t < e.t));
      const multi = Object.keys(g.order).length > 1;
      const pts = Math.max(1, BASE + (first && multi ? FIRST : 0) - (hinted(s, tid, pid) ? c.pen : 0));
      r.pts += pts; r.n++; r.last = Math.max(r.last, e.t); if (first && multi) r.first++;
    });
    return r;
  }
  function ranking(s) {
    return live(s).map(t => Object.assign({}, t, score(s, t.id), { done: done(s, t.id), total: (s.game && s.game.order[t.id] || []).length }))
      .sort((a, b) => b.pts - a.pts || b.n - a.n || (a.last || Infinity) - (b.last || Infinity));
  }

  /* ---------- Fin ---------- */
  const due = (s, now) => !!(s.game && s.game.phase === 'play' && s.game.end && now >= s.game.end);
  function tick(s, now) {
    if (!due(s, now)) return false;
    s.game.phase = 'end'; s.game.endAt = s.game.end; s.game.why = 'time';
    return true;
  }
  function finish(s, now) {
    const g = s.game; if (!g || g.phase !== 'play') return s;
    g.phase = 'end'; g.endAt = now; g.why = 'stop';
    return s;
  }
  function toLobby(s) { s.game = null; return s; }

  const api = {
    PMX_API, RADII, bbox, pmxUrl, pmxParse, spread,
    MAXP, MAXPH, TEAMS, DEF, FORMATS, FORMAT_D, ORDRES, DURS, NTS, VALIDS, RADARS, PENS, BASE, FIRST, AUTO_M, WHY,
    dist, heat, fmtDist, parseCoords, player, nameOf, cfg, plays, teams, team, teamOf, live,
    newRoom, join, rename, removePlayer, setTeam, shuffleTeams, setHostPlays, setSettings, setZone,
    photo, addPhoto, editPhoto, removePhoto, movePhoto, makeOrder, ensureOrder, start, playing, done, current, visible,
    pending, status, hinted, useHint, submit, cancel, canValidate, judge, toJudge, score, ranking, due, tick, finish, toLobby
  };
  root.PDV = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
