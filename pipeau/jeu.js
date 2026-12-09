/* C’est du Pipeau ! — règles du jeu (fonctions pures sur l'état, testées par tests/pipeau.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).
   Les heures (now, debEnd…) sont celles du serveur Firebase, communes à tous les appareils.

   Une manche : une question perso à réponse chiffrée (« Combien de fois… ? »). Tout le monde répond sincèrement,
   sauf le Pipeau (tiré au sort, caché) qui donne en secret sa vraie réponse puis en invente une autre, bien loin.
   Les réponses s'affichent sur une échelle ; chacun justifie la sienne à voix haute, on débat, puis vote secret. */
(function (root) {
  const MINP = 3, MAXP = 16;
  const VOTE_MS = 60000;      // temps pour voter
  const TIMID = 0.25;         // un mensonge à moins de 25 % de l'échelle de la vérité est « trop timide »
  const DEF = { deb: 120, lvl: 'mix', n: 0, liars: 1 };
  const LVL = { tout: 'Tout public', perso: 'Entre potes', mix: 'Un peu des deux' };
  const DEBS = [60, 120, 180, 300];
  const NS = [0, 5, 8, 10, 15];
  const LIARS2 = 6;           // 2 Pipeaux possibles à partir de 6 joueurs
  // points
  const P = { flair: 2, solo: 1, fooled: 1, extreme: 2 };

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };
  const cfg = s => Object.assign({}, DEF, s.settings);
  const norm = w => String(w || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

  /* ---------- Questions ---------- */
  // "Texte|min|max|unité|pas" → { q, min, max, u, step }
  function niceStep(r) {
    const raw = r / 200; if (raw <= 1) return 1;
    const m = Math.pow(10, Math.floor(Math.log10(raw)));
    return [1, 2, 5, 10].map(k => k * m).find(x => x >= raw);
  }
  function parseQ(line) {
    const [q, a, b, u, st] = line.split('|').map(x => (x || '').trim());
    const min = +a, max = +b;
    return { q, min, max, u: u || '', step: +st || niceStep(max - min) };
  }
  function pool(lvl) {
    const Q = root.PIPEAU_QUESTIONS || {};
    const lv = lvl === 'mix' ? ['tout', 'perso'] : [lvl];
    return lv.flatMap(l => (Q[l] || []).map(line => Object.assign(parseQ(line), { l })));
  }
  function pickQuestion(s, lvl, avoid, rnd) {
    const all = pool(lvl);
    if (!all.length) throw uerr('Aucune question disponible.');
    const used = new Set(s.used || []);
    let free = all.filter(x => !used.has(norm(x.q)) && x.q !== avoid);
    if (!free.length) { // toutes posées : on recommence la liste
      s.used = (s.used || []).filter(k => !all.some(x => norm(x.q) === k));
      free = all.filter(x => x.q !== avoid);
    }
    const x = free[Math.floor(rnd() * free.length)];
    s.used = (s.used || []).concat(norm(x.q)).slice(-1500);
    return x;
  }
  // valeur « hors échelle » (au-delà du max) : max + pas
  const over = q => q.max + q.step;
  function valid(q, v) {
    v = +v;
    if (!isFinite(v)) return false;
    return v === over(q) || v >= q.min && v <= q.max && v === Math.round(v);
  }
  const fmt = (q, v) => v == null ? '–' : v === over(q) ? 'Plus de ' + num(q.max) + unit(q) : num(v) + unit(q);
  const num = v => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ').replace('.', ',');
  const unit = q => !q.u ? '' : q.u[0] === '/' ? q.u : ' ' + q.u;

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
    if (g.phase !== 'reveal' && g.liars.includes(id)) { g.i--; newRound(s, now || 0, rnd); g.restarted = true; return s; }
    delete g.ans[id]; delete g.votes[id];
    for (const k in g.votes) if (g.votes[k] === id) delete g.votes[k];
    advance(s, now || 0);
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = cfg(s);
    for (const k in patch) {
      const v = patch[k];
      if (k === 'lvl' && LVL[v]) st.lvl = v;
      if (k === 'deb' && DEBS.includes(+v)) st.deb = +v;
      if (k === 'n' && NS.includes(+v)) st.n = +v;
      if (k === 'liars' && [1, 2].includes(+v)) st.liars = +v;
    }
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score);
  const nLiars = (s, st) => st.liars === 2 && s.players.length >= LIARS2 ? 2 : 1;

  /* ---------- Partie ---------- */
  function start(s, now, rnd) {
    if (s.players.length < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs.');
    const st = cfg(s);
    s.players.forEach(p => { p.score = 0; p.lied = 0; p.caught = 0; p.escaped = 0; p.flair = 0; });
    s.parties = (s.parties || 0) + 1;
    s.game = { n: s.parties, i: -1, total: st.n || s.players.length, deb: st.deb, lvl: st.lvl, nl: st.liars };
    newRound(s, now, rnd);
    return s;
  }
  // le Pipeau est tiré parmi ceux qui l'ont été le moins souvent
  function drawLiars(s, k, rnd) {
    const out = [];
    for (let j = 0; j < k; j++) {
      const c = s.players.filter(p => !out.includes(p.id));
      const lo = Math.min(...c.map(p => p.lied || 0));
      const pick = c.filter(p => (p.lied || 0) === lo);
      out.push(pick[Math.floor(rnd() * pick.length)].id);
    }
    return out;
  }
  function newRound(s, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game;
    g.i++;
    g.phase = 'answer';
    g.liars = drawLiars(s, nLiars(s, { liars: g.nl }), rnd);
    g.liars.forEach(id => { const p = player(s, id); p.lied = (p.lied || 0) + 1; });
    g.q = pickQuestion(s, g.lvl, g.q && g.q.q, rnd);
    g.ans = {}; g.truth = {}; g.votes = {}; g.res = null;
    g.debEnd = null; g.voteEnd = null; g.restarted = false; g.void = false;
  }
  // l'hôte n'aime pas la question : une autre (avant que quiconque ait répondu)
  function skipQuestion(s, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'answer') throw uerr('Trop tard pour changer de question.');
    g.q = pickQuestion(s, g.lvl, g.q.q, rnd || Math.random);
    g.ans = {}; g.truth = {};
    return s;
  }
  // réponse affichée sur l'échelle ; le Pipeau donne aussi sa vraie réponse (secrète)
  function answer(s, id, v, truth, now) {
    const g = s.game;
    if (!g || g.phase !== 'answer') throw uerr('Les réponses sont fermées.');
    if (!player(s, id)) throw uerr('Tu ne joues pas.');
    if (v == null || v === '' || !valid(g.q, v)) throw uerr('Réponse hors de l’échelle.');
    if (g.liars.includes(id)) {
      if (truth == null || truth === '' || !valid(g.q, truth)) throw uerr('Indique d’abord ta vraie réponse.');
      g.truth[id] = +truth;
    }
    g.ans[id] = +v;
    advance(s, now);
    return s;
  }
  function unanswer(s, id) { const g = s.game; if (g && g.phase === 'answer') { delete g.ans[id]; delete g.truth[id]; } return s; }
  // affichage des réponses : début du débat
  function showBoard(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'answer') throw uerr('Ce n’est pas le moment.');
    if (!g.liars.some(id => g.ans[id] != null)) { // aucun Pipeau n'a répondu : manche annulée
      g.void = true; return reveal(s, now);
    }
    g.phase = 'debate'; g.debEnd = now + g.deb * 1000;
    return s;
  }
  function toVote(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'debate') throw uerr('Ce n’est pas le moment.');
    g.phase = 'vote'; g.voteEnd = now + VOTE_MS;
    return s;
  }
  function vote(s, id, target, now) {
    const g = s.game;
    if (!g || g.phase !== 'vote') throw uerr('Le vote est terminé.');
    if (!player(s, id)) throw uerr('Tu ne joues pas.');
    if (target === id) throw uerr('Tu ne peux pas voter contre toi.');
    if (!player(s, target) || g.ans[target] == null) throw uerr('Choisis un joueur qui a répondu.');
    g.votes[id] = target;
    advance(s, now);
    return s;
  }
  function unvote(s, id) { const g = s.game; if (g && g.phase === 'vote') delete g.votes[id]; return s; }
  function advance(s, now) {
    const g = s.game;
    if (g.phase === 'answer' && s.players.every(p => g.ans[p.id] != null)) showBoard(s, now);
    else if (g.phase === 'vote' && s.players.every(p => g.votes[p.id])) reveal(s, now);
    return s;
  }

  // les réponses triées (pour l'échelle et le calcul « réponse extrême »)
  function board(s) {
    const g = s.game;
    return s.players.filter(p => g.ans[p.id] != null).map(p => ({ id: p.id, v: g.ans[p.id] })).sort((a, b) => a.v - b.v);
  }
  function reveal(s, now) {
    const g = s.game;
    if (!g || !['answer', 'debate', 'vote'].includes(g.phase)) throw uerr('Ce n’est pas le moment.');
    const res = { pts: {}, count: {}, liars: {} };
    s.players.forEach(p => { res.pts[p.id] = 0; });
    for (const k in g.votes) res.count[g.votes[k]] = (res.count[g.votes[k]] || 0) + 1;
    if (!g.void) {
      const b = board(s), vals = b.map(x => x.v), lo = Math.min(...vals), hi = Math.max(...vals);
      const honest = s.players.filter(p => !g.liars.includes(p.id));
      // Sincères : +2 s'ils désignent un Pipeau, +1 s'ils sont les seuls à l'avoir trouvé
      for (const p of honest) {
        const t = g.votes[p.id];
        if (!t || !g.liars.includes(t)) continue;
        res.pts[p.id] += P.flair; const pl = player(s, p.id); pl.flair = (pl.flair || 0) + 1;
        const finders = honest.filter(x => g.votes[x.id] === t).length;
        if (finders === 1 && honest.length > 2) res.pts[p.id] += P.solo;
      }
      // Pipeau : +1 par Sincère berné (qui a voté pour un autre), +2 si sa réponse est la plus basse ou la plus haute ; rien s'il a menti trop timidement
      for (const id of g.liars) {
        const v = g.ans[id], t = g.truth[id];
        const L = res.liars[id] = { v, t, answered: v != null };
        const pl = player(s, id);
        if (v == null) continue;
        L.timid = Math.abs(v - t) < TIMID * (g.q.max - g.q.min);
        L.extreme = vals.length > 2 && (v === lo || v === hi) && lo !== hi;
        L.fooled = honest.filter(p => g.votes[p.id] && g.votes[p.id] !== id).length;
        L.caught = (res.count[id] || 0) > 0 && (res.count[id] || 0) >= Math.max(...Object.values(res.count));
        if (pl) { if (L.caught) pl.caught = (pl.caught || 0) + 1; else pl.escaped = (pl.escaped || 0) + 1; }
        if (!L.timid) res.pts[id] += L.fooled * P.fooled + (L.extreme ? P.extreme : 0);
      }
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
    if (g.phase === 'debate') return now >= g.debEnd;
    if (g.phase === 'vote') return now >= g.voteEnd;
    return false;
  }
  function tick(s, now) {
    const g = s.game; if (!due(s, now)) return false;
    if (g.phase === 'debate') toVote(s, now); else reveal(s, now);
    return true;
  }
  const isLiar = (g, id) => !!g && g.liars.includes(id);

  const Pip = { DEF, LVL, DEBS, NS, P, MINP, MAXP, VOTE_MS, TIMID, LIARS2, newRoom, join, rename: join, removePlayer, setSettings, ranking, player, nameOf, start, skipQuestion, answer, unanswer, showBoard, toVote, vote, unvote, board, reveal, next, toLobby, due, tick, isLiar, pool, parseQ, valid, over, fmt, num, unit, norm, niceStep };
  if (typeof module !== 'undefined') module.exports = Pip;
  root.Pip = Pip;
})(typeof window !== 'undefined' ? window : globalThis);
