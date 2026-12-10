/* Tac au Bac ! — règles du petit bac éclair (fonctions pures sur l'état, testées par tests/bac.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).
   Les heures (now, start, end…) sont celles du serveur Firebase, communes à tous les appareils.

   Une manche : une lettre tirée au sort, quelques catégories, un chrono. Chacun remplit sa grille sur son téléphone ;
   le premier qui a tout rempli peut crier « Stop ! » : il reste 10 secondes aux autres. Puis on corrige ensemble :
   chacun peut refuser les réponses douteuses des autres (refusée si la majorité des autres joueurs la refuse).
   Points : réponse juste et unique 10, partagée avec quelqu'un 5, seule réponse juste de la catégorie 15. */
(function (root) {
  const MINP = 2, MAXP = 16;
  const COUNT_MS = 3500;   // compte à rebours avant d'écrire
  const STOP_MS = 10000;   // temps laissé aux autres après « Stop ! »
  const GRACE = 2500;      // délai pour que les dernières réponses arrivent après la fin du chrono
  const DEF = { t: 90, k: 6, n: 5, cats: 'mix', hard: false, alone: true };
  const TIMES = [60, 90, 120, 180];
  const KS = [4, 5, 6, 8, 10];
  const NS = [3, 5, 8, 10];
  const CATS = { mix: 'Classiques + originales', classique: 'Classiques', fun: 'Originales', geek: 'Geek (Pokémon, mangas…)', tout: 'Tout mélangé' };
  const P = { unique: 10, shared: 5, alone: 15 };
  const EASY = 'ABCDEFGHIJLMNOPRSTUV', HARD = 'KQWXYZ';
  const MAXLEN = 40;

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };
  const cfg = s => Object.assign({}, DEF, s.settings);

  /* ---------- Mots ---------- */
  const plain = w => String(w || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');
  const ART = /^(le|la|les|l|un|une|des|du|de|d|the)\s*['’ ]\s*/;
  // sans article devant : « la Seine » → « seine », « l’Oréal » → « oreal »
  const bare = w => { const p = plain(w).trim(); const b = p.replace(ART, ''); return /[a-z]/.test(b) ? b : p; };
  // clé de comparaison : sans accents, articles, espaces ni ponctuation, au singulier
  function key(w) {
    let k = bare(w).replace(/[^a-z0-9]/g, '');
    if (k.length > 3) k = k.replace(/(s|x)$/, '');
    return k;
  }
  const tidy = w => String(w || '').replace(/\s+/g, ' ').trim().slice(0, MAXLEN);
  // la réponse commence-t-elle par la lettre (article accepté devant) ?
  function fits(letter, w) {
    const l = plain(letter);
    const p = plain(w).trim().replace(/^[^a-z0-9]+/, '');
    if (p.replace(/[^a-z0-9]/g, '').length < 2) return false;
    return p[0] === l || bare(w)[0] === l;
  }

  /* ---------- Salle et joueurs ---------- */
  function newRoom(code, hostId, name, now) {
    return { code, v: 1, ts: now || 0, hostId, players: [{ id: hostId, name: clean(name), score: 0 }], settings: Object.assign({}, DEF), game: null, parties: 0, used: [] };
  }
  function join(s, id, name) {
    const p = player(s, id), n = clean(name);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris.');
    if (p) { p.name = n; return s; }
    if (s.players.length >= MAXP) throw uerr('La partie est complète (' + MAXP + ' joueurs).');
    s.players.push({ id, name: n, score: 0, found: 0 });
    return s;
  }
  function removePlayer(s, id, now) {
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    const g = s.game;
    if (!g || g.phase === 'end') return s;
    if (s.players.length < MINP) { s.game = null; return s; }
    if (g.phase === 'write' || g.phase === 'check') {
      delete g.ans[id]; delete g.ok[id];
      for (const ci in g.links || {}) g.links[ci] = g.links[ci].filter(l => !l.split('|').includes(id));
      for (const k in g.rej) {
        if (k.endsWith('|' + id)) delete g.rej[k];
        else { g.rej[k] = g.rej[k].filter(v => v !== id); if (!g.rej[k].length) delete g.rej[k]; }
      }
      advance(s, now || 0);
    }
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = cfg(s);
    for (const k in patch) {
      const v = patch[k];
      if (k === 't' && TIMES.includes(+v)) st.t = +v;
      if (k === 'k' && KS.includes(+v)) st.k = +v;
      if (k === 'n' && NS.includes(+v)) st.n = +v;
      if (k === 'cats' && CATS[v]) st.cats = v;
      if (k === 'hard') st.hard = v === true || v === 'true' || v === '1';
      if (k === 'alone') st.alone = v === true || v === 'true' || v === '1';
    }
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score);

  /* ---------- Tirages ---------- */
  function pool(mode) {
    const C = root.BAC_CATS || {};
    const of = m => (C[m] || []).slice();
    if (mode === 'mix') return of('classique').concat(of('fun'));
    if (mode === 'tout') return of('classique').concat(of('fun'), of('geek'));
    return of(mode);
  }
  const group = c => ((root.BAC_CATS || {}).groups || {})[c] || c;
  function pickCats(s, mode, k, rnd) {
    const all = pool(mode);
    if (all.length < k) throw uerr('Pas assez de catégories.');
    let used = new Set(s.used || []);
    let free = all.filter(c => !used.has(c));
    if (free.length < k * 2) { s.used = (s.used || []).filter(c => !all.includes(c)); free = all.slice(); }
    const out = [], per = {}, cap = Math.max(1, Math.ceil(k / 3)); // au plus k/3 catégories d'un même groupe (ex. Pokémon)
    const take = list => {
      const ok = list.filter(c => !out.includes(c) && (per[group(c)] || 0) < cap);
      if (!ok.length) return false;
      const c = ok[Math.floor(rnd() * ok.length)];
      out.push(c); per[group(c)] = (per[group(c)] || 0) + 1;
      return true;
    };
    // en mode mélangé : au moins une classique sur deux
    if (mode === 'mix' || mode === 'tout') {
      const cl = free.filter(c => (root.BAC_CATS.classique || []).includes(c));
      for (let i = 0; i < Math.ceil(k / 2) && take(cl); i++);
    }
    while (out.length < k && take(free));
    while (out.length < k) out.push(free.filter(c => !out.includes(c))[0]); // filet de sécurité
    s.used = (s.used || []).concat(out).slice(-400);
    // ordre mélangé
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  function pickLetter(g, rnd) {
    const all = (EASY + (g.hard ? HARD : '')).split('');
    let free = all.filter(l => !(g.letters || []).includes(l));
    if (!free.length) { g.letters = []; free = all; }
    const l = free[Math.floor(rnd() * free.length)];
    g.letters = (g.letters || []).concat(l);
    return l;
  }

  /* ---------- Partie ---------- */
  function start(s, now, rnd) {
    if (s.players.length < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs.');
    const st = cfg(s);
    s.players.forEach(p => { p.score = 0; p.found = 0; p.stops = 0; });
    s.parties = (s.parties || 0) + 1;
    s.game = { n: s.parties, i: -1, total: st.n, t: st.t, k: st.k, cats: null, mode: st.cats, hard: st.hard, alone: st.alone !== false, letters: [] };
    newRound(s, now, rnd);
    return s;
  }
  function newRound(s, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game;
    g.i++;
    g.phase = 'write';
    g.letter = pickLetter(g, rnd);
    g.list = pickCats(s, g.mode, g.k, rnd);
    g.start = now + COUNT_MS; g.end = g.start + g.t * 1000;
    g.ans = {}; g.rej = {}; g.links = {}; g.ok = {}; g.res = null; g.stopBy = null;
  }
  // l'hôte relance la manche : autre lettre, autres catégories
  function reroll(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'write') throw uerr('Trop tard pour relancer la manche.');
    g.i--; newRound(s, now, rnd);
    return s;
  }
  // la grille d'un joueur (envoyée en entier à chaque enregistrement)
  function write(s, id, arr, now) {
    const g = s.game;
    if (!g || g.phase !== 'write' || now > g.end + GRACE) throw uerr('Le temps est écoulé.');
    if (!player(s, id)) throw uerr('Tu ne joues pas.');
    if (now < g.start - 1000) throw uerr('Attends la fin du compte à rebours.');
    const a = g.list.map((_, i) => tidy(arr && arr[i]));
    if (a.some(Boolean)) g.ans[id] = a; else delete g.ans[id];
    return s;
  }
  const filled = (g, id) => g.list.filter((_, i) => g.ans[id] && g.ans[id][i]).length;
  // « Stop ! » : il faut avoir tout rempli ; les autres ont encore 10 secondes
  function stop(s, id, arr, now) {
    write(s, id, arr, now);
    const g = s.game;
    if (filled(g, id) < g.list.length) throw uerr('Remplis toutes les cases avant de crier « Stop ! ».');
    if (g.stopBy) return s;
    g.stopBy = id;
    const p = player(s, id); p.stops = (p.stops || 0) + 1;
    g.end = Math.min(g.end, now + STOP_MS);
    return s;
  }
  // passage à la correction
  function toCheck(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'write') throw uerr('Ce n’est pas le moment.');
    g.phase = 'check'; g.end = Math.min(g.end, now);
    // personne n'a rien écrit : on compte directement
    if (!Object.keys(g.ans).length) return reveal(s, now);
    return s;
  }
  // refus d'une réponse (vote, chacun pour les autres)
  function reject(s, voter, ci, target, on) {
    const g = s.game;
    if (!g || g.phase !== 'check') throw uerr('La correction est terminée.');
    if (!player(s, voter)) throw uerr('Tu ne joues pas.');
    if (voter === target) throw uerr('Tu ne peux pas refuser ta propre réponse.');
    if (!g.ans[target] || !g.ans[target][ci]) throw uerr('Il n’y a rien à refuser.');
    const k = ci + '|' + target, cur = g.rej[k] || [];
    const next = on ? (cur.includes(voter) ? cur : cur.concat(voter)) : cur.filter(v => v !== voter);
    if (next.length) g.rej[k] = next; else delete g.rej[k];
    delete g.ok[voter]; // il revoit sa copie
    return s;
  }
  function done(s, id, on, now) {
    const g = s.game;
    if (!g || g.phase !== 'check') throw uerr('La correction est terminée.');
    if (on) g.ok[id] = 1; else delete g.ok[id];
    advance(s, now);
    return s;
  }
  function advance(s, now) {
    const g = s.game;
    if (g.phase === 'check' && s.players.every(p => g.ok[p.id])) reveal(s, now);
    return s;
  }
  // doublon indiqué à la main (faute d'orthographe…) : chacun peut lier ou délier deux réponses d'une catégorie
  function link(s, voter, ci, a, b, on) {
    const g = s.game;
    if (!g || g.phase !== 'check') throw uerr('La correction est terminée.');
    if (!player(s, voter)) throw uerr('Tu ne joues pas.');
    if (a === b || !(g.ans[a] && g.ans[a][ci]) || !(g.ans[b] && g.ans[b][ci])) throw uerr('Choisis deux réponses de la même catégorie.');
    const k = [a, b].sort().join('|'), cur = (g.links = g.links || {})[ci] || [];
    const next = on ? (cur.includes(k) ? cur : cur.concat(k)) : cur.filter(x => x !== k);
    if (next.length) g.links[ci] = next; else delete g.links[ci];
    delete g.ok[voter];
    return s;
  }
  const linked = (g, ci, a, b) => ((g.links || {})[ci] || []).includes([a, b].sort().join('|'));
  // groupes de réponses identiques dans une catégorie (même clé ou liées à la main), parmi ids
  function groups(s, ci, ids) {
    const g = s.game, up = {};
    const find = x => up[x] === x ? x : (up[x] = find(up[x]));
    ids.forEach(id => { up[id] = id; });
    for (const a of ids) for (const b of ids) if (a < b && (key(g.ans[a][ci]) === key(g.ans[b][ci]) || linked(g, ci, a, b))) up[find(a)] = find(b);
    const out = {};
    ids.forEach(id => { out[id] = ids.filter(x => x !== id && find(x) === find(id)); });
    return out;
  }
  // réponses valables (bonne lettre, pas refusées) d'une catégorie
  const valid = (s, ci) => s.players.map(p => p.id).filter(id => { const w = s.game.ans[id] && s.game.ans[id][ci]; return w && fits(s.game.letter, w) && !refused(s, ci, id); });

  // une réponse est refusée si plus de la moitié des autres joueurs la refusent
  const refused = (s, ci, id) => { const n = (s.game.rej[ci + '|' + id] || []).length; return n > 0 && n * 2 > s.players.length - 1; };

  // l'état de chaque case : empty (vide), letter (mauvaise lettre), rej (refusée), ok (+ pts)
  function grade(s) {
    const g = s.game, cells = {}, pts = {};
    s.players.forEach(p => { pts[p.id] = 0; });
    g.list.forEach((_, ci) => {
      const good = [];
      for (const p of s.players) {
        const w = g.ans[p.id] && g.ans[p.id][ci];
        const c = cells[ci + '|' + p.id] = { w: w || '', st: 'empty', pts: 0 };
        if (!w) continue;
        if (!fits(g.letter, w)) c.st = 'letter';
        else if (refused(s, ci, p.id)) c.st = 'rej';
        else { c.st = 'ok'; c.k = key(w); good.push(p.id); }
      }
      const grp = groups(s, ci, good), bonus = g.alone !== false && good.length === 1;
      for (const id of good) {
        const c = cells[ci + '|' + id], same = grp[id].length + 1;
        c.pts = bonus ? P.alone : same > 1 ? P.shared : P.unique;
        c.st = bonus ? 'alone' : same > 1 ? 'shared' : 'unique';
        pts[id] += c.pts;
      }
    });
    return { cells, pts };
  }
  function reveal(s, now) {
    const g = s.game;
    if (!g || !['write', 'check'].includes(g.phase)) throw uerr('Ce n’est pas le moment.');
    const r = grade(s);
    for (const id in r.pts) {
      const p = player(s, id); if (!p) continue;
      p.score += r.pts[id];
      p.found = (p.found || 0) + g.list.filter((_, ci) => r.cells[ci + '|' + id].pts > 0).length;
    }
    g.res = r; g.phase = 'reveal'; g.revealAt = now;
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
    return g.phase === 'write' && now >= g.end + GRACE;
  }
  function tick(s, now) {
    if (!due(s, now)) return false;
    toCheck(s, now);
    return true;
  }

  const Bac = { DEF, TIMES, KS, NS, CATS, P, MINP, MAXP, COUNT_MS, STOP_MS, GRACE, EASY, HARD, MAXLEN, newRoom, join, rename: join, removePlayer, setSettings, ranking, player, nameOf, pool, group, pickCats, start, reroll, write, filled, stop, toCheck, reject, link, linked, groups, valid, done, refused, grade, reveal, next, toLobby, due, tick, key, fits, plain, tidy };
  if (typeof module !== 'undefined') module.exports = Bac;
  root.Bac = Bac;
})(typeof window !== 'undefined' ? window : globalThis);
