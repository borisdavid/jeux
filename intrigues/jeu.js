/* Intrigues — règles du jeu (fonctions pures sur l'état, testées par tests/intrigues.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).

   Jeu de déduction à une carte en main : à son tour, on pioche une carte et on en joue une des deux.
   Chaque personnage a un effet (deviner la carte d'un autre, regarder sa main, comparer, se protéger…).
   On est hors jeu si on se fait démasquer, si on perd une comparaison ou si l'on défausse la Princesse.
   La manche s'arrête quand il ne reste qu'un joueur, ou quand la pioche est vide (la plus forte carte gagne).
   Chaque manche gagnée rapporte un jeton de faveur ; on gagne la partie avec assez de jetons.

   Deux paquets :
     classique (16 cartes, 2 à 4 joueurs) : Garde ×5 (1), Prêtre ×2 (2), Baron ×2 (3), Servante ×2 (4),
       Prince ×2 (5), Roi (6), Comtesse (7), Princesse (8) ;
     étendu (21 cartes, 2 à 6 joueurs) : + Espionne ×2 (0), Chancelier ×2 (6), un 6e Garde,
       et Roi 7, Comtesse 8, Princesse 9.
     grande cour (32 cartes, 2 à 8 joueurs, obligatoire à 7 et 8) : le paquet classique + 3 Gardes,
       Assassin (0), Fou (0), Cardinal ×2 (2), Baronne ×2 (3), Courtisan ×2 (4), Comte ×2 (5),
       Connétable (6), Reine mère (7), Évêque (9) ; le Garde y nomme un nombre (pas 1).
   Cartes : chaîne « rôle + ':' + numéro », ex. « G:3 ». Rôles : S Espionne, G Garde, P Prêtre, B Baron,
   H Servante, N Prince, C Chancelier, R Roi, T Comtesse, X Princesse ;
   A Assassin, F Fou, K Cardinal, Y Baronne, U Courtisan, O Comte, Q Connétable, M Reine mère, E Évêque. */
(function (root) {
  const MINP = 2, MAXP = 8;
  // v : valeur et k : nombre d'exemplaires, pour les paquets [classique, étendu, grande cour]
  const ROLES = {
    S: { n: 'Espionne', a: 'l’Espionne', v: [null, 0, null], k: [0, 2, 0], i: '🗝️' },
    A: { n: 'Assassin', a: 'l’Assassin', v: [null, null, 0], k: [0, 0, 1], i: '🗡️' },
    F: { n: 'Fou', a: 'le Fou', v: [null, null, 0], k: [0, 0, 1], i: '🃏' },
    G: { n: 'Garde', a: 'le Garde', v: [1, 1, 1], k: [5, 6, 8], i: '⚔️' },
    P: { n: 'Prêtre', a: 'le Prêtre', v: [2, 2, 2], k: [2, 2, 2], i: '🕯️' },
    K: { n: 'Cardinal', a: 'le Cardinal', v: [null, null, 2], k: [0, 0, 2], i: '📿' },
    B: { n: 'Baron', a: 'le Baron', v: [3, 3, 3], k: [2, 2, 2], i: '⚖️' },
    Y: { n: 'Baronne', a: 'la Baronne', v: [null, null, 3], k: [0, 0, 2], i: '👁️' },
    H: { n: 'Servante', a: 'la Servante', v: [4, 4, 4], k: [2, 2, 2], i: '🛡️' },
    U: { n: 'Courtisan', a: 'le Courtisan', v: [null, null, 4], k: [0, 0, 2], i: '🎯' },
    N: { n: 'Prince', a: 'le Prince', v: [5, 5, 5], k: [2, 2, 2], i: '🎖️' },
    O: { n: 'Comte', a: 'le Comte', v: [null, null, 5], k: [0, 0, 2], i: '🏰' },
    C: { n: 'Chancelier', a: 'le Chancelier', v: [null, 6, null], k: [0, 2, 0], i: '📜' },
    R: { n: 'Roi', a: 'le Roi', v: [6, 7, 6], k: [1, 1, 1], i: '👑' },
    Q: { n: 'Connétable', a: 'le Connétable', v: [null, null, 6], k: [0, 0, 1], i: '🐎' },
    T: { n: 'Comtesse', a: 'la Comtesse', v: [7, 8, 7], k: [1, 1, 1], i: '🌹' },
    M: { n: 'Reine mère', a: 'la Reine mère', v: [null, null, 7], k: [0, 0, 1], i: '🦚' },
    X: { n: 'Princesse', a: 'la Princesse', v: [8, 9, 8], k: [1, 1, 1], i: '💎' },
    E: { n: 'Évêque', a: 'l’Évêque', v: [null, null, 9], k: [0, 0, 1], i: '🔔' }
  };
  const ORDER = 'SAFGPKBYHUNOCRQTMXE';
  const DECKS = ['Classique', 'Étendu', 'Grande cour'];
  // effet en une phrase (règles, cartes)
  const FX = {
    S: 'Sans effet en jouant. À la fin de la manche, si tu es le seul encore en jeu à avoir joué ou défaussé une Espionne : +1 jeton.',
    A: 'Sans effet en jouant. Tant que tu l’as en main, celui qui te vise avec un Garde est hors jeu à ta place (tu la défausses et repioches).',
    F: 'Désigne un autre joueur : s’il gagne la manche, tu gagnes aussi un jeton.',
    G: 'Nomme un joueur et un personnage (pas Garde) : s’il l’a en main, il est hors jeu.',
    G2: 'Nomme un joueur et un nombre (pas 1) : si sa carte a cette valeur, il est hors jeu.',
    P: 'Regarde en secret la main d’un joueur.',
    K: 'Deux joueurs (toi compris) échangent leurs mains, puis tu regardes l’une des deux.',
    B: 'Compare ta main avec celle d’un joueur : la plus faible est hors jeu.',
    Y: 'Regarde en secret la main d’un ou deux joueurs.',
    H: 'Jusqu’à ton prochain tour, personne ne peut te cibler.',
    U: 'Désigne un joueur (toi compris) : la prochaine carte jouée qui choisit des joueurs doit le choisir.',
    N: 'Un joueur (toi compris) défausse sa main et repioche. S’il défausse la Princesse, il est hors jeu.',
    O: 'Sans effet en jouant. En fin de manche, chaque Comte dans tes cartes jouées ajoute 1 à ta carte.',
    C: 'Pioche 2 cartes, garde-en une et remets les deux autres sous la pioche.',
    R: 'Échange ta main avec celle d’un joueur.',
    Q: 'Sans effet en jouant. Si tu es mis hors jeu alors qu’il est dans tes cartes jouées : +1 jeton.',
    T: 'Sans effet, mais tu dois la jouer si tu as aussi le Roi ou un Prince.',
    M: 'Compare ta main avec celle d’un joueur : la plus forte est hors jeu.',
    X: 'Si tu la joues ou la défausses, tu es hors jeu.',
    E: 'Nomme un joueur et un nombre : s’il a cette valeur, tu gagnes un jeton (il peut alors défausser et repiocher). En fin de manche, la Princesse bat l’Évêque.'
  };
  const fx = (r, ext) => r === 'G' && ext === 2 ? FX.G2 : FX[r];
  const NEEDS = 'GPBRNFKYUME';       // effets qui choisissent des joueurs
  const ONE = 'GPBRFME';             // un autre joueur
  const GOALS = [0, 1, 3, 5];         // 0 = selon le nombre de joueurs, 1 = une seule manche
  const DEF = { ext: 0, goal: 0 };   // ext : 0 classique, 1 étendu, 2 grande cour
  const BOT_NAMES = ['Gaston', 'Lulu', 'Hector', 'Mimi', 'Firmin', 'Zaza', 'Barnabé', 'Ginette'];
  const BOT_MS = 1600;

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name + (p.bot ? ' 🤖' : '') : '?'; };
  const isBot = (s, id) => { const p = player(s, id); return !!(p && p.bot); };
  const cfg = s => Object.assign({}, DEF, s.settings);
  // paquet : grande cour obligatoire à 7 et 8, classique impossible à 5 et 6
  const extFor = (s, n) => { n = n || s.players.length; const e = cfg(s).ext || 0; return n > 6 ? 2 : n > 4 ? Math.max(1, e) : e; };
  const goalFor = (ext, n, goal) => goal || (n === 2 ? (ext === 1 ? 6 : 7) : n === 3 ? 5 : n === 4 ? 4 : ext === 2 ? 4 : 3);

  /* ---------- Cartes ---------- */
  const role = c => c ? c[0] : null;
  const val = (c, ext) => ROLES[role(c)].v[ext || 0];
  const rname = r => ROLES[r].n;
  const cname = c => ROLES[role(c)].n;
  const art = c => ROLES[role(c)].a;
  const icon = c => ROLES[role(c)].i;
  const roles = ext => ORDER.split('').filter(r => ROLES[r].k[ext || 0]);
  const rval = (r, ext) => ROLES[r].v[ext || 0];
  const count = (r, ext) => ROLES[r].k[ext || 0];
  function deck(ext) {
    const out = []; let k = 0;
    for (const r of roles(ext)) for (let i = 0; i < count(r, ext); i++) out.push(r + ':' + k++);
    return out;
  }
  function shuffle(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* ---------- Salle et joueurs ---------- */
  function newRoom(code, hostId, name, now) {
    return { code, v: 1, ts: now || 0, hostId, players: [{ id: hostId, name: clean(name), tok: 0 }], settings: Object.assign({}, DEF), game: null, parties: 0 };
  }
  function join(s, id, name) {
    const p = player(s, id), n = clean(name);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris.');
    if (p) { p.name = n; return s; }
    if (s.game && s.game.phase !== 'end') throw uerr('Une partie est en cours : attends la fin pour rejoindre.');
    if (s.players.length >= MAXP) throw uerr('La table est complète (' + MAXP + ' joueurs).');
    s.players.push({ id, name: n, tok: 0 });
    return s;
  }
  function addBot(s) {
    if (s.game && s.game.phase !== 'end') throw uerr('On ajoute les robots entre deux parties.');
    if (s.players.length >= MAXP) throw uerr('La table est complète (' + MAXP + ' joueurs).');
    const taken = s.players.map(p => p.name.toLowerCase());
    const name = BOT_NAMES.find(n => !taken.includes(n.toLowerCase())) || 'Robot ' + (s.players.length + 1);
    let k = 1; while (player(s, 'bot' + k)) k++;
    s.players.push({ id: 'bot' + k, name, tok: 0, bot: true });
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
    if ('ext' in patch && [0, 1, 2].includes(+patch.ext)) st.ext = +patch.ext;
    if ('goal' in patch && GOALS.includes(+patch.goal)) st.goal = +patch.goal;
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => (b.tok || 0) - (a.tok || 0));

  /* ---------- Partie ---------- */
  function start(s, now, rnd) {
    rnd = rnd || Math.random;
    const n = s.players.length;
    if (n < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs (ajoute un robot).');
    if (n > MAXP) throw uerr('Au plus ' + MAXP + ' joueurs.');
    const ext = extFor(s, n);
    s.players.forEach(p => { p.tok = 0; });
    s.parties = (s.parties || 0) + 1;
    s.notice = null;
    s.game = { p: s.parties, n: -1, order: s.players.map(p => p.id), ext, goal: goalFor(ext, n, cfg(s).goal), hist: [] };
    deal(s, now, rnd, s.game.order[Math.floor(rnd() * n)]);
    return s;
  }
  function deal(s, now, rnd, first) {
    rnd = rnd || Math.random;
    const g = s.game, n = g.order.length;
    g.n++;
    const d = shuffle(deck(g.ext), rnd);
    g.aside = d.pop();                                   // une carte mise de côté, face cachée
    g.faceup = n === 2 ? [d.pop(), d.pop(), d.pop()] : []; // à deux : trois cartes écartées face visible
    g.hands = {}; g.disc = {}; g.out = {}; g.prot = {}; g.know = {}; g.jest = {}; g.syc = null; g.bonus = [];
    g.order.forEach(id => { g.hands[id] = [d.pop()]; g.disc[id] = []; });
    g.deck = d;
    g.res = null; g.chan = null; g.ev = null; g.moves = 0;
    g.phase = 'play';
    g.act = { t: 'start', id: first, at: now || 0 };
    g.at = now || 0;
    beginTurn(g, first);
  }
  const alive = g => g.order.filter(id => !g.out[id]);
  const nextAlive = (g, id) => { const L = g.order.length, i = g.order.indexOf(id); for (let k = 1; k <= L; k++) { const x = g.order[(i + k) % L]; if (!g.out[x]) return x; } return id; };
  function beginTurn(g, id) {
    g.turn = id;
    delete g.prot[id];
    if (g.deck.length) g.hands[id].push(g.deck.pop());
  }
  // les autres joueurs qu'on peut cibler (pas hors jeu, pas protégés)
  const targets = (g, id) => alive(g).filter(x => x !== id && !g.prot[x]);
  // qui une carte peut choisir : r = rôle
  const choosable = (g, id, r) => 'NUK'.includes(r) ? targets(g, id).concat([id]) : targets(g, id);
  // combien de joueurs une carte choisit : [min, max] (0 = sans effet faute de cible)
  function picks(g, id, r) {
    const n = choosable(g, id, r).length;
    if (r === 'K') return n >= 2 ? [2, 2] : [0, 0];
    if (r === 'Y') return n ? [1, Math.min(2, n)] : [0, 0];
    if (NEEDS.includes(r)) return n ? [1, 1] : [0, 0];
    return [0, 0];
  }
  // Courtisan : joueur imposé à la prochaine carte, s'il peut être choisi
  const forced = (g, id, r) => g.syc && NEEDS.includes(r) && choosable(g, id, r).includes(g.syc) ? g.syc : null;
  const mustCountess = hand => hand.some(c => role(c) === 'T') && hand.some(c => 'RN'.includes(role(c)));
  // cartes jouables par id maintenant
  function legal(g, id) {
    if (!g || g.phase !== 'play' || g.turn !== id) return [];
    const h = g.hands[id];
    if (mustCountess(h)) return h.filter(c => role(c) === 'T');
    return h.slice();
  }
  // nombres qu'on peut nommer (Garde en grande cour, Évêque)
  const numbers = (ext, r) => [...new Set(roles(ext).map(x => rval(x, ext)))].filter(v => !(r === 'G' && v === 1)).sort((a, b) => a - b);
  const rolesOf = (v, ext) => roles(ext).filter(x => rval(x, ext) === v);

  /* ---------- Ce que chacun sait (pour l'écran et les robots) ---------- */
  function learn(g, v, t, c) { if (v === t || !c) return; (g.know[v] = g.know[v] || {})[t] = c; }
  function forget(g, t) { for (const v in g.know) delete g.know[v][t]; }
  const known = (g, v, t) => (g.know[v] || {})[t] || null;
  // échange de mains entre x et y : ce que les autres savaient suit les cartes
  function swapKnow(g, x, y) {
    for (const v in g.know) {
      if (v === x || v === y) continue;
      const kx = g.know[v][x], ky = g.know[v][y];
      delete g.know[v][x]; delete g.know[v][y];
      if (ky) g.know[v][x] = ky;
      if (kx) g.know[v][y] = kx;
    }
  }
  const tok = (s, id, why) => { const p = player(s, id); if (p) p.tok = (p.tok || 0) + 1; s.game.bonus.push({ id, why }); };

  function eliminate(s, id) {
    const g = s.game;
    if (g.out[id]) return;
    const constable = g.disc[id].some(c => role(c) === 'Q');
    g.out[id] = true;
    g.disc[id] = g.disc[id].concat(g.hands[id]);
    g.hands[id] = [];
    delete g.prot[id];
    forget(g, id);
    delete g.know[id];
    if (constable) tok(s, id, 'Q');
  }
  // défausser sa main et repiocher (Prince, Assassin, Évêque) ; renvoie true s'il a dû défausser la Princesse
  function redraw(s, id, a) {
    const g = s.game, old = g.hands[id][0];
    g.hands[id] = [];
    g.disc[id].push(old);
    forget(g, id);
    if (role(old) === 'X') { eliminate(s, id); return true; }
    if (g.deck.length) g.hands[id] = [g.deck.pop()];
    else if (g.aside) { g.hands[id] = [g.aside]; g.aside = null; if (a) a.aside = true; }
    return false;
  }

  // jouer une carte. o : { target, targets, guess, look }
  function play(s, id, c, o, now, rnd) {
    o = o || {};
    const g = s.game;
    if (!g || g.phase !== 'play') throw uerr('Ce n’est pas le moment de jouer.');
    if (g.turn !== id) throw uerr('Ce n’est pas ton tour.');
    const hand = g.hands[id];
    if (!hand.includes(c)) throw uerr('Tu n’as pas cette carte.');
    if (!legal(g, id).includes(c)) throw uerr('Avec le Roi ou un Prince en main, tu dois jouer la Comtesse.');
    const r = role(c), CH = choosable(g, id, r), [lo, hi] = picks(g, id, r);
    let tl = (o.targets || (o.target ? [o.target] : [])).filter(Boolean);
    tl = tl.filter((x, i) => tl.indexOf(x) === i);
    for (const x of tl) if (!CH.includes(x)) throw uerr(x === id ? 'Tu ne peux pas te cibler toi-même.' : g.prot[x] ? 'Ce joueur est protégé par la Servante.' : 'Cible impossible.');
    if (!hi) tl = [];
    else {
      if (tl.length < lo) throw uerr(lo === 2 ? 'Choisis deux joueurs.' : 'Choisis un joueur.');
      if (tl.length > hi) throw uerr('Trop de joueurs choisis.');
      const f = forced(g, id, r);
      if (f && !tl.includes(f)) throw uerr('Le Courtisan t’oblige à choisir ' + (f === id ? 'toi-même' : nameOf(s, f)) + '.');
    }
    const tg = tl[0] || null;
    const num = g.ext === 2 || r === 'E';
    if ((r === 'G' || r === 'E') && tg) {
      if (num) { if (!numbers(g.ext, r).includes(+o.guess) || o.guess === '' || o.guess == null) throw uerr(r === 'G' ? 'Nomme un nombre (pas 1).' : 'Nomme un nombre.'); }
      else if (!o.guess || o.guess === 'G' || !roles(g.ext).includes(o.guess)) throw uerr('Nomme un personnage (pas Garde).');
    }
    if (r === 'K' && tl.length === 2 && !tl.includes(o.look)) throw uerr('Choisis la main que tu regardes.');

    // on pose la carte
    g.hands[id] = hand.filter(x => x !== c);
    g.disc[id].push(c);
    // ceux qui connaissaient cette carte ne savent plus laquelle il garde
    for (const v in g.know) { const k = g.know[v][id]; if (k && role(k) === r) delete g.know[v][id]; }
    g.at = now || 0; g.moves++; g.bonus = [];
    const a = g.act = { t: 'play', id, c, tg, at: g.at };
    if (hi && tl.length > 1) a.tl = tl;
    if (g.syc && hi) a.forced = forced(g, id, r);
    g.syc = null;                                          // le Courtisan ne vaut que pour la carte suivante
    const mine = () => g.hands[id][0];

    if (r === 'G' && tg) {
      a.guess = num ? +o.guess : o.guess;
      const h = g.hands[tg][0];
      if (role(h) === 'A') {                               // l'Assassin retourne le Garde
        a.assassin = true;
        g.hands[tg] = []; g.disc[tg].push(h); forget(g, tg);
        if (g.deck.length) g.hands[tg] = [g.deck.pop()]; else if (g.aside) { g.hands[tg] = [g.aside]; g.aside = null; }
        eliminate(s, id);
      } else {
        a.hit = num ? val(h, g.ext) === +o.guess : role(h) === o.guess;
        if (a.hit) { a.lost = h; eliminate(s, tg); }
      }
    } else if (r === 'P' && tg) {
      a.peek = g.hands[tg][0];
      learn(g, id, tg, a.peek);
    } else if (r === 'Y' && tg) {
      a.peeks = {}; tl.forEach(x => { a.peeks[x] = g.hands[x][0]; learn(g, id, x, a.peeks[x]); });
    } else if ((r === 'B' || r === 'M') && tg) {
      const x = mine(), y = g.hands[tg][0], vx = val(x, g.ext), vy = val(y, g.ext);
      a.cards = { [id]: x, [tg]: y };
      learn(g, id, tg, y); learn(g, tg, id, x);
      if (vx !== vy) { const lose = (vx < vy) === (r === 'B') ? id : tg; a.lose = lose; a.lost = lose === id ? x : y; eliminate(s, lose); }
    } else if (r === 'H') {
      g.prot[id] = true;
    } else if (r === 'N' && tg) {
      a.dropped = g.hands[tg][0];
      a.out = redraw(s, tg, a);
    } else if (r === 'R' && tg) {
      const x = mine(), y = g.hands[tg][0];
      g.hands[id] = [y]; g.hands[tg] = [x];
      swapKnow(g, id, tg);
      learn(g, id, tg, x); learn(g, tg, id, y);
      a.got = { [id]: y, [tg]: x };
    } else if (r === 'K' && tl.length === 2) {
      const [x, y] = tl, cx = g.hands[x][0], cy = g.hands[y][0];
      g.hands[x] = [cy]; g.hands[y] = [cx];
      swapKnow(g, x, y);
      learn(g, x, y, cx); learn(g, y, x, cy);
      a.got = { [x]: cy, [y]: cx };
      a.look = o.look; a.peek = g.hands[o.look][0];
      learn(g, id, o.look, a.peek);
    } else if (r === 'U' && tg) {
      g.syc = tg;
    } else if (r === 'F' && tg) {
      g.jest[id] = tg;
    } else if (r === 'E' && tg) {
      a.guess = +o.guess;
      a.hit = val(g.hands[tg][0], g.ext) === +o.guess;
      if (a.hit) {
        tok(s, id, 'E');
        if (!over(s)) { g.ev = { id, tg, at: g.at }; g.phase = 'ev'; return s; }
      }
    } else if (r === 'X') {
      a.out = true; eliminate(s, id);
    } else if (r === 'C') {
      const got = [];
      while (got.length < 2 && g.deck.length) got.push(g.deck.pop());
      a.n = got.length;
      if (got.length) {
        g.hands[id] = g.hands[id].concat(got);
        forget(g, id);
        g.chan = { id, at: g.at };
        g.phase = 'chan';
        return s;
      }
    }
    return endTurn(s, rnd);
  }
  // Chancelier : garder une carte, les autres vont sous la pioche
  function keep(s, id, c, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'chan' || !g.chan || g.chan.id !== id) throw uerr('Ce n’est pas le moment.');
    if (!g.hands[id].includes(c)) throw uerr('Tu n’as pas cette carte.');
    const back = g.hands[id].filter(x => x !== c);
    g.hands[id] = [c];
    g.deck = back.concat(g.deck);           // sous la pioche
    g.chan = null; g.phase = 'play';
    g.at = Math.max(g.at, now || 0);
    g.act = Object.assign({}, g.act, { kept: true, back: back.length, at: g.at });
    return endTurn(s, rnd);
  }
  // Évêque : la cible devinée choisit de garder sa carte ou d'en changer
  function bishop(s, id, swap, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'ev' || !g.ev || g.ev.tg !== id) throw uerr('Ce n’est pas le moment.');
    g.at = Math.max(g.at, now || 0);
    const a = g.act = Object.assign({}, g.act, { at: g.at, swap: !!swap });
    if (swap) { a.dropped = g.hands[id][0]; a.out = redraw(s, id, a); }
    g.ev = null; g.phase = 'play';
    return endTurn(s, rnd);
  }
  // quelqu'un a-t-il assez de jetons ? la partie s'arrête tout de suite
  function over(s) {
    const g = s.game;
    if (!s.players.some(p => g.order.includes(p.id) && (p.tok || 0) >= g.goal)) return false;
    const hands = {}; alive(g).forEach(id => { hands[id] = g.hands[id][0]; });
    g.res = { w: [], why: 'tok', hands, spy: null, jest: [] };
    g.hist.push({ w: [], why: 'tok' });
    g.turn = null; g.chan = null; g.ev = null;
    g.phase = 'end';
    return true;
  }
  function endTurn(s, rnd) {
    const g = s.game, A = alive(g);
    if (over(s)) return s;
    if (A.length <= 1) return endRound(s, 'last');
    if (!g.deck.length) return endRound(s, 'deck');
    beginTurn(g, nextAlive(g, g.turn));
    return s;
  }
  const discSum = (g, id) => g.disc[id].reduce((t, c) => t + val(c, g.ext), 0);
  // force de la main en fin de manche : valeur + 1 par Comte joué ; la Princesse bat l'Évêque
  const endVal = (g, id) => { const c = g.hands[id][0]; return (role(c) === 'X' && g.ext === 2 ? 9.5 : val(c, g.ext)) + g.disc[id].filter(x => role(x) === 'O').length; };
  function endRound(s, why) {
    const g = s.game, A = alive(g);
    g.bonus = g.bonus || [];
    let w = A;
    if (A.length > 1) {
      const best = Math.max(...A.map(id => endVal(g, id)));
      w = A.filter(id => endVal(g, id) === best);
      if (w.length > 1) { const bs = Math.max(...w.map(id => discSum(g, id))); w = w.filter(id => discSum(g, id) === bs); }
    }
    const spies = A.filter(id => g.disc[id].some(c => role(c) === 'S'));
    const spy = spies.length === 1 ? spies[0] : null;
    w.forEach(id => { const p = player(s, id); if (p) p.tok = (p.tok || 0) + 1; });
    if (spy) { const p = player(s, spy); if (p) p.tok = (p.tok || 0) + 1; }
    const jest = Object.keys(g.jest || {}).filter(j => w.includes(g.jest[j]));
    jest.forEach(j => { const p = player(s, j); if (p) p.tok = (p.tok || 0) + 1; });
    const hands = {}, vals = {}; A.forEach(id => { hands[id] = g.hands[id][0]; vals[id] = Math.floor(endVal(g, id)); });
    g.res = { w, why, hands, vals, spy, jest };
    g.hist.push({ w, spy, why });
    g.turn = null; g.chan = null; g.ev = null;
    g.phase = s.players.some(p => g.order.includes(p.id) && (p.tok || 0) >= g.goal) ? 'end' : 'score';
    return s;
  }
  function next(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'score') return false;
    deal(s, now, rnd, g.res.w[0] || g.order[0]);
    return s;
  }
  function toLobby(s) { s.game = null; return s; }
  const winners = s => { const g = s.game, best = Math.max(...s.players.map(p => p.tok || 0)); return s.players.filter(p => (p.tok || 0) === best && (!g || g.order.includes(p.id))); };

  // la dernière action, en une phrase, du point de vue de « me » (null : la télé, rien de secret)
  function actText(s, me) {
    const g = s.game, a = g && g.act;
    if (!a) return '';
    const N = id => id === me ? 'toi' : nameOf(s, id);
    const Subj = id => id === me ? 'Tu' : nameOf(s, id);
    const v = (id, sing, two) => id === me ? two : sing;  // conjugaison
    const gname = x => typeof x === 'number' ? 'un ' + x : ROLES[x].a;
    if (a.t === 'start') return 'Manche ' + (g.n + 1) + ' : ' + (a.id === me ? 'tu commences' : nameOf(s, a.id) + ' commence') + '.';
    const r = role(a.c);
    let t = Subj(a.id) + ' ' + v(a.id, 'joue', 'joues') + ' ' + art(a.c);
    const tail = () => {
      let x = '';
      for (const b of g.bonus || []) x += ' ' + Subj(b.id) + ' ' + v(b.id, 'gagne', 'gagnes') + ' un jeton' + (b.why === 'Q' ? ' (Connétable)' : '') + ' !';
      return x;
    };
    if (NEEDS.includes(r) && !a.tg) return t + ', mais personne ne peut être choisi : sans effet.';
    if (r === 'G') {
      t += ' : « ' + (a.tg === me ? 'Toi' : nameOf(s, a.tg)) + ', as-tu ' + gname(a.guess) + ' ? » ';
      if (a.assassin) return t + 'C’était l’Assassin ! ' + Subj(a.id) + ' ' + v(a.id, 'est', 'es') + ' hors jeu à sa place.' + tail();
      return t + (a.hit ? 'Démasqué ! ' + Subj(a.tg) + ' ' + v(a.tg, 'est', 'es') + ' hors jeu.' : 'Raté.') + tail();
    }
    if (r === 'E') {
      t += ' : « ' + (a.tg === me ? 'Toi' : nameOf(s, a.tg)) + ', as-tu ' + gname(a.guess) + ' ? » ';
      if (!a.hit) return t + 'Raté.';
      t += 'Vu juste : ' + v(a.id, 'il gagne', 'tu gagnes') + ' un jeton.';
      if (g.phase === 'ev') return t + ' ' + Subj(a.tg) + ' ' + v(a.tg, 'choisit', 'choisis') + ' de garder sa carte ou d’en changer…';
      if ('swap' in a) return t + ' ' + Subj(a.tg) + (a.swap ? ' ' + v(a.tg, 'change', 'changes') + ' de carte' + (a.out ? ' (la Princesse : hors jeu !)' : '') + '.' : ' ' + v(a.tg, 'garde', 'gardes') + ' sa carte.') + tail();
      return t + tail();
    }
    if (r === 'P') return t + ' et ' + v(a.id, 'regarde', 'regardes') + ' la main de ' + N(a.tg) + (me === a.id ? ' : ' + art(a.peek) + '.' : a.tg === me ? ' (ta carte : ' + cname(a.peek) + ').' : '.');
    if (r === 'Y') {
      const ls = a.tl || [a.tg];
      t += ' et ' + v(a.id, 'regarde', 'regardes') + ' la main de ' + ls.map(N).join(' et de ');
      return t + (me === a.id ? ' : ' + ls.map(x => cname(a.peeks[x]) + ' pour ' + nameOf(s, x)).join(', ') + '.' : '.');
    }
    if (r === 'B' || r === 'M') {
      const who = r === 'B' ? 'Baron' : 'Reine mère', rule = r === 'B' ? 'la plus faible sort' : 'la plus forte sort';
      t = Subj(a.id) + ' ' + v(a.id, 'compare', 'compares') + ' sa main avec ' + N(a.tg) + ' (' + who + ', ' + rule + ') : ';
      if (a.id === me || a.tg === me) t = who + ' : ' + (a.id === me ? 'ta' : 'sa') + ' ' + cname(a.cards[a.id]) + ' contre ' + (a.tg === me ? 'ta' : 'sa') + ' ' + cname(a.cards[a.tg]) + ' (' + nameOf(s, a.id === me ? a.tg : a.id) + ') : ';
      return t + (a.lose ? Subj(a.lose) + ' ' + v(a.lose, 'est', 'es') + ' hors jeu avec ' + art(a.lost) + '.' : 'égalité, personne ne sort.') + tail();
    }
    if (r === 'H') return t + ' : ' + (a.id === me ? 'personne ne peut te cibler jusqu’à ton' : 'personne ne peut cibler ' + nameOf(s, a.id) + ' jusqu’à son') + ' prochain tour.';
    if (r === 'N') {
      t += ' : ' + (a.tg === me ? 'tu défausses ta main' : nameOf(s, a.tg) + ' défausse sa main') + ' (' + cname(a.dropped) + ')';
      return t + (a.out ? ' : hors jeu !' : ' et ' + v(a.tg, 'repioche', 'repioches') + (a.aside ? ' la carte mise de côté.' : '.')) + tail();
    }
    if (r === 'C') return t + (a.n ? ' : ' + v(a.id, 'pioche', 'pioches') + ' ' + a.n + ' carte' + (a.n > 1 ? 's' : '') + ', en ' + v(a.id, 'garde', 'gardes') + ' une' + (a.kept ? ' et ' + v(a.id, 'remet', 'remets') + ' les autres sous la pioche.' : '…') : ' : la pioche est vide, sans effet.');
    if (r === 'R') return t + ' et ' + v(a.id, 'échange sa', 'échanges ta') + ' main avec ' + N(a.tg) + (a.id === me || a.tg === me ? ' : tu reçois ' + art(a.got[me]) + '.' : '.');
    if (r === 'K') {
      const [x, y] = a.tl;
      t += ' : ' + N(x) + ' et ' + N(y) + ' échangent leurs mains, puis ' + v(a.id, 'il regarde', 'tu regardes') + ' celle de ' + N(a.look);
      if (me === a.id) return t + ' : ' + art(a.peek) + '.';
      if (me === x || me === y) return t + ' (tu reçois ' + art(a.got[me]) + ').';
      return t + '.';
    }
    if (r === 'U') return t + ' : la prochaine carte qui choisit des joueurs devra choisir ' + (a.tg === me ? 'toi' : a.tg === a.id && a.id !== me ? nameOf(s, a.id) : N(a.tg)) + '.';
    if (r === 'F') return t + ' et ' + v(a.id, 'parie', 'paries') + ' sur ' + N(a.tg) + ' : s’' + (a.tg === me ? 'tu gagnes' : 'il gagne') + ' la manche, ' + (a.id === me ? 'tu gagnes' : nameOf(s, a.id) + ' gagne') + ' un jeton.';
    if (r === 'X') return Subj(a.id) + ' ' + v(a.id, 'défausse', 'défausses') + ' la Princesse : hors jeu !' + tail();
    return t + '.';
  }

  /* ---------- Robots ---------- */
  // cartes encore inconnues pour id : le paquet moins les défausses, les cartes visibles, sa main et ce qu'il sait
  function unseen(g, id, except) {
    const cnt = {};
    roles(g.ext).forEach(r => { cnt[r] = count(r, g.ext); });
    const drop = c => { if (c && cnt[role(c)] > 0) cnt[role(c)]--; };
    Object.values(g.disc).forEach(d => d.forEach(drop));
    (g.faceup || []).forEach(drop);
    (g.hands[id] || []).forEach(drop);
    for (const t in (g.know[id] || {})) if (t !== except && !g.out[t]) drop(g.know[id][t]);
    return cnt;
  }
  // Garde : un personnage (ou un nombre en grande cour) ; Évêque : un nombre
  function bestGuess(g, id, tg, r) {
    r = r || 'G';
    const k = known(g, id, tg), num = g.ext === 2 || r === 'E';
    if (num) {
      if (k && (r !== 'G' || val(k, g.ext) !== 1)) return val(k, g.ext);
      const cnt = unseen(g, id, tg), by = {};
      numbers(g.ext, r).forEach(v => { by[v] = rolesOf(v, g.ext).reduce((t, x) => t + cnt[x], 0); });
      return numbers(g.ext, r).sort((a, b) => by[b] - by[a] || b - a)[0];
    }
    if (k && role(k) !== 'G') return role(k);
    const cnt = unseen(g, id, tg);
    return roles(g.ext).filter(x => x !== 'G').sort((a, b) => cnt[b] - cnt[a] || rval(b, g.ext) - rval(a, g.ext))[0];
  }
  function botMove(s, g, id, rnd) {
    rnd = rnd || Math.random;
    const hand = g.hands[id], L = legal(g, id), ext = g.ext;
    const tokOf = x => (player(s, x) || {}).tok || 0;
    // cible préférée : celui qui a le plus de jetons, un peu de hasard
    const pick = list => list.slice().sort((a, b) => tokOf(b) - tokOf(a) || rnd() - .5)[0];
    const plan = c => {
      const r = role(c), other = hand.find(x => x !== c) || hand[0], vo = val(other, ext);
      const T = targets(g, id), f = forced(g, id, r);
      const kn = t => known(g, id, t);
      let sc = 10 - val(c, ext), tg = null, tl = null, guess = null, look = null;
      const only = list => f ? [f] : list;
      if (r === 'X') sc -= 100;
      if (r === 'A') sc -= 3;
      if (r === 'Q') sc += 2;
      if (r === 'G' || r === 'E') {
        const C0 = only(T);
        const sure = C0.filter(t => kn(t) && (r === 'E' || (ext === 2 ? val(kn(t), ext) !== 1 : role(kn(t)) !== 'G')));
        tg = sure.length ? sure[0] : pick(C0);
        if (sure.length) sc += r === 'E' ? 30 : 25;
        if (tg) guess = bestGuess(g, id, tg, r);
      } else if (r === 'P' || r === 'Y') {
        const C0 = only(T), un = C0.filter(t => !kn(t));
        tl = (f ? [f] : []).concat((un.length ? un : C0).filter(t => t !== f)).slice(0, r === 'Y' ? 2 : 1);
        if (f && r === 'Y' && un.length) tl = [f].concat(un.filter(t => t !== f)).slice(0, 2);
        sc += 1;
      } else if (r === 'B' || r === 'M') {
        const C0 = only(T), win = x => r === 'B' ? x < vo : x > vo;
        const good = C0.filter(t => kn(t) && win(val(kn(t), ext))), bad = C0.filter(t => kn(t) && !win(val(kn(t), ext)));
        if (good.length) { tg = good[0]; sc += 25; }
        else {
          const rest = C0.filter(t => !bad.includes(t)); tg = pick(rest.length ? rest : C0);
          const mid = ext === 1 ? 5 : 4;
          sc += (r === 'B' ? vo - mid : mid - vo) * 3;
          if (!rest.length && C0.length) sc -= 20;
        }
      } else if (r === 'H') sc += 3;
      else if (r === 'N') {
        const pr = T.filter(t => kn(t) && role(kn(t)) === 'X');
        if (f) { tg = f; if (f === id && role(other) === 'X') sc -= 80; }
        else if (pr.length) { tg = pr[0]; sc += 40; }
        else if (T.length) tg = pick(T);
        else { tg = id; sc -= role(other) === 'X' ? 80 : 2; }
      } else if (r === 'R') { tg = f && f !== id ? f : pick(T); sc -= vo; if (role(other) === 'X') sc -= 40; }
      else if (r === 'K') {
        const C0 = choosable(g, id, 'K');
        if (C0.length >= 2) {
          const others = T.slice().sort(() => rnd() - .5);
          tl = others.length >= 2 ? others.slice(0, 2) : [id, others[0]];
          if (f && !tl.includes(f)) tl[1] = f === tl[0] ? tl[1] : f;
          if (tl[0] === tl[1]) tl = [tl[0], C0.find(x => x !== tl[0])];
          look = tl.find(x => x !== id);
        }
        sc -= 1;
      } else if (r === 'U') { tg = f || pick(T) || id; sc += 1; }
      else if (r === 'F') { tg = f && f !== id ? f : pick(T); sc += 2; }
      else if (r === 'S') sc += 2;
      else if (r === 'C') sc += 1;
      if (tl) tl = tl.filter(Boolean);
      const [lo, hi] = picks(g, id, r);
      if (!hi) { tg = null; tl = null; }
      return { c, target: tg, targets: tl, guess, look, sc: sc + rnd() * 2 };
    };
    const m = L.map(plan).sort((a, b) => b.sc - a.sc)[0];
    return { c: m.c, target: m.target, targets: m.targets, guess: m.guess, look: m.look };
  }
  function botKeep(g, id) { return g.hands[id].slice().sort((a, b) => val(b, g.ext) - val(a, g.ext))[0]; }
  // Évêque : le robot deviné change sa carte si elle est faible
  const botSwap = (g, id) => { const c = g.hands[id][0]; return role(c) !== 'X' && val(c, g.ext) <= 4; };
  function due(s, now) {
    const g = s.game;
    if (!g) return false;
    if (g.phase === 'chan') return isBot(s, g.chan.id) && now >= (g.at || 0) + BOT_MS / 2;
    if (g.phase === 'ev') return isBot(s, g.ev.tg) && now >= (g.at || 0) + BOT_MS / 2;
    if (g.phase !== 'play') return false;
    return isBot(s, g.turn) && now >= (g.at || 0) + BOT_MS;
  }
  function tick(s, now, rnd) {
    if (!due(s, now)) return false;
    rnd = rnd || Math.random;
    const g = s.game;
    if (g.phase === 'chan') { keep(s, g.chan.id, botKeep(g, g.chan.id), now, rnd); return true; }
    if (g.phase === 'ev') { bishop(s, g.ev.tg, botSwap(g, g.ev.tg), now, rnd); return true; }
    const m = botMove(s, g, g.turn, rnd);
    play(s, g.turn, m.c, { target: m.target, targets: m.targets, guess: m.guess, look: m.look }, now, rnd);
    return true;
  }

  const Intrigues = { MINP, MAXP, ROLES, ORDER, FX, fx, NEEDS, ONE, GOALS, DEF, DECKS, BOT_MS,
    role, val, rval, count, rname, cname, art, icon, roles, deck, shuffle, extFor, goalFor, numbers, rolesOf,
    isBot, addBot, botMove, botKeep, botSwap, bestGuess, unseen, due, tick,
    newRoom, join, rename: join, removePlayer, move, setSettings, ranking, player, nameOf, cfg,
    actText, start, deal, alive, nextAlive, targets, choosable, picks, forced, legal, mustCountess, known, play, keep, bishop, endRound, endVal, next, toLobby, winners, discSum };
  if (typeof module !== 'undefined') module.exports = Intrigues;
  root.Intrigues = Intrigues;
})(typeof window !== 'undefined' ? window : globalThis);
