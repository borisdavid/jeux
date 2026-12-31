/* Listen Hit — règles (fonctions pures sur l'état de la salle, testées par tests/listen-hit.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).
   Heures (now, t0, end…) = heure du serveur, commune à tous les appareils.
   La salle se prépare à l'avance : rounds = les manches (thème caché, indice de départ, 4 extraits).
   Une manche : « intro » (indice de départ) → « step » (extrait puis discussion) → « judge » (l'animateur
   juge les propositions) → « point » (qui a trouvé) → extrait suivant… → « reveal » (thème) → manche suivante. */
(function (root) {
  const PTS = [4, 3, 2, 1];     // thème trouvé au 1er, 2e, 3e, 4e extrait
  const PREP = 2500;            // « Prêts ? » avant l'extrait
  const MAXR = 40, MAXT = 20, MAXP = 60;
  const DEF = { talk: 60, son: 'hote', lock: false }; // lock : équipes fixées, un joueur placé ne change plus d'équipe seul
  const LEVELS = ['', 'Facile', 'Moyen', 'Difficile', 'Expert', 'Manche bonus', 'Manche tuto']; // round.lvl : 0 (non indiqué) à 6
  const TUTO = 6; // manche d'essai : elle se joue normalement mais ne rapporte rien
  const TALKS = [30, 60, 90, 120, 180];
  const COLORS = ['#e5432b', '#1f7a74', '#e39a12', '#5b4bb5', '#c2407f', '#3f8f3a', '#2b6cb0', '#8a5a2b', '#59636e', '#b3261e'];
  const NOMS = ['Les Tympans', 'Les Platines', 'Les Refrains', 'Les Fausses Notes', 'Les Vinyles', 'Les Larsens', 'Les Décibels', 'Les Cassettes', 'Les Métronomes', 'Les Couplets'];

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const cut = (x, n) => String(x == null ? '' : x).trim().replace(/\s+/g, ' ').slice(0, n);
  const player = (s, id) => s.players.find(p => p.id === id);
  const team = (s, id) => s.teams.find(t => t.id === id);
  const round = (s, id) => s.rounds.find(r => r.id === id);
  const isHost = (s, id) => (s.hosts || []).includes(id);
  const nameOf = (s, id) => (player(s, id) || {}).name || '?';
  const members = (s, tid) => s.players.filter(p => p.team === tid);

  function newRoom(code, key, id, name, now) {
    const n = cut(name, 18) || 'Animateur';
    return { code, key, v: 1, ts: now || 0, nom: 'Listen Hit de ' + n, hosts: [id], players: [{ id, name: n, team: null }], teams: [], rounds: [], settings: Object.assign({}, DEF), game: null, parties: 0 };
  }

  /* ---------- Joueurs et équipes ---------- */
  function join(s, id, name) {
    const n = cut(name, 18) || 'Joueur', p = player(s, id);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris.');
    if (p) { p.name = n; return s; }
    if (s.players.length >= MAXP) throw uerr('La partie est complète.');
    s.players.push({ id, name: n, team: null });
    return s;
  }
  // lien d'animateur (sauvegarde ou co-animateur)
  function addHost(s, id, key, name) {
    if (!key || key !== s.key) throw uerr('Ce lien d’animateur n’est plus valable.');
    if (!player(s, id)) {
      const base = cut(name, 15) || 'Animateur'; let n = base, i = 2;
      while (s.players.some(x => x.name.toLowerCase() === n.toLowerCase())) n = base + ' ' + i++;
      s.players.push({ id, name: n, team: null });
    }
    player(s, id).team = null;
    if (!s.hosts.includes(id)) s.hosts.push(id);
    return s;
  }
  function removePlayer(s, id) {
    if (isHost(s, id) && s.hosts.length < 2) throw uerr('Il faut garder un animateur.');
    s.players = s.players.filter(p => p.id !== id); s.hosts = s.hosts.filter(h => h !== id);
    return s;
  }
  function addTeam(s, tid, name) {
    if (s.teams.length >= MAXT) throw uerr('Il y a déjà ' + MAXT + ' équipes.');
    const free = NOMS.find(x => !s.teams.some(t => t.name === x));
    const n = cut(name, 22) || free || 'Équipe ' + (s.teams.length + 1);
    if (s.teams.some(t => t.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce nom d’équipe est déjà pris.');
    const c = COLORS.find(x => !s.teams.some(t => t.c === x)) || COLORS[s.teams.length % COLORS.length];
    s.teams.push({ id: tid, name: n, c });
    return s;
  }
  function renameTeam(s, tid, name) {
    const t = team(s, tid), n = cut(name, 22);
    if (!t || !n) return s;
    if (s.teams.some(x => x.id !== tid && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce nom d’équipe est déjà pris.');
    t.name = n; return s;
  }
  function removeTeam(s, tid) {
    s.teams = s.teams.filter(t => t.id !== tid);
    s.players.forEach(p => { if (p.team === tid) p.team = null; });
    return s;
  }
  function setTeam(s, id, tid) {
    const p = player(s, id);
    if (!p || isHost(s, id) || (tid && !team(s, tid))) return s;
    p.team = tid || null; return s;
  }
  // choix fait par le joueur lui-même
  function pickTeam(s, id, tid) {
    const p = player(s, id);
    if (p && p.team && s.settings.lock && p.team !== tid) throw uerr('L’animateur a fixé les équipes.');
    return setTeam(s, id, tid);
  }
  const guests = s => s.players.filter(p => !isHost(s, p.id));
  const shuffle = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // paires choisies par l'animateur : s.pairs = [[id, id]…], toujours dans la même équipe lors d'un tirage
  const pairs = s => (s.pairs || []).filter(p => p.every(id => player(s, id) && !isHost(s, id)));
  function togglePair(s, a, b) {
    if (a === b || !player(s, a) || !player(s, b)) return s;
    const l = pairs(s), k = l.filter(p => !(p.includes(a) && p.includes(b)));
    s.pairs = k.length < l.length ? k : k.concat([[a, b]]); return s;
  }
  // identifiants liés à un joueur, de proche en proche (A-B et B-C : trio)
  function bound(s, id) { const g = [id]; for (let i = 0; i < g.length; i++) pairs(s).forEach(p => { if (p.includes(g[i])) p.forEach(x => { if (!g.includes(x)) g.push(x); }); }); return g; }
  // place des joueurs, au hasard, dans les équipes les moins nombreuses ; les paires d'abord, et avec leur partenaire s'il a déjà une équipe
  function deal(s, list, rnd) {
    const groups = [], seen = new Set();
    shuffle(list, rnd).forEach(p => {
      if (seen.has(p.id)) return;
      const ids = bound(s, p.id), g = list.filter(x => ids.includes(x.id)); g.forEach(x => seen.add(x.id));
      groups.push({ g, with: (s.players.find(x => ids.includes(x.id) && x.team) || {}).team });
    });
    groups.sort((a, b) => !!b.with - !!a.with || b.g.length - a.g.length).forEach(({ g, with: w }) => {
      const size = t => members(s, t.id).length, min = Math.min(...s.teams.map(size)), low = s.teams.filter(t => size(t) === min);
      const id = w || low[Math.floor(rnd() * low.length)].id; g.forEach(p => { p.team = id; });
    });
    return s;
  }
  // tout le monde est remélangé en n équipes ; les équipes déjà créées gardent nom et couleur, celles en trop disparaissent
  function draw(s, n, rnd) {
    rnd = rnd || Math.random;
    if (s.game) throw uerr('Une partie est en cours.');
    if (s.paused) throw uerr('Une partie est en pause : reprends-la ou abandonne-la d’abord.');
    const g = guests(s); n = Math.floor(+n);
    if (!(n >= 2 && n <= MAXT)) throw uerr('Il faut au moins deux équipes.');
    if (g.length < n) throw uerr('Il n’y a pas assez de joueurs pour ' + n + ' équipes.');
    s.teams = s.teams.slice(0, n); g.forEach(p => { p.team = null; });
    while (s.teams.length < n) addTeam(s, 't' + Math.floor(rnd() * 1e9).toString(36) + s.teams.length, '');
    return deal(s, g, rnd);
  }
  function dealFree(s, rnd) {
    if (!s.teams.length) throw uerr('Crée d’abord une équipe.');
    return deal(s, guests(s).filter(p => !p.team), rnd || Math.random);
  }
  function luck(s, id, rnd) {
    const p = player(s, id);
    if (!p || p.team || isHost(s, id)) return false;
    if (!s.teams.length) throw uerr('Il n’y a pas encore d’équipe.');
    return deal(s, [p], rnd || Math.random);
  }

  /* ---------- Préparation ---------- */
  function cleanEx(x) {
    if (!x || !['yt', 'dz', 'it', 'f'].includes(x.k) || !x.ref) return null;
    if (x.k === 'yt' && !/^[\w-]{11}$/.test(x.ref)) return null;
    if (x.k === 'it' && !/^https:\/\//.test(x.ref)) return null;
    if (x.k === 'f' && !/^s-[\w]{4,20}$/.test(x.ref)) return null;
    const o = { k: x.k, ref: String(x.ref).slice(0, 400), start: Math.max(0, Math.round((+x.start || 0) * 10) / 10), dur: Math.min(90, Math.max(2, Math.round((+x.dur || 20) * 10) / 10)), t: cut(x.t, 90), a: cut(x.a, 70) };
    if (/^https:\/\//.test(x.img || '')) o.img = String(x.img).slice(0, 300);
    return o;
  }
  const level = x => [1, 2, 3, 4, 5, 6].includes(+x) ? +x : 0;
  function locked(s) { if (s.game && s.game.phase !== 'end') throw uerr('Une partie est en cours : arrête-la pour modifier les manches.'); }
  function saveRound(s, r) {
    locked(s);
    const o = { id: String(r.id), theme: cut(r.theme, 80), alt: cut(r.alt, 200), clue: cut(r.clue, 160), ex: [0, 1, 2, 3].map(i => cleanEx(r.ex && r.ex[i])) };
    if (level(r.lvl)) o.lvl = level(r.lvl);
    const i = s.rounds.findIndex(x => x.id === o.id);
    if (i >= 0) { if (s.rounds[i].off) o.off = true; s.rounds[i] = o; }
    else { if (s.rounds.length >= MAXR) throw uerr('Maximum ' + MAXR + ' manches.'); s.rounds.push(o); }
    return s;
  }
  // édition à plusieurs (co-animateur, autre onglet) : on n'écrit que ce qui a changé depuis l'ouverture (base)
  function mergeRound(base, edit, cur) {
    if (!base || !cur) return edit;
    const same = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null), o = Object.assign({}, cur);
    ['theme', 'alt', 'clue', 'lvl'].forEach(k => { if (!same(edit[k], base[k])) o[k] = edit[k]; });
    o.ex = [0, 1, 2, 3].map(i => same(edit.ex[i], base.ex[i]) ? cur.ex[i] : edit.ex[i]);
    return o;
  }
  function removeRound(s, id) {
    locked(s);
    const p = s.paused; if (p && p.order.slice(0, p.r + 1).includes(id)) throw uerr('Cette manche a déjà été jouée dans la partie en pause.');
    s.rounds = s.rounds.filter(r => r.id !== id); return s;
  }
  function moveRound(s, id, d) {
    locked(s);
    const i = s.rounds.findIndex(r => r.id === id), j = i + d;
    if (i < 0 || j < 0 || j >= s.rounds.length) return s;
    [s.rounds[i], s.rounds[j]] = [s.rounds[j], s.rounds[i]]; return s;
  }
  function toggleRound(s, id) { locked(s); const r = round(s, id); if (r) { if (r.off) delete r.off; else r.off = true; } return s; }
  // ce qui manque à une manche pour être jouable
  function missing(r) {
    const m = [];
    if (!r.theme) m.push('le thème');
    const n = r.ex.filter(x => !x).length;
    if (n) m.push(n + ' extrait' + (n > 1 ? 's' : ''));
    return m;
  }
  const ready = r => !missing(r).length;
  const playable = s => s.rounds.filter(r => ready(r) && !r.off);
  function setSettings(s, p) {
    const st = s.settings = Object.assign({}, DEF, s.settings);
    if (TALKS.includes(+p.talk)) st.talk = +p.talk;
    if (['hote', 'tv', 'tous'].includes(p.son)) st.son = p.son;
    if (p.lock != null) st.lock = p.lock === true || p.lock === '1';
    if (p.nom != null && cut(p.nom, 40)) s.nom = cut(p.nom, 40);
    return s;
  }

  /* ---------- Sauvegarde dans un fichier ---------- */
  function toFile(s, sons) { return { app: 'listen-hit', v: 1, nom: s.nom, settings: s.settings, rounds: s.rounds, sons: sons || {} }; }
  // contenu d'un fichier → { nom, settings, rounds, sons } nettoyés, avec de nouveaux identifiants (uid() en donne un)
  function fromFile(o, uid) {
    if (!o || o.app !== 'listen-hit' || !Array.isArray(o.rounds)) throw uerr('Ce fichier n’est pas une sauvegarde Listen Hit.');
    const sons = {};
    const rounds = o.rounds.slice(0, MAXR).map(r => {
      const n = { id: 'r' + uid(), theme: cut(r && r.theme, 80), alt: cut(r && r.alt, 200), clue: cut(r && r.clue, 160), ex: [0, 1, 2, 3].map(i => cleanEx(r && r.ex && r.ex[i])) };
      if (r && r.off) n.off = true;
      if (r && level(r.lvl)) n.lvl = level(r.lvl);
      n.ex = n.ex.map(x => {
        if (!x || x.k !== 'f') return x;
        const b = o.sons && o.sons[x.ref]; if (!b || typeof b.b !== 'string' || !(b.r >= 8000 && b.r <= 48000) || !(b.n > 0 && b.n <= b.b.length * 2)) return null;
        x.ref = 's-' + uid(); sons[x.ref] = { r: b.r, n: b.n, b: b.b }; return x;
      });
      return n;
    });
    return { nom: cut(o.nom, 40), settings: o.settings || {}, rounds, sons };
  }
  function addRounds(s, rounds) {
    locked(s); if (s.rounds.length + rounds.length > MAXR) throw uerr('Cela ferait plus de ' + MAXR + ' manches.');
    s.rounds = s.rounds.concat(rounds); return s;
  }

  /* ---------- Partie ---------- */
  function start(s, now, by) {
    const rs = playable(s);
    if (!rs.length) throw uerr('Il faut au moins une manche complète.');
    if (!s.teams.length) throw uerr('Il faut au moins une équipe.');
    s.parties = (s.parties || 0) + 1; delete s.paused;
    s.game = { n: s.parties, order: rs.map(r => r.id), r: 0, hist: [], since: now, by: by || s.hosts[0] }; // by : l'animateur dont le téléphone joue le son
    enter(s, 0, now);
    return s;
  }
  function enter(s, r, now) {
    const g = s.game;
    Object.assign(g, { r, phase: 'intro', step: 0, au: null, end: null, since: now });
    g.hist[r] = { acts: [{}, {}, {}, {}], pts: {} };
  }
  const cur = s => s.game && round(s, s.game.order[s.game.r]);
  const tuto = s => !!cur(s) && cur(s).lvl === TUTO;
  const worth = (s, step) => tuto(s) ? 0 : PTS[step]; // ce que rapporte l'extrait
  const hist = s => s.game && s.game.hist[s.game.r];
  // équipe → numéro de l'extrait où elle a trouvé (0 à 3), sinon -1
  const foundAt = (h, tid) => h.acts.findIndex(a => a[tid] && a[tid].ok);
  const searching = s => s.teams.filter(t => foundAt(hist(s), t.id) < 0);
  // indices « auteur + titre » déjà obtenus par une équipe dans la manche : numéros d'extraits
  const hints = (h, tid) => h.acts.map((a, i) => a[tid] && a[tid].k === 'i' ? i : -1).filter(i => i >= 0);

  function launch(s, step, now) {
    const g = s.game, x = cur(s).ex[step];
    g.phase = 'step'; g.step = step;
    sound(g, step, now);
    g.t1 = g.au.t0;
    g.end = g.au.t0 + x.dur * 1000 + (s.settings.talk || DEF.talk) * 1000;
    return s;
  }
  function sound(g, j, now) { g.pn = (g.pn || 0) + 1; g.au = { n: g.pn, j, t0: now + PREP }; }
  // bouton principal de l'animateur
  function next(s, now) {
    const g = s.game; if (!g) return s;
    g.board = false; // le classement affiché à tous se referme quand la partie avance
    if (g.phase === 'intro') return launch(s, 0, now);
    if (g.phase === 'step') return searching(s).length ? finish(s, now) : g.step >= 3 ? reveal(s, now) : launch(s, g.step + 1, now); // tout le monde a trouvé : on écoute la suite pour expliquer
    if (g.phase === 'judge') return settle(s, now);
    if (g.phase === 'point') { if (g.step >= 3 || !searching(s).length) return reveal(s, now); return launch(s, g.step + 1, now); }
    if (g.phase === 'reveal') {
      if (g.r + 1 >= g.order.length) { g.phase = 'end'; g.au = null; return s; }
      enter(s, g.r + 1, now); return s;
    }
    return s;
  }
  // tout le monde a trouvé, mais l'animateur veut quand même faire entendre l'extrait suivant
  function more(s, now) { const g = s.game; if (g) g.board = false; return g && g.phase === 'point' && g.step < 3 ? launch(s, g.step + 1, now) : s; }
  // réécouter un extrait déjà passé (ou n'importe lequel une fois le thème révélé)
  function replay(s, j, now) {
    const g = s.game; if (!g || !['step', 'judge', 'point', 'reveal'].includes(g.phase)) return s;
    if (j < 0 || j > 3 || (g.phase !== 'reveal' && j > g.step)) return s;
    sound(g, j, now);
    if (g.phase === 'step') g.end = Math.max(g.end, g.au.t0 + cur(s).ex[j].dur * 1000 + 5000);
    return s;
  }
  function silence(s) { if (s.game) s.game.au = null; return s; }
  function addTime(s, sec, now) { const g = s.game; if (g && g.phase === 'step') g.end = Math.max(now, g.end) + sec * 1000; return s; }

  // choix d'une équipe pour l'extrait en cours : 'p' proposition, 'i' indice (auteur + titre), 'x' passe
  function act(s, tid, k, text, by, now) {
    const g = s.game, h = hist(s);
    if (!g || g.phase !== 'step' || now > g.end + 1500) throw uerr('Trop tard !');
    if (now < g.t1 - 300) throw uerr('Écoutez d’abord l’extrait !');
    if (!team(s, tid)) throw uerr('Choisis d’abord une équipe.');
    if (!isHost(s, by) && (player(s, by) || {}).team !== tid) throw uerr('Ce n’est pas ton équipe.');
    if (foundAt(h, tid) >= 0) throw uerr('Vous avez déjà trouvé le thème.');
    if (h.acts[g.step][tid]) throw uerr('Ton équipe a déjà joué pour cet extrait.');
    const a = { k, by, at: now };
    if (k === 'p') { a.x = cut(text, 90); if (!a.x) throw uerr('Écris votre proposition.'); a.ok = null; }
    else if (k !== 'i' && k !== 'x') return s;
    h.acts[g.step][tid] = a;
    return s;
  }
  // l'animateur annule le choix d'une équipe (erreur de saisie)
  function undo(s, tid) { const g = s.game; if (g && g.phase === 'step' && hist(s).acts[g.step][tid]) { delete hist(s).acts[g.step][tid]; delete hist(s).pts[tid]; } return s; }

  const props = s => { const a = hist(s).acts[s.game.step]; return s.teams.filter(t => a[t.id] && a[t.id].k === 'p').map(t => Object.assign({ team: t }, a[t.id])); };
  function close(s, now) {
    const g = s.game; if (!g || g.phase !== 'step') return s;
    g.end = null; g.au = null;
    if (props(s).length) {
      g.phase = 'judge';
      // pré-jugement : une proposition qui ressemble au thème est cochée juste, l'animateur décide
      const r = cur(s), a = hist(s).acts[g.step];
      s.teams.forEach(t => { const x = a[t.id]; if (x && x.k === 'p') x.ok = x.v != null ? x.v : matches(r, x.x); });
    } else { g.phase = 'point'; }
    return s;
  }
  // avis de l'animateur : donné pendant le chrono (v), il est montré tout de suite à l'équipe et ses points sont comptés
  function judge(s, tid, ok) {
    const g = s.game, a = g && ['step', 'judge'].includes(g.phase) && hist(s).acts[g.step][tid];
    if (a && a.k === 'p') {
      if (g.phase === 'step') { a.v = a.v === !!ok ? null : !!ok; award(s, tid, a.v); }
      else a.ok = !!ok;
    }
    return s;
  }
  function award(s, tid, ok) { const h = hist(s), n = worth(s, s.game.step); if (ok && n) h.pts[tid] = n; else delete h.pts[tid]; }
  const judged = s => { const p = props(s); return p.length > 0 && p.every(x => x.v != null); };
  // l'animateur arrête la discussion : s'il a déjà tout jugé, on passe directement au résultat
  function finish(s, now) { const all = judged(s); close(s, now); return all ? settle(s) : s; }
  function settle(s) {
    const g = s.game, h = hist(s);
    s.teams.forEach(t => { const a = h.acts[g.step][t.id]; if (a && a.k === 'p') award(s, t.id, a.ok); });
    g.phase = 'point'; return s;
  }
  function reveal(s, now) {
    const g = s.game; if (!g || g.phase === 'reveal' || g.phase === 'end') return s;
    if (g.phase === 'step') close(s, now);
    if (g.phase === 'judge') settle(s);
    g.phase = 'reveal'; g.end = null; g.au = null; return s;
  }
  // correction des points d'une manche par l'animateur
  function setPts(s, tid, n) { const g = s.game; if (g && g.phase === 'reveal' && !tuto(s)) { n = +n; if (n > 0 && n <= 4) hist(s).pts[tid] = n; else delete hist(s).pts[tid]; } return s; }
  function stop(s) { s.game = null; return s; }

  /* ---------- Partie en pause ----------
     s.paused : la partie entière, mise de côté dans la salle. On peut la reprendre des jours plus tard ; entre-temps, les manches à venir restent modifiables. */
  function pause(s, now) {
    const g = s.game; if (!g || g.phase === 'end') return s;
    s.paused = Object.assign({}, g, { at: now, board: false }); s.game = null; return s;
  }
  function resume(s, now, by) {
    const p = s.paused; if (!p || s.game) return s;
    const id = p.order[p.r], r = round(s, id);
    if (!s.teams.length) throw uerr('Il faut au moins une équipe.');
    if (!r || !ready(r)) throw uerr('La manche en cours est incomplète : termine-la avant de reprendre.');
    const done = p.order.slice(0, p.r + 1), g = Object.assign({}, p), d = now - p.at;
    delete g.at; delete s.paused; s.game = g;
    g.order = done.concat(playable(s).map(x => x.id).filter(x => !done.includes(x))); // manches ajoutées, retirées ou déplacées pendant la pause
    g.undo = (g.undo || []).filter(u => u.r === g.r); g.by = by || g.by;
    if (g.phase === 'step') {
      const j = g.au && g.au.j, x = g.au && r.ex[j], cutOff = x && p.at < g.au.t0 + x.dur * 1000, first = cutOff && j === g.step && g.au.t0 === g.t1;
      g.t1 += d; g.end += d; g.au = null;
      if (cutOff) { // extrait interrompu : il repart du début
        sound(g, j, now); const fin = g.au.t0 + x.dur * 1000;
        if (first) { g.t1 = g.au.t0; g.end = fin + (s.settings.talk || DEF.talk) * 1000; } else g.end = Math.max(g.end, fin + 5000);
      }
      g.end = Math.max(g.end, now + 30000);
    } else g.au = null;
    return s;
  }
  function dropPaused(s) { delete s.paused; return s; }

  /* ---------- Annuler la dernière étape ----------
     g.undo : jusqu'à 10 photos de la manche en cours, prises juste avant chaque changement d'étape (animateur ou fin du chrono). */
  const photo = (g, now) => JSON.parse(JSON.stringify({ at: now, r: g.r, phase: g.phase, step: g.step, au: g.au || null, end: g.end || null, t1: g.t1 || null, h: g.hist[g.r] }));
  const undoable = fn => (s, now) => {
    const g = s.game, p = g && photo(g, now), res = fn(s, now);
    if (p && s.game === g && (g.r !== p.r || g.phase !== p.phase || g.step !== p.step)) g.undo = (g.undo || []).concat(p).slice(-10);
    return res;
  };
  const canBack = s => !!(s.game && s.game.undo && s.game.undo.length);
  function back(s, now) {
    if (!canBack(s)) return s;
    const g = s.game, p = g.undo[g.undo.length - 1], d = now - p.at; // le chrono et l'extrait reprennent là où ils en étaient
    g.undo = g.undo.slice(0, -1);
    g.hist = g.hist.slice(0, p.r); g.hist[p.r] = p.h;
    Object.assign(g, { r: p.r, phase: p.phase, step: p.step, t1: p.t1 && p.t1 + d, end: p.end && Math.max(p.end + d, now + 30000), au: null, board: false });
    if (p.au) { g.pn = (g.pn || 0) + 1; g.au = { n: g.pn, j: p.au.j, t0: p.au.t0 + d }; }
    return s;
  }
  function due(s, now) { const g = s.game; return !!g && g.phase === 'step' && now > g.end + 1600 && searching(s).length > 0; }
  function tick(s, now) { if (!due(s, now)) return false; undoable(close)(s, now); return true; }

  // classement en cours : caché aux joueurs et à la télé tant que l'animateur ne l'affiche pas
  function setBoard(s, on) { if (s.game) s.game.board = !!on; return s; }
  // points bonus donnés par l'animateur, à tout moment, en plus des points des manches (jamais sous zéro)
  const round2 = n => Math.round(n * 100) / 100, num = n => String(round2(n)).replace('.', ','); // bonus décimaux : 0,5
  const bonus = (s, tid) => (s.game && s.game.bonus && s.game.bonus[tid]) || 0;
  function addBonus(s, tid, d) {
    const g = s.game; if (!g || !team(s, tid)) return s;
    g.bonus = Object.assign({}, g.bonus, { [tid]: round2(Math.min(99, Math.max(0, bonus(s, tid) + (+d || 0)))) });
    return s;
  }
  const score = (s, tid) => s.game ? round2(s.game.hist.reduce((n, h) => n + ((h && h.pts[tid]) || 0), 0) + bonus(s, tid)) : 0;
  const ranking = s => s.teams.map(t => ({ t, n: score(s, t.id) })).sort((a, b) => b.n - a.n);
  // rang avec ex aequo
  const rank = (rk, i) => rk.findIndex(x => x.n === rk[i].n) + 1;

  /* ---------- Ressemblance entre une proposition et le thème ---------- */
  const STOP = /^(le|la|les|l|un|une|des|du|de|d|the|a|an|et|en|sur|qui|que|avec|dans|au|aux|chansons?|musiques?|titres?|theme|cest|c|est|ca|parle|parlent)$/;
  function words(x) {
    return String(x == null ? '' : x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae')
      .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(w => w && !STOP.test(w)).map(w => w.length > 3 ? w.replace(/[sx]$/, '') : w);
  }
  function lev(a, b) {
    let d = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(d[j] + 1, n[j - 1] + 1, d[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); d = n; }
    return d[b.length];
  }
  const near = (a, b) => a === b || (a.length > 4 && b.length > 4 && lev(a, b) <= (a.length > 8 ? 2 : 1));
  function matches(r, text) {
    const w = words(text); if (!w.length) return false;
    return [r.theme].concat(String(r.alt || '').split(/[,;/]/)).map(words).filter(x => x.length).some(t => t.every(x => w.some(y => near(x, y))));
  }

  const Hit = { PTS, PREP, DEF, TALKS, LEVELS, tuto, worth, NOMS, newRoom, mergeRound, join, addHost, removePlayer, addTeam, renameTeam, removeTeam, setTeam, pickTeam, guests, pairs, togglePair, draw, dealFree, luck, player, team, round, isHost, nameOf, members, cleanEx, saveRound, removeRound, moveRound, toggleRound, toFile, fromFile, addRounds, missing, ready, playable, setSettings, start, cur, hist, foundAt, searching, hints, next: undoable(next), more: undoable(more), back, canBack, replay, silence, addTime, act, undo, props, close: undoable(close), judge, judged, reveal: undoable(reveal), setPts, stop, due, tick, setBoard, bonus, addBonus, num, pause, resume, dropPaused, score, ranking, rank, matches };
  root.Hit = Hit;
  if (typeof module !== 'undefined') module.exports = Hit;
})(typeof window !== 'undefined' ? window : globalThis);
