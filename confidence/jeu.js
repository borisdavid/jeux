/* Dans la Confidence — règles du jeu (fonctions pures sur l'état, testées par tests/confidence.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).
   Les heures (now, end…) sont celles du serveur Firebase, communes à tous les appareils.

   Une manche : l'Oracle (à tour de rôle, connu de tous) reçoit un mot secret ; le Complice (tiré au sort, caché)
   le reçoit aussi. Les Enquêteurs posent des questions à voix haute, l'Oracle répond oui / non / je ne sais pas.
   Mot trouvé à temps → débat (aussi long que la recherche), puis vote secret pour démasquer le Complice. */
(function (root) {
  const MINP = 4, MAXP = 16;
  const PREP = 3000;         // compte à rebours avant le chrono des questions
  const VOTE_MS = 60000;     // temps pour voter
  const DEB_MIN = 45, DEB_MAX = 180; // bornes du débat (secondes)
  const REROLLS = 3;         // l'Oracle peut changer de mot
  const DEF = { dur: 240, lvl: 'mix', n: 0 };
  const LVL = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile', mix: 'Un peu de tout' };
  const DURS = [180, 240, 300, 360];
  const NS = [0, 3, 5, 8, 10];
  // points
  const P = { team: 2, flair: 1, finder: 1, escape: 4, escapeFinder: 1 };

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };
  const cfg = s => Object.assign({}, DEF, s.settings);
  const norm = w => String(w || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

  /* ---------- Salle et joueurs ---------- */
  function newRoom(code, hostId, name, now) {
    return { code, v: 1, ts: now || 0, hostId, players: [{ id: hostId, name: clean(name), score: 0 }], settings: Object.assign({}, DEF), game: null, parties: 0, used: [] };
  }
  function join(s, id, name) {
    const p = player(s, id), n = clean(name);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris.');
    if (p) { p.name = n; return s; }
    if (s.players.length >= MAXP) throw uerr('La partie est complète (' + MAXP + ' joueurs).');
    s.players.push({ id, name: n, score: 0 });
    return s;
  }
  function removePlayer(s, id, now, rnd) {
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    const g = s.game;
    if (!g || g.phase === 'end') return s;
    if (s.players.length < MINP) { s.game = null; return s; }
    if (g.phase !== 'reveal' && (g.oracle === id || g.complice === id)) { g.i--; newRound(s, now || 0, rnd); g.restarted = true; return s; }
    delete g.ready[id]; delete g.votes[id];
    for (const k in g.votes) if (g.votes[k] === id) delete g.votes[k];
    if (g.foundBy === id) g.foundBy = null;
    advance(s, now || 0);
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = cfg(s);
    for (const k in patch) {
      const v = patch[k];
      if (k === 'lvl' && LVL[v]) st.lvl = v;
      if (k === 'dur' && DURS.includes(+v)) st.dur = +v;
      if (k === 'n' && NS.includes(+v)) st.n = +v;
    }
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score);

  /* ---------- Mots ---------- */
  function pool(lvl) {
    const W = root.CONF_MOTS || {};
    const lv = lvl === 'mix' ? ['facile', 'moyen', 'difficile'] : [lvl];
    return lv.flatMap(l => (W[l] || []).map(w => ({ w, l })));
  }
  function pickWord(s, lvl, avoid, rnd) {
    const all = pool(lvl);
    if (!all.length) throw uerr('Aucun mot disponible.');
    let used = new Set(s.used || []);
    let free = all.filter(x => !used.has(norm(x.w)) && x.w !== avoid);
    if (!free.length) { // tous joués : on recommence la liste
      s.used = (s.used || []).filter(k => !all.some(x => norm(x.w) === k));
      free = all.filter(x => x.w !== avoid);
    }
    const x = free[Math.floor(rnd() * free.length)];
    s.used = (s.used || []).concat(norm(x.w)).slice(-1500);
    return x;
  }

  /* ---------- Partie ---------- */
  function start(s, now, rnd) {
    if (s.players.length < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs.');
    const st = cfg(s);
    s.players.forEach(p => { p.score = 0; p.caught = 0; p.escaped = 0; p.found = 0; });
    s.parties = (s.parties || 0) + 1;
    s.game = { n: s.parties, i: -1, total: st.n || s.players.length, dur: st.dur, lvl: st.lvl, first: Math.floor((rnd || Math.random)() * s.players.length) };
    newRound(s, now, rnd);
    return s;
  }
  function newRound(s, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game;
    g.i++;
    g.phase = 'roles';
    g.oracle = s.players[(g.first + g.i) % s.players.length].id;
    const others = s.players.filter(p => p.id !== g.oracle);
    g.complice = others[Math.floor(rnd() * others.length)].id;
    const x = pickWord(s, g.lvl, null, rnd);
    g.word = x.w; g.wl = x.l; g.rerolls = 0;
    g.ready = {}; g.votes = {}; g.res = null;
    g.t0 = null; g.end = null; g.foundBy = null; g.foundAt = null; g.debEnd = null; g.voteEnd = null;
    g.restarted = false;
  }
  // l'Oracle n'aime pas le mot (trop dur, inconnu…) : un autre
  function reroll(s, id, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'roles') throw uerr('Trop tard pour changer de mot.');
    if (id !== g.oracle) throw uerr('Seul l’Oracle peut changer de mot.');
    if (g.rerolls >= REROLLS) throw uerr('Plus de changement possible.');
    const x = pickWord(s, g.lvl, g.word, rnd || Math.random);
    g.word = x.w; g.wl = x.l; g.rerolls++;
    g.ready = {}; // le Complice doit revoir le mot
    return s;
  }
  function setReady(s, id, now) {
    const g = s.game;
    if (!g || g.phase !== 'roles') return s;
    if (!player(s, id)) throw uerr('Tu ne joues pas.');
    g.ready[id] = 1;
    if (s.players.every(p => g.ready[p.id])) go(s, now);
    return s;
  }
  function go(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'roles') throw uerr('Ce n’est pas le moment.');
    g.phase = 'ask'; g.t0 = now + PREP; g.end = g.t0 + g.dur * 1000;
    return s;
  }
  // l'Oracle annonce que le mot est trouvé, et par qui
  function found(s, by, now) {
    const g = s.game;
    if (!g || g.phase !== 'ask') throw uerr('Ce n’est pas le moment.');
    if (!player(s, by) || by === g.oracle) throw uerr('Choisis qui a trouvé le mot.');
    g.foundBy = by; g.foundAt = Math.max(now, g.t0);
    const used = Math.round((g.foundAt - g.t0) / 1000);
    g.deb = Math.max(DEB_MIN, Math.min(DEB_MAX, used));
    g.phase = 'debate'; g.debEnd = now + g.deb * 1000;
    return s;
  }
  function toVote(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'debate') throw uerr('Ce n’est pas le moment.');
    g.phase = 'vote'; g.voteEnd = now + VOTE_MS;
    return s;
  }
  // tout le monde vote, sauf l'Oracle qui ne fait que répondre (il ne connaît pas le Complice : il vote aussi)
  function vote(s, id, target, now) {
    const g = s.game;
    if (!g || g.phase !== 'vote') throw uerr('Le vote est terminé.');
    if (!player(s, id)) throw uerr('Tu ne joues pas.');
    if (target === id) throw uerr('Tu ne peux pas voter contre toi.');
    if (target === g.oracle || !player(s, target)) throw uerr('Choisis un joueur.');
    g.votes[id] = target;
    advance(s, now);
    return s;
  }
  function unvote(s, id) { const g = s.game; if (g && g.phase === 'vote') delete g.votes[id]; return s; }
  function advance(s, now) {
    const g = s.game;
    if (g.phase === 'vote' && s.players.every(p => g.votes[p.id])) reveal(s, now);
    else if (g.phase === 'roles' && s.players.every(p => g.ready[p.id])) go(s, now);
    return s;
  }

  // dépouillement : le plus de voix est accusé ; égalité en tête = personne n'est démasqué
  function tally(g) {
    const c = {};
    for (const k in g.votes) c[g.votes[k]] = (c[g.votes[k]] || 0) + 1;
    const max = Math.max(0, ...Object.values(c));
    const top = Object.keys(c).filter(k => c[k] === max);
    return { count: c, accused: max && top.length === 1 ? top[0] : null, tie: top.length > 1 };
  }
  function reveal(s, now) {
    const g = s.game;
    if (!g || !['ask', 'debate', 'vote'].includes(g.phase)) throw uerr('Ce n’est pas le moment.');
    const res = { pts: {}, found: !!g.foundBy };
    s.players.forEach(p => { res.pts[p.id] = 0; });
    if (g.foundBy) {
      const t = tally(g);
      res.count = t.count; res.accused = t.accused; res.tie = t.tie;
      res.caught = t.accused === g.complice;
      for (const p of s.players) {
        if (p.id === g.complice) { if (!res.caught) res.pts[p.id] += P.escape + (g.foundBy === p.id ? P.escapeFinder : 0); continue; }
        if (res.caught) res.pts[p.id] += P.team;
        if (g.votes[p.id] === g.complice) res.pts[p.id] += P.flair;
        if (g.foundBy === p.id) res.pts[p.id] += P.finder;
      }
      const cp = player(s, g.complice);
      if (cp) { if (res.caught) cp.caught = (cp.caught || 0) + 1; else cp.escaped = (cp.escaped || 0) + 1; }
      const fp = player(s, g.foundBy); if (fp) fp.found = (fp.found || 0) + 1;
    }
    for (const id in res.pts) { const p = player(s, id); if (p) p.score += res.pts[id]; }
    g.res = res; g.phase = 'reveal'; g.revealAt = now;
    return s;
  }
  function next(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'reveal') return false;
    if (g.i + 1 >= g.total) { g.phase = 'end'; return s; }
    newRound(s, now, rnd);
    return s;
  }
  function toLobby(s) { s.game = null; return s; }

  // la partie doit-elle avancer d'elle-même à cette heure ?
  function due(s, now) {
    const g = s && s.game; if (!g) return false;
    if (g.phase === 'ask') return now >= g.end;
    if (g.phase === 'debate') return now >= g.debEnd;
    if (g.phase === 'vote') return now >= g.voteEnd;
    return false;
  }
  function tick(s, now) {
    const g = s.game; if (!due(s, now)) return false;
    if (g.phase === 'debate') toVote(s, now);
    else reveal(s, now); // temps écoulé sans mot trouvé, ou fin du vote
    return true;
  }
  const role = (g, id) => !g ? null : id === g.oracle ? 'oracle' : id === g.complice ? 'complice' : 'enqueteur';

  const Conf = { DEF, LVL, DURS, NS, P, MINP, MAXP, PREP, VOTE_MS, DEB_MIN, DEB_MAX, REROLLS, newRoom, join, rename: join, removePlayer, setSettings, ranking, player, nameOf, start, reroll, setReady, go, found, toVote, vote, unvote, tally, reveal, next, toLobby, due, tick, role, pool, norm };
  if (typeof module !== 'undefined') module.exports = Conf;
  root.Conf = Conf;
})(typeof window !== 'undefined' ? window : globalThis);
