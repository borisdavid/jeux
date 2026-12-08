/* Ça Buzze ! — règles du quiz (fonctions pures sur l'état de la partie, testées par tests/quiz.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).
   Les heures (now, t0, end…) sont celles du serveur Firebase, communes à tous les appareils. */
(function (root) {
  const P = { max: 1000, min: 500, buzzOk: 1000, buzzKo: 300, est: [1000, 700, 400], exact: 200 };
  const PREP = 3000;      // « Prêts ? » avant l'affichage des réponses
  const BUZZ_MS = 8000;   // temps pour répondre après avoir buzzé
  const AUTO_MS = 9000;   // durée de l'écran de correction en enchaînement automatique
  const MAXP = 30;
  const DEF = { mode: 'classique', n: 15, dur: 20, cats: null, est: true, auto: true };
  const MODES = {
    classique: { nom: 'Classique', desc: 'Tout le monde répond, plus on est rapide, plus on marque.' },
    buzzer: { nom: 'Buzzer', desc: 'Le premier qui buzze répond seul. Une erreur coûte des points et passe la main.' }
  };

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };
  const r10 = x => Math.round(x / 10) * 10;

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
  function rename(s, id, name) { return join(s, id, name); }
  function removePlayer(s, id) {
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    const g = s.game;
    if (g) { delete g.ans[id]; g.out = g.out.filter(x => x !== id); }
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = Object.assign({}, DEF, s.settings);
    for (const k in patch) {
      const v = patch[k];
      if (k === 'mode' && MODES[v]) st.mode = v;
      if (k === 'n' && [5, 10, 15, 20, 30].includes(+v)) st.n = +v;
      if (k === 'dur' && [10, 15, 20, 30].includes(+v)) st.dur = +v;
      if (k === 'est' || k === 'auto') st[k] = !!v;
      if (k === 'cats') st.cats = Array.isArray(v) && v.length ? v.slice(0, 20) : null;
    }
    return s;
  }

  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // tire n questions jamais posées dans cette salle (on recycle quand la réserve est épuisée)
  function draw(s, pool, n, rnd) {
    const used = new Set(s.used);
    let fresh = pool.filter(id => !used.has(id));
    if (fresh.length < n) { const ps = new Set(pool); s.used = s.used.filter(id => !ps.has(id)); fresh = pool.slice(); }
    return shuffle(fresh, rnd).slice(0, n);
  }

  function start(s, bank, now, rnd) {
    rnd = rnd || Math.random;
    if (!s.players.length) throw uerr('Il faut au moins un joueur.');
    const st = Object.assign({}, DEF, s.settings);
    const pool = bank.ids(st.cats);
    if (!pool.length) throw uerr('Aucune question dans ces catégories.');
    const nEst = st.mode === 'classique' && st.est ? Math.round(st.n / 5) : 0;
    const qcm = draw(s, pool, Math.min(st.n - nEst, pool.length), rnd);
    const est = nEst ? draw(s, bank.estIds(), nEst, rnd) : [];
    // estimations réparties dans la partie, jamais en premier
    const list = qcm.map(id => ({ id, o: shuffle([0, 1, 2, 3], rnd) }));
    est.forEach((id, k) => list.splice(Math.min(list.length, Math.round((k + 1) * list.length / (est.length + 1)) + k), 0, { id }));
    s.used = s.used.concat(list.map(x => x.id)).slice(-2000);
    s.players.forEach(p => { p.score = 0; p.ok = 0; });
    s.parties = (s.parties || 0) + 1;
    s.game = Object.assign({ n: s.parties, mode: st.mode, dur: st.dur, auto: st.auto, list, i: 0 }, fresh(now, st.dur));
    return s;
  }
  function fresh(now, dur) {
    return { phase: 'question', t0: now + PREP, end: now + PREP + dur * 1000, ans: {}, buzz: null, out: [], gain: {}, rank: null, nextAt: null };
  }

  const current = (s, bank) => s.game && bank.get(s.game.list[s.game.i].id);
  // index (dans la question d'origine) de la réponse affichée en position k
  const orig = (s, k) => { const o = s.game.list[s.game.i].o; return o ? o[k] : k; };
  const allAnswered = s => s.players.length > 0 && s.players.every(p => s.game.ans[p.id] != null);

  function answer(s, bank, id, c, now) {
    const g = s.game;
    if (!g || g.phase !== 'question') throw uerr('Trop tard !');
    if (!player(s, id)) throw uerr('Tu ne fais pas partie de la partie.');
    if (g.ans[id] != null) return s;
    if (now < g.t0 - 500) throw uerr('Pas encore !');
    if (now > g.end + 1500) throw uerr('Trop tard !');
    const q = current(s, bank);
    if (q.t === 'qcm') {
      if (g.mode === 'buzzer') throw uerr('Buzze d’abord !');
      if (![0, 1, 2, 3].includes(c)) throw uerr('Réponse invalide.');
    } else {
      c = Number(String(c).replace(',', '.').replace(/\s/g, ''));
      if (!isFinite(c)) throw uerr('Entre un nombre.');
    }
    g.ans[id] = { c, t: Math.max(0, Math.min(g.dur * 1000, now - g.t0)) };
    if (allAnswered(s)) reveal(s, bank, now);
    return s;
  }

  function buzz(s, id, now) {
    const g = s.game;
    if (!g || g.phase !== 'question' || g.mode !== 'buzzer') throw uerr('Trop tard !');
    if (!player(s, id)) throw uerr('Tu ne fais pas partie de la partie.');
    if (g.buzz) throw uerr(nameOf(s, g.buzz.id) + ' a été plus rapide !');
    if (g.out.includes(id)) throw uerr('Tu as déjà tenté ta chance.');
    if (now < g.t0 - 300) throw uerr('Pas encore !');
    if (now > g.end + 500) throw uerr('Trop tard !');
    g.buzz = { id, at: now, until: now + BUZZ_MS, rem: Math.max(0, g.end - now) };
    return s;
  }

  function buzzAnswer(s, bank, id, c, now) {
    const g = s.game;
    if (!g || g.phase !== 'question' || !g.buzz || g.buzz.id !== id) throw uerr('Trop tard !');
    judge(s, bank, c, now);
    return s;
  }
  // réponse (ou silence, c = -1) du joueur qui a buzzé
  function judge(s, bank, c, now) {
    const g = s.game, b = g.buzz, id = b.id;
    g.buzz = null;
    if (!player(s, id)) { g.end = now + Math.max(b.rem, 5000); return; }
    g.ans[id] = { c, t: now - b.at };
    if (c === 0) { g.gain[id] = P.buzzOk; reveal(s, bank, now); return; }
    g.gain[id] = -P.buzzKo;
    g.out.push(id);
    g.end = now + Math.max(b.rem, 5000);
    if (s.players.every(p => g.out.includes(p.id))) reveal(s, bank, now);
  }

  function reveal(s, bank, now) {
    const g = s.game, q = current(s, bank);
    if (g.phase !== 'question') return s;
    g.buzz = null;
    if (q.t === 'est') {
      const ids = Object.keys(g.ans).filter(id => player(s, id));
      const d = id => Math.abs(g.ans[id].c - q.n);
      ids.sort((a, b) => d(a) - d(b) || g.ans[a].t - g.ans[b].t);
      g.rank = ids;
      ids.forEach(id => {
        const r = ids.filter(x => d(x) < d(id)).length;
        const pts = (P.est[r] || 0) + (d(id) < 1e-9 ? P.exact : 0);
        if (pts) g.gain[id] = pts;
      });
    } else if (g.mode !== 'buzzer') {
      for (const id in g.ans) if (g.ans[id].c === 0) g.gain[id] = r10(P.max - (P.max - P.min) * g.ans[id].t / (g.dur * 1000));
    }
    for (const id in g.gain) { const p = player(s, id); if (p) { p.score += g.gain[id]; if (g.gain[id] > 0) p.ok = (p.ok || 0) + 1; } }
    g.phase = 'reveal';
    g.nextAt = g.auto ? now + AUTO_MS : null;
    return s;
  }

  function next(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'reveal') return s;
    if (g.i + 1 >= g.list.length) { g.phase = 'end'; g.nextAt = null; return s; }
    g.i++;
    Object.assign(g, fresh(now, g.dur));
    return s;
  }
  function pause(s) { if (s.game) s.game.nextAt = null; return s; }
  function resume(s, now) { if (s.game && s.game.phase === 'reveal') s.game.nextAt = now + 3000; return s; }
  function skip(s, bank, now) { if (s.game && s.game.phase === 'question') reveal(s, bank, now); return s; }
  function toLobby(s) { s.game = null; return s; }

  // à appeler régulièrement : fait avancer la partie quand un délai est écoulé. Renvoie false s'il n'y a rien à faire.
  function due(s, now) {
    const g = s.game;
    if (!g) return false;
    if (g.phase === 'question') {
      if (g.buzz) return now > g.buzz.until + 300;
      return now > g.end + 300 || (g.mode !== 'buzzer' && allAnswered(s));
    }
    return g.phase === 'reveal' && !!g.nextAt && now >= g.nextAt;
  }
  function tick(s, bank, now) {
    if (!due(s, now)) return false;
    const g = s.game;
    if (g.phase === 'question') { if (g.buzz) judge(s, bank, -1, now); else reveal(s, bank, now); }
    else next(s, now);
    return true;
  }

  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score || (b.ok || 0) - (a.ok || 0));

  const Quiz = { P, PREP, BUZZ_MS, AUTO_MS, MODES, DEF, newRoom, join, rename, removePlayer, setSettings, player, nameOf, start, current, orig, answer, buzz, buzzAnswer, reveal, next, pause, resume, skip, toLobby, due, tick, ranking, allAnswered };
  root.Quiz = Quiz;
  if (typeof module !== 'undefined') module.exports = Quiz;
})(typeof window !== 'undefined' ? window : globalThis);
