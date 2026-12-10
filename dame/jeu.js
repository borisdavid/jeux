/* Dame de Pique — règles du jeu (fonctions pures sur l'état, testées par tests/dame.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).

   Jeu de plis sans atout (famille du « Hearts ») : on évite de ramasser les cœurs (1 point chacun)
   et la dame de pique (13 points). Celui qui ramasse les 26 points d'une donne « fait le grand chelem » :
   il marque 0 et tous les autres prennent 26. La partie s'arrête quand quelqu'un atteint la limite :
   le plus petit score gagne.

   Cartes : chaîne « couleur + valeur », couleur C (trèfle) K (carreau) P (pique) H (cœur), valeur 2…14 (V=11, D=12, R=13, A=14).
   Places : s.game.order, dans le sens du jeu (sens des aiguilles d'une montre) ; « à gauche » = joueur suivant. */
(function (root) {
  const MINP = 3, MAXP = 6;
  const SUITS = ['C', 'K', 'P', 'H'];                // ordre d'affichage : alterne noir / rouge
  const SYM = { C: '♣', K: '♦', P: '♠', H: '♥' };
  const SNAME = { C: 'trèfle', K: 'carreau', P: 'pique', H: 'cœur' };
  const RNAME = { 11: 'V', 12: 'D', 13: 'R', 14: 'A' };
  const QS = 'P12', C2 = 'C2';
  const LIMITS = [50, 75, 100];
  const DEF = { limit: 100, moon: 1 };
  const PASS_N = 3;
  const BOT_NAMES = ['Gaston', 'Lulu', 'Hector', 'Mimi', 'Firmin', 'Zaza'];
  const BOT_MS = 900;          // un robot réfléchit un peu avant de jouer
  const LAST_MS = 1600;        // le pli ramassé reste affiché ce temps-là
  // cartes retirées pour que le paquet se partage également (le 2 de trèfle reste toujours)
  const REMOVED = { 3: ['K2'], 4: [], 5: ['K2', 'P2'], 6: ['K2', 'P2', 'K3', 'P3'] };

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name + (p.bot ? ' 🤖' : '') : '?'; };
  const isBot = (s, id) => { const p = player(s, id); return !!(p && p.bot); };
  const cfg = s => Object.assign({}, DEF, s.settings);

  /* ---------- Cartes ---------- */
  const suit = c => c[0];
  const rank = c => +c.slice(1);
  const label = c => (RNAME[rank(c)] || rank(c)) + SYM[suit(c)];
  const longName = c => ({ 11: 'valet', 12: 'dame', 13: 'roi', 14: 'as' }[rank(c)] || rank(c)) + ' de ' + SNAME[suit(c)];
  const penalty = c => suit(c) === 'H' ? 1 : c === QS ? 13 : 0;
  const sortHand = h => h.slice().sort((a, b) => SUITS.indexOf(suit(a)) - SUITS.indexOf(suit(b)) || rank(a) - rank(b));
  function deck(n) {
    const out = [];
    for (const s of SUITS) for (let r = 2; r <= 14; r++) out.push(s + r);
    return out.filter(c => !REMOVED[n].includes(c));
  }
  function shuffle(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // sens du passage pour la donne n : à gauche, à droite, en face (à 4), puis on garde
  function passDir(n, np) {
    const cyc = np === 4 ? ['left', 'right', 'across', 'none'] : ['left', 'right', 'none'];
    return cyc[n % cyc.length];
  }
  const DIRNAME = { left: 'à gauche', right: 'à droite', across: 'en face', none: 'on garde ses cartes' };
  function passTarget(g, id) {
    const o = g.order, i = o.indexOf(id), k = o.length;
    const d = { left: 1, right: k - 1, across: 2 }[g.dir];
    return d ? o[(i + d) % k] : null;
  }
  const nextSeat = (g, id) => g.order[(g.order.indexOf(id) + 1) % g.order.length];

  /* ---------- Salle et joueurs ---------- */
  function newRoom(code, hostId, name, now) {
    return { code, v: 1, ts: now || 0, hostId, players: [{ id: hostId, name: clean(name), score: 0 }], settings: Object.assign({}, DEF), game: null, parties: 0 };
  }
  function join(s, id, name) {
    const p = player(s, id), n = clean(name);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris.');
    if (p) { p.name = n; return s; }
    if (s.game && s.game.phase !== 'end') throw uerr('Une partie est en cours : attends la fin pour rejoindre.');
    if (s.players.length >= MAXP) throw uerr('La table est complète (' + MAXP + ' joueurs).');
    s.players.push({ id, name: n, score: 0 });
    return s;
  }
  function addBot(s) {
    if (s.game && s.game.phase !== 'end') throw uerr('On ajoute les robots entre deux parties.');
    if (s.players.length >= MAXP) throw uerr('La table est complète (' + MAXP + ' joueurs).');
    const taken = s.players.map(p => p.name.toLowerCase());
    const name = BOT_NAMES.find(n => !taken.includes(n.toLowerCase())) || 'Robot ' + (s.players.length + 1);
    let k = 1; while (player(s, 'bot' + k)) k++;
    s.players.push({ id: 'bot' + k, name, score: 0, bot: true });
    return s;
  }
  function removePlayer(s, id) {
    const p = player(s, id);
    s.players = s.players.filter(x => x.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    // une donne ne peut pas continuer sans ses cartes : retour au salon
    if (s.game && s.game.phase !== 'end') { s.game = null; s.notice = (p ? p.name : 'Un joueur') + ' a quitté la table : partie arrêtée.'; }
    return s;
  }
  // l'hôte range les places dans l'ordre de la vraie table
  function move(s, id, d) {
    if (s.game && s.game.phase !== 'end') throw uerr('On ne change pas de place pendant une partie.');
    const i = s.players.findIndex(p => p.id === id), j = i + d;
    if (i < 0 || j < 0 || j >= s.players.length) return s;
    [s.players[i], s.players[j]] = [s.players[j], s.players[i]];
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = cfg(s);
    if ('limit' in patch && LIMITS.includes(+patch.limit)) st.limit = +patch.limit;
    if ('moon' in patch) st.moon = +patch.moon ? 1 : 0;
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => a.score - b.score);

  /* ---------- Partie ---------- */
  function start(s, now, rnd) {
    const n = s.players.length;
    if (n < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs.');
    if (n > MAXP) throw uerr('Au plus ' + MAXP + ' joueurs.');
    const st = cfg(s);
    s.players.forEach(p => { p.score = 0; p.moons = 0; p.queens = 0; });
    s.parties = (s.parties || 0) + 1;
    s.notice = null;
    s.game = { p: s.parties, n: -1, order: s.players.map(p => p.id), limit: st.limit, moon: st.moon, hist: [] };
    deal(s, now, rnd);
    return s;
  }
  function deal(s, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game, k = g.order.length;
    g.n++;
    const d = shuffle(deck(k), rnd);
    g.hands = {}; g.order.forEach((id, i) => { g.hands[id] = sortHand(d.slice(i * d.length / k, (i + 1) * d.length / k)); });
    g.dir = passDir(g.n, k);
    g.passed = {}; g.recv = {};
    g.trick = []; g.last = null; g.tn = 0; g.broken = false;
    g.taken = {}; g.tricks = {}; g.order.forEach(id => { g.taken[id] = []; g.tricks[id] = 0; });
    g.res = null; g.at = now || 0;
    if (g.dir === 'none') beginPlay(g);
    else {
      g.phase = 'pass'; g.turn = null;
      g.order.filter(id => isBot(s, id)).forEach(id => pass(s, id, botPass(g.hands[id]), now));
    }
  }
  function beginPlay(g) {
    g.phase = 'play';
    g.turn = g.order.find(id => g.hands[id].includes(C2));
  }
  function pass(s, id, cards, now) {
    const g = s.game;
    if (!g || g.phase !== 'pass') throw uerr('Ce n’est pas le moment de passer des cartes.');
    if (!g.hands[id]) throw uerr('Tu ne joues pas cette donne.');
    if (g.passed[id]) return s;
    cards = Array.from(new Set(cards || []));
    if (cards.length !== PASS_N) throw uerr('Choisis ' + PASS_N + ' cartes.');
    if (!cards.every(c => g.hands[id].includes(c))) throw uerr('Carte introuvable dans ta main.');
    g.passed[id] = cards;
    if (g.order.every(x => g.passed[x])) {
      for (const x of g.order) g.hands[x] = g.hands[x].filter(c => !g.passed[x].includes(c));
      for (const x of g.order) { const t = passTarget(g, x); g.hands[t] = sortHand(g.hands[t].concat(g.passed[x])); g.recv[t] = g.passed[x]; }
      beginPlay(g); g.at = now || 0;
    }
    return s;
  }
  function unpass(s, id) {
    const g = s.game;
    if (g && g.phase === 'pass') delete g.passed[id];
    return s;
  }
  // cartes jouables par id (son tour ou pas)
  function legal(g, id) {
    const h = g.hands[id] || [];
    if (!h.length) return [];
    const first = g.tn === 0;
    if (!g.trick.length) {
      if (h.includes(C2)) return [C2];
      if (!g.broken) { const nh = h.filter(c => suit(c) !== 'H'); if (nh.length) return nh; }
      return h.slice();
    }
    const ls = suit(g.trick[0].c), follow = h.filter(c => suit(c) === ls);
    if (follow.length) return follow;
    if (first) {
      const safe = h.filter(c => !penalty(c)); if (safe.length) return safe;
      const noQ = h.filter(c => c !== QS); if (noQ.length) return noQ;
    }
    return h.slice();
  }
  function trickWinner(trick) {
    const ls = suit(trick[0].c);
    return trick.filter(x => suit(x.c) === ls).sort((a, b) => rank(b.c) - rank(a.c))[0].id;
  }
  function play(s, id, c, now) {
    const g = s.game;
    if (!g || g.phase !== 'play') throw uerr('Ce n’est pas le moment de jouer.');
    if (g.turn !== id) throw uerr('Ce n’est pas ton tour.');
    if (!g.hands[id].includes(c)) throw uerr('Tu n’as pas cette carte.');
    if (!legal(g, id).includes(c)) throw uerr(whyNot(g, id, c));
    g.hands[id] = g.hands[id].filter(x => x !== c);
    g.trick.push({ id, c }); g.at = now || 0;
    if (suit(c) === 'H') g.broken = true;
    if (g.trick.length < g.order.length) { g.turn = nextSeat(g, id); return s; }
    const w = trickWinner(g.trick);
    g.taken[w] = g.taken[w].concat(g.trick.map(x => x.c).filter(penalty));
    g.tricks[w]++;
    g.last = { t: g.trick, w, at: now || 0 };
    g.trick = []; g.tn++;
    g.turn = w;
    if (g.order.every(x => !g.hands[x].length)) endHand(s);
    return s;
  }
  function whyNot(g, id, c) {
    const h = g.hands[id];
    if (!g.trick.length) {
      if (h.includes(C2)) return 'Le premier pli s’ouvre avec le 2♣.';
      if (suit(c) === 'H') return 'Les cœurs ne sont pas encore ouverts : entame une autre couleur.';
    } else {
      const ls = suit(g.trick[0].c);
      if (h.some(x => suit(x) === ls)) return 'Tu dois fournir à ' + SNAME[ls] + ' ' + SYM[ls] + '.';
      if (g.tn === 0) return 'Pas de point au premier pli : ni cœur ni dame de pique.';
    }
    return 'Carte non jouable.';
  }
  function endHand(s) {
    const g = s.game, pts = {};
    for (const id of g.order) pts[id] = g.taken[id].reduce((a, c) => a + penalty(c), 0);
    const moon = g.moon ? g.order.find(id => pts[id] === 26) || null : null;
    if (moon) for (const id of g.order) pts[id] = id === moon ? 0 : 26;
    const qs = g.order.find(id => g.taken[id].includes(QS)) || null;
    for (const id of g.order) { const p = player(s, id); if (p) p.score += pts[id]; }
    if (moon) player(s, moon).moons = (player(s, moon).moons || 0) + 1;
    if (qs) player(s, qs).queens = (player(s, qs).queens || 0) + 1;
    g.res = { pts, moon, qs };
    g.hist.push(pts);
    g.turn = null;
    g.phase = s.players.some(p => p.score >= g.limit) ? 'end' : 'score';
  }
  function next(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'score') return false;
    deal(s, now, rnd);
    return s;
  }
  function toLobby(s) { s.game = null; return s; }
  // gagnant(s) : plus petit score
  const winners = s => { const lo = Math.min(...s.players.map(p => p.score)); return s.players.filter(p => p.score === lo); };
  /* ---------- Robots ---------- */
  // la dame de pique est-elle déjà tombée (plis ramassés ou pli en cours) ?
  const queenOut = g => g.order.some(id => (g.taken[id] || []).includes(QS)) || g.trick.some(x => x.c === QS);
  // passage : on se débarrasse de la dame et des gros piques mal protégés, des gros cœurs, et on vide une couleur courte
  function botPass(hand) {
    const n = s => hand.filter(c => suit(c) === s).length;
    const lowSp = hand.filter(c => suit(c) === 'P' && rank(c) < 12).length;
    const val = c => {
      const r = rank(c), su = suit(c);
      if (su === 'P' && r >= 12) return lowSp >= 4 ? r - 8 : 40 + r;
      if (su === 'H') return r + 3;
      return r + (n(su) <= 3 ? 6 : 0);
    };
    return hand.slice().sort((a, b) => val(b) - val(a) || rank(b) - rank(a)).slice(0, PASS_N);
  }
  // une carte jouable, choisie pour ramasser le moins de points possible
  function botMove(g, id) {
    const L = legal(g, id), hand = g.hands[id], qOut = queenOut(g);
    const hi = a => a.slice().sort((x, y) => rank(y) - rank(x))[0];
    const lo = a => a.slice().sort((x, y) => rank(x) - rank(y))[0];
    if (L.length === 1) return L[0];
    if (!g.trick.length) { // entame : petite carte, sans offrir la dame à soi-même
      let c = L.filter(x => !(suit(x) === 'P' && rank(x) >= 12 && !qOut) && suit(x) !== 'H');
      if (!c.length) c = L.filter(x => x !== QS);
      if (!c.length) c = L;
      // préfère la couleur où l'on a le moins de cartes (pour la vider)
      const cnt = s => hand.filter(x => suit(x) === s).length;
      return c.slice().sort((a, b) => rank(a) - rank(b) || cnt(suit(a)) - cnt(suit(b)))[0];
    }
    const ls = suit(g.trick[0].c);
    const win = g.trick.filter(x => suit(x.c) === ls).reduce((m, x) => Math.max(m, rank(x.c)), 0);
    const pts = g.trick.reduce((a, x) => a + penalty(x.c), 0);
    const last = g.trick.length === g.order.length - 1;
    if (suit(L[0]) === ls) { // on fournit
      if (ls === 'P' && L.includes(QS) && win > 12) return QS;       // un roi ou un as est déjà là : la dame part chez lui
      const under = L.filter(x => rank(x) < win && x !== QS);
      if (under.length) return hi(under);                              // passer juste en dessous
      const safe = L.filter(x => x !== QS);
      if (last && !pts) return hi(safe.length ? safe : L);              // on ramasse un pli vide : autant lâcher une grosse carte
      if (ls === 'P' && !qOut) { const s2 = safe.filter(x => rank(x) < 12); if (s2.length) return hi(s2); }
      return safe.length ? (last ? hi(safe) : lo(safe)) : L[0];
    }
    // défausse : la dame d'abord, puis les gros piques, puis les gros cœurs, puis la plus forte carte
    if (L.includes(QS)) return QS;
    if (!qOut) { const big = L.filter(x => suit(x) === 'P' && rank(x) > 12); if (big.length) return hi(big); }
    const hs = L.filter(x => suit(x) === 'H'); if (hs.length) return hi(hs);
    return hi(L);
  }
  // un robot doit-il jouer ? (sa réflexion, plus l'affichage du pli précédent)
  function due(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'play' || !isBot(s, g.turn)) return false;
    return now >= (g.at || 0) + BOT_MS + (g.trick.length ? 0 : g.last ? LAST_MS : 0);
  }
  function tick(s, now) {
    if (!due(s, now)) return false;
    const g = s.game;
    play(s, g.turn, botMove(g, g.turn), now);
    return true;
  }
  const handPoints = (g, id) => (g.taken[id] || []).reduce((a, c) => a + penalty(c), 0);

  const Dame = { MINP, MAXP, DEF, LIMITS, PASS_N, SUITS, SYM, SNAME, QS, C2, REMOVED, DIRNAME,
    suit, rank, label, longName, penalty, sortHand, deck, shuffle, passDir, passTarget, nextSeat,
    BOT_MS, LAST_MS, isBot, addBot, botPass, botMove, queenOut, due, tick,
    newRoom, join, rename: join, removePlayer, move, setSettings, ranking, player, nameOf, cfg,
    start, deal, pass, unpass, legal, trickWinner, play, whyNot, endHand, next, toLobby, winners, handPoints };
  if (typeof module !== 'undefined') module.exports = Dame;
  root.Dame = Dame;
})(typeof window !== 'undefined' ? window : globalThis);
