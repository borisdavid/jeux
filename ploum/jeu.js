/* Ploum — règles du jeu (fonctions pures sur l'état, testées par tests/ploum.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).

   Jeu de plis à annonces, sans atout, avec un jeu de 52 cartes. Première manche : le plus de cartes possible
   (autant pour chacun), puis une carte de moins à chaque manche jusqu'à la manche à 1 carte.
   Chaque manche : chacun annonce le nombre de plis qu'il va faire (le dernier à parler ne peut pas annoncer
   ce qui ferait tomber la somme des paris sur le nombre de cartes en main), puis on joue.
   Pari réussi (exactement) : pari + 10 points (option : 5 seulement pour un 0 réussi) ; raté : 0.
   Manche à 1 carte : on ne voit pas sa carte, mais on voit celles des autres.
   Option « aller-retour » : après la descente, on refait une manche à 1 carte puis on remonte jusqu'au maximum.
   Le plus gros score gagne.

   Cartes : chaîne « couleur + valeur », couleur C (trèfle) K (carreau) P (pique) H (cœur), valeur 2…14 (V=11, D=12, R=13, A=14).
   Places : s.game.order, dans le sens du jeu ; le donneur tourne d'une place à chaque manche, le joueur à sa gauche parie en premier. */
(function (root) {
  const MINP = 3, MAXP = 8;
  const SUITS = ['C', 'K', 'P', 'H'];                // ordre d'affichage : alterne noir / rouge
  const SYM = { C: '♣', K: '♦', P: '♠', H: '♥' };
  const SNAME = { C: 'trèfle', K: 'carreau', P: 'pique', H: 'cœur' };
  const RNAME = { 11: 'V', 12: 'D', 13: 'R', 14: 'A' };
  const STARTS = [0, 10, 7, 5];                       // 0 = le maximum
  const DEF = { zero: 0, back: 0, start: 0 };         // zero : 0 réussi = 5 pts ; back : aller-retour ; start : cartes à la 1re manche
  const BONUS = 10, ZERO_PTS = 5;
  const BOT_NAMES = ['Gaston', 'Lulu', 'Hector', 'Mimi', 'Firmin', 'Zaza', 'Barnabé', 'Ginette'];
  const SMALL = 0.65;            // avec 2-3 cartes, un as se fait souvent défausser : on minore
  const BOT_MS = 900;          // un robot réfléchit un peu avant de jouer
  const LAST_MS = 1600;        // le pli ramassé reste affiché ce temps-là

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name + (p.bot ? ' 🤖' : '') : '?'; };
  const isBot = (s, id) => { const p = player(s, id); return !!(p && p.bot); };
  const cfg = s => Object.assign({}, DEF, s.settings);
  const maxCards = n => Math.floor(52 / n);

  /* ---------- Cartes ---------- */
  const suit = c => c[0];
  const rank = c => +c.slice(1);
  const label = c => (RNAME[rank(c)] || rank(c)) + SYM[suit(c)];
  const longName = c => ({ 11: 'valet', 12: 'dame', 13: 'roi', 14: 'as' }[rank(c)] || rank(c)) + ' de ' + SNAME[suit(c)];
  const sortHand = h => h.slice().sort((a, b) => SUITS.indexOf(suit(a)) - SUITS.indexOf(suit(b)) || rank(a) - rank(b));
  function deck() {
    const out = [];
    for (const s of SUITS) for (let r = 2; r <= 14; r++) out.push(s + r);
    return out;
  }
  function shuffle(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const nextSeat = (g, id) => g.order[(g.order.indexOf(id) + 1) % g.order.length];
  // nombre de cartes de chaque manche : max, max-1, … 1 (puis 1, 2, … max en aller-retour)
  function schedule(n, st) {
    const top = st.start && st.start < maxCards(n) ? st.start : maxCards(n), out = [];
    for (let k = top; k >= 1; k--) out.push(k);
    if (st.back) for (let k = 1; k <= top; k++) out.push(k);
    return out;
  }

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
    if ('zero' in patch) st.zero = +patch.zero ? 1 : 0;
    if ('back' in patch) st.back = +patch.back ? 1 : 0;
    if ('start' in patch && STARTS.includes(+patch.start)) st.start = +patch.start;
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score);

  /* ---------- Partie ---------- */
  function start(s, now, rnd) {
    const n = s.players.length;
    if (n < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs.');
    if (n > MAXP) throw uerr('Au plus ' + MAXP + ' joueurs.');
    const st = cfg(s);
    s.players.forEach(p => { p.score = 0; p.made = 0; });
    s.parties = (s.parties || 0) + 1;
    s.notice = null;
    s.game = { p: s.parties, n: -1, order: s.players.map(p => p.id), seq: schedule(n, st), zero: st.zero, back: st.back, hist: [] };
    deal(s, now, rnd);
    return s;
  }
  // ordre de parole : à partir du joueur à gauche du donneur
  const bidOrder = g => g.order.map((_, i) => g.order[(g.dealer + 1 + i) % g.order.length]);
  function deal(s, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game, k = g.order.length;
    g.n++;
    g.cards = g.seq[g.n];
    g.blind = g.cards === 1;
    g.dealer = g.n % k;
    const d = shuffle(deck(), rnd);
    g.hands = {}; g.order.forEach((id, i) => { g.hands[id] = sortHand(d.slice(i * g.cards, (i + 1) * g.cards)); });
    g.bids = {}; g.bidSeq = [];
    g.won = {}; g.order.forEach(id => { g.won[id] = 0; });
    g.trick = []; g.last = null; g.tn = 0; g.played = [];
    g.res = null; g.at = now || 0;
    g.phase = 'bid'; g.turn = bidOrder(g)[0];
  }
  const bidSum = g => Object.values(g.bids).reduce((a, b) => a + b, 0);
  // valeur interdite au dernier à parier (ou null)
  function forbidden(g, id) {
    if (g.bidSeq.length !== g.order.length - 1 || g.bids[id] != null) return null;
    const f = g.cards - bidSum(g);
    return f >= 0 && f <= g.cards ? f : null;
  }
  function bidOptions(g, id) {
    const f = forbidden(g, id), out = [];
    for (let b = 0; b <= g.cards; b++) if (b !== f) out.push(b);
    return out;
  }
  function bid(s, id, b, now) {
    const g = s.game;
    if (!g || g.phase !== 'bid') throw uerr('Ce n’est pas le moment de parier.');
    if (g.turn !== id) throw uerr('Ce n’est pas ton tour de parier.');
    b = +b;
    if (!Number.isInteger(b) || b < 0 || b > g.cards) throw uerr('Pari entre 0 et ' + g.cards + '.');
    if (b === forbidden(g, id)) throw uerr('Interdit : la somme des paris ne doit pas faire ' + g.cards + ' (tout le monde ne peut pas gagner).');
    g.bids[id] = b; g.bidSeq.push(id); g.at = now || 0;
    if (g.bidSeq.length < g.order.length) { g.turn = nextSeat(g, id); return s; }
    // le plus gros pari commence ; à égalité, le premier qui l'a annoncé
    const hi = Math.max(...g.bidSeq.map(x => g.bids[x]));
    g.leader = g.bidSeq.find(x => g.bids[x] === hi);
    g.phase = 'play'; g.turn = g.leader;
    return s;
  }
  // cartes jouables par id
  function legal(g, id) {
    const h = g.hands[id] || [];
    if (!h.length || !g.trick.length) return h.slice();
    const ls = suit(g.trick[0].c), follow = h.filter(c => suit(c) === ls);
    return follow.length ? follow : h.slice();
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
    g.trick.push({ id, c }); g.played.push(c); g.at = now || 0;
    if (g.trick.length < g.order.length) { g.turn = nextSeat(g, id); return s; }
    const w = trickWinner(g.trick);
    g.won[w]++;
    g.last = { t: g.trick, w, at: now || 0 };
    g.trick = []; g.tn++;
    g.turn = w;
    if (g.order.every(x => !g.hands[x].length)) endRound(s);
    return s;
  }
  function whyNot(g, id, c) {
    if (g.trick.length) {
      const ls = suit(g.trick[0].c);
      if (g.hands[id].some(x => suit(x) === ls)) return 'Tu dois fournir à ' + SNAME[ls] + ' ' + SYM[ls] + '.';
    }
    return 'Carte non jouable.';
  }
  const points = (g, bet, won) => bet !== won ? 0 : bet === 0 && g.zero ? ZERO_PTS : bet + BONUS;
  function endRound(s) {
    const g = s.game, pts = {};
    for (const id of g.order) pts[id] = points(g, g.bids[id], g.won[id]);
    for (const id of g.order) { const p = player(s, id); if (p) { p.score += pts[id]; if (g.bids[id] === g.won[id]) p.made = (p.made || 0) + 1; } }
    g.res = { pts };
    g.hist.push({ k: g.cards, b: Object.assign({}, g.bids), w: Object.assign({}, g.won), pts });
    g.turn = null;
    g.phase = g.n + 1 >= g.seq.length ? 'end' : 'score';
  }
  function next(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'score') return false;
    deal(s, now, rnd);
    return s;
  }
  function toLobby(s) { s.game = null; return s; }
  const winners = s => { const hi = Math.max(...s.players.map(p => p.score)); return s.players.filter(p => p.score === hi); };

  /* ---------- Robots ---------- */
  // Les robots ne regardent que ce qu'un joueur voit : leur main (sauf à 1 carte : celles des autres), les paris et les cartes jouées.
  // probabilité qu'une carte donnée, absente de ma main, soit dans la main d'un adversaire
  // (avec beaucoup de cartes, les as et rois adverses tombent souvent avant : on minore)
  const inPlay = g => (g.cards <= 4 ? 1 : Math.max(0.6, 1 - (g.cards - 4) * 0.05)) * (g.order.length - 1) * g.cards / (52 - g.cards);
  function botEstimate(g, id) {
    const hand = g.hands[id], q = inPlay(g);
    let e = 0;
    for (const s of SUITS) {
      const mine = hand.filter(c => suit(c) === s).sort((a, b) => rank(b) - rank(a));
      mine.forEach((c, i) => {
        // cartes plus fortes de la couleur que je n'ai pas
        let hc = 0; for (let r = rank(c) + 1; r <= 14; r++) if (!hand.includes(s + r)) hc++;
        let p = Math.pow(1 - q, hc);
        // une petite carte dans une couleur longue finit parfois maîtresse
        const others = (13 - mine.length) * q / Math.max(1, g.order.length - 1);
        if (i >= Math.ceil(others) + 1 && mine.length >= 4) p = Math.max(p, 0.35);
        e += p * (i < 3 ? 1 : 0.8) * (g.cards <= 3 ? SMALL : 1);
      });
    }
    return e;
  }
  // manche à 1 carte : chance de gagner le pli avec une carte que je ne vois pas
  function blindChance(g, id) {
    const seen = g.order.filter(x => x !== id).map(x => g.hands[x][0]);
    const unseen = deck().filter(c => !seen.includes(c));
    const lead = g.bidSeq.find(x => g.bids[x] === 1);          // quelqu'un a déjà dit 1 : il entamera (sauf plus gros pari, impossible ici)
    if (lead) { const lc = g.hands[lead][0]; return unseen.filter(c => suit(c) === suit(lc) && rank(c) > rank(lc)).length / unseen.length; }
    // si je dis 1, c'est moi qui entame : je gagne si personne n'a plus fort dans ma couleur
    return unseen.filter(c => !seen.some(o => suit(o) === suit(c) && rank(o) > rank(c))).length / unseen.length;
  }
  function botBid(g, id) {
    const opts = bidOptions(g, id);
    const e = g.blind ? blindChance(g, id) : botEstimate(g, id);
    return opts.slice().sort((a, b) => Math.abs(a - e) - Math.abs(b - e) || b - a)[0];
  }
  function botMove(g, id) {
    const L = legal(g, id), hand = g.hands[id];
    if (L.length === 1) return L[0];
    const need = g.bids[id] - g.won[id];
    const known = new Set(g.played.concat(hand));
    const master = c => { for (let r = rank(c) + 1; r <= 14; r++) if (!known.has(suit(c) + r)) return false; return true; };
    const byR = a => a.slice().sort((x, y) => rank(x) - rank(y));
    const lo = a => byR(a)[0], hi = a => byR(a)[a.length - 1];
    if (!g.trick.length) {
      if (need > 0) {
        const m = L.filter(master); if (m.length) return hi(m);
        if (need >= hand.length) return hi(L);
        return lo(L);
      }
      return lo(L);
    }
    const ls = suit(g.trick[0].c);
    const top = g.trick.filter(x => suit(x.c) === ls).reduce((m, x) => Math.max(m, rank(x.c)), 0);
    const last = g.trick.length === g.order.length - 1;
    if (suit(L[0]) === ls) {
      const win = L.filter(c => rank(c) > top), under = L.filter(c => rank(c) < top);
      if (need > 0) {
        if (!win.length) return lo(L);
        if (last) return lo(win);
        const m = win.filter(master); return m.length ? lo(m) : hi(win);
      }
      if (under.length) return hi(under);
      return last ? hi(L) : lo(L);
    }
    // je ne peux pas fournir : je ne gagnerai pas ce pli
    return need > 0 ? lo(L) : hi(L);
  }
  function due(s, now) {
    const g = s.game;
    if (!g || (g.phase !== 'play' && g.phase !== 'bid') || !isBot(s, g.turn)) return false;
    return now >= (g.at || 0) + BOT_MS + (g.phase === 'play' && !g.trick.length && g.last ? LAST_MS : 0);
  }
  function tick(s, now) {
    if (!due(s, now)) return false;
    const g = s.game;
    if (g.phase === 'bid') bid(s, g.turn, botBid(g, g.turn), now);
    else play(s, g.turn, botMove(g, g.turn), now);
    return true;
  }

  const Ploum = { MINP, MAXP, DEF, STARTS, SUITS, SYM, SNAME, BONUS, ZERO_PTS,
    suit, rank, label, longName, sortHand, deck, shuffle, nextSeat, maxCards, schedule,
    BOT_MS, LAST_MS, isBot, addBot, botBid, botMove, botEstimate, blindChance, due, tick,
    newRoom, join, rename: join, removePlayer, move, setSettings, ranking, player, nameOf, cfg,
    start, deal, bidOrder, bidSum, forbidden, bidOptions, bid, legal, trickWinner, play, whyNot, points, endRound, next, toLobby, winners };
  if (typeof module !== 'undefined') module.exports = Ploum;
  root.Ploum = Ploum;
})(typeof window !== 'undefined' ? window : globalThis);
