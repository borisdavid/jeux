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
   Cartes : chaîne « rôle + ':' + numéro », ex. « G:3 ». Rôles : S Espionne, G Garde, P Prêtre, B Baron,
   H Servante, N Prince, C Chancelier, R Roi, T Comtesse, X Princesse. */
(function (root) {
  const MINP = 2, MAXP = 6;
  const ROLES = {
    S: { n: 'Espionne', a: 'l’Espionne', v: [null, 0], k: [0, 2], i: '🗝️' },
    G: { n: 'Garde', a: 'le Garde', v: [1, 1], k: [5, 6], i: '⚔️' },
    P: { n: 'Prêtre', a: 'le Prêtre', v: [2, 2], k: [2, 2], i: '🕯️' },
    B: { n: 'Baron', a: 'le Baron', v: [3, 3], k: [2, 2], i: '⚖️' },
    H: { n: 'Servante', a: 'la Servante', v: [4, 4], k: [2, 2], i: '🛡️' },
    N: { n: 'Prince', a: 'le Prince', v: [5, 5], k: [2, 2], i: '🎖️' },
    C: { n: 'Chancelier', a: 'le Chancelier', v: [null, 6], k: [0, 2], i: '📜' },
    R: { n: 'Roi', a: 'le Roi', v: [6, 7], k: [1, 1], i: '👑' },
    T: { n: 'Comtesse', a: 'la Comtesse', v: [7, 8], k: [1, 1], i: '🌹' },
    X: { n: 'Princesse', a: 'la Princesse', v: [8, 9], k: [1, 1], i: '💎' }
  };
  const ORDER = 'SGPBHNCRTX';
  // effet en une phrase (règles, cartes)
  const FX = {
    S: 'Sans effet en jouant. À la fin de la manche, si tu es le seul encore en jeu à avoir joué ou défaussé une Espionne : +1 jeton.',
    G: 'Nomme un joueur et un personnage (pas Garde) : s’il l’a en main, il est hors jeu.',
    P: 'Regarde en secret la main d’un joueur.',
    B: 'Compare ta main avec celle d’un joueur : la plus faible est hors jeu.',
    H: 'Jusqu’à ton prochain tour, personne ne peut te cibler.',
    N: 'Un joueur (toi compris) défausse sa main et repioche. S’il défausse la Princesse, il est hors jeu.',
    C: 'Pioche 2 cartes, garde-en une et remets les deux autres sous la pioche.',
    R: 'Échange ta main avec celle d’un joueur.',
    T: 'Sans effet, mais tu dois la jouer si tu as aussi le Roi ou un Prince.',
    X: 'Si tu la joues ou la défausses, tu es hors jeu.'
  };
  const NEEDS = 'GPBRN';             // effets à cible
  const GOALS = [0, 1, 3, 5];         // 0 = selon le nombre de joueurs, 1 = une seule manche
  const DEF = { ext: 0, goal: 0 };
  const BOT_NAMES = ['Gaston', 'Lulu', 'Hector', 'Mimi', 'Firmin', 'Zaza'];
  const BOT_MS = 1600;

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name + (p.bot ? ' 🤖' : '') : '?'; };
  const isBot = (s, id) => { const p = player(s, id); return !!(p && p.bot); };
  const cfg = s => Object.assign({}, DEF, s.settings);
  // paquet étendu forcé à 5 et 6 joueurs
  const extFor = (s, n) => (n || s.players.length) > 4 ? 1 : (cfg(s).ext ? 1 : 0);
  const goalFor = (ext, n, goal) => goal || (n === 2 ? (ext ? 6 : 7) : n === 3 ? 5 : n === 4 ? 4 : 3);

  /* ---------- Cartes ---------- */
  const role = c => c ? c[0] : null;
  const val = (c, ext) => ROLES[role(c)].v[ext ? 1 : 0];
  const rname = r => ROLES[r].n;
  const cname = c => ROLES[role(c)].n;
  const art = c => ROLES[role(c)].a;
  const icon = c => ROLES[role(c)].i;
  const roles = ext => ORDER.split('').filter(r => ROLES[r].k[ext ? 1 : 0]);
  function deck(ext) {
    const out = []; let k = 0;
    for (const r of roles(ext)) for (let i = 0; i < ROLES[r].k[ext ? 1 : 0]; i++) out.push(r + ':' + k++);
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
    if ('ext' in patch) st.ext = +patch.ext ? 1 : 0;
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
    g.hands = {}; g.disc = {}; g.out = {}; g.prot = {}; g.know = {};
    g.order.forEach(id => { g.hands[id] = [d.pop()]; g.disc[id] = []; });
    g.deck = d;
    g.res = null; g.chan = null; g.moves = 0;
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
  // les joueurs qu'on peut cibler (pas hors jeu, pas protégés, pas soi)
  const targets = (g, id) => alive(g).filter(x => x !== id && !g.prot[x]);
  const mustCountess = hand => hand.some(c => role(c) === 'T') && hand.some(c => 'RN'.includes(role(c)));
  // cartes jouables par id maintenant
  function legal(g, id) {
    if (!g || g.phase !== 'play' || g.turn !== id) return [];
    const h = g.hands[id];
    if (mustCountess(h)) return h.filter(c => role(c) === 'T');
    return h.slice();
  }

  /* ---------- Ce que chacun sait (pour l'écran et les robots) ---------- */
  function learn(g, v, t, c) { if (v === t || !c) return; (g.know[v] = g.know[v] || {})[t] = c; }
  function forget(g, t) { for (const v in g.know) delete g.know[v][t]; }
  const known = (g, v, t) => (g.know[v] || {})[t] || null;

  function eliminate(g, id) {
    if (g.out[id]) return;
    g.out[id] = true;
    g.disc[id] = g.disc[id].concat(g.hands[id]);
    g.hands[id] = [];
    delete g.prot[id];
    forget(g, id);
    delete g.know[id];
  }

  // jouer une carte. o : { target, guess }
  function play(s, id, c, o, now, rnd) {
    o = o || {};
    const g = s.game;
    if (!g || g.phase !== 'play') throw uerr('Ce n’est pas le moment de jouer.');
    if (g.turn !== id) throw uerr('Ce n’est pas ton tour.');
    const hand = g.hands[id];
    if (!hand.includes(c)) throw uerr('Tu n’as pas cette carte.');
    if (!legal(g, id).includes(c)) throw uerr('Avec le Roi ou un Prince en main, tu dois jouer la Comtesse.');
    const r = role(c), T = targets(g, id);
    let tg = o.target || null;
    if (r === 'N') {
      if (!tg) throw uerr('Choisis qui défausse sa main.');
      if (tg !== id && !T.includes(tg)) throw uerr(g.prot[tg] ? 'Ce joueur est protégé par la Servante.' : 'Cible impossible.');
    } else if (NEEDS.includes(r)) {
      if (tg && !T.includes(tg)) throw uerr(tg === id ? 'Tu ne peux pas te cibler toi-même.' : g.prot[tg] ? 'Ce joueur est protégé par la Servante.' : 'Cible impossible.');
      if (T.length && !tg) throw uerr('Choisis un joueur.');
    } else tg = null;
    if (r === 'G' && tg && (!o.guess || o.guess === 'G' || !roles(g.ext).includes(o.guess))) throw uerr('Nomme un personnage (pas Garde).');

    // on pose la carte
    g.hands[id] = hand.filter(x => x !== c);
    g.disc[id].push(c);
    // ceux qui connaissaient cette carte ne savent plus laquelle il garde
    for (const v in g.know) { const k = g.know[v][id]; if (k && role(k) === r) delete g.know[v][id]; }
    g.at = now || 0; g.moves++;
    const a = g.act = { t: 'play', id, c, tg, at: g.at };
    const mine = () => g.hands[id][0];

    if (r === 'G' && tg) {
      a.guess = o.guess;
      a.hit = role(g.hands[tg][0]) === o.guess;
      if (a.hit) { a.lost = g.hands[tg][0]; eliminate(g, tg); }
    } else if (r === 'P' && tg) {
      a.peek = g.hands[tg][0];
      learn(g, id, tg, a.peek);
    } else if (r === 'B' && tg) {
      const x = mine(), y = g.hands[tg][0], vx = val(x, g.ext), vy = val(y, g.ext);
      a.cards = { [id]: x, [tg]: y };
      learn(g, id, tg, y); learn(g, tg, id, x);
      if (vx !== vy) { const lo = vx < vy ? id : tg; a.lose = lo; a.lost = lo === id ? x : y; eliminate(g, lo); }
    } else if (r === 'H') {
      g.prot[id] = true;
    } else if (r === 'N') {
      const old = g.hands[tg][0];
      a.dropped = old;
      g.hands[tg] = [];
      g.disc[tg].push(old);
      forget(g, tg);
      if (role(old) === 'X') { a.out = true; eliminate(g, tg); }
      else {
        if (g.deck.length) g.hands[tg] = [g.deck.pop()];
        else { g.hands[tg] = [g.aside]; g.aside = null; a.aside = true; }
      }
    } else if (r === 'R' && tg) {
      const x = mine(), y = g.hands[tg][0];
      g.hands[id] = [y]; g.hands[tg] = [x];
      for (const v in g.know) {
        if (v === id || v === tg) continue;
        const kx = g.know[v][id], ky = g.know[v][tg];
        delete g.know[v][id]; delete g.know[v][tg];
        if (ky) g.know[v][id] = ky;
        if (kx) g.know[v][tg] = kx;
      }
      learn(g, id, tg, x); learn(g, tg, id, y);
      a.got = { [id]: y, [tg]: x };
    } else if (r === 'X') {
      a.out = true; eliminate(g, id);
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
  function endTurn(s, rnd) {
    const g = s.game, A = alive(g);
    if (A.length <= 1) return endRound(s, 'last');
    if (!g.deck.length) return endRound(s, 'deck');
    beginTurn(g, nextAlive(g, g.turn));
    return s;
  }
  const discSum = (g, id) => g.disc[id].reduce((t, c) => t + val(c, g.ext), 0);
  function endRound(s, why) {
    const g = s.game, A = alive(g);
    let w = A;
    if (A.length > 1) {
      const best = Math.max(...A.map(id => val(g.hands[id][0], g.ext)));
      w = A.filter(id => val(g.hands[id][0], g.ext) === best);
      if (w.length > 1) { const bs = Math.max(...w.map(id => discSum(g, id))); w = w.filter(id => discSum(g, id) === bs); }
    }
    const spies = A.filter(id => g.disc[id].some(c => role(c) === 'S'));
    const spy = spies.length === 1 ? spies[0] : null;
    w.forEach(id => { const p = player(s, id); if (p) p.tok = (p.tok || 0) + 1; });
    if (spy) { const p = player(s, spy); if (p) p.tok = (p.tok || 0) + 1; }
    const hands = {}; A.forEach(id => { hands[id] = g.hands[id][0]; });
    g.res = { w, why, hands, spy };
    g.hist.push({ w, spy, why });
    g.turn = null; g.chan = null;
    g.phase = s.players.some(p => g.order.includes(p.id) && (p.tok || 0) >= g.goal) ? 'end' : 'score';
    return s;
  }
  function next(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'score') return false;
    deal(s, now, rnd, g.res.w[0]);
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
    if (a.t === 'start') return 'Manche ' + (g.n + 1) + ' : ' + (a.id === me ? 'tu commences' : nameOf(s, a.id) + ' commence') + '.';
    const r = role(a.c);
    let t = Subj(a.id) + ' ' + v(a.id, 'joue', 'joues') + ' ' + art(a.c);
    if (NEEDS.includes(r) && !a.tg) return t + ', mais personne ne peut être ciblé : sans effet.';
    if (r === 'G') {
      t += ' : « ' + (a.tg === me ? 'Toi' : nameOf(s, a.tg)) + ', as-tu ' + ROLES[a.guess].a + ' ? » ';
      return t + (a.hit ? 'Démasqué ! ' + Subj(a.tg) + ' ' + v(a.tg, 'est', 'es') + ' hors jeu.' : 'Raté.');
    }
    if (r === 'P') return t + ' et ' + v(a.id, 'regarde', 'regardes') + ' la main de ' + N(a.tg) + (me === a.id ? ' : ' + art(a.peek) + '.' : a.tg === me ? ' (ta carte : ' + cname(a.peek) + ').' : '.');
    if (r === 'B') {
      t = Subj(a.id) + ' ' + v(a.id, 'compare', 'compares') + ' sa main avec ' + N(a.tg) + ' (Baron) : ';
      if (a.id === me || a.tg === me) t = 'Baron : ' + (a.id === me ? 'ta' : 'sa') + ' ' + cname(a.cards[a.id]) + ' contre ' + (a.tg === me ? 'ta' : 'sa') + ' ' + cname(a.cards[a.tg]) + (a.id === me ? ' (' + nameOf(s, a.tg) + ')' : ' (' + nameOf(s, a.id) + ')') + ' : ';
      return t + (a.lose ? Subj(a.lose) + ' ' + v(a.lose, 'est', 'es') + ' hors jeu avec ' + art(a.lost) + '.' : 'égalité, personne ne sort.');
    }
    if (r === 'H') return t + ' : ' + (a.id === me ? 'personne ne peut te cibler jusqu’à ton' : 'personne ne peut cibler ' + nameOf(s, a.id) + ' jusqu’à son') + ' prochain tour.';
    if (r === 'N') {
      t += ' : ' + (a.tg === me ? 'tu défausses ta main' : nameOf(s, a.tg) + ' défausse sa main') + ' (' + cname(a.dropped) + ')';
      return t + (a.out ? ' : hors jeu !' : ' et ' + v(a.tg, 'repioche', 'repioches') + (a.aside ? ' la carte mise de côté.' : '.'));
    }
    if (r === 'C') return t + (a.n ? ' : ' + v(a.id, 'pioche', 'pioches') + ' ' + a.n + ' carte' + (a.n > 1 ? 's' : '') + ', en ' + v(a.id, 'garde', 'gardes') + ' une' + (a.kept ? ' et ' + v(a.id, 'remet', 'remets') + ' les autres sous la pioche.' : '…') : ' : la pioche est vide, sans effet.');
    if (r === 'R') return t + ' et ' + v(a.id, 'échange sa', 'échanges ta') + ' main avec ' + N(a.tg) + (a.id === me || a.tg === me ? ' : tu reçois ' + art(a.got[me]) + '.' : '.');
    if (r === 'X') return Subj(a.id) + ' ' + v(a.id, 'défausse', 'défausses') + ' la Princesse : hors jeu !';
    if (r === 'T') return t + '.';
    if (r === 'S') return t + '.';
    return t + '.';
  }

  /* ---------- Robots ---------- */
  // cartes encore inconnues pour id : le paquet moins les défausses, les cartes visibles, sa main et ce qu'il sait
  function unseen(g, id, except) {
    const cnt = {};
    roles(g.ext).forEach(r => { cnt[r] = ROLES[r].k[g.ext ? 1 : 0]; });
    const drop = c => { if (c && cnt[role(c)] > 0) cnt[role(c)]--; };
    Object.values(g.disc).forEach(d => d.forEach(drop));
    (g.faceup || []).forEach(drop);
    (g.hands[id] || []).forEach(drop);
    for (const t in (g.know[id] || {})) if (t !== except && !g.out[t]) drop(g.know[id][t]);
    return cnt;
  }
  function bestGuess(g, id, tg) {
    const k = known(g, id, tg);
    if (k && role(k) !== 'G') return role(k);
    const cnt = unseen(g, id, tg);
    return roles(g.ext).filter(r => r !== 'G').sort((a, b) => cnt[b] - cnt[a] || val(b + ':0', g.ext) - val(a + ':0', g.ext))[0];
  }
  function botMove(s, g, id, rnd) {
    rnd = rnd || Math.random;
    const hand = g.hands[id], L = legal(g, id), T = targets(g, id), ext = g.ext;
    const tokOf = x => (player(s, x) || {}).tok || 0;
    // cible préférée : celui qui a le plus de jetons, un peu de hasard
    const pick = list => list.slice().sort((a, b) => tokOf(b) - tokOf(a) || rnd() - .5)[0];
    const plan = c => {
      const other = hand.find(x => x !== c) || hand[0], vo = val(other, ext), r = role(c);
      let sc = 10 - val(c, ext), tg = null, guess = null;
      if (r === 'X') sc -= 100;
      if (r === 'G') {
        const sure = T.filter(t => { const k = known(g, id, t); return k && role(k) !== 'G'; });
        const cand = T.filter(t => { const k = known(g, id, t); return !k || role(k) !== 'G'; });
        tg = sure.length ? sure[0] : pick(cand.length ? cand : T);
        if (sure.length) sc += 25;
        if (tg) guess = bestGuess(g, id, tg);
      } else if (r === 'P') { tg = pick(T.filter(t => !known(g, id, t)).concat(T)); sc += 1; }
      else if (r === 'B') {
        const lower = T.filter(t => { const k = known(g, id, t); return k && val(k, ext) < vo; });
        const higher = T.filter(t => { const k = known(g, id, t); return k && val(k, ext) >= vo; });
        if (lower.length) { tg = lower[0]; sc += 25; }
        else { const rest = T.filter(t => !higher.includes(t)); tg = pick(rest.length ? rest : T); sc += (vo - (ext ? 5 : 4)) * 3; if (!rest.length && T.length) sc -= 20; }
      } else if (r === 'H') sc += 3;
      else if (r === 'N') {
        const pr = T.filter(t => { const k = known(g, id, t); return k && role(k) === 'X'; });
        if (pr.length) { tg = pr[0]; sc += 40; }
        else if (T.length) tg = pick(T);
        else { tg = id; if (role(other) === 'X') sc -= 80; else sc -= 2; }
      } else if (r === 'R') { tg = pick(T); sc -= vo; if (role(other) === 'X') sc -= 40; }
      else if (r === 'S') sc += 2;
      else if (r === 'C') sc += 1;
      if (NEEDS.includes(r) && r !== 'N' && !T.length) tg = null;
      return { c, target: tg, guess, sc: sc + rnd() * 2 };
    };
    const ps = L.map(plan).sort((a, b) => b.sc - a.sc);
    const m = ps[0];
    return { c: m.c, target: m.target, guess: m.guess };
  }
  function botKeep(g, id) { return g.hands[id].slice().sort((a, b) => val(b, g.ext) - val(a, g.ext))[0]; }
  function due(s, now) {
    const g = s.game;
    if (!g) return false;
    if (g.phase === 'chan') return isBot(s, g.chan.id) && now >= (g.at || 0) + BOT_MS / 2;
    if (g.phase !== 'play') return false;
    return isBot(s, g.turn) && now >= (g.at || 0) + BOT_MS;
  }
  function tick(s, now, rnd) {
    if (!due(s, now)) return false;
    rnd = rnd || Math.random;
    const g = s.game;
    if (g.phase === 'chan') { keep(s, g.chan.id, botKeep(g, g.chan.id), now, rnd); return true; }
    const m = botMove(s, g, g.turn, rnd);
    play(s, g.turn, m.c, { target: m.target, guess: m.guess }, now, rnd);
    return true;
  }

  const Intrigues = { MINP, MAXP, ROLES, ORDER, FX, NEEDS, GOALS, DEF, BOT_MS,
    role, val, rname, cname, art, icon, roles, deck, shuffle, extFor, goalFor,
    isBot, addBot, botMove, botKeep, bestGuess, unseen, due, tick,
    newRoom, join, rename: join, removePlayer, move, setSettings, ranking, player, nameOf, cfg,
    actText, start, deal, alive, nextAlive, targets, legal, mustCountess, known, play, keep, endRound, next, toLobby, winners, discSum };
  if (typeof module !== 'undefined') module.exports = Intrigues;
  root.Intrigues = Intrigues;
})(typeof window !== 'undefined' ? window : globalThis);
