/* Ça Buzze ! — règles du quiz (fonctions pures sur l'état de la partie, testées par tests/quiz.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).
   Les heures (now, t0, end…) sont celles du serveur Firebase, communes à tous les appareils. */
(function (root) {
  const P = { max: 1000, min: 500, buzzOk: 1000, buzzKo: 300, est: [1000, 700, 400], exact: 200 };
  const PREP = 3000;      // « Prêts ? » avant l'affichage des réponses
  const BUZZ_MS = 8000;   // temps pour répondre après avoir buzzé
  const AUTO_MS = 9000;   // durée de l'écran de correction en enchaînement automatique
  const MAXP = 30;
  const DEF = { mode: 'classique', n: 15, dur: 20, cats: null, est: true, auto: true, niv: 4 };
  const NIV = ['Tous niveaux mélangés', 'Facile', 'Moyen', 'Difficile', 'De plus en plus dur'];
  const MODES = {
    classique: { nom: 'Classique', desc: 'Tout le monde répond, plus on est rapide, plus on marque.' },
    libre: { nom: 'Réponse libre', desc: 'Aucune proposition : on tape sa réponse. Correction automatique tolérante aux fautes, l’hôte peut valider à la main.' },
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
      if (k === 'dur' && [0, 10, 15, 20, 30].includes(+v)) st.dur = +v; // 0 = sans chrono
      if (k === 'est' || k === 'auto') st[k] = !!v;
      if (k === 'niv' && [0, 1, 2, 3, 4].includes(+v)) st.niv = +v;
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
    const libre = st.mode === 'libre';
    const nEst = st.mode !== 'buzzer' && st.est ? Math.round(st.n / 5) : 0, nq = st.n - nEst;
    let qcm;
    if (st.niv === 4) {
      // progressif : un tiers de faciles, un tiers de moyennes, puis les difficiles
      const k1 = Math.round(nq / 3), k2 = Math.round(2 * nq / 3);
      qcm = [1, 2, 3].flatMap((l, j) => draw(s, bank.ids(st.cats, l, libre), [k1, k2 - k1, nq - k2][j], rnd));
    } else {
      const pool = bank.ids(st.cats, st.niv, libre);
      qcm = draw(s, pool, Math.min(nq, pool.length), rnd);
    }
    if (!qcm.length) throw uerr('Aucune question dans ces catégories.');
    const est = nEst ? draw(s, bank.estIds(), nEst, rnd) : [];
    // estimations réparties dans la partie, jamais en premier
    const list = qcm.map(id => ({ id, o: shuffle([0, 1, 2, 3], rnd) }));
    est.forEach((id, k) => list.splice(Math.min(list.length, Math.round((k + 1) * list.length / (est.length + 1)) + k), 0, { id }));
    s.used = s.used.concat(list.map(x => x.id)).slice(-2000);
    s.players.forEach(p => { p.score = 0; p.ok = 0; });
    s.parties = (s.parties || 0) + 1;
    s.game = Object.assign({ n: s.parties, mode: st.mode, niv: st.niv, dur: st.dur, auto: st.auto, list, i: 0 }, fresh(now, st.dur));
    return s;
  }
  // sans chrono (dur = 0) : end = 0, on attend toutes les réponses ou que l'hôte passe
  function fresh(now, dur) {
    return { phase: 'question', t0: now + PREP, end: dur ? now + PREP + dur * 1000 : 0, ans: {}, buzz: null, out: [], gain: {}, rank: null, nextAt: null };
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
    if (g.end && now > g.end + 1500) throw uerr('Trop tard !');
    const q = current(s, bank);
    let ok;
    if (q.t === 'qcm' && g.mode === 'libre') {
      c = String(c || '').trim().slice(0, 60);
      if (!c) throw uerr('Écris une réponse.');
      ok = matches(q.a[0], c);
    } else if (q.t === 'qcm') {
      if (g.mode === 'buzzer') throw uerr('Buzze d’abord !');
      if (![0, 1, 2, 3].includes(c)) throw uerr('Réponse invalide.');
    } else {
      c = Number(String(c).replace(',', '.').replace(/\s/g, ''));
      if (!isFinite(c)) throw uerr('Entre un nombre.');
    }
    g.ans[id] = { c, t: Math.max(0, Math.min(span(g), now - g.t0)) };
    if (ok != null) g.ans[id].ok = ok;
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
    if (g.end && now > g.end + 500) throw uerr('Trop tard !');
    g.buzz = { id, at: now, until: now + BUZZ_MS, rem: g.end ? Math.max(0, g.end - now) : 0 };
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
    if (!player(s, id)) { if (g.end) g.end = now + Math.max(b.rem, 5000); return; }
    g.ans[id] = { c, t: now - b.at };
    if (c === 0) { g.gain[id] = P.buzzOk; reveal(s, bank, now); return; }
    g.gain[id] = -P.buzzKo;
    g.out.push(id);
    if (g.end) g.end = now + Math.max(b.rem, 5000);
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
      for (const id in g.ans) if (g.mode === 'libre' ? g.ans[id].ok : g.ans[id].c === 0) g.gain[id] = speedPts(g, g.ans[id].t);
    }
    for (const id in g.gain) { const p = player(s, id); if (p) { p.score += g.gain[id]; if (g.gain[id] > 0) p.ok = (p.ok || 0) + 1; } }
    g.phase = 'reveal';
    g.nextAt = g.auto ? now + AUTO_MS : null;
    return s;
  }

  // sans chrono, la rapidité compte quand même : 1000 points tout de suite, 500 au bout de 30 s
  const span = g => (g.dur || 30) * 1000;
  const speedPts = (g, t) => r10(P.max - (P.max - P.min) * Math.min(t, span(g)) / span(g));

  // réponse libre : l'hôte corrige à la main une réponse mal jugée (pendant la correction)
  function setOk(s, id, ok) {
    const g = s.game, a = g && g.ans[id], p = player(s, id);
    if (!g || g.phase !== 'reveal' || g.mode !== 'libre' || !a || !p || typeof a.c !== 'string' || !!a.ok === !!ok) return s;
    a.ok = !!ok; a.fix = true;
    if (ok) { const pts = speedPts(g, a.t); g.gain[id] = pts; p.score += pts; p.ok = (p.ok || 0) + 1; }
    else { p.score -= g.gain[id] || 0; delete g.gain[id]; p.ok = Math.max(0, (p.ok || 0) - 1); }
    return s;
  }

  // compare une réponse tapée à la bonne réponse, en pardonnant accents, articles, majuscules et petites fautes
  const ART = /^(le|la|les|l|un|une|des|du|de|d|au|aux|en|a|the|environ|vers)\s+/;
  function norm(x) {
    let t = String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae')
      .replace(/\(.*?\)/g, ' ').replace(/[’'`´\-.,;:!?«»"/]/g, ' ').replace(/\s+/g, ' ').trim();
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
  const close = (a, b) => a === b || (a.length > 4 && lev(a, b) <= (a.length <= 6 ? 1 : a.length <= 12 ? 2 : 3));
  function matches(answer, typed) {
    const a = norm(answer), t = norm(typed);
    if (!t) return false;
    const na = a.replace(/\s/g, ''), nt = t.replace(/\s/g, '').replace(',', '.');
    if (/^[\d.]+$/.test(na.replace(',', '.'))) return parseFloat(na.replace(',', '.')) === parseFloat(nt); // nombres : valeur exacte
    if (close(a, t) || close(na, nt)) return true;
    // noms propres : le dernier mot suffit (« Vinci », « Westphalie », « Wright »)
    const w = a.split(' ');
    if (w.length > 1) { const last = w[w.length - 1]; if (last.length >= 4 && !/^\d/.test(last) && close(last, t)) return true; }
    return false;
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
      return (!!g.end && now > g.end + 300) || (g.mode !== 'buzzer' && allAnswered(s));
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

  const Quiz = { P, NIV, matches, setOk, PREP, BUZZ_MS, AUTO_MS, MODES, DEF, newRoom, join, rename, removePlayer, setSettings, player, nameOf, start, current, orig, answer, buzz, buzzAnswer, reveal, next, pause, resume, skip, toLobby, due, tick, ranking, allAnswered };
  root.Quiz = Quiz;
  if (typeof module !== 'undefined') module.exports = Quiz;
})(typeof window !== 'undefined' ? window : globalThis);
