/* Pioche ! — règles du jeu (fonctions pures sur l'état, testées par tests/pioche.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).

   Jeu de défausse : on pose une carte de la même couleur ou de la même valeur que celle du dessus,
   sinon on pioche. Le premier qui n'a plus de cartes gagne la manche et marque les points des cartes des autres.
   Paquet de 108 cartes, 4 couleurs (Framboise, Citron, Menthe, Myrtille) :
     par couleur un 0, deux de chaque 1…9, deux « Saute », deux « Demi-tour », deux « +2 » ;
     plus 4 « Caméléon » (on choisit la couleur) et 4 « Caméléon +4 ».
   Quand il ne reste qu'une carte, il faut annoncer « Dernière ! » ; sinon un autre peut « Contrer » : 2 cartes de pénalité.

   Cartes : chaîne « couleur + valeur + ':' + numéro unique », ex. « F7:12 ».
   Couleur F (framboise) C (citron) M (menthe) B (myrtille) ou X (caméléon) ;
   valeur 0…9, S (saute), I (demi-tour), D (+2), W (caméléon), P (caméléon +4).
   Places : s.game.order ; s.game.dir = 1 (sens de la liste) ou -1. */
(function (root) {
  const MINP = 2, MAXP = 10;
  const COLS = ['F', 'C', 'M', 'B'];
  const CNAME = { F: 'framboise', C: 'citron', M: 'menthe', B: 'myrtille' };
  const VNAME = { S: 'Saute', I: 'Demi-tour', D: '+2', W: 'Caméléon', P: 'Caméléon +4' };
  const DEALS = [7, 5, 10];
  const GOALS = [0, 200, 500];                           // 0 = une seule manche
  const DEF = { deal: 7, goal: 200, stack: 0 };          // stack : cumul des +2 / +4
  const PENALTY = 2;
  const BOT_NAMES = ['Gaston', 'Lulu', 'Hector', 'Mimi', 'Firmin', 'Zaza', 'Barnabé', 'Ginette', 'Odette'];
  const BOT_MS = 1000;         // un robot réfléchit un peu avant de jouer
  const CATCH_MS = 2500;       // délai laissé pour annoncer « Dernière ! » avant que les robots contrent
  const FORGET = 0.12;         // un robot oublie parfois d'annoncer

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name + (p.bot ? ' 🤖' : '') : '?'; };
  const isBot = (s, id) => { const p = player(s, id); return !!(p && p.bot); };
  const cfg = s => Object.assign({}, DEF, s.settings);

  /* ---------- Cartes ---------- */
  const col = c => c[0];
  const val = c => c.slice(1, c.indexOf(':'));
  const isWild = c => c[0] === 'X';
  const isNum = c => /^[0-9]$/.test(val(c));
  const isAction = c => 'SID'.includes(val(c));
  const points = c => isWild(c) ? 50 : isNum(c) ? +val(c) : 20;
  const label = c => isNum(c) ? val(c) : { S: '⊘', I: '⇄', D: '+2', W: '★', P: '+4' }[val(c)];
  const longName = c => isWild(c) ? VNAME[val(c)] : (VNAME[val(c)] || val(c)) + ' ' + CNAME[col(c)];
  const ORDER = 'F C M B X'.split(' '), VORD = '0123456789SIDWP';
  const sortHand = h => h.slice().sort((a, b) => ORDER.indexOf(col(a)) - ORDER.indexOf(col(b)) || VORD.indexOf(val(a)) - VORD.indexOf(val(b)) || a.localeCompare(b));
  function deck() {
    const out = []; let k = 0;
    for (const c of COLS) {
      out.push(c + '0:' + k++);
      for (const v of '123456789SID') { out.push(c + v + ':' + k++); out.push(c + v + ':' + k++); }
    }
    for (let i = 0; i < 4; i++) out.push('XW:' + k++);
    for (let i = 0; i < 4; i++) out.push('XP:' + k++);
    return out;
  }
  function shuffle(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* ---------- Salle et joueurs ---------- */
  function newRoom(code, hostId, name, now) {
    return { code, v: 1, ts: now || 0, hostId, players: [{ id: hostId, name: clean(name), score: 0, wins: 0 }], settings: Object.assign({}, DEF), game: null, parties: 0 };
  }
  function join(s, id, name) {
    const p = player(s, id), n = clean(name);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris.');
    if (p) { p.name = n; return s; }
    if (s.game && s.game.phase !== 'end') throw uerr('Une partie est en cours : attends la fin pour rejoindre.');
    if (s.players.length >= MAXP) throw uerr('La table est complète (' + MAXP + ' joueurs).');
    s.players.push({ id, name: n, score: 0, wins: 0 });
    return s;
  }
  function addBot(s) {
    if (s.game && s.game.phase !== 'end') throw uerr('On ajoute les robots entre deux parties.');
    if (s.players.length >= MAXP) throw uerr('La table est complète (' + MAXP + ' joueurs).');
    const taken = s.players.map(p => p.name.toLowerCase());
    const name = BOT_NAMES.find(n => !taken.includes(n.toLowerCase())) || 'Robot ' + (s.players.length + 1);
    let k = 1; while (player(s, 'bot' + k)) k++;
    s.players.push({ id: 'bot' + k, name, score: 0, wins: 0, bot: true });
    return s;
  }
  function removePlayer(s, id) {
    const p = player(s, id);
    s.players = s.players.filter(x => x.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = (s.players.find(x => !x.bot) || s.players[0]).id;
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
    if ('deal' in patch && DEALS.includes(+patch.deal)) st.deal = +patch.deal;
    if ('goal' in patch && GOALS.includes(+patch.goal)) st.goal = +patch.goal;
    if ('stack' in patch) st.stack = +patch.stack ? 1 : 0;
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score || (b.wins || 0) - (a.wins || 0));

  /* ---------- Partie ---------- */
  function start(s, now, rnd) {
    const n = s.players.length;
    if (n < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs (ajoute un robot).');
    if (n > MAXP) throw uerr('Au plus ' + MAXP + ' joueurs.');
    const st = cfg(s);
    s.players.forEach(p => { p.score = 0; p.wins = 0; });
    s.parties = (s.parties || 0) + 1;
    s.notice = null;
    s.game = { p: s.parties, n: -1, order: s.players.map(p => p.id), deal: st.deal, goal: st.goal, stack: st.stack, hist: [] };
    deal(s, now, rnd);
    return s;
  }
  const seatAt = (g, id, k) => { const L = g.order.length; return g.order[(((g.order.indexOf(id) + k * g.dir) % L) + L) % L]; };
  const nextSeat = (g, id) => seatAt(g, id, 1);
  function deal(s, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game, k = g.order.length;
    g.n++;
    g.dealer = g.n % k;
    g.dir = 1;
    const d = shuffle(deck(), rnd);
    g.hands = {}; g.order.forEach((id, i) => { g.hands[id] = sortHand(d.slice(i * g.deal, (i + 1) * g.deal)); });
    g.deck = d.slice(k * g.deal);
    // on retourne la première carte « chiffre » de la pioche
    const i = g.deck.findIndex(isNum);
    g.pile = g.deck.splice(i, 1);
    g.color = col(g.pile[0]);
    g.pending = 0; g.drawn = null; g.one = null; g.pre = null;
    g.turn = g.order[(g.dealer + 1) % k];
    g.act = { t: 'start', id: g.turn, at: now || 0 };
    g.res = null; g.at = now || 0; g.moves = 0;
    g.phase = 'play';
  }
  const top = g => g.pile[g.pile.length - 1];
  // pioche n cartes (on remélange la défausse si besoin) ; renvoie les cartes piochées
  function drawCards(g, id, n, rnd) {
    const got = [];
    for (let i = 0; i < n; i++) {
      if (!g.deck.length) {
        if (g.pile.length <= 1) break;
        const t = g.pile.pop();
        g.deck = shuffle(g.pile, rnd || Math.random);
        g.pile = [t];
        g.reshuffled = (g.reshuffled || 0) + 1;
      }
      got.push(g.deck.pop());
    }
    g.hands[id] = sortHand(g.hands[id].concat(got));
    return got;
  }
  // une carte peut-elle être posée maintenant ?
  function canPlay(g, c) {
    const t = top(g);
    if (g.pending) return val(c) === 'P' || (val(c) === 'D' && val(t) === 'D');
    if (isWild(c)) return true;
    return col(c) === g.color || (!isWild(t) && val(c) === val(t));
  }
  function legal(g, id) {
    if (g.phase !== 'play' || g.turn !== id) return [];
    if (g.drawn) return g.hands[id].includes(g.drawn) && canPlay(g, g.drawn) ? [g.drawn] : [];
    return g.hands[id].filter(c => canPlay(g, c));
  }
  function whyNot(g, id, c) {
    if (g.turn !== id) return 'Ce n’est pas ton tour.';
    if (g.drawn) return 'Tu viens de piocher : tu peux seulement poser la carte piochée, ou garder.';
    if (g.pending) return 'Il faut répondre au ' + (val(top(g)) === 'P' ? '+4 avec un +4' : '+2 avec un +2 ou un +4') + ', ou piocher ' + g.pending + '.';
    return 'Il faut la même couleur (' + CNAME[g.color] + ')' + (isWild(top(g)) ? '' : ' ou la même valeur') + ', ou un Caméléon.';
  }
  // fin de la fenêtre pour contrer : dès que quelqu'un d'autre agit
  function closeWindow(g) { g.one = null; }

  function play(s, id, c, color, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'play') throw uerr('Ce n’est pas le moment de jouer.');
    if (g.turn !== id) throw uerr('Ce n’est pas ton tour.');
    if (!g.hands[id].includes(c)) throw uerr('Tu n’as pas cette carte.');
    if (!legal(g, id).includes(c)) throw uerr(whyNot(g, id, c));
    if (isWild(c) && !COLS.includes(color)) throw uerr('Choisis une couleur.');
    const called = g.pre === id;
    closeWindow(g); g.pre = null; g.drawn = null;
    g.hands[id] = g.hands[id].filter(x => x !== c);
    g.pile.push(c);
    g.color = isWild(c) ? color : col(c);
    g.at = now || 0; g.moves++;
    g.act = { t: 'play', id, c, color: g.color, at: g.at };
    const v = val(c), L = g.order.length;
    const left = g.hands[id].length;
    if (left === 1) g.one = { id, called, at: g.at };
    if (v === 'I') { g.dir = -g.dir; }
    // effets sur le joueur suivant
    let nxt = nextSeat(g, id);
    if (v === 'I' && L === 2) nxt = id;                 // à deux, le demi-tour fait rejouer
    if (v === 'S') { g.act.victim = nxt; nxt = nextSeat(g, nxt); }
    if (v === 'D' || v === 'P') {
      const n = v === 'D' ? 2 : 4;
      if (g.stack && left) { g.pending += n; }
      else {
        const victim = nxt;
        drawCards(g, victim, g.pending + n, rnd);
        g.act.victim = victim; g.act.n = g.pending + n; g.pending = 0;
        nxt = nextSeat(g, victim);
      }
    }
    if (!left) return endRound(s, id);
    g.turn = nxt;
    return s;
  }
  // piocher : 1 carte (on peut ensuite la poser si elle va), ou toutes les cartes du cumul
  function draw(s, id, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'play') throw uerr('Ce n’est pas le moment.');
    if (g.turn !== id) throw uerr('Ce n’est pas ton tour.');
    if (g.drawn) throw uerr('Tu as déjà pioché.');
    closeWindow(g); g.pre = null;
    g.at = now || 0; g.moves++;
    if (g.pending) {
      const n = g.pending; g.pending = 0;
      const got = drawCards(g, id, n, rnd);
      g.act = { t: 'draw', id, n: got.length, at: g.at };
      g.turn = nextSeat(g, id);
      return s;
    }
    const got = drawCards(g, id, 1, rnd);
    g.act = { t: 'draw', id, n: got.length, at: g.at };
    if (got.length && canPlay(g, got[0])) { g.drawn = got[0]; return s; }
    g.act.pass = true;
    g.turn = nextSeat(g, id);
    return s;
  }
  // garder la carte piochée et passer
  function pass(s, id, now) {
    const g = s.game;
    if (!g || g.phase !== 'play' || g.turn !== id || !g.drawn) throw uerr('Il faut d’abord piocher.');
    g.drawn = null; g.pre = null; g.at = now || 0;
    g.act = { t: 'pass', id, at: g.at };
    g.turn = nextSeat(g, id);
    return s;
  }
  // « Dernière ! » : avec 2 cartes à son tour (avant de poser), ou juste après avec 1 carte
  function announce(s, id, now) {
    const g = s.game;
    if (!g || g.phase !== 'play') throw uerr('Ce n’est pas le moment.');
    const n = g.hands[id] ? g.hands[id].length : 0;
    if (n === 1 && g.one && g.one.id === id) { if (!g.one.called) { g.one.called = true; g.act = { t: 'call', id, at: now || 0 }; } return s; }
    if (n === 1) return s; // déjà à l'abri
    if (n === 2 && g.turn === id) { g.pre = id; return s; }
    throw uerr('On annonce « Dernière ! » quand il ne reste plus qu’une carte (ou en posant l’avant-dernière).');
  }
  // contrer quelqu'un qui n'a pas annoncé : il pioche 2 cartes
  function counter(s, by, target, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'play' || !g.one || g.one.id !== target || g.one.called || by === target) throw uerr('Trop tard !');
    g.one = null;
    drawCards(g, target, PENALTY, rnd);
    g.at = Math.max(g.at, now || 0);
    g.act = { t: 'counter', id: by, victim: target, n: PENALTY, at: now || 0 };
    return s;
  }
  const canCounter = (g, by) => !!(g && g.phase === 'play' && g.one && !g.one.called && g.one.id !== by);

  function endRound(s, w) {
    const g = s.game, pts = {};
    let tot = 0;
    for (const id of g.order) { pts[id] = g.hands[id].reduce((a, c) => a + points(c), 0); if (id !== w) tot += pts[id]; }
    const p = player(s, w); if (p) { p.score += tot; p.wins = (p.wins || 0) + 1; }
    g.res = { w, tot, left: pts };
    g.hist.push({ w, tot });
    g.turn = null; g.one = null; g.pre = null; g.drawn = null; g.pending = 0;
    g.phase = !g.goal || s.players.some(x => x.score >= g.goal) ? 'end' : 'score';
    return s;
  }
  function next(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'score') return false;
    deal(s, now, rnd);
    return s;
  }
  function toLobby(s) { s.game = null; return s; }
  const winners = s => { const r = ranking(s), a = r[0]; return r.filter(p => p.score === a.score && (p.wins || 0) === (a.wins || 0)); };

  // la dernière action, en une phrase (me : l'id du lecteur, pour dire « tu »)
  function actText(s, me) {
    const g = s.game, a = g && g.act;
    if (!a) return '';
    const who = id => id === me ? 'Tu' : nameOf(s, id), whom = id => id === me ? 'toi' : nameOf(s, id);
    const subj = id => id === me ? 'tu' : nameOf(s, id);
    const cards = n => n + ' carte' + (n > 1 ? 's' : '');
    if (a.t === 'start') return 'Manche ' + (g.n + 1) + ' : ' + (a.id === me ? 'tu commences' : nameOf(s, a.id) + ' commence') + '.';
    if (a.t === 'draw') return who(a.id) + ' pioche' + (a.id === me ? 's' : '') + ' ' + cards(a.n) + (a.pass ? ' et passe' + (a.id === me ? 's' : '') : '') + '.';
    if (a.t === 'pass') return who(a.id) + ' garde' + (a.id === me ? 's' : '') + (a.id === me ? ' ta' : ' sa') + ' carte et passe' + (a.id === me ? 's' : '') + '.';
    if (a.t === 'call') return who(a.id) + ' annonce' + (a.id === me ? 's' : '') + ' « Dernière ! »';
    if (a.t === 'counter') return who(a.id) + ' contre' + (a.id === me ? 's' : '') + ' ' + whom(a.victim) + ' : « Dernière ! » oubliée, ' + cards(a.n) + ' de pénalité !';
    let t = who(a.id) + ' pose' + (a.id === me ? 's' : '') + ' ' + longName(a.c);
    if (isWild(a.c)) t += ' et choisi' + (a.id === me ? 's' : 't') + ' ' + CNAME[a.color];
    if (val(a.c) === 'S') t += ' : ' + subj(a.victim) + (a.victim === me ? ' passes ton' : ' passe son') + ' tour';
    if (val(a.c) === 'I') t += ' : changement de sens';
    if (a.victim && a.n) t += ' : ' + subj(a.victim) + ' pioche' + (a.victim === me ? 's' : '') + ' ' + a.n;
    else if ((val(a.c) === 'D' || val(a.c) === 'P') && g.pending) t += ' : ' + g.pending + ' à piocher, sauf si on renchérit';
    return t + '.';
  }

  /* ---------- Robots ---------- */
  // couleur préférée : celle dont on a le plus de cartes (hors caméléons)
  function favColor(hand) {
    const n = { F: 0, C: 0, M: 0, B: 0 };
    hand.forEach(c => { if (!isWild(c)) n[col(c)] += 1 + points(c) / 60; });
    return COLS.slice().sort((a, b) => n[b] - n[a])[0];
  }
  function botMove(g, id) {
    const L = legal(g, id), hand = g.hands[id];
    if (!L.length) return g.drawn ? { t: 'pass' } : { t: 'draw' };
    const nxt = nextSeat(g, id), danger = (g.hands[nxt] || []).length <= 2;
    const rest = c => hand.filter(x => x !== c);
    const score = c => {
      if (isWild(c)) return val(c) === 'P' ? (danger ? 30 : -40) : -20;        // garder les caméléons pour la fin
      let x = points(c);                                                        // se débarrasser des grosses cartes
      if (isAction(c)) x += danger ? 40 : 2;
      x += 3 * rest(c).filter(o => !isWild(o) && col(o) === col(c)).length;      // garder la main dans sa couleur
      return x;
    };
    const c = L.slice().sort((a, b) => score(b) - score(a))[0];
    return { t: 'play', c, color: isWild(c) ? favColor(rest(c)) : null };
  }
  // y a-t-il un robot qui doit agir ? (contre, puis son tour)
  function catcher(s, g) {
    if (!g.one || g.one.called) return null;
    return g.order.find(x => x !== g.one.id && isBot(s, x)) || null;
  }
  function due(s, now) {
    const g = s.game;
    if (!g || g.phase !== 'play') return false;
    if (catcher(s, g) && now >= g.one.at + CATCH_MS) return true;
    if (!isBot(s, g.turn)) return false;
    const wait = g.one && !g.one.called && g.one.id !== g.turn ? CATCH_MS + 600 : BOT_MS;
    return now >= (g.at || 0) + wait;
  }
  function tick(s, now, rnd) {
    if (!due(s, now)) return false;
    rnd = rnd || Math.random;
    const g = s.game, cb = catcher(s, g);
    if (cb && now >= g.one.at + CATCH_MS) { counter(s, cb, g.one.id, now, rnd); return true; }
    const id = g.turn, m = botMove(g, id);
    if (m.t === 'draw') draw(s, id, now, rnd);
    else if (m.t === 'pass') pass(s, id, now);
    else {
      if (g.hands[id].length === 2 && rnd() >= FORGET) g.pre = id;
      play(s, id, m.c, m.color, now, rnd);
    }
    return true;
  }

  const Pioche = { MINP, MAXP, DEF, DEALS, GOALS, COLS, CNAME, VNAME, PENALTY, BOT_MS, CATCH_MS,
    col, val, isWild, isNum, isAction, points, label, longName, sortHand, deck, shuffle, top,
    isBot, addBot, botMove, favColor, due, tick,
    newRoom, join, rename: join, removePlayer, move, setSettings, ranking, player, nameOf, cfg,
    actText, start, deal, nextSeat, seatAt, drawCards, canPlay, legal, whyNot, play, draw, pass, announce, counter, canCounter, endRound, next, toLobby, winners };
  if (typeof module !== 'undefined') module.exports = Pioche;
  root.Pioche = Pioche;
})(typeof window !== 'undefined' ? window : globalThis);
