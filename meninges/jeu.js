/* Méninges — règles du jeu de lettres et de calcul (fonctions pures sur l'état, testées par tests/meninges.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).
   Les heures (now, end…) sont celles du serveur Firebase, communes à tous les appareils.
   Le dictionnaire (mots.txt) est chargé par chaque appareil : Men.dico(texte). */
(function (root) {
  const MAXP = 20;
  const DRAW_MS = 25000;  // temps laissé au tireur avant tirage automatique
  const PREP = 2500;      // les lettres / plaques s'affichent avant le top départ
  const DEF = { seq: 'alt', n: 6, dur: 45, nl: 9 };
  const SEQ = { alt: 'Lettres et calcul en alternance', L: 'Lettres seulement', C: 'Calcul seulement' };
  const P = { exact: 10, close: 7, allMult: 2 };
  const VOY = 'AEIOUY', MINV = { 8: 2, 9: 3, 10: 3 }, MINC = 3;
  // fréquences approximatives du français (tirage avec remise, plafonné par lettre)
  const WV = { A: 9, E: 15, I: 8, O: 6, U: 6, Y: 1 };
  const WC = { B: 2, C: 4, D: 4, F: 2, G: 2, H: 2, J: 1, K: 1, L: 6, M: 3, N: 7, P: 3, Q: 1, R: 7, S: 7, T: 7, V: 2, W: 1, X: 1, Z: 1 };
  const CAP = { E: 3, A: 2, I: 2, O: 2, U: 2, S: 2, N: 2, R: 2, T: 2, L: 2 }; // 1 seul exemplaire des autres
  const BIG = [25, 50, 75, 100];
  const OPS = { '+': (a, b) => a + b, '-': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };
  const cfg = s => Object.assign({}, DEF, s.settings);

  /* ---------- Salle et joueurs ---------- */
  function newRoom(code, hostId, name, now) {
    return { code, v: 1, ts: now || 0, hostId, players: [{ id: hostId, name: clean(name), score: 0 }], settings: Object.assign({}, DEF), game: null, parties: 0 };
  }
  function join(s, id, name) {
    const p = player(s, id), n = clean(name);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris.');
    if (p) { p.name = n; return s; }
    if (s.players.length >= MAXP) throw uerr('La partie est complète (' + MAXP + ' joueurs).');
    s.players.push({ id, name: n, score: 0 });
    return s;
  }
  function removePlayer(s, id) {
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    const g = s.game;
    if (g && g.ans) delete g.ans[id];
    if (g && g.drawer === id && s.players.length) g.drawer = s.players[g.i % s.players.length].id;
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = cfg(s);
    for (const k in patch) {
      const v = patch[k];
      if (k === 'seq' && SEQ[v]) st.seq = v;
      if (k === 'n' && [4, 6, 8, 10, 12].includes(+v)) st.n = +v;
      if (k === 'dur' && [30, 45, 60, 90].includes(+v)) st.dur = +v;
      if (k === 'nl' && [8, 9, 10].includes(+v)) st.nl = +v;
    }
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score);

  /* ---------- Partie ---------- */
  function kindOf(st, i) { return st.seq === 'alt' ? (i % 2 ? 'C' : 'L') : st.seq; }

  function start(s, now) {
    if (!s.players.length) throw uerr('Il faut au moins un joueur.');
    const st = cfg(s);
    s.players.forEach(p => { p.score = 0; p.best = 0; p.exact = 0; });
    s.parties = (s.parties || 0) + 1;
    s.game = { n: s.parties, i: -1, total: st.n, nl: st.nl, dur: st.dur };
    newRound(s, now);
    return s;
  }
  function newRound(s, now) {
    const g = s.game;
    g.i++;
    g.kind = kindOf(cfg(s), g.i);
    g.phase = 'draw';
    g.drawer = s.players[g.i % s.players.length].id;
    g.drawEnd = now + DRAW_MS;
    g.letters = ''; g.plates = null; g.target = null;
    g.ans = {}; g.res = null; g.best = null; g.t0 = null; g.end = null;
  }

  function vowels(w) { return [...w].filter(c => VOY.includes(c)).length; }
  function canPick(g, kind) {
    const n = g.letters.length, left = g.nl - n - 1;
    if (left < 0) return false;
    const v = vowels(g.letters) + (kind === 'V' ? 1 : 0), c = n + 1 - (v);
    return v + left >= MINV[g.nl] && c + left >= MINC;
  }
  function pickFrom(weights, used, rnd) {
    const ok = Object.keys(weights).filter(l => [...used].filter(x => x === l).length < (CAP[l] || 1));
    let tot = ok.reduce((a, l) => a + weights[l], 0), r = rnd() * tot;
    for (const l of ok) { r -= weights[l]; if (r < 0) return l; }
    return ok[ok.length - 1];
  }
  // le tireur choisit voyelle (V) ou consonne (C)
  function pickLetter(s, id, kind, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'draw' || g.kind !== 'L') throw uerr('Ce n’est pas le moment.');
    if (id && id !== g.drawer) throw uerr('Ce n’est pas à toi de tirer.');
    if (!canPick(g, kind)) throw uerr(kind === 'V' ? 'Il faut aussi des consonnes.' : 'Il faut au moins ' + MINV[g.nl] + ' voyelles.');
    g.letters += pickFrom(kind === 'V' ? WV : WC, g.letters, rnd || Math.random);
    if (g.letters.length >= g.nl) go(s, now);
    return s;
  }
  function autoLetters(s, now, rnd) {
    const g = s.game; rnd = rnd || Math.random;
    while (g.letters.length < g.nl) {
      let k = rnd() < 0.42 ? 'V' : 'C';
      if (!canPick(g, k)) k = k === 'V' ? 'C' : 'V';
      g.letters += pickFrom(k === 'V' ? WV : WC, g.letters, rnd);
    }
    go(s, now);
    return s;
  }
  // le tireur choisit combien de grandes plaques (0 à 4)
  function pickPlates(s, id, big, now, rnd) {
    const g = s.game; rnd = rnd || Math.random;
    if (!g || g.phase !== 'draw' || g.kind !== 'C') throw uerr('Ce n’est pas le moment.');
    if (id && id !== g.drawer) throw uerr('Ce n’est pas à toi de tirer.');
    big = Math.max(0, Math.min(4, big | 0));
    const bigs = shuffle(BIG.slice(), rnd).slice(0, big);
    const smalls = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], rnd).slice(0, 6 - big);
    g.plates = bigs.concat(smalls);
    g.target = 101 + Math.floor(rnd() * 899);
    go(s, now);
    return s;
  }
  function go(s, now) {
    const g = s.game;
    g.phase = 'think'; g.t0 = now + PREP; g.end = g.t0 + g.dur * 1000; g.drawEnd = null;
  }
  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------- Réponses ---------- */
  const norm = w => String(w || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').replace(/[^A-Z]/g, '');
  function fits(word, letters) {
    const pool = [...letters];
    for (const c of word) { const k = pool.indexOf(c); if (k < 0) return false; pool.splice(k, 1); }
    return true;
  }
  // rejoue un calcul : steps = [[a, op, b, r], …] à partir des plaques ; renvoie les nombres restants ou lève une erreur
  function replay(plates, steps) {
    const pool = plates.slice();
    for (const st of steps || []) {
      const [a, op, b, r] = st;
      const ia = pool.indexOf(a); if (ia < 0) throw uerr('Nombre ' + a + ' indisponible.');
      pool.splice(ia, 1);
      const ib = pool.indexOf(b); if (ib < 0) throw uerr('Nombre ' + b + ' indisponible.');
      pool.splice(ib, 1);
      const x = OPS[op] ? OPS[op](a, b) : NaN;
      if (!(x > 0) || x !== Math.floor(x)) throw uerr(op === '÷' ? 'La division doit tomber juste.' : 'Seuls les nombres entiers positifs sont permis.');
      if (x !== r) throw uerr('Calcul faux.');
      pool.push(x);
    }
    return pool;
  }
  function answer(s, id, a, now) {
    const g = s.game;
    if (!g || g.phase !== 'think') throw uerr('Le temps est écoulé.');
    if (now < g.t0) throw uerr('Pas encore !');
    if (!player(s, id)) throw uerr('Tu ne fais pas partie de la partie.');
    if (g.kind === 'L') {
      const w = norm(a.w);
      if (!w) throw uerr('Écris un mot.');
      if (!fits(w, g.letters)) throw uerr('Ce mot utilise des lettres qui ne sont pas dans le tirage.');
      g.ans[id] = { w, t: now - g.t0 };
    } else {
      const steps = (a.steps || []).slice(0, 5).map(x => [+x[0], String(x[1]), +x[2], +x[3]]);
      const pool = replay(g.plates, steps), v = +a.v;
      if (!pool.includes(v)) throw uerr('Ce nombre n’est pas dans ton calcul.');
      g.ans[id] = { v, steps, t: now - g.t0 };
    }
    if (s.players.every(p => g.ans[p.id])) reveal(s, null, now);
    return s;
  }
  function cancel(s, id) { const g = s.game; if (g && g.phase === 'think') delete g.ans[id]; return s; }

  /* ---------- Correction ---------- */
  function reveal(s, D, now) {
    const g = s.game;
    if (!g || g.phase !== 'think') return s;
    D = D || DICO;
    g.phase = 'reveal'; g.res = {};
    if (g.kind === 'L') {
      let top = 0;
      for (const id in g.ans) {
        const w = g.ans[id].w, ok = !D || D.has(w) || (s.extra || []).includes(w);
        const pts = ok ? wordPts(g, w) : 0;
        g.res[id] = { ok, pts };
        if (ok) top = Math.max(top, w.length);
      }
      for (const id in g.res) if (g.res[id].ok && g.ans[id].w.length === top) g.res[id].top = true;
      g.best = D ? D.best(g.letters, 8) : null;
    } else {
      let dmin = Infinity;
      for (const id in g.ans) dmin = Math.min(dmin, Math.abs(g.ans[id].v - g.target));
      for (const id in g.ans) {
        const d = Math.abs(g.ans[id].v - g.target);
        g.res[id] = { d, ok: d === 0, pts: d === 0 ? P.exact : d === dmin ? P.close : 0, top: d === dmin };
      }
      g.best = solve(g.plates, g.target);
    }
    for (const id in g.res) {
      const p = player(s, id); if (!p) continue;
      p.score += g.res[id].pts;
      if (g.kind === 'L' && g.res[id].ok) p.best = Math.max(p.best || 0, g.ans[id].w.length);
      if (g.kind === 'C' && g.res[id].ok) p.exact = (p.exact || 0) + 1;
    }
    return s;
  }
  const wordPts = (g, w) => w.length * (w.length === g.nl ? P.allMult : 1);

  /* ---------- Réclamations : un mot refusé par le dictionnaire, soumis au vote des autres ---------- */
  function claim(s, id) {
    const g = s.game, r = g && g.res && g.res[id];
    if (!g || g.phase !== 'reveal' || g.kind !== 'L' || !r) throw uerr('Rien à réclamer.');
    if (r.ok || r.claim) return false;
    r.claim = { yes: [], no: [] };
    if (s.players.length < 2) accept(s, id);
    return s;
  }
  function vote(s, voter, id, yes) {
    const g = s.game, r = g && g.res && g.res[id], c = r && r.claim;
    if (!c || c.done) throw uerr('Le vote est terminé.');
    if (voter === id) throw uerr('Tu ne peux pas voter pour ton propre mot.');
    if (!player(s, voter)) throw uerr('Tu ne fais pas partie de la partie.');
    c.yes = c.yes.filter(x => x !== voter); c.no = c.no.filter(x => x !== voter);
    (yes ? c.yes : c.no).push(voter);
    const others = s.players.length - 1;
    if (c.yes.length > others / 2) accept(s, id);
    else if (c.no.length >= others / 2) c.done = 'no';
    return s;
  }
  function accept(s, id) {
    const g = s.game, r = g.res[id], w = g.ans[id].w;
    if (r.claim) r.claim.done = 'yes';
    r.ok = true; r.pts = wordPts(g, w); r.voted = true;
    const p = player(s, id);
    if (p) { p.score += r.pts; p.best = Math.max(p.best || 0, w.length); }
    // ce mot est désormais accepté dans cette salle
    s.extra = (s.extra || []).concat(w).slice(-300);
    let top = 0;
    for (const k in g.res) if (g.res[k].ok) top = Math.max(top, g.ans[k].w.length);
    for (const k in g.res) g.res[k].top = g.res[k].ok && g.ans[k].w.length === top;
  }

  function next(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'reveal') return false;
    if (g.i + 1 >= g.total) { g.phase = 'end'; return s; }
    newRound(s, now);
    return s;
  }
  function skip(s, D, now) {
    const g = s.game; if (!g) return s;
    if (g.phase === 'draw') { if (g.kind === 'L') autoLetters(s, now); else pickPlates(s, null, 1 + (Math.random() * 2 | 0), now); }
    else if (g.phase === 'think') reveal(s, D, now);
    return s;
  }
  function toLobby(s) { s.game = null; return s; }

  // la partie doit-elle avancer d'elle-même à cette heure ?
  function due(s, now) {
    const g = s && s.game; if (!g) return false;
    if (g.phase === 'draw') return now >= g.drawEnd;
    if (g.phase === 'think') return now >= g.end;
    return false;
  }
  function tick(s, D, now) {
    const g = s.game; if (!due(s, now)) return false;
    if (g.phase === 'draw') skip(s, D, now);
    else reveal(s, D, now);
    return true;
  }

  /* ---------- Dictionnaire ---------- */
  function dico(text) {
    const words = String(text).split('\n').filter(Boolean).map(w => w.toUpperCase());
    const set = new Set(words);
    return {
      size: words.length,
      has: w => set.has(norm(w)),
      // les mots les plus longs faisables avec ce tirage (k au plus)
      best(letters, k) {
        const cnt = new Array(26).fill(0);
        for (const c of letters) cnt[c.charCodeAt(0) - 65]++;
        let top = 0, out = [];
        const tmp = new Array(26);
        for (const w of words) {
          if (w.length < top || w.length > letters.length) continue;
          for (let i = 0; i < 26; i++) tmp[i] = cnt[i];
          let ok = true;
          for (let i = 0; i < w.length; i++) { const c = w.charCodeAt(i) - 65; if (--tmp[c] < 0) { ok = false; break; } }
          if (!ok) continue;
          if (w.length > top) { top = w.length; out = []; }
          out.push(w);
        }
        return { len: top, words: out.slice(0, k || 8), count: out.length };
      }
    };
  }

  /* ---------- Solveur de calcul ---------- */
  let DICO = null;
  const setDico = D => { DICO = D; };
  const memo = {};
  // renvoie { v, d, steps } : le compte exact le plus court, sinon le plus proche
  function solve(plates, target) {
    const key = plates.slice().sort((a, b) => a - b).join(',') + '>' + target;
    if (memo[key]) return memo[key];
    let best = { v: plates[0], d: Math.abs(plates[0] - target), steps: [] };
    for (const p of plates) { const d = Math.abs(p - target); if (d < best.d) best = { v: p, d, steps: [] }; }
    const steps = [];
    let found = best.d === 0;
    function rec(nums) {
      if (found && steps.length + 1 >= best.steps.length) return;
      const n = nums.length;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const a = nums[i], b = nums[j];
        if (a < b || (a === b && i > j)) continue;
        const rest = []; for (let k = 0; k < n; k++) if (k !== i && k !== j) rest.push(nums[k]);
        for (const op of ['+', '×', '-', '÷']) {
          if (op === '×' && b === 1) continue;
          if (op === '-' && (a === b || a - b === b)) continue;
          if (op === '÷' && (b === 1 || a % b || a / b === b)) continue;
          const r = OPS[op](a, b);
          steps.push([a, op, b, r]);
          const d = Math.abs(r - target);
          if (d < best.d || (d === best.d && steps.length < best.steps.length)) {
            best = { v: r, d, steps: steps.slice() };
            if (d === 0) found = true;
          }
          if (rest.length) { rest.push(r); rec(rest); rest.pop(); }
          steps.pop();
        }
      }
    }
    rec(plates.slice());
    return (memo[key] = best);
  }

  const Men = { DEF, SEQ, P, MAXP, PREP, DRAW_MS, MINV, MINC, VOY, newRoom, join, rename: join, removePlayer, setSettings, ranking, player, nameOf, start, canPick, pickLetter, autoLetters, pickPlates, answer, cancel, reveal, claim, vote, next, skip, toLobby, due, tick, dico, setDico, solve, replay, fits, norm, vowels };
  if (typeof module !== 'undefined') module.exports = Men;
  root.Men = Men;
})(typeof window !== 'undefined' ? window : globalThis);
