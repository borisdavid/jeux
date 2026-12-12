/* Fine Équipe — règles du jeu (fonctions pures sur l'état, testées par tests/equipe.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).

   Poker coopératif (Texas Hold'em) : chacun reçoit 2 cartes, 5 cartes communes sont révélées en 3 temps (flop, turn, river).
   À chaque tour (avant le flop, flop, turn, river), des jetons numérotés de 1 au nombre de joueurs sont posés au centre.
   Sans parler de ses cartes, chacun prend le jeton qui correspond à la force qu'il prête à sa main (1 = la plus faible),
   au centre ou chez un autre joueur (qui doit alors en reprendre un). Le tour finit quand tout le monde a un jeton et se dit prêt.
   À l'abattage, on dévoile les mains dans l'ordre des jetons de la river : la manche est réussie si elles vont bien de la plus
   faible à la plus forte (deux mains de même force peuvent être dans un sens ou dans l'autre).
   L'équipe gagne avec 3 manches réussies (réglable) avant 3 manches ratées.
   Option « imprévus » : après une réussite, la manche suivante a une complication ; après un raté, un coup de pouce.

   Cartes : format de table-poker/cards.js, valeur (23456789TJQKA) + couleur (s h d c). Évaluation des mains : Cards.best. */
(function (root) {
  const Cards = typeof module !== 'undefined' && typeof require === 'function' && !root.Cards ? require('../table-poker/cards.js') : root.Cards;
  const MINP = 3, MAXP = 6;
  const GOALS = [2, 3, 4, 5];
  const DEF = { goal: 3, imp: 0 };
  const STREETS = ['Avant le flop', 'Flop', 'Turn', 'River'];
  const BOARD_N = [0, 3, 4, 5];
  const BOT_NAMES = ['Gaston', 'Lulu', 'Hector', 'Mimi', 'Firmin', 'Zaza'];
  const BOT_MS = 1100;
  const SHOW_MS = 1300;        // chaque main se dévoile l'une après l'autre à l'abattage
  const CATS = ['Hauteur', 'Paire', 'Double paire', 'Brelan', 'Quinte', 'Couleur', 'Full', 'Carré', 'Quinte flush'];
  const MODS = {
    lourde: { kind: 'comp', name: 'Main lourde', emo: '🎒', txt: 'Chacun reçoit 3 cartes et en jette une juste après le flop.' },
    sansvol: { kind: 'comp', name: 'Chacun pour soi', emo: '🔒', txt: 'Pas de vol : on ne prend un jeton qu’au centre.' },
    envers: { kind: 'comp', name: 'Tête en bas', emo: '🙃', txt: 'Les jetons s’inversent : le 1 va à la main la plus forte.' },
    muet: { kind: 'comp', name: 'Sans échauffement', emo: '🤐', txt: 'Pas de jetons avant le flop : on commence directement au flop.' },
    rejoue: { kind: 'pouce', name: 'Seconde chance', emo: '🔄', txt: 'Après le flop, chacun peut changer une de ses cartes contre une carte du paquet.' },
    fauxpas: { kind: 'pouce', name: 'Droit à l’erreur', emo: '🩹', txt: 'À l’abattage, une erreur d’ordre est pardonnée.' },
    annonce: { kind: 'pouce', name: 'Annonce', emo: '📣', txt: 'Au turn, l’appli annonce la combinaison de chacun (paire, couleur…).' }
  };
  const COMPS = Object.keys(MODS).filter(k => MODS[k].kind === 'comp');
  const POUCES = Object.keys(MODS).filter(k => MODS[k].kind === 'pouce');

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name + (p.bot ? ' 🤖' : '') : '?'; };
  const isBot = (s, id) => { const p = player(s, id); return !!(p && p.bot); };
  const cfg = s => Object.assign({}, DEF, s.settings);
  function shuffle(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* ---------- Salle et joueurs ---------- */
  function newRoom(code, hostId, name, now) {
    return { code, v: 1, ts: now || 0, hostId, players: [{ id: hostId, name: clean(name) }], settings: Object.assign({}, DEF), game: null, parties: 0 };
  }
  function join(s, id, name) {
    const p = player(s, id), n = clean(name);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris.');
    if (p) { p.name = n; return s; }
    if (s.game && s.game.phase !== 'end') throw uerr('Une partie est en cours : attends la fin pour rejoindre.');
    if (s.players.length >= MAXP) throw uerr('L’équipe est complète (' + MAXP + ' joueurs).');
    s.players.push({ id, name: n });
    return s;
  }
  function addBot(s) {
    if (s.game && s.game.phase !== 'end') throw uerr('On ajoute les robots entre deux parties.');
    if (s.players.length >= MAXP) throw uerr('L’équipe est complète (' + MAXP + ' joueurs).');
    const taken = s.players.map(p => p.name.toLowerCase());
    const name = BOT_NAMES.find(n => !taken.includes(n.toLowerCase())) || 'Robot ' + (s.players.length + 1);
    let k = 1; while (player(s, 'bot' + k)) k++;
    s.players.push({ id: 'bot' + k, name, bot: true });
    return s;
  }
  function removePlayer(s, id) {
    const p = player(s, id);
    s.players = s.players.filter(x => x.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = (s.players.find(x => !x.bot) || s.players[0]).id;
    if (s.game && s.game.phase !== 'end') { s.game = null; s.notice = (p ? p.name : 'Un joueur') + ' a quitté l’équipe : partie arrêtée.'; }
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = cfg(s);
    if ('goal' in patch && GOALS.includes(+patch.goal)) st.goal = +patch.goal;
    if ('imp' in patch) st.imp = +patch.imp ? 1 : 0;
    return s;
  }

  /* ---------- Partie ---------- */
  function start(s, now, rnd) {
    const n = s.players.length;
    if (n < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs (ajoute des robots).');
    if (n > MAXP) throw uerr('Au plus ' + MAXP + ' joueurs.');
    const st = cfg(s);
    s.parties = (s.parties || 0) + 1;
    s.notice = null;
    s.game = { p: s.parties, n: 0, goal: st.goal, imp: st.imp, wins: 0, fails: 0, hist: [], mod: null, order: s.players.map(p => p.id) };
    deal(s, now, rnd);
    return s;
  }
  function deal(s, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game;
    g.n++;
    const d = shuffle(Cards.deck(), rnd), k = g.mod === 'lourde' ? 3 : 2;
    g.hands = {}; g.order.forEach(id => { g.hands[id] = d.splice(0, k); });
    g.board = d.splice(0, 5);
    g.deck = d;
    g.tok = [{}, {}, {}, {}];
    g.ready = {};
    g.ann = null; g.show = null; g.pick = null;
    g.phase = 'bet';
    g.st = 0;
    g.at = now || 0;
    if (g.mod === 'muet') enterStreet(g, 1, now);
    return s;
  }
  // nouveau tour d'enchères (k = 1 flop, 2 turn, 3 river)
  function enterStreet(g, k, now) {
    g.st = k; g.ready = {}; g.at = now || 0;
    if (k === 1 && (g.mod === 'lourde' || g.mod === 'rejoue')) { g.phase = 'pick'; g.pick = { type: g.mod === 'lourde' ? 'discard' : 'swap', done: {} }; }
    else g.phase = 'bet';
    if (k === 2 && g.mod === 'annonce') { g.ann = {}; g.order.forEach(id => { g.ann[id] = CATS[Cards.best(g.hands[id].concat(g.board.slice(0, 4)))[0]]; }); }
  }
  const boardNow = g => g.board.slice(0, g.phase === 'show' || g.phase === 'end' ? 5 : BOARD_N[g.st]);
  const holder = (g, k, num) => Object.keys(g.tok[k]).find(id => g.tok[k][id] === num) || null;
  const free = (g, k) => g.order.map((_, i) => i + 1).filter(n => !holder(g, k, n));

  // prendre le jeton num (au centre ou chez un autre joueur) ; le sien retourne au centre
  function take(s, id, num, now) {
    const g = s.game;
    if (!g || g.phase !== 'bet') throw uerr('Ce n’est pas le moment de prendre un jeton.');
    if (!g.order.includes(id)) throw uerr('Tu ne joues pas cette manche.');
    num = +num;
    if (!(num >= 1 && num <= g.order.length)) throw uerr('Jeton inconnu.');
    const t = g.tok[g.st], h = holder(g, g.st, num);
    if (h === id) return s;
    if (h && g.mod === 'sansvol') throw uerr('Chacun pour soi : pas de vol pendant cette manche, prends un jeton au centre.');
    if (h) delete t[h];
    t[id] = num;
    g.ready = {};
    g.at = now || 0;
    if (h) g.stole = { by: id, from: h, num, at: now || 0 };
    return s;
  }
  // reposer son jeton au centre
  function drop(s, id, now) {
    const g = s.game;
    if (!g || g.phase !== 'bet' || !(id in g.tok[g.st])) return s;
    delete g.tok[g.st][id];
    g.ready = {}; g.at = now || 0;
    return s;
  }
  function setReady(s, id, on, now) {
    const g = s.game;
    if (!g || g.phase !== 'bet') throw uerr('Ce n’est pas le moment.');
    if (on && !(id in g.tok[g.st])) throw uerr('Prends d’abord un jeton.');
    if (on) g.ready[id] = 1; else delete g.ready[id];
    settle(s, now);
    return s;
  }
  // tout le monde a un jeton et est prêt : on passe à la suite
  function settle(s, now) {
    const g = s.game;
    if (g.phase !== 'bet' || !g.order.every(id => id in g.tok[g.st] && g.ready[id])) return false;
    if (g.st < 3) enterStreet(g, g.st + 1, now);
    else showdown(s, now);
    return true;
  }
  // Main lourde : jeter une carte ; Seconde chance : changer une carte (ou null pour garder)
  function pick(s, id, card, now) {
    const g = s.game;
    if (!g || g.phase !== 'pick') throw uerr('Ce n’est pas le moment.');
    if (g.pick.done[id]) throw uerr('Déjà fait.');
    const h = g.hands[id];
    if (card != null && !h.includes(card)) throw uerr('Carte inconnue.');
    if (g.pick.type === 'discard') {
      if (card == null) throw uerr('Choisis la carte à jeter.');
      g.hands[id] = h.filter(c => c !== card);
    } else if (card != null) {
      g.hands[id] = h.map(c => c === card ? g.deck.shift() : c);
    }
    g.pick.done[id] = card == null ? 'keep' : 1;
    if (g.order.every(x => g.pick.done[x])) { g.phase = 'bet'; g.pick = null; g.at = now || 0; }
    return s;
  }

  // classement des mains et vérification de l'ordre des jetons de la river
  function showdown(s, now) {
    const g = s.game, n = g.order.length, inv = g.mod === 'envers';
    const sc = {}, names = {};
    g.order.forEach(id => { sc[id] = Cards.best(g.hands[id].concat(g.board)); names[id] = Cards.name(sc[id]); });
    // ordre d'abattage : du jeton qui annonce la main la plus faible à celui de la plus forte
    const seq = g.order.slice().sort((a, b) => inv ? g.tok[3][b] - g.tok[3][a] : g.tok[3][a] - g.tok[3][b]);
    const bad = [];
    for (let i = 0; i + 1 < n; i++) if (Cards.cmp(sc[seq[i]], sc[seq[i + 1]]) > 0) bad.push(i + 1);
    const ok = bad.length <= (g.mod === 'fauxpas' ? 1 : 0);
    // le vrai classement (rang 1 = la plus faible), égalités au même rang
    const rk = {};
    g.order.forEach(id => { rk[id] = 1 + g.order.filter(o => Cards.cmp(sc[o], sc[id]) < 0).length; });
    g.show = { at: now || 0, seq, sc, names, bad, ok, rk };
    if (ok) g.wins++; else g.fails++;
    g.hist.push({ ok, mod: g.mod });
    g.phase = 'show';
    g.at = now || 0;
    return s;
  }
  const over = g => g.wins >= g.goal || g.fails >= g.goal;
  // fin de l'animation d'abattage
  const shown = (g, now) => g.show && now >= g.show.at + SHOW_MS * (g.order.length + 0.5);
  function next(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'show') return false;
    if (over(g)) { g.phase = 'end'; return true; }
    rnd = rnd || Math.random;
    const last = g.hist[g.hist.length - 1];
    g.mod = g.imp ? (last.ok ? COMPS : POUCES)[Math.floor(rnd() * (last.ok ? COMPS : POUCES).length)] : null;
    deal(s, now, rnd);
    return true;
  }
  function toLobby(s) { s.game = null; return s; }

  /* ---------- Robots ---------- */
  // probabilité de battre une main adverse au hasard (tirages de Monte-Carlo sur les cartes inconnues)
  function strength(hand, board, iters, rnd) {
    rnd = rnd || Math.random; iters = iters || 220;
    const known = new Set(hand.concat(board));
    const rest = Cards.deck().filter(c => !known.has(c));
    let win = 0;
    for (let it = 0; it < iters; it++) {
      const d = rest.slice();
      const need = 2 + 5 - board.length;
      for (let i = 0; i < need; i++) { const j = i + Math.floor(rnd() * (d.length - i)); [d[i], d[j]] = [d[j], d[i]]; }
      const opp = d.slice(0, 2), b = board.concat(d.slice(2, need));
      const c = Cards.cmp(Cards.best(hand.concat(b)), Cards.best(opp.concat(b)));
      win += c > 0 ? 1 : c === 0 ? 0.5 : 0;
    }
    return win / iters;
  }
  // le jeton visé : la force estimée, ramenée au nombre de joueurs
  function botTarget(g, id, rnd) {
    const n = g.order.length, p = strength(g.hands[id].slice(0, 2), boardNow(g), 220, rnd);
    let t = Math.min(n, Math.max(1, Math.round(1 + p * (n - 1))));
    if (g.mod === 'envers') t = n + 1 - t;
    return t;
  }
  function botPick(g, id, rnd) {
    const h = g.hands[id], b = g.board.slice(0, 3);
    if (g.pick.type === 'discard') {
      let best = null, out = h[0];
      for (const c of h) { const sc = Cards.best(h.filter(x => x !== c).concat(b)); if (!best || Cards.cmp(sc, best) > 0) { best = sc; out = c; } }
      return out;
    }
    if (strength(h, b, 160, rnd) >= 0.4) return null;
    // changer la carte la plus basse si elle ne sert à rien
    const rv = c => '23456789TJQKA'.indexOf(c[0]);
    return h.slice().sort((a, c) => rv(a) - rv(c))[0];
  }
  // prochain robot qui a quelque chose à faire
  function botTodo(s) {
    const g = s.game;
    if (!g) return null;
    if (g.phase === 'pick') return g.order.find(id => isBot(s, id) && !g.pick.done[id]) || null;
    if (g.phase === 'bet') return g.order.find(id => isBot(s, id) && (!(id in g.tok[g.st]) || !g.ready[id])) || null;
    return null;
  }
  function due(s, now) {
    const g = s.game;
    return !!(g && botTodo(s) && now >= (g.at || 0) + BOT_MS);
  }
  function tick(s, now, rnd) {
    if (!due(s, now)) return false;
    const g = s.game, id = botTodo(s);
    if (g.phase === 'pick') { pick(s, id, botPick(g, id, rnd), now); return true; }
    if (!(id in g.tok[g.st])) {
      const t = botTarget(g, id, rnd), fr = free(g, g.st);
      // le robot ne vole pas : il prend le jeton libre le plus proche de son estimation
      const num = fr.slice().sort((a, b) => Math.abs(a - t) - Math.abs(b - t) || (t > (g.order.length + 1) / 2 ? b - a : a - b))[0];
      take(s, id, num, now);
      g.at = now || 0;
    } else setReady(s, id, true, now);
    return true;
  }

  const Equipe = { MINP, MAXP, DEF, GOALS, STREETS, BOARD_N, MODS, COMPS, POUCES, CATS, BOT_MS, SHOW_MS, Cards,
    newRoom, join, rename: join, addBot, removePlayer, setSettings, player, nameOf, isBot, cfg, shuffle,
    start, deal, take, drop, setReady, settle, pick, showdown, next, toLobby, over, shown, boardNow, holder, free,
    strength, botTarget, botPick, botTodo, due, tick };
  if (typeof module !== 'undefined') module.exports = Equipe;
  root.Equipe = Equipe;
})(typeof window !== 'undefined' ? window : globalThis);
