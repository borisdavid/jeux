/* Air Connu ! — règles du blind test (fonctions pures sur l'état de la partie, testées par tests/air.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).
   Heures (now, t0, end…) = heure du serveur Firebase, commune à tous les appareils.
   Une chanson : phase « load » (on cherche l'extrait) → « play » (l'extrait passe) → « reveal » (réponse) → suivante. */
(function (root) {
  const PREP = 3000;      // « Prêts ? » avant l'extrait
  const ANS_MS = 15000;   // temps pour écrire sa réponse après avoir buzzé
  const AUTO_MS = 9000;   // durée de l'écran de réponse en enchaînement automatique
  const MAXP = 30, MAXTRY = 10;
  const PTS = { buzz: 1, ecrit: [3, 2, 1] }; // buzzer : 1 pt le titre, 1 pt l'artiste ; écrit : 3/2/1 selon l'ordre
  const DEF = { mode: 'buzzer', n: 15, dur: 30, cats: null, src: 'base', pl: null, auto: true, son: 'tv' };
  const MODES = {
    buzzer: { nom: 'Buzzer', desc: 'Le premier qui buzze coupe la musique et écrit sa réponse. Titre : 1 pt, artiste : 1 pt. Une erreur et on ne peut plus buzzer sur cette chanson.' },
    ecrit: { nom: 'Tout le monde écrit', desc: 'Pas de buzzer : chacun tape ses idées pendant l’extrait, autant d’essais qu’il veut. Le 1er à trouver le titre marque 3 pts, le 2e 2 pts, les suivants 1 pt (pareil pour l’artiste).' }
  };

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };

  function newRoom(code, hostId, name, now) {
    return { code, v: 1, ts: now || 0, hostId, players: [{ id: hostId, name: clean(name), score: 0, ok: 0 }], settings: Object.assign({}, DEF), used: [], game: null, parties: 0 };
  }
  function join(s, id, name) {
    const p = player(s, id), n = clean(name);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris.');
    if (p) { p.name = n; return s; }
    if (s.players.length >= MAXP) throw uerr('La partie est complète (' + MAXP + ' joueurs).');
    s.players.push({ id, name: n, score: 0, ok: 0 });
    return s;
  }
  const rename = join;
  function removePlayer(s, id) {
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    const g = s.game;
    if (g && g.buzz && g.buzz.id === id) { g.buzz = null; resumePlay(g, Date.now()); }
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = Object.assign({}, DEF, s.settings);
    for (const k in patch) {
      const v = patch[k];
      if (k === 'mode' && MODES[v]) st.mode = v;
      if (k === 'n' && [10, 15, 20, 30].includes(+v)) st.n = +v;
      if (k === 'dur' && [10, 20, 30].includes(+v)) st.dur = +v;
      if (k === 'auto') st.auto = !!v;
      if (k === 'son' && ['tv', 'hote', 'tous'].includes(v)) st.son = v; // tous = chaque téléphone (et la TV) joue la musique
      if (k === 'src' && ['base', 'pl'].includes(v)) st.src = v;
      if (k === 'cats') st.cats = Array.isArray(v) && v.length ? v.slice(0, 20) : null;
    }
    return s;
  }
  // playlist choisie par l'hôte : Deezer { id, nom, tr: [{ dz, t, a }] } ou YouTube { id, nom, yt: true, tr: [{ yt, t, a }] }
  function setPlaylist(s, pl) {
    const st = s.settings = Object.assign({}, DEF, s.settings);
    if (!pl) { st.pl = null; st.src = 'base'; return s; }
    const tr = (pl.tr || []).filter(x => x && x.t && x.a && (!x.yt || /^[\w-]{11}$/.test(x.yt))).slice(0, 300)
      .map(x => { const o = x.yt ? { yt: x.yt, t: String(x.t).slice(0, 80), a: String(x.a).slice(0, 60) } : { dz: x.dz, t: String(x.t).slice(0, 80), a: String(x.a).slice(0, 60) };
        if (x.yt && x.yo) o.yo = String(x.yo).slice(0, 140);
        if (Array.isArray(x.ft) && x.ft.length) o.ft = x.ft.slice(0, 4).map(f => String(f).slice(0, 40)); return o; });
    if (tr.length < 3) throw uerr('Cette playlist n’a pas assez de morceaux jouables.');
    st.pl = { id: pl.id, nom: String(pl.nom || 'Playlist').slice(0, 60), tr };
    if (pl.yt) st.pl.yt = true; // playlist YouTube (sinon Deezer)
    st.src = 'pl';
    return s;
  }

  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function start(s, bank, now, rnd) {
    rnd = rnd || Math.random;
    if (!s.players.length) throw uerr('Il faut au moins un joueur.');
    const st = Object.assign({}, DEF, s.settings);
    let pool;
    if (st.src === 'pl' && st.pl) pool = st.pl.tr.map(x => Object.assign({ k: x.yt ? 'yt' + x.yt : 'dz' + x.dz }, x));
    else pool = bank.ids(st.cats).map(id => { const x = bank.get(id); const o = { k: id, t: x.t, ta: x.ta, a: x.a, aa: x.aa, y: x.y, c: x.c }; if (x.ft) o.ft = x.ft; if (x.yt) o.yt = x.yt; if (x.yo) o.yo = x.yo; if (x.b) o.b = 1; return o; });
    if (!pool.length) throw uerr('Aucune chanson à jouer.');
    // jamais deux fois la même chanson (même titre et artiste) dans une salle, tant qu'il en reste
    const key = x => norm(x.t) + '|' + norm(x.a);
    const seenK = new Set(), uniq = pool.filter(x => { const k = key(x); if (seenK.has(k)) return false; seenK.add(k); return true; });
    const used = new Set(s.used || []);
    let fresh = uniq.filter(x => !used.has(x.k));
    const extra = (st.cats || []).includes('jeu') ? 20 : 6; // chansons de réserve si un extrait est introuvable (musiques de jeux : plus souvent absentes de Deezer)
    if (fresh.length < st.n + extra) { const ks = new Set(uniq.map(x => x.k)); s.used = (s.used || []).filter(k => !ks.has(k)); fresh = uniq.slice(); }
    const list = shuffle(fresh, rnd).slice(0, st.n + extra).map(x => { const o = { k: x.k, t: x.t, a: x.a }; ['ta', 'aa', 'ft'].forEach(f => { if (x[f] && x[f].length) o[f] = x[f]; }); if (x.y) o.y = x.y; if (x.c) o.c = x.c; if (x.dz) o.dz = x.dz; if (x.yt) o.yt = x.yt; if (x.yo) o.yo = x.yo; if (x.b) o.b = 1; return fixed(s, o); });
    s.players.forEach(p => { p.score = 0; p.ok = 0; });
    s.parties = (s.parties || 0) + 1;
    s.game = { n: s.parties, mode: st.mode, dur: st.dur, auto: st.auto, son: st.son, total: Math.min(st.n, list.length), list, i: 0, done: 0, phase: 'load', since: now, fails: 0 };
    return s;
  }

  const current = s => s.game && s.game.list[s.game.i];

  // l'extrait de la chanson i a été trouvé : on lance la lecture
  function setTrack(s, i, info, now) {
    const g = s.game;
    if (!g || g.phase !== 'load' || g.i !== i || !info || !info.u) return s;
    const src = /^https:\/\//.test(info.src || '') ? String(info.src).slice(0, 200) : null;
    Object.assign(g, { phase: 'play', url: String(info.u), img: info.img ? String(info.img) : null, src, srcn: info.nom ? String(info.nom).slice(0, 160) : null, t0: now + PREP, pos: 0, play: true, end: now + PREP + g.dur * 1000,
      buzz: null, out: [], tries: [], gain: {}, nextAt: null, fails: 0 });
    return s;
  }
  // extrait introuvable : on remplace la chanson par une de réserve
  function dropTrack(s, i, now) {
    const g = s.game;
    if (!g || g.phase !== 'load' || g.i !== i) return s;
    g.list.splice(i, 1);
    g.fails = (g.fails || 0) + 1;
    g.since = now;
    if (g.i >= g.list.length || g.done >= g.total) { g.phase = 'end'; g.total = g.done; }
    return s;
  }

  // position dans l'extrait (ms)
  const posAt = (g, now) => g.play ? g.pos + Math.max(0, now - g.t0) : g.pos;
  function resumePlay(g, now) {
    if (g.phase !== 'play' || g.play) return;
    g.play = true; g.t0 = now + 600;
    g.end = g.t0 + Math.max(0, g.dur * 1000 - g.pos);
  }

  // qui a trouvé quoi (dans l'ordre des essais)
  function finders(g, f) { const ids = []; (g.tries || []).forEach(x => { if (x[f] && !ids.includes(x.id)) ids.push(x.id); }); return ids; }
  const found = (g, f) => finders(g, f)[0] || null;
  const hasFound = (g, id, f) => (g.tries || []).some(x => x.id === id && x[f]);
  // champs à trouver : titre, artiste, puis un par artiste invité (f0, f1…)
  const fields = song => ['t', 'a'].concat(((song && song.ft) || []).map((_, i) => 'f' + i));
  const complete = (g, id) => fields(g.list && g.list[g.i]).every(f => hasFound(g, id, f));
  const allDone = s => s.players.length > 0 && s.players.every(p => complete(s.game, p.id));

  function buzz(s, id, now) {
    const g = s.game;
    if (!g || g.phase !== 'play' || g.mode !== 'buzzer') throw uerr('Trop tard !');
    if (!player(s, id)) throw uerr('Tu ne fais pas partie de la partie.');
    if (g.buzz) throw uerr(nameOf(s, g.buzz.id) + ' a été plus rapide !');
    if (g.out.includes(id)) throw uerr('Tu as déjà tenté ta chance.');
    if (now < g.t0 - 300) throw uerr('Pas encore !');
    if (now > g.end + 500) throw uerr('Trop tard !');
    g.pos = Math.min(g.dur * 1000, posAt(g, now)); g.play = false;
    g.buzz = { id, at: now, until: now + ANS_MS };
    return s;
  }

  // réponse tapée : buzzer (celui qui a buzzé) ou écrit (tout le monde)
  function guess(s, id, text, now) {
    const g = s.game;
    if (!g || g.phase !== 'play') throw uerr('Trop tard !');
    if (!player(s, id)) throw uerr('Tu ne fais pas partie de la partie.');
    text = String(text == null ? '' : text).trim().slice(0, 80);
    const song = current(s);
    if (g.mode === 'buzzer') {
      if (!g.buzz || g.buzz.id !== id) throw uerr('Buzze d’abord !');
      const m = text ? judge(song, text) : { t: false, a: false };
      const fs = fields(song), tr = { id, x: text, at: now };
      fs.forEach(f => { tr[f] = !!m[f] && !found(g, f); });
      g.tries.push(tr);
      g.buzz = null;
      if (!fs.some(f => tr[f])) g.out.push(id);
      if (fs.every(f => found(g, f))) return reveal(s, now);
      if (s.players.every(p => g.out.includes(p.id))) return reveal(s, now);
      resumePlay(g, now);
      if (g.pos >= g.dur * 1000 - 300) return reveal(s, now);
      return s;
    }
    if (!text) throw uerr('Écris une réponse.');
    if (now < g.t0 - 500) throw uerr('Pas encore !');
    if (now > g.end + 1500) throw uerr('Trop tard !');
    if (complete(g, id)) return s;
    if (g.tries.filter(x => x.id === id).length >= MAXTRY) throw uerr('Plus d’essais pour cette chanson.');
    const m = judge(song, text), tr = { id, x: text, at: now };
    fields(song).forEach(f => { tr[f] = !!m[f] && !hasFound(g, id, f); });
    g.tries.push(tr);
    if (allDone(s)) reveal(s, now);
    return s;
  }

  function gains(g) {
    const out = {};
    const add = (id, n) => { out[id] = (out[id] || 0) + n; };
    fields(g.list && g.list[g.i]).forEach(f => {
      const ids = finders(g, f);
      if (f[0] === 'f') { // artiste invité : 1 point (au premier en buzzer, à chacun en écrit)
        if (g.mode === 'buzzer') { if (ids[0]) add(ids[0], 1); } else ids.forEach(id => add(id, 1));
        return;
      }
      if (g.mode === 'buzzer') { if (ids[0]) add(ids[0], PTS.buzz); }
      else ids.forEach((id, r) => add(id, PTS.ecrit[Math.min(r, PTS.ecrit.length - 1)]));
    });
    return out;
  }
  function applyGains(s) {
    const g = s.game, old = g.gain || {}, nw = gains(g);
    s.players.forEach(p => {
      const a = old[p.id] || 0, b = nw[p.id] || 0;
      p.score += b - a;
      p.ok = Math.max(0, (p.ok || 0) + (b > 0 ? 1 : 0) - (a > 0 ? 1 : 0));
    });
    g.gain = nw;
  }

  function reveal(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'play') return s;
    g.pos = Math.min(g.dur * 1000, posAt(g, now)); g.play = false;
    g.buzz = null;
    g.gain = {};
    applyGains(s);
    g.phase = 'reveal';
    g.done = (g.done || 0) + 1;
    g.nextAt = g.auto ? now + AUTO_MS : null;
    return s;
  }

  // l'hôte corrige un essai mal jugé (pendant la réponse) : f = 't' ou 'a'
  function fix(s, k, f, ok) {
    const g = s.game, tr = g && g.tries && g.tries[k];
    if (!g || g.phase !== 'reveal' || !tr || !fields(g.list[g.i]).includes(f)) return s;
    tr[f] = !!ok; tr.fix = true;
    applyGains(s);
    return s;
  }

  // corrections de l'hôte gardées dans la salle (clé de la chanson → { t, a, ft }), réappliquées aux parties suivantes
  function fixed(s, o) {
    const f = s.fixes && s.fixes[o.k];
    if (!f) return o;
    if (f.t && f.t !== o.t) { o.t = f.t; o.ta = o.b ? [f.t] : []; }
    if (f.a && f.a !== o.a) { o.a = f.a; o.aa = []; }
    if (Array.isArray(f.ft)) { if (f.ft.length) o.ft = f.ft.slice(); else delete o.ft; }
    return o;
  }
  // l'hôte corrige la réponse de la chanson affichée (le site s'est trompé) : on rejuge tous les essais
  function amend(s, patch, now) {
    const g = s.game, song = g && g.list[g.i];
    if (!g || g.phase !== 'reveal' || !song) return s;
    const t = String(patch.t || '').trim().slice(0, 80), a = String(patch.a || '').trim().slice(0, 60);
    if (!t || !a) throw uerr('Il faut un titre et un artiste.');
    const ft = (Array.isArray(patch.ft) ? patch.ft : String(patch.ft || '').split(',')).map(x => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, 6);
    s.fixes = s.fixes || {};
    s.fixes[song.k] = { t, a, ft };
    const ks = Object.keys(s.fixes); if (ks.length > 200) delete s.fixes[ks[0]];
    fixed(s, song);
    // nouveaux essais jugés dans l'ordre (buzzer : seul le premier qui trouve un élément le marque)
    const fs = fields(song), done = {};
    g.tries.forEach(tr => {
      const m = tr.x ? judge(song, tr.x) : {};
      ['t', 'a'].concat(Object.keys(tr).filter(k => /^f\d$/.test(k))).forEach(k => { delete tr[k]; });
      delete tr.fix;
      fs.forEach(f => { const key = g.mode === 'buzzer' ? f : tr.id + f; tr[f] = !!m[f] && !done[key]; if (tr[f]) done[key] = 1; });
    });
    applyGains(s);
    if (g.auto && now) g.nextAt = now + AUTO_MS;
    return s;
  }

  function next(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'reveal') return s;
    if (g.done >= g.total || g.i + 1 >= g.list.length) { g.phase = 'end'; g.nextAt = null; g.total = g.done; finish(s); return s; }
    g.i++;
    Object.assign(g, { phase: 'load', since: now, url: null, img: null, src: null, srcn: null, tries: [], gain: {}, buzz: null, out: [], nextAt: null, play: false, pos: 0 });
    return s;
  }
  function finish(s) {
    const g = s.game;
    const played = g.list.slice(0, g.i + 1).map(x => x.k);
    s.used = (s.used || []).concat(played).slice(-1500);
  }
  function pause(s) { if (s.game) s.game.nextAt = null; return s; }
  function skip(s, now) { if (s.game && s.game.phase === 'play') reveal(s, now); return s; }
  function toLobby(s) { if (s.game && s.game.phase !== 'end') { s.game.i = Math.max(0, s.game.i - (s.game.phase === 'load' ? 1 : 0)); finish(s); } s.game = null; return s; }

  // à appeler régulièrement : fait avancer la partie quand un délai est écoulé
  function due(s, now) {
    const g = s.game;
    if (!g) return false;
    if (g.phase === 'play') {
      if (g.buzz) return now > g.buzz.until + 300;
      return now > g.end + 300 || (g.mode === 'ecrit' && allDone(s));
    }
    return g.phase === 'reveal' && !!g.nextAt && now >= g.nextAt;
  }
  function tick(s, now) {
    if (!due(s, now)) return false;
    const g = s.game;
    if (g.phase === 'play') { if (g.buzz) guess(s, g.buzz.id, '', now); else reveal(s, now); }
    else next(s, now);
    return true;
  }

  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score || (b.ok || 0) - (a.ok || 0));

  /* ---------- Correction tolérante ---------- */
  const ART = /^(le|la|les|l|un|une|des|du|de|d|the|a|an|el|los|las)\s+/;
  function norm(x) {
    let t = String(x == null ? '' : x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae')
      .replace(/\(.*?\)/g, ' ').replace(/&/g, ' et ').replace(/\band\b/g, ' et ').replace(/\bn'\b/g, ' et ')
      .replace(/\bfeat\b.*$|\bft\b.*$/g, ' ')
      .replace(/[’'`´\-.,;:!?«»"/…*+#$%]/g, ' ').replace(/\s+/g, ' ').trim();
    let prev; do { prev = t; t = t.replace(ART, ''); } while (t !== prev);
    return t;
  }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    let d = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const n = [i];
      for (let j = 1; j <= b.length; j++) n[j] = Math.min(d[j] + 1, n[j - 1] + 1, d[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      d = n;
    }
    return d[b.length];
  }
  const tol = n => n <= 4 ? 0 : n <= 7 ? 1 : n <= 13 ? 2 : 3;
  const close = (a, b) => a === b || (a.length > 4 && lev(a, b) <= tol(a.length));
  // la cible (déjà normalisée) se retrouve-t-elle dans le texte tapé (mots normalisés), à quelques fautes près ?
  function within(target, words) {
    if (!target) return false;
    const tw = target.split(' '), k = tw.length, flat = target.replace(/\s/g, '');
    for (let len = Math.max(1, k - 1); len <= k + 1; len++) {
      for (let i = 0; i + len <= words.length; i++) {
        const w = words.slice(i, i + len), win = norm(w.join(' '));
        if (!win) continue;
        if (close(target, win) || close(flat, win.replace(/\s/g, ''))) return true;
      }
    }
    return false;
  }
  // variantes acceptées pour un artiste : nom complet, chaque artiste d'un duo, nom de famille d'une personne
  function artistForms(a) {
    const out = new Set();
    const n = norm(a); if (n) out.add(n);
    String(a).split(/\s*(?:,|&|\bet\b|\band\b|\bx\b|\bfeat\.?|\bft\.?|\bvs\.?)\s*/i).forEach(p => { const m = norm(p); if (m.length >= 3) out.add(m); });
    return [...out];
  }
  const abbr = x => String(x).replace(/\bss ?j ?(\d)\b/g, 'super saiyan $1').replace(/\bss ?j\b/g, 'super saiyan')
    .replace(/\bssbe\b/g, 'super saiyan blue evolved').replace(/\b(ssb|ssgss|ss blue)\b/g, 'super saiyan blue').replace(/\bssg\b/g, 'super saiyan god')
    .replace(/\bui\b/g, 'ultra instinct').replace(/\b(lr|ur)\b/g, ' ').replace(/\s+/g, ' ').trim();
  function judge(song, text) {
    const words = norm(text).split(' ').filter(Boolean);
    if (!words.length) return { t: false, a: false };
    const titles = [song.t].concat(song.ta || []).map(norm).filter(Boolean);
    const arts = [];
    [song.a].concat(song.aa || []).forEach(a => artistForms(a).forEach(f => { if (!arts.includes(f)) arts.push(f); }));
    // nom de famille seul (« Hallyday », « Aznavour ») : dernier mot d'au moins 5 lettres d'un artiste en 2 mots
    [song.a].concat(song.aa || []).forEach(a => { const w = norm(a).split(' '); if (w.length === 2 && w[1].length >= 5 && !arts.includes(w[1])) arts.push(w[1]); });
    let t = titles.some(x => within(x, words));
    let a = arts.some(x => within(x, words));
    if (song.b) {
      // carte à trouver en entier (Dokkan) : nom complet avec la transformation, et chaque personnage de la carte.
      // Abréviations acceptées des deux côtés : SSJ3 = Super Saiyan 3, SSB = Super Saiyan Blue, UI = Ultra Instinct…
      const ws = abbr(words.join(' ')).split(' ').filter(Boolean);
      const name = (song.ta && song.ta[0]) || song.t;
      const parts = String(name).split(/\s*(?:&|\+|➜|\/)\s*/).map(x => abbr(norm(x))).filter(Boolean);
      // les chiffres (Super Saiyan 2, 3, 4…) doivent être exacts : pas de faute tolérée dessus
      const nums = x => (x.match(/\d+/g) || []).join(' ');
      t = parts.length > 0 && parts.every(x => within(x, ws) && (!nums(x) || ws.join(' ').includes(nums(x))));
      a = arts.some(x => within(x, ws));
    }
    // catégorie « il faut les deux » (ex. personnage + type) : rien n'est validé sans les deux
    if (song.b && !(t && a)) return { t: false, a: false };
    const out = { t, a };
    // invité : nom complet, ou prénom / nom seul s'il fait au moins 5 lettres (« Pharrell », « Rodgers »)
    (song.ft || []).forEach((f, i) => { const fo = artistForms(f); const w = norm(f).split(' '); if (w.length === 2) w.forEach(x => { if (x.length >= 5) fo.push(x); }); out['f' + i] = fo.some(x => within(x, words)); });
    return out;
  }
  const matches = (target, text) => within(norm(target), norm(text).split(' ').filter(Boolean));

  const Air = { amend, fields, PTS, PREP, ANS_MS, AUTO_MS, MODES, DEF, MAXTRY, newRoom, join, rename, removePlayer, setSettings, setPlaylist, player, nameOf, start, current, setTrack, dropTrack, posAt, buzz, guess, reveal, fix, next, pause, skip, toLobby, due, tick, ranking, gains, found, finders, hasFound, complete, allDone, judge, norm, matches };
  root.Air = Air;
  if (typeof module !== 'undefined') module.exports = Air;
})(typeof window !== 'undefined' ? window : globalThis);
