/* Planque-toi ! — règles du cache-cache GPS (fonctions pures sur l'état, testées par tests/planque.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).

   Les fuyards ont une avance pour se cacher, puis les chasseurs partent. Toutes les quelques minutes, un « signalement »
   montre aux chasseurs où était chaque fuyard. La zone rétrécit. Une capture se fait en vrai, main sur l'épaule, et le
   fuyard la confirme sur son téléphone.

   Temps : tout est compté en millisecondes de jeu écoulées depuis le départ (el), pauses déduites, à l'heure du serveur. */
(function (root) {
  const MAXP = 40, LOGMAX = 60, MIN = 60000;
  const MODES = { classique: 'Classique', infection: 'Infection' };
  const MODE_D = {
    classique: 'Un fuyard attrapé est éliminé et suit la fin sur la carte.',
    infection: 'Un fuyard attrapé devient chasseur à son tour.'
  };
  const ZONES = { continu: 'Rétrécit en continu', paliers: 'Couvre-feu', fixe: 'Ne bouge pas', sans: 'Pas de zone' };
  const ZONE_D = {
    continu: 'Le cercle se resserre doucement jusqu’à la fin.',
    paliers: 'La zone saute d’un coup vers un cercle plus petit, annoncé une minute avant.',
    fixe: 'Le même cercle du début à la fin.',
    sans: 'On se cache où on veut. À réserver aux endroits déjà fermés.'
  };
  const FINS = { centre: 'Au centre', hasard: 'Au hasard' };
  const PRESETS = {
    rapide: { n: 'Rapide', d: '15 min, petit parc', set: { dur: 15, hide: 1, ping: 2, r: 150 } },
    standard: { n: 'Standard', d: '30 min, quartier', set: { dur: 30, hide: 3, ping: 3, r: 300 } },
    grand: { n: 'Grand parc', d: '1 h, on court', set: { dur: 60, hide: 5, ping: 5, r: 800 } }
  };
  const DEF = { mode: 'classique', dur: 30, hide: 3, ping: 3, zone: 'continu', fin: 'hasard', nh: 0, jokers: true, frisson: false };
  const DURS = [10, 15, 20, 30, 45, 60, 90], HIDES = [1, 2, 3, 5, 10], PINGS = [0, 1, 2, 3, 5, 10], NHS = [0, 1, 2, 3, 4, 5, 6, 8];
  const RMIN = 50, RMAX = 3000;
  const OUT_SEEN = 30000, OUT_DEAD = 120000; // hors zone : visible en direct après 30 s, perdu après 2 min
  const FRISSON_M = 80, BOT_TAG_M = 40, WARN = 60000, MUTE = 20000;
  const err = m => { const e = new Error(m); e.user = true; throw e; };

  /* ---------- Géographie ---------- */
  const RAD = Math.PI / 180, R = 6371000;
  function dist(a, b) {
    const x = Math.sin((b.lat - a.lat) * RAD / 2), y = Math.sin((b.lng - a.lng) * RAD / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * y * y)));
  }
  // point à d mètres dans la direction ang (radians, 0 = nord)
  function offset(p, d, ang) {
    return { lat: +(p.lat + d * Math.cos(ang) / R / RAD).toFixed(6), lng: +(p.lng + d * Math.sin(ang) / (R * Math.cos(p.lat * RAD)) / RAD).toFixed(6) };
  }
  const bearing = (a, b) => Math.atan2((b.lng - a.lng) * Math.cos(a.lat * RAD), b.lat - a.lat);
  const fmtDist = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',') + ' km';

  /* ---------- Salon ---------- */
  const player = (s, id) => s.players.find(p => p.id === id) || null;
  const nameOf = (s, id) => (player(s, id) || { name: '?' }).name;
  const cfg = s => Object.assign({}, DEF, s.cfg || {});
  const cleanName = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 18);
  function newRoom(code, id, name, now) {
    return { v: 1, ts: now, code, hostId: id, players: [{ id, name: cleanName(name) || 'Hôte', wish: 'auto' }], cfg: Object.assign({}, DEF), zone: null, n: 0, game: null };
  }
  function uniqueName(s, id, name) {
    const base = cleanName(name) || 'Joueur'; let n = base, k = 2;
    while (s.players.some(p => p.id !== id && p.name.toLowerCase() === n.toLowerCase())) n = base.slice(0, 15) + ' ' + k++;
    return n;
  }
  function join(s, id, name, now) {
    const p = player(s, id);
    if (p) { p.name = uniqueName(s, id, name); return; }
    if (s.players.length >= MAXP) err('La partie est complète (' + MAXP + ' joueurs).');
    s.players.push({ id, name: uniqueName(s, id, name), wish: 'auto' });
    // arrivé en cours de route : on renforce les chasseurs (un fuyard n'aurait pas eu le temps de se cacher)
    if (running(s)) { s.game.roles[id] = s.game.start[id] = 'H'; log(s, now, { k: 'late', id }); }
  }
  function rename(s, id, name) { const p = player(s, id); if (p) p.name = uniqueName(s, id, name); }
  function removePlayer(s, id, now) {
    const p = player(s, id); if (!p) return;
    if (running(s) && s.game.roles[id]) {
      const g = s.game;
      if (g.roles[id] === 'R') g.out[id] = { el: elapsed(s, now), why: 'parti' };
      if (g.pause && g.pause.by === id) resume(s, now);
      g.tags = g.tags.filter(t => t.id !== id && t.by !== id);
      delete g.roles[id];
    }
    s.players = s.players.filter(x => x.id !== id);
    if (s.hostId === id) { const h = s.players.find(x => !x.bot); if (h) s.hostId = h.id; }
    if (running(s)) check(s, now);
  }
  const WISHES = { auto: 'Peu importe', H: 'Chasseur', R: 'Fuyard', A: 'Arbitre' };
  function setWish(s, id, w) { const p = player(s, id); if (p && WISHES[w]) p.wish = w; }
  function setReady(s, id, ok) { const p = player(s, id); if (!p || !!p.gps === !!ok) return false; p.gps = !!ok; }
  const BOTS = ['Robot Furtif', 'Robot Flair', 'Robot Ficelle', 'Robot Félin', 'Robot Fumée', 'Robot Fougère'];
  function addBot(s, wish) {
    if (s.players.length >= MAXP) err('La partie est complète.');
    const n = BOTS.find(b => !s.players.some(p => p.name === b)); if (!n) err('Six robots au plus.');
    let k = 1; while (player(s, 'bot' + k)) k++;
    s.players.push({ id: 'bot' + k, name: n, bot: true, gps: true, wish: WISHES[wish] ? wish : 'auto' });
  }
  function setSettings(s, o) {
    const c = cfg(s);
    if (o.preset && PRESETS[o.preset]) {
      const { r, ...rest } = PRESETS[o.preset].set; Object.assign(c, rest);
      if (s.zone) s.zone.r = r; else s.zr = r;
    }
    const num = (k, list) => { if (o[k] != null && list.includes(+o[k])) c[k] = +o[k]; };
    const key = (k, m) => { if (o[k] != null && m[o[k]]) c[k] = o[k]; };
    num('dur', DURS); num('hide', HIDES); num('ping', PINGS); num('nh', NHS);
    key('mode', MODES); key('zone', ZONES); key('fin', FINS);
    ['jokers', 'frisson'].forEach(k => { if (o[k] != null) c[k] = o[k] === true || o[k] === 'true'; });
    s.cfg = c;
  }
  function setZone(s, z) {
    const lat = +z.lat, lng = +z.lng;
    if (!(Math.abs(lat) <= 85) || !(Math.abs(lng) <= 180)) err('Position de la zone illisible.');
    s.zone = { lat: +lat.toFixed(6), lng: +lng.toFixed(6), r: Math.round(Math.min(RMAX, Math.max(RMIN, +z.r || s.zr || 300))) };
  }
  const autoHunters = n => Math.max(1, Math.round(n / 5));

  /* ---------- Manche ---------- */
  const running = s => !!(s.game && !s.game.end);
  const elapsed = (s, now) => s.game.end ? s.game.end.el : (s.game.pause ? s.game.pause.at : now) - s.game.t0 - s.game.ps;
  const total = s => (s.game.cfg.hide + s.game.cfg.dur) * MIN;
  function phase(s, now) { if (!s.game) return 'lobby'; if (s.game.end) return 'end'; return elapsed(s, now) < s.game.cfg.hide * MIN ? 'hide' : 'hunt'; }
  const role = (s, id) => (s.game && s.game.roles[id]) || null;
  const of = (s, r) => s.game ? s.players.filter(p => s.game.roles[p.id] === r) : [];
  function log(s, now, o) {
    const g = s.game; g.li = (g.li || 0) + 1;
    g.log.push(Object.assign({ i: g.li, el: elapsed(s, now) }, o));
    if (g.log.length > LOGMAX) g.log = g.log.slice(-LOGMAX);
  }

  function start(s, now, rnd) {
    rnd = rnd || Math.random;
    if (running(s)) return false;
    const c = cfg(s);
    const pl = s.players.filter(p => p.wish !== 'A');
    if (pl.length < 2) err('Il faut au moins 2 joueurs (ou un robot).');
    if (c.zone !== 'sans' && !s.zone) err('Place d’abord la zone sur la carte.');
    const mix = a => a.map(p => [rnd(), p]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    let H = mix(pl.filter(p => p.wish === 'H'));
    const free = mix(pl.filter(p => p.wish === 'auto')), runners = mix(pl.filter(p => p.wish === 'R'));
    const want = Math.min(pl.length - 1, c.nh || Math.max(H.length, autoHunters(pl.length)));
    if (H.length > want) H = H.slice(0, want);
    while (H.length < want && free.length) H.push(free.shift());
    while (H.length < want && runners.length) H.push(runners.shift());
    const roles = {};
    s.players.forEach(p => { roles[p.id] = p.wish === 'A' ? 'A' : H.includes(p) ? 'H' : 'R'; });
    s.n = (s.n || 0) + 1;
    s.game = { n: s.n, t0: now, ps: 0, pause: null, cfg: c, z: planZone(c, s.zone, rnd), roles, start: Object.assign({}, roles), out: {}, tags: [], jk: {}, extra: [], radar: 0, log: [], li: 0, end: null };
    log(s, now, { k: 'start' });
  }

  /* Zone : liste d'étapes [{ el, lat, lng, r }]. En continu on interpole entre deux étapes, par paliers on saute. */
  function planZone(c, z, rnd) {
    if (c.zone === 'sans' || !z) return null;
    const a = { el: 0, lat: z.lat, lng: z.lng, r: z.r };
    if (c.zone === 'fixe') return [a];
    const r1 = Math.max(30, Math.round(z.r * 0.15)), h = c.hide * MIN, d = c.dur * MIN;
    const inside = (o, r) => { const p = c.fin === 'hasard' ? offset(o, Math.sqrt(rnd()) * Math.max(0, o.r - r) * 0.9, rnd() * 2 * Math.PI) : { lat: o.lat, lng: o.lng }; return { lat: p.lat, lng: p.lng, r }; };
    if (c.zone === 'continu') return [a, Object.assign({}, a, { el: h + d * 0.2 }), Object.assign({ el: h + d * 0.9 }, inside(a, r1))];
    const out = [a]; const N = 4;
    for (let k = 1; k <= N; k++) out.push(Object.assign({ el: Math.round(h + d * k / (N + 1)) }, inside(out[k - 1], Math.round(z.r * Math.pow(r1 / z.r, k / N)))));
    return out;
  }
  function zoneAt(g, el) {
    if (!g.z) return null;
    let i = 0; while (i + 1 < g.z.length && g.z[i + 1].el <= el) i++;
    const a = g.z[i], b = g.z[i + 1];
    if (g.cfg.zone !== 'continu' || !b) return { lat: a.lat, lng: a.lng, r: a.r };
    const k = Math.max(0, Math.min(1, (el - a.el) / (b.el - a.el)));
    return { lat: a.lat + (b.lat - a.lat) * k, lng: a.lng + (b.lng - a.lng) * k, r: a.r + (b.r - a.r) * k };
  }
  // couvre-feu : le prochain cercle, une fois annoncé
  function nextZone(g, el) {
    if (!g.z || g.cfg.zone !== 'paliers') return null;
    const b = g.z.find(x => x.el > el);
    return b && b.el - el <= WARN ? Object.assign({ left: b.el - el }, b) : null;
  }
  // marge : on ne punit pas quelqu'un pour l'imprécision du GPS (25 m au plus)
  const outside = (g, el, p) => { const z = zoneAt(g, el); return !!z && dist(z, p) > z.r + Math.min(25, p.acc || 0); };

  /* Signalements : à heures fixes pendant la chasse, plus ceux du radar. */
  function pings(g) {
    const l = [], h = g.cfg.hide * MIN, p = g.cfg.ping * MIN, end = h + g.cfg.dur * MIN;
    if (p) for (let t = h + p; t < end; t += p) l.push(t);
    return l.concat(g.extra).sort((a, b) => a - b);
  }
  const lastPing = (g, el) => pings(g).filter(t => t <= el).pop() || null;
  const nextPing = (g, el) => { const h = g.cfg.hide * MIN, p = g.cfg.ping * MIN; if (!p) return null; const t = h + p * Math.max(1, Math.floor((el - h) / p) + 1); return t < h + g.cfg.dur * MIN ? t : null; };
  const JOKERS = { leurre: 'Leurre', brouille: 'Brouillage' };
  const JOKER_D = { leurre: 'Le prochain signalement montrera un faux endroit, pas très loin.', brouille: 'Le prochain signalement ne montrera rien.' };
  function useJoker(s, id, k, now) {
    const g = s.game; if (!running(s) || !g.cfg.jokers || g.roles[id] !== 'R' || !JOKERS[k]) return false;
    if (g.jk[id]) err('Tu as déjà utilisé ton joker.');
    g.jk[id] = { k, el: elapsed(s, now) };
  }
  // le joker vaut pour le premier signalement qui suit
  function jokerFor(g, id, T) { const j = g.jk[id]; return j && T > j.el && pings(g).find(t => t > j.el) === T ? j.k : null; }
  const jokerPending = (g, id, el) => { const j = g.jk[id]; return !!j && !pings(g).some(t => t > j.el && t <= el); };
  function useRadar(s, id, now) {
    const g = s.game; if (!running(s) || !g.cfg.jokers || g.roles[id] !== 'H') return false;
    if (phase(s, now) !== 'hunt') err('Le radar marche une fois la chasse lancée.');
    if (g.radar) err('Le radar a déjà servi.');
    g.radar = 1; g.extra.push(elapsed(s, now)); log(s, now, { k: 'radar', id });
  }
  /* Ce que les chasseurs reçoivent d'un fuyard placé en pos ({lat,lng,acc,el}) pour le signalement T. */
  function pingOf(g, id, T, pos, rnd) {
    rnd = rnd || Math.random;
    const j = jokerFor(g, id, T);
    if (j === 'brouille') return { T, x: 1 };
    if (j === 'leurre') {
      const z = zoneAt(g, T), d = Math.min(80 + rnd() * 120, z ? z.r * 0.8 : 200);
      let best = null;
      for (let k = 0; k < 12; k++) { const p = offset(pos, d, rnd() * 2 * Math.PI); if (!z || dist(z, p) <= z.r) { best = p; break; } }
      if (!best) best = offset(pos, d, bearing(pos, z));
      return { T, lat: best.lat, lng: best.lng, acc: pos.acc || 10, el: pos.el };
    }
    return { T, lat: pos.lat, lng: pos.lng, acc: pos.acc || 10, el: pos.el };
  }

  /* Captures */
  function tag(s, by, id, now) {
    const g = s.game; if (!running(s) || g.roles[by] !== 'H' || g.roles[id] !== 'R') return false;
    if (phase(s, now) !== 'hunt') err('La chasse n’a pas encore commencé.');
    if (g.pause) err('La partie est en pause.');
    const t = g.tags.find(x => x.id === id);
    if (t) { if (t.by === by) return false; err('Une capture attend déjà sa réponse.'); }
    g.tags.push({ id, by, el: elapsed(s, now) });
  }
  function untag(s, id, by) { const g = s.game; if (!running(s)) return false; const n = g.tags.length; g.tags = g.tags.filter(t => !(t.id === id && (!by || t.by === by))); if (g.tags.length === n) return false; }
  function answer(s, id, ok, now) {
    const g = s.game, t = running(s) && g.tags.find(x => x.id === id); if (!t) return false;
    if (ok) return caught(s, id, t.by, 'pris', now);
    untag(s, id); log(s, now, { k: 'non', id, by: t.by });
  }
  // un fuyard se déclare attrapé, l'hôte tranche, ou la zone l'élimine (by = null)
  function caught(s, id, by, why, now) {
    const g = s.game; if (!running(s) || g.roles[id] !== 'R') return false;
    g.tags = g.tags.filter(t => t.id !== id);
    g.out[id] = { el: elapsed(s, now), why, by: by || null };
    g.roles[id] = g.cfg.mode === 'infection' ? 'H' : 'X';
    log(s, now, { k: 'out', id, by: by || null, why });
    check(s, now);
  }

  function pause(s, id, now, sos) {
    const g = s.game; if (!running(s) || g.pause) return false;
    g.pause = { at: now, by: id, sos: sos || null };
  }
  function resume(s, now) { const g = s.game; if (!running(s) || !g.pause) return false; g.ps += Math.max(0, now - g.pause.at); g.pause = null; }

  function finish(s, now, win) {
    const g = s.game; if (!running(s)) return false;
    const el = Math.min(elapsed(s, now), total(s));
    g.end = { el: Math.max(0, el), win: win || null, at: now }; g.pause = null; g.tags = [];
    if (win) s.players.forEach(p => { if (winner(s, p.id)) p.wins = (p.wins || 0) + 1; });
  }
  // en infection, un fuyard attrapé a perdu : il ne gagne pas avec les chasseurs qu'il a rejoints
  const winner = (s, id) => { const g = s.game; return !!g.end && !!g.end.win && (g.end.win === 'R' ? g.roles[id] === 'R' : g.start[id] === 'H' && !!g.roles[id]); };
  function check(s, now) {
    if (!running(s)) return;
    if (!of(s, 'R').length) return finish(s, now, 'H');
    if (!of(s, 'H').length) return finish(s, now, 'R');
  }
  const due = (s, now) => running(s) && !s.game.pause && elapsed(s, now) >= total(s);
  function tick(s, now) { if (!due(s, now)) return false; finish(s, now, 'R'); return true; }
  function toLobby(s) { s.game = null; }

  // tableau de fin : fuyards (survie), puis chasseurs (captures)
  function results(s) {
    const g = s.game, h = g.cfg.hide * MIN, all = Object.keys(g.start).filter(id => player(s, id));
    const runners = all.filter(id => g.start[id] === 'R').map(id => ({ id, free: !g.out[id], el: Math.max(0, (g.out[id] ? g.out[id].el : g.end.el) - h), why: g.out[id] && g.out[id].why, by: g.out[id] && g.out[id].by }))
      .sort((a, b) => b.free - a.free || b.el - a.el);
    const caps = id => Object.values(g.out).filter(o => o.by === id).length;
    const hunters = all.filter(id => g.start[id] === 'H' || (g.cfg.mode === 'infection' && caps(id))).map(id => ({ id, n: caps(id), turned: g.start[id] !== 'H' })).sort((a, b) => b.n - a.n);
    return { runners, hunters };
  }

  /* Tracés : [[secondes de jeu, lat, lng]…], allégés à max points en gardant le premier et le dernier. */
  function thin(tr, max) { if (tr.length <= max) return tr.slice(); const o = []; for (let i = 0; i < max; i++) o.push(tr[Math.round(i * (tr.length - 1) / (max - 1))]); return o; }
  // longueur sans compter le tremblement du GPS (pas de moins de 5 m ignorés)
  function length(tr) { let d = 0, a = tr[0]; for (const b of tr) { const x = dist({ lat: a[1], lng: a[2] }, { lat: b[1], lng: b[2] }); if (x >= 5) { d += x; a = b; } } return d; }
  function trackAt(tr, sec) {
    if (!tr || !tr.length || tr[0][0] > sec) return tr && tr.length ? { lat: tr[0][1], lng: tr[0][2] } : null;
    let i = 0; while (i + 1 < tr.length && tr[i + 1][0] <= sec) i++;
    const a = tr[i], b = tr[i + 1]; if (!b) return { lat: a[1], lng: a[2] };
    const k = (sec - a[0]) / Math.max(1, b[0] - a[0]); return { lat: a[1] + (b[1] - a[1]) * k, lng: a[2] + (b[2] - a[2]) * k };
  }

  /* Robots : b = { lat, lng, to, el }. Un fuyard robot flâne puis file dans la zone ; un chasseur robot va vers sa cible. */
  function botStep(g, r, b, el, target, rnd) {
    rnd = rnd || Math.random;
    const dt = Math.min(5, Math.max(0, (el - b.el) / 1000)); b.el = el;
    const hiding = el < g.cfg.hide * MIN, z = zoneAt(g, el);
    if (r === 'H' && hiding) return b;
    if (r === 'H' && target) b.to = target;
    const safe = p => !z || dist(z, p) < z.r * 0.9;
    if (!b.to || dist(b, b.to) < 4 || (r === 'R' && !safe(b.to))) {
      b.to = null;
      if (r === 'H' || hiding || !safe(b) || rnd() < dt / 40) { const c = z || { lat: b.lat, lng: b.lng, r: 200 }; b.to = offset(c, Math.sqrt(rnd()) * c.r * 0.8, rnd() * 2 * Math.PI); }
    }
    if (b.to) { const v = r === 'H' ? 1.9 : hiding ? 2.5 : 1.3, d = dist(b, b.to); Object.assign(b, offset(b, Math.min(d, v * dt), bearing(b, b.to))); }
    return b;
  }

  const api = {
    MAXP, MODES, MODE_D, ZONES, ZONE_D, FINS, PRESETS, DEF, DURS, HIDES, PINGS, NHS, RMIN, RMAX, OUT_SEEN, OUT_DEAD, FRISSON_M, BOT_TAG_M, WARN, MUTE, MIN, WISHES, JOKERS, JOKER_D,
    dist, offset, bearing, fmtDist, player, nameOf, cfg, newRoom, join, rename, removePlayer, setWish, setReady, addBot, setSettings, setZone, autoHunters,
    running, elapsed, total, phase, role, of, start, zoneAt, nextZone, outside, pings, lastPing, nextPing, useJoker, jokerFor, jokerPending, useRadar, pingOf,
    tag, untag, answer, caught, pause, resume, finish, winner, due, tick, toLobby, results, thin, length, trackAt, botStep
  };
  root.PLQ = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
