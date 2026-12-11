/* Gribouille ! — règles du dessine-et-devine (fonctions pures sur l'état, testées par tests/gribouille.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).
   Les heures (now, start, end…) sont celles du serveur Firebase, communes à tous les appareils.

   Un tour : le dessinateur choisit un mot parmi 3, puis le dessine sur son téléphone. Les autres tapent leurs propositions.
   Plus on trouve vite, plus on marque ; le dessinateur marque selon la moyenne des points des devineurs.
   Des lettres du mot se dévoilent au fil du chrono. Une manche = chacun dessine une fois. */
(function (root) {
  const MINP = 2, MAXP = 12;
  const CHOOSE_MS = 15000;  // temps pour choisir le mot
  const SHOW_MS = 6000;     // mot dévoilé entre deux tours
  const GRACE = 1200;       // délai pour les dernières propositions après la fin du chrono
  const DEF = { t: 80, n: 3, mots: 'normal', hints: 'normal' };
  const TIMES = [60, 80, 100, 120];
  const NS = [1, 2, 3, 4, 5];
  const MOTS = { normal: 'Facile + moyen', facile: 'Facile', difficile: 'Moyen + difficile', geek: 'Geek (mangas, jeux vidéo…)', tout: 'Tout mélangé' };
  const HINTS = { aucun: 'Aucune lettre', normal: 'Quelques lettres', beaucoup: 'Beaucoup de lettres' };
  const LOGMAX = 40, MAXLEN = 40;

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };
  const cfg = s => Object.assign({}, DEF, s.settings);

  /* ---------- Mots ---------- */
  const plain = w => String(w || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');
  const ART = /^(le|la|les|l|un|une|des|du|de|d|the|a)\s*['’ ]\s*/;
  // mots sans accents ni ponctuation, article de tête retiré : « L’Arc-en-ciel » → ['arc','en','ciel']
  const toks = w => { const p = plain(w).trim(); const b = p.replace(ART, ''); return (/[a-z0-9]/.test(b) ? b : p).split(/[^a-z0-9]+/).filter(Boolean); };
  const sing = k => k.length > 3 ? k.replace(/(s|x)$/, '') : k;
  const key = w => sing(toks(w).join(''));
  const tidy = w => String(w || '').replace(/\s+/g, ' ').trim().slice(0, MAXLEN);
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  // 'ok' (trouvé), 'close' (presque !) ou '' ; une phrase qui contient le mot (« c'est un chat ») compte aussi
  function judge(word, guess) {
    const kw = key(word), tg = plain(guess).split(/[^a-z0-9]+/).filter(Boolean);
    if (!kw || !tg.length) return '';
    if (key(guess) === kw) return 'ok';
    const n = toks(word).length;
    for (let i = 0; i + n <= tg.length; i++) if (sing(tg.slice(i, i + n).join('')) === kw) return 'ok';
    const kg = key(guess), d = lev(kg, kw);
    if (kw.length >= 4 && d <= (kw.length >= 8 ? 2 : 1)) return 'close';
    for (let i = 0; i + n <= tg.length; i++) { const t = sing(tg.slice(i, i + n).join('')); if (kw.length >= 4 && t.length >= 3 && lev(t, kw) <= (kw.length >= 8 ? 2 : 1)) return 'close'; }
    return '';
  }
  // lettres à deviner (les espaces, tirets et apostrophes sont donnés)
  const isLetter = ch => /[a-z0-9]/i.test(plain(ch));
  function letterIdx(word) { const out = []; [...word].forEach((ch, i) => { if (isLetter(ch)) out.push(i); }); return out; }
  // nombre de lettres dévoilées à cette heure
  function hintCount(g, now) {
    if (!g || g.phase !== 'draw' || !g.hint || !g.hint.length) return 0;
    const max = g.hint.length, span = g.end - g.start;
    if (span <= 0 || now <= g.start) return 0;
    // la première lettre à 40 % du temps, la dernière à 85 %
    const f = (now - g.start) / span;
    if (f < 0.4) return 0;
    return Math.min(max, 1 + Math.floor((f - 0.4) / (0.45 / Math.max(1, max - 1 || 1)) + 1e-9));
  }
  // le mot masqué : « _ _ _ _ » avec les lettres dévoilées
  function mask(g, now, all) {
    const w = g.word || '', show = new Set(all ? letterIdx(w) : (g.hint || []).slice(0, hintCount(g, now)));
    return [...w].map((ch, i) => (isLetter(ch) ? (show.has(i) ? ch : '_') : ch));
  }
  const lengths = w => String(w).split(/[\s]+/).map(x => x.replace(/[^A-Za-z0-9À-ÿœŒæÆ]/g, '').length).filter(Boolean);

  /* ---------- Salle et joueurs ---------- */
  function newRoom(code, hostId, name, now) {
    return { code, v: 1, ts: now || 0, hostId, players: [{ id: hostId, name: clean(name), score: 0 }], settings: Object.assign({}, DEF), game: null, parties: 0, used: [] };
  }
  function join(s, id, name) {
    const p = player(s, id), n = clean(name);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris.');
    if (p) { p.name = n; return s; }
    if (s.players.length >= MAXP) throw uerr('La partie est complète (' + MAXP + ' joueurs).');
    s.players.push({ id, name: n, score: 0, found: 0, drawn: 0 });
    return s;
  }
  function removePlayer(s, id, now) {
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    const g = s.game;
    if (!g || g.phase === 'end') return s;
    if (s.players.length < MINP) { s.game = null; return s; }
    if (g.drawer === id && (g.phase === 'choose' || g.phase === 'draw')) { finish(s, now || 0, 'left'); return s; }
    if (g.phase === 'draw') allFound(s, now || 0);
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = cfg(s);
    for (const k in patch) {
      const v = patch[k];
      if (k === 't' && TIMES.includes(+v)) st.t = +v;
      if (k === 'n' && NS.includes(+v)) st.n = +v;
      if (k === 'mots' && MOTS[v]) st.mots = v;
      if (k === 'hints' && HINTS[v]) st.hints = v;
    }
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score);

  /* ---------- Tirage des mots ---------- */
  function pool(mode) {
    const W = root.GRIB_MOTS || {};
    const of = m => (W[m] || []).slice();
    if (mode === 'normal') return { a: of('facile'), b: of('moyen'), c: of('moyen').concat(of('facile')) };
    if (mode === 'facile') return { a: of('facile'), b: of('facile'), c: of('facile') };
    if (mode === 'difficile') return { a: of('moyen'), b: of('difficile'), c: of('difficile').concat(of('moyen')) };
    if (mode === 'geek') return { a: of('geek'), b: of('geek'), c: of('geek') };
    return { a: of('facile').concat(of('moyen')), b: of('difficile').concat(of('geek')), c: of('facile').concat(of('moyen'), of('difficile'), of('geek')) };
  }
  const allWords = () => { const W = root.GRIB_MOTS || {}; return [].concat(W.facile || [], W.moyen || [], W.difficile || [], W.geek || []); };
  function pickChoices(s, mode, rnd) {
    const P = pool(mode), out = [];
    const used = new Set(s.used || []);
    const take = list => {
      let free = list.filter(w => !used.has(w) && !out.includes(w));
      if (!free.length) free = list.filter(w => !out.includes(w));
      if (!free.length) return;
      out.push(free[Math.floor(rnd() * free.length)]);
    };
    take(P.a); take(P.b); take(P.c);
    if (out.length < 3) throw uerr('Pas assez de mots.');
    return out;
  }

  /* ---------- Partie ---------- */
  function start(s, now, rnd) {
    if (s.players.length < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs.');
    const st = cfg(s);
    s.players.forEach(p => { p.score = 0; p.found = 0; p.drawn = 0; });
    s.parties = (s.parties || 0) + 1;
    s.game = { n: s.parties, round: 1, total: st.n, t: st.t, mode: st.mots, hints: st.hints, order: s.players.map(p => p.id), ti: -1, turn: 0, log: [], li: 0 };
    nextTurn(s, now, rnd);
    return s;
  }
  // tour suivant (ou manche suivante, ou fin)
  function nextTurn(s, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game;
    let id = null;
    for (;;) {
      g.ti++;
      if (g.ti >= g.order.length) {
        if (g.round >= g.total) { g.phase = 'end'; g.endAt = now; return s; }
        g.round++; g.ti = 0; g.order = s.players.map(p => p.id);
      }
      id = g.order[g.ti];
      if (player(s, id)) break;
    }
    g.turn++;
    g.drawer = id; g.phase = 'choose';
    g.choices = pickChoices(s, g.mode, rnd);
    g.start = now; g.end = now + CHOOSE_MS;
    g.word = null; g.hint = []; g.found = {}; g.gain = null; g.why = null;
    g.log = [];
    return s;
  }
  function choose(s, id, i, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game;
    if (!g || g.phase !== 'choose') throw uerr('Le mot est déjà choisi.');
    if (g.drawer !== id) throw uerr('Ce n’est pas à toi de dessiner.');
    const w = g.choices[+i];
    if (!w) throw uerr('Mot inconnu.');
    g.word = w; g.phase = 'draw';
    g.start = now; g.end = now + g.t * 1000;
    s.used = (s.used || []).concat(w).slice(-600);
    // lettres dévoilées : au plus un tiers (ou la moitié), jamais toutes ; ordre tiré maintenant
    const idx = letterIdx(w), n = idx.length;
    const cap = g.hints === 'aucun' ? 0 : g.hints === 'beaucoup' ? Math.floor(n / 2) : Math.floor(n / 3);
    const k = Math.max(0, Math.min(cap, n - 1));
    for (let j = idx.length - 1; j > 0; j--) { const r = Math.floor(rnd() * (j + 1)); [idx[j], idx[r]] = [idx[r], idx[j]]; }
    g.hint = idx.slice(0, k);
    const p = player(s, id); if (p) p.drawn = (p.drawn || 0) + 1;
    return s;
  }
  const guessers = s => s.players.filter(p => p.id !== s.game.drawer);
  // points d'un devineur : de 300 (tout de suite) à 50 (à la dernière seconde), arrondis à 5
  function guessPts(g, now) {
    const span = Math.max(1, g.end - g.start), left = Math.max(0, Math.min(1, (g.end - now) / span));
    return Math.max(50, Math.round((50 + 250 * left) / 5) * 5);
  }
  function addLog(g, e) { g.li = (g.li || 0) + 1; e.i = g.li; g.log.push(e); if (g.log.length > LOGMAX) g.log = g.log.slice(-LOGMAX); }
  // une proposition : trouvé, presque, ou simple proposition affichée à tous
  function guess(s, id, text, now) {
    const g = s.game, x = tidy(text);
    if (!x) return s;
    if (!g || g.phase !== 'draw' || now > g.end + GRACE) throw uerr('Le tour est fini.');
    if (!player(s, id)) throw uerr('Tu ne joues pas.');
    if (g.drawer === id) throw uerr('Tu dessines : pas de proposition !');
    if (g.found[id]) throw uerr('Tu as déjà trouvé !');
    const r = judge(g.word, x);
    if (r === 'ok') {
      g.found[id] = { at: Math.min(now, g.end), pts: guessPts(g, Math.min(now, g.end)) };
      addLog(g, { id, k: 'ok' });
      allFound(s, now);
    } else addLog(g, { id, k: r === 'close' ? 'close' : 'g', x });
    return s;
  }
  function allFound(s, now) {
    const g = s.game;
    if (g.phase === 'draw' && guessers(s).every(p => g.found[p.id])) finish(s, now, 'all');
    return s;
  }
  // fin du tour : on compte les points et on dévoile le mot
  function finish(s, now, why) {
    const g = s.game;
    if (!g || (g.phase !== 'draw' && g.phase !== 'choose')) throw uerr('Ce n’est pas le moment.');
    const gain = {};
    if (g.phase === 'draw') {
      const gs = guessers(s);
      let sum = 0;
      gs.forEach(p => { const f = g.found[p.id]; if (f) { gain[p.id] = f.pts; sum += f.pts; p.score += f.pts; p.found = (p.found || 0) + 1; } });
      const d = player(s, g.drawer);
      const dp = gs.length && sum ? Math.round(sum / gs.length / 5) * 5 : 0;
      if (d && dp) { d.score += dp; gain[g.drawer] = dp; }
    }
    g.gain = gain; g.why = why || 'time';
    g.phase = 'show'; g.start = now; g.end = now + SHOW_MS;
    return s;
  }
  function toLobby(s) { s.game = null; return s; }
  // l'hôte peut passer le tour du dessinateur
  function skip(s, now, rnd) {
    const g = s.game;
    if (!g) return false;
    if (g.phase === 'choose' || g.phase === 'draw') return finish(s, now, 'skip');
    if (g.phase === 'show') return nextTurn(s, now, rnd);
    return false;
  }

  // la partie doit-elle avancer d'elle-même à cette heure ?
  function due(s, now) {
    const g = s && s.game; if (!g) return false;
    if (g.phase === 'choose' || g.phase === 'show') return now >= g.end;
    if (g.phase === 'draw') return now >= g.end + GRACE;
    return false;
  }
  function tick(s, now, rnd) {
    if (!due(s, now)) return false;
    const g = s.game;
    if (g.phase === 'choose') choose(s, g.drawer, Math.floor((rnd || Math.random)() * g.choices.length), now, rnd);
    else if (g.phase === 'draw') finish(s, now, 'time');
    else if (g.phase === 'show') nextTurn(s, now, rnd);
    return true;
  }

  const Grib = { DEF, TIMES, NS, MOTS, HINTS, MINP, MAXP, CHOOSE_MS, SHOW_MS, GRACE, MAXLEN, newRoom, join, rename: join, removePlayer, setSettings, ranking, player, nameOf, pool, allWords, pickChoices, start, nextTurn, choose, guess, guessPts, finish, skip, toLobby, due, tick, judge, key, plain, tidy, lev, mask, hintCount, letterIdx, lengths, guessers };
  if (typeof module !== 'undefined') module.exports = Grib;
  root.Grib = Grib;
})(typeof window !== 'undefined' ? window : globalThis);
