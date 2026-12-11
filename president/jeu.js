/* Président — règles du jeu (fonctions pures sur l'état, testées par tests/president.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).

   Jeu de défausse (« Président », « Trou du cul ») : le but est de se débarrasser de toutes ses cartes le premier.
   On pose une carte seule, une paire, un brelan ou un carré ; le suivant doit poser autant de cartes, plus fortes, ou passer.
   Ordre des cartes : 3 4 5 6 7 8 9 10 V D R A 2 (le 2 est la plus forte et ferme le pli).
   Option « suites » : au moins 3 cartes qui se suivent dans la même couleur (sans le 2) ; on n'y répond que par une suite
   de même longueur, plus haute (n'importe quelle couleur).
   Ordre d'arrivée d'une donne = rôles de la suivante : Président, Vice-président, Neutres, Vice-trou du cul, Trou du cul.
   À la donne suivante, le Trou du cul donne ses 2 meilleures cartes au Président, qui lui rend 2 cartes de son choix
   (1 carte entre les vices, à partir de 4 joueurs), puis le Trou du cul commence.

   Cartes : chaîne « couleur + valeur », couleur C (trèfle) K (carreau) P (pique) H (cœur), valeur 2…14 (V=11, D=12, R=13, A=14).
   Places : s.game.order, dans le sens du jeu (sens des aiguilles d'une montre). */
(function (root) {
  const MINP = 3, MAXP = 8;
  const SUITS = ['C', 'K', 'P', 'H'];
  const SYM = { C: '♣', K: '♦', P: '♠', H: '♥' };
  const SNAME = { C: 'trèfle', K: 'carreau', P: 'pique', H: 'cœur' };
  const RNAME = { 11: 'V', 12: 'D', 13: 'R', 14: 'A' };
  const RLONG = { 11: 'valet', 12: 'dame', 13: 'roi', 14: 'as' };
  const OPENER = 'H12';                 // à la première donne, la dame de cœur commence
  const DONNES = [5, 10, 15, 0];        // 0 : sans fin
  const DEF = { donnes: 10, ourien: 1, carre: 1, rev: 0, out: 0, suites: 0 };
  const MIN_SUITE = 3;         // option : suites d'au moins 3 cartes qui se suivent, dans la même couleur, sans le 2
  const BOT_NAMES = ['Gaston', 'Lulu', 'Hector', 'Mimi', 'Firmin', 'Zaza', 'Marcel', 'Josette'];
  const BOT_MS = 1000;         // un robot réfléchit un peu avant de jouer
  const LAST_MS = 1700;        // le pli fermé reste affiché ce temps-là
  const TOP = 15;              // force de la carte la plus forte (le 2, ou le 3 après une révolution)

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
  const rankLabel = r => RNAME[r] || String(r);
  const longName = c => (RLONG[rank(c)] || rank(c)) + ' de ' + SNAME[suit(c)];
  // force d'une valeur : 3 → 3 … A → 14, 2 → 15 ; après une révolution, l'ordre s'inverse
  const str = (r, rev) => { const b = r === 2 ? 15 : r; return rev ? 18 - b : b; };
  const sortHand = (h, rev) => h.slice().sort((a, b) => str(rank(a), rev) - str(rank(b), rev) || SUITS.indexOf(suit(a)) - SUITS.indexOf(suit(b)));
  function deck() { const out = []; for (const s of SUITS) for (let r = 2; r <= 14; r++) out.push(s + r); return out; }
  function shuffle(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const COMBO = ['', 'carte', 'paire', 'brelan', 'carré'];
  const isSet = cards => cards.length >= 1 && cards.length <= 4 && cards.every(c => rank(c) === rank(cards[0]));
  function isSuite(cards) {
    if (cards.length < MIN_SUITE || !cards.every(c => suit(c) === suit(cards[0]) && rank(c) !== 2)) return false;
    const rs = cards.map(rank).sort((a, b) => a - b);
    return rs.every((r, i) => !i || r === rs[i - 1] + 1);
  }
  // hauteur d'une suite : sa carte la plus forte (dans l'ordre du moment)
  const suiteTop = (cards, rev) => Math.max(...cards.map(c => str(rank(c), rev)));
  function comboName(cards) {
    if (cards.length > 1 && !isSet(cards)) return 'la suite ' + sortHand(cards).map(label).join(' ');
    const n = cards.length, r = rankLabel(rank(cards[0]));
    if (n === 1) return longName(cards[0]);
    return { 2: 'paire de ', 3: 'brelan de ', 4: 'carré de ' }[n] + (RLONG[rank(cards[0])] ? RLONG[rank(cards[0])] + 's' : r);
  }
  const plural = (r) => RLONG[r] ? RLONG[r] + (r === 14 ? '' : 's') : String(r);

  /* ---------- Rôles ---------- */
  // rôle selon la place d'arrivée i (0 = premier) parmi k joueurs
  function roleOf(i, k) {
    if (i === 0) return 'pres';
    if (i === k - 1) return 'trou';
    if (k >= 4 && i === 1) return 'vp';
    if (k >= 4 && i === k - 2) return 'vt';
    return 'neutre';
  }
  const ROLES = {
    pres: { name: 'Président', emo: '👑' }, vp: { name: 'Vice-président', emo: '🎩' }, neutre: { name: 'Neutre', emo: '🙂' },
    vt: { name: 'Vice-trou du cul', emo: '🪣' }, trou: { name: 'Trou du cul', emo: '💩' }
  };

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
    if (s.game && s.game.phase !== 'end') { s.game = null; s.notice = (p ? p.name : 'Un joueur') + ' a quitté la table : partie arrêtée.'; }
    return s;
  }
  function move(s, id, d) {
    if (s.game && s.game.phase !== 'end') throw uerr('On ne change pas de place pendant une partie.');
    const i = s.players.findIndex(p => p.id === id), j = i + d;
    if (i < 0 || j < 0 || j >= s.players.length) return s;
    [s.players[i], s.players[j]] = [s.players[j], s.players[i]];
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = cfg(s);
    if ('donnes' in patch && DONNES.includes(+patch.donnes)) st.donnes = +patch.donnes;
    for (const k of ['ourien', 'carre', 'rev', 'out', 'suites']) if (k in patch) st[k] = +patch[k] ? 1 : 0;
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score);

  /* ---------- Partie ---------- */
  function start(s, now, rnd) {
    const n = s.players.length;
    if (n < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs.');
    if (n > MAXP) throw uerr('Au plus ' + MAXP + ' joueurs.');
    const st = cfg(s);
    s.players.forEach(p => { p.score = 0; p.pres = 0; p.trou = 0; });
    s.parties = (s.parties || 0) + 1;
    s.notice = null;
    s.game = Object.assign({ p: s.parties, n: -1, order: s.players.map(p => p.id), hist: [], fin: null }, st);
    deal(s, now, rnd);
    return s;
  }
  const active = (g, id) => (g.hands[id] || []).length > 0;
  const actives = g => g.order.filter(id => active(g, id));
  function deal(s, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game, k = g.order.length, prev = g.fin;
    g.n++;
    const d = shuffle(deck(), rnd);
    // on distribue une à une, en commençant à gauche du donneur (le Trou du cul, sinon un joueur au hasard)
    const dealer = prev ? prev[k - 1] : g.order[Math.floor(rnd() * k)];
    const start0 = (g.order.indexOf(dealer) + 1) % k;
    g.hands = {}; g.order.forEach(id => { g.hands[id] = []; });
    d.forEach((c, i) => g.hands[g.order[(start0 + i) % k]].push(c));
    g.order.forEach(id => { g.hands[id] = sortHand(g.hands[id]); });
    g.roles = {}; if (prev) prev.forEach((id, i) => { g.roles[id] = roleOf(i, k); });
    g.pile = []; g.passes = []; g.lastBy = null; g.forced = null; g.revd = false;
    g.last = null; g.tn = 0; g.fin = []; g.res = null; g.at = now || 0; g.recv = {}; g.got = {};
    g.swaps = [];
    if (prev) {
      g.swaps.push({ hi: prev[0], lo: prev[k - 1], n: 2 });
      if (k >= 4) g.swaps.push({ hi: prev[1], lo: prev[k - 2], n: 1 });
      // les meilleures cartes partent d'office vers le haut
      for (const w of g.swaps) {
        const best = sortHand(g.hands[w.lo]).slice(-w.n);
        g.hands[w.lo] = g.hands[w.lo].filter(c => !best.includes(c));
        g.hands[w.hi] = sortHand(g.hands[w.hi].concat(best));
        w.best = best; w.back = null; g.got[w.hi] = best;
      }
      g.phase = 'swap'; g.turn = null; g.lead = prev[k - 1];
      g.swaps.filter(w => isBot(s, w.hi)).forEach(w => give(s, w.hi, botGive(g.hands[w.hi], w.n), now));
    } else {
      g.lead = g.order.find(id => g.hands[id].includes(OPENER));
      beginPlay(g);
    }
  }
  function beginPlay(g) { g.phase = 'play'; g.turn = g.lead; }
  const swapOf = (g, id) => (g.swaps || []).find(w => w.hi === id) || null;
  // le Président (ou le vice) rend des cartes de son choix
  function give(s, id, cards, now) {
    const g = s.game;
    if (!g || g.phase !== 'swap') throw uerr('Ce n’est pas le moment d’échanger des cartes.');
    const w = swapOf(g, id);
    if (!w) throw uerr('Tu n’as pas de cartes à donner.');
    if (w.back) return s;
    cards = Array.from(new Set(cards || []));
    if (cards.length !== w.n) throw uerr(w.n > 1 ? 'Choisis ' + w.n + ' cartes.' : 'Choisis 1 carte.');
    if (!cards.every(c => g.hands[id].includes(c))) throw uerr('Carte introuvable dans ta main.');
    w.back = cards;
    if (g.swaps.every(x => x.back)) {
      for (const x of g.swaps) {
        g.hands[x.hi] = g.hands[x.hi].filter(c => !x.back.includes(c));
        g.hands[x.lo] = sortHand(g.hands[x.lo].concat(x.back));
        g.recv[x.lo] = x.back;
      }
      beginPlay(g); g.at = now || 0;
    }
    return s;
  }
  function ungive(s, id) {
    const g = s.game, w = g && g.phase === 'swap' && swapOf(g, id);
    if (w) w.back = null;
    return s;
  }

  const top = g => g.pile.length ? g.pile[g.pile.length - 1] : null;
  // le coup est-il permis ? renvoie null si oui, sinon la raison
  function why(g, id, cards) {
    if (!g || g.phase !== 'play') return 'Ce n’est pas le moment de jouer.';
    if (g.turn !== id) return 'Ce n’est pas ton tour.';
    if (!cards || !cards.length) return 'Choisis une ou plusieurs cartes.';
    if (new Set(cards).size !== cards.length) return 'Combinaison impossible.';
    if (!cards.every(c => g.hands[id].includes(c))) return 'Tu n’as pas ces cartes.';
    const r = rank(cards[0]), set = isSet(cards), suite = !set && !!g.suites && isSuite(cards);
    if (!set && !suite) return g.suites ? 'Pose des cartes de même valeur, ou une suite d’au moins ' + MIN_SUITE + ' cartes qui se suivent dans la même couleur (sans le 2).' : 'On ne pose ensemble que des cartes de même valeur.';
    const t = top(g);
    if (!t) return null;
    const n = t.c.length, tr = rank(t.c[0]);
    if (!isSet(t.c)) {
      if (!suite || cards.length !== n) return 'Il faut une suite de ' + n + ' cartes de la même couleur, plus haute, ou passer.';
      return suiteTop(cards, g.revd) > suiteTop(t.c, g.revd) ? null : 'Il faut une suite plus haute que ' + comboName(t.c) + '.';
    }
    if (suite) return 'On ne pose une suite que pour ouvrir le pli ou sur une autre suite.';
    if (cards.length !== n) return 'Il faut poser ' + (n === 1 ? 'une seule carte' : 'un' + (n === 2 ? 'e paire' : n === 3 ? ' brelan' : ' carré')) + '.';
    if (g.forced != null) return r === g.forced ? null : rankLabel(g.forced) + ' ou rien : pose ' + (n === 1 ? 'un ' : 'des ') + rankLabel(g.forced) + ' ou passe.';
    const a = str(r, g.revd), b = str(tr, g.revd);
    if (a > b || (g.ourien && a === b)) return null;
    return 'Il faut plus fort que ' + comboName(t.c) + (g.revd ? ' (révolution : l’ordre est inversé)' : '') + '.';
  }
  const canPlay = (g, id, cards) => !why(g, id, cards);
  // prochain joueur qui peut jouer, après « from »
  function nextTurn(g, from) {
    const o = g.order, k = o.length, i0 = o.indexOf(from);
    for (let j = 1; j <= k; j++) {
      const id = o[(i0 + j) % k];
      if (!active(g, id)) continue;
      if (g.out && g.passes.includes(id)) continue;
      return id;
    }
    return null;
  }
  function nextActive(g, from) {
    const o = g.order, k = o.length, i0 = o.indexOf(from);
    for (let j = 0; j < k; j++) { const id = o[(i0 + j) % k]; if (active(g, id)) return id; }
    return null;
  }
  function closeTrick(g, why, now) {
    g.last = { t: g.pile, by: g.lastBy, at: now || 0, why };
    g.pile = []; g.passes = []; g.forced = null; g.tn++;
    g.turn = nextActive(g, g.lastBy);
  }
  function play(s, id, cards, now) {
    const g = s.game, w = why(g, id, cards);
    if (w) throw uerr(w);
    cards = sortHand(cards);
    const r = rank(cards[0]), prev = top(g);
    g.hands[id] = g.hands[id].filter(c => !cards.includes(c));
    g.pile.push({ id, c: cards }); g.lastBy = id; g.at = now || 0;
    if (!g.out) g.passes = [];
    const set = isSet(cards);
    g.forced = set && g.ourien && prev && isSet(prev.c) && rank(prev.c[0]) === r ? r : null;
    if (!g.hands[id].length) g.fin.push(id);
    let close = null;
    if (set && g.rev && cards.length === 4) { g.revd = !g.revd; g.revAt = now || 0; }
    if (!set) close = null;                 // une suite ne ferme pas le pli d'elle-même
    else if (str(r, g.revd) === TOP) close = 'top';
    else if (g.carre && g.pile.reduce((a, x) => a + x.c.filter(c => rank(c) === r).length, 0) >= 4) close = 'carre';
    if (actives(g).length <= 1) { closeTrick(g, close || 'fin', now); return endHand(s), s; }
    if (close) { closeTrick(g, close, now); return s; }
    if (allPassed(g)) { closeTrick(g, 'pass', now); return s; }
    g.turn = nextTurn(g, id);
    return s;
  }
  const allPassed = g => actives(g).every(x => x === g.lastBy || g.passes.includes(x));
  function pass(s, id, now) {
    const g = s.game;
    if (!g || g.phase !== 'play') throw uerr('Ce n’est pas le moment de jouer.');
    if (g.turn !== id) throw uerr('Ce n’est pas ton tour.');
    if (!g.pile.length) throw uerr('Tu ouvres le pli : pose ce que tu veux.');
    if (!g.passes.includes(id)) g.passes.push(id);
    g.at = now || 0;
    if (allPassed(g)) closeTrick(g, 'pass', now);
    else g.turn = nextTurn(g, id);
    return s;
  }
  function endHand(s) {
    const g = s.game, k = g.order.length;
    actives(g).forEach(id => g.fin.push(id));
    const pts = {};
    g.fin.forEach((id, i) => { pts[id] = k - 1 - i; const p = player(s, id); if (p) { p.score += pts[id]; if (i === 0) p.pres = (p.pres || 0) + 1; if (i === k - 1) p.trou = (p.trou || 0) + 1; } });
    g.res = { pts, fin: g.fin.slice() };
    g.hist.push(pts);
    g.turn = null; g.pile = [];
    g.phase = g.donnes && g.n + 1 >= g.donnes ? 'end' : 'score';
  }
  function next(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'score') return false;
    deal(s, now, rnd);
    return s;
  }
  function toLobby(s) { s.game = null; return s; }
  const winners = s => { const pl = s.game ? s.players.filter(p => s.game.order.includes(p.id)) : s.players; const hi = Math.max(...pl.map(p => p.score)); return pl.filter(p => p.score === hi); };
  // rôle à afficher pour la donne en cours (celui gagné à la donne précédente)
  const roleNow = (g, id) => g && g.roles && g.roles[id] || null;

  /* ---------- Robots ---------- */
  const groups = (hand, rev) => {
    const m = {};
    for (const c of hand) (m[rank(c)] = m[rank(c)] || []).push(c);
    return Object.keys(m).map(r => ({ r: +r, s: str(+r, rev), c: m[r] })).sort((a, b) => a.s - b.s);
  };
  // suites de la main : de longueur n (toutes les fenêtres), ou n = 0 pour les suites les plus longues possibles
  function suitesIn(hand, n) {
    const out = [];
    for (const su of SUITS) {
      const cs = hand.filter(c => suit(c) === su && rank(c) !== 2).sort((a, b) => rank(a) - rank(b));
      let run = [];
      const flush = () => {
        if (run.length >= MIN_SUITE) {
          if (!n) out.push(run.slice());
          else for (let i = 0; i + n <= run.length; i++) out.push(run.slice(i, i + n));
        }
      };
      for (const c of cs) { if (run.length && rank(c) !== rank(run[run.length - 1]) + 1) { flush(); run = []; } run.push(c); }
      flush();
    }
    return out;
  }
  // cartes rendues : les plus faibles, en évitant de casser une paire
  function botGive(hand, n) {
    const gs = groups(hand);
    const val = c => { const gr = gs.find(x => x.r === rank(c)); return str(rank(c)) + (gr.c.length > 1 ? 4 : 0) + (rank(c) === 2 ? 50 : 0); };
    return hand.slice().sort((a, b) => val(a) - val(b)).slice(0, n);
  }
  // le coup d'un robot : des cartes, ou null pour passer
  function botMove(g, id) {
    const hand = g.hands[id], gs = groups(hand, g.revd), t = top(g);
    if (t && !isSet(t.c)) {                 // sur une suite : la plus basse qui passe, sans casser de paire si possible
      const ts = suiteTop(t.c, g.revd), single = c => gs.find(x => x.r === rank(c)).c.length === 1;
      const ok = suitesIn(hand, t.c.length).filter(w => suiteTop(w, g.revd) > ts);
      ok.sort((a, b) => a.filter(c => !single(c)).length - b.filter(c => !single(c)).length || suiteTop(a, g.revd) - suiteTop(b, g.revd));
      return ok[0] || null;
    }
    if (!t && g.suites && gs.length > 2) {  // ouvrir avec une longue suite de cartes isolées et basses
      const single = c => gs.find(x => x.r === rank(c)).c.length === 1;
      const runs = suitesIn(hand, 0).filter(w => w.every(single) && suiteTop(w, g.revd) <= 12);
      runs.sort((a, b) => b.length - a.length || suiteTop(a, g.revd) - suiteTop(b, g.revd));
      if (runs[0]) return runs[0];
    }
    if (!t) {
      // fin de main : la plus forte d'abord pour garder la main, puis la dernière combinaison
      if (gs.length === 1) return gs[0].c.slice();
      if (gs.length === 2 && gs[1].s === TOP) return gs[1].c.slice();
      const low = gs.filter(x => x.s < TOP);
      const pick = low.length ? low[0] : gs[0];
      return pick.c.slice();
    }
    const n = t.c.length, ts = str(rank(t.c[0]), g.revd);
    if (g.forced != null) { const gr = gs.find(x => x.r === g.forced); return gr && gr.c.length >= n ? gr.c.slice(0, n) : null; }
    const cand = gs.filter(x => x.c.length >= n && (x.s > ts || (g.ourien && x.s === ts && x.c.length === n)));
    if (!cand.length) return null;
    const after = hand.length - n;
    const ok = cand.filter(x => {
      if (x.s === TOP) return after <= 3 || ts >= 13 || gs.length <= 3;    // on garde ses 2 pour la fin ou pour couper une grosse carte
      if (x.c.length > n) return x.s >= 11 || after <= 4;                   // on casse une paire seulement pour une grosse carte
      return true;
    });
    if (!ok.length) return null;
    ok.sort((a, b) => (a.c.length > n) - (b.c.length > n) || a.s - b.s);
    return ok[0].c.slice(0, n);
  }
  function due(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'play' || !isBot(s, g.turn)) return false;
    return now >= (g.at || 0) + BOT_MS + (g.pile.length ? 0 : g.last ? LAST_MS : 0);
  }
  function tick(s, now) {
    if (!due(s, now)) return false;
    const g = s.game, id = g.turn, m = botMove(g, id);
    if (m && canPlay(g, id, m)) play(s, id, m, now);
    else if (g.pile.length) pass(s, id, now);
    else play(s, id, groups(g.hands[id], g.revd)[0].c.slice(), now);
    return true;
  }

  const President = { MINP, MAXP, DEF, MIN_SUITE, isSet, isSuite, suiteTop, suitesIn, DONNES, SUITS, SYM, SNAME, OPENER, ROLES, COMBO, TOP,
    suit, rank, label, rankLabel, longName, comboName, plural, str, sortHand, deck, shuffle, roleOf, roleNow, groups,
    BOT_MS, LAST_MS, isBot, addBot, botGive, botMove, due, tick,
    newRoom, join, rename: join, removePlayer, move, setSettings, ranking, player, nameOf, cfg,
    start, deal, give, ungive, swapOf, top, why, canPlay, play, pass, nextTurn, active, actives, endHand, next, toLobby, winners };
  if (typeof module !== 'undefined') module.exports = President;
  root.President = President;
})(typeof window !== 'undefined' ? window : globalThis);
