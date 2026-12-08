/* Moteur de mises Texas Hold'em No Limit (cartes physiques, jetons virtuels).
   Fonctions pures qui modifient un objet d'état sérialisable en JSON. */
(function (root) {
  const E = {};
  const STREETS = ['preflop', 'flop', 'turn', 'river', 'showdown'];
  E.STREET_LABEL = { preflop: 'Préflop', flop: 'Flop', turn: 'Turn', river: 'River', showdown: 'Abattage' };
  E.BOARD_CARDS = { preflop: 0, flop: 3, turn: 4, river: 5, showdown: 5 };

  function err(msg) { const e = new Error(msg); e.user = true; throw e; }
  function P(s, id) { return s.players.find(p => p.id === id); }
  function name(s, id) { const p = P(s, id); return p ? p.name : '?'; }
  function log(s, txt) { s.log.unshift(txt); if (s.log.length > 40) s.log.length = 40; }
  E.player = P;

  E.newRoom = function (code, hostId, settings) {
    return {
      v: 0, code, hostId,
      settings: Object.assign({ stack: 1000, sb: 5, bb: 10 }, settings || {}),
      players: [], phase: 'lobby', dealer: null, handNo: 0,
      hand: null, last: null, log: []
    };
  };

  E.addPlayer = function (s, id, nm) {
    nm = String(nm || '').trim().slice(0, 16) || 'Joueur';
    const p = P(s, id);
    if (p) { p.name = nm; return; }
    if (s.players.length >= 12) err('La table est pleine (12 joueurs).');
    s.players.push({ id, name: nm, stack: s.settings.stack, out: false, buyins: 1 });
    log(s, nm + ' rejoint la table');
  };

  function inHand(s, id) { return s.hand && s.hand.order.includes(id) && !s.hand.folded[id]; }

  E.removePlayer = function (s, id) {
    if (s.hand && s.hand.order.includes(id)) err('Impossible pendant une main où il joue.');
    const nm = name(s, id);
    s.players = s.players.filter(p => p.id !== id);
    log(s, nm + ' quitte la table');
  };

  E.movePlayer = function (s, id, dir) {
    const i = s.players.findIndex(p => p.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= s.players.length) return;
    const t = s.players[i]; s.players[i] = s.players[j]; s.players[j] = t;
  };

  E.setStack = function (s, id, amount) {
    const p = P(s, id); if (!p) return;
    amount = Math.max(0, Math.floor(+amount || 0));
    if (s.hand && s.hand.order.includes(id)) err('Modifie le tapis entre deux mains.');
    log(s, p.name + ' : tapis ' + p.stack + ' → ' + amount);
    p.stack = amount;
  };

  E.rebuy = function (s, id) {
    const p = P(s, id); if (!p) return;
    if (s.hand && s.hand.order.includes(id)) err('Recave possible entre deux mains.');
    p.stack += s.settings.stack; p.buyins = (p.buyins || 1) + 1;
    log(s, p.name + ' recave (+' + s.settings.stack + ')');
  };

  E.toggleOut = function (s, id) {
    const p = P(s, id); if (!p) return;
    p.out = !p.out;
    log(s, p.name + (p.out ? ' s’absente' : ' revient en jeu'));
  };

  E.setSettings = function (s, st) {
    const n = {
      stack: Math.max(1, Math.floor(+st.stack || s.settings.stack)),
      sb: Math.max(0, Math.floor(+st.sb || 0)),
      bb: Math.max(1, Math.floor(+st.bb || s.settings.bb))
    };
    if (n.sb > n.bb) err('La petite blinde doit être ≤ à la grosse.');
    const ch = n.sb !== s.settings.sb || n.bb !== s.settings.bb;
    s.settings = n;
    if (ch) log(s, 'Blindes : ' + n.sb + ' / ' + n.bb);
  };

  // joueur suivant dans h.order après fromId qui satisfait pred
  function nextIn(h, fromId, pred) {
    const n = h.order.length; let i = h.order.indexOf(fromId);
    for (let k = 1; k <= n; k++) { const id = h.order[(i + k) % n]; if (pred(id)) return id; }
    return null;
  }
  function canAct(h, id) { return !h.folded[id] && !h.allin[id]; }

  function put(s, id, amt) {
    const p = P(s, id), h = s.hand;
    amt = Math.min(amt, p.stack);
    p.stack -= amt;
    h.bet[id] = (h.bet[id] || 0) + amt;
    h.contrib[id] = (h.contrib[id] || 0) + amt;
    if (p.stack === 0) h.allin[id] = true;
    return amt;
  }

  E.startHand = function (s) {
    if (s.hand) err('Une main est déjà en cours.');
    const elig = s.players.filter(p => !p.out && p.stack > 0);
    if (elig.length < 2) err('Il faut au moins 2 joueurs avec des jetons.');
    const order = elig.map(p => p.id);
    // bouton : prochain joueur éligible après l’ancien bouton (ordre des sièges)
    let dealer = order[0];
    if (s.dealer) {
      const n = s.players.length; let i = s.players.findIndex(p => p.id === s.dealer);
      if (i >= 0) {
        for (let k = 1; k <= n; k++) { const p = s.players[(i + k) % n]; if (order.includes(p.id)) { dealer = p.id; break; } }
      }
    }
    s.dealer = dealer; s.handNo += 1;
    const h = s.hand = {
      order, folded: {}, allin: {}, bet: {}, contrib: {}, acted: {},
      cur: 0, minRaise: s.settings.bb, toAct: null, street: 'preflop', dealer, sb: null, bb: null, lastAggr: null
    };
    const hu = order.length === 2;
    h.sb = hu ? dealer : nextIn(h, dealer, () => true);
    h.bb = nextIn(h, h.sb, () => true);
    s.phase = 'hand'; s.last = null;
    log(s, '— Main n°' + s.handNo + ' · bouton : ' + name(s, dealer) + ' —');
    const a = put(s, h.sb, s.settings.sb), b = put(s, h.bb, s.settings.bb);
    log(s, name(s, h.sb) + ' petite blinde ' + a);
    log(s, name(s, h.bb) + ' grosse blinde ' + b);
    h.cur = s.settings.bb;
    h.toAct = nextIn(h, h.bb, id => canAct(h, id));
    advance(s, true);
  };

  E.toCall = function (s, id) { const h = s.hand; return Math.max(0, h.cur - (h.bet[id] || 0)); };
  E.pot = function (s) { const h = s.hand; return h ? Object.values(h.contrib).reduce((a, b) => a + b, 0) : 0; };
  E.minRaiseTo = function (s) { const h = s.hand; return h.cur + h.minRaise; };

  // type : fold | check | call | raise (amount = mise totale visée) | allin
  E.act = function (s, id, type, amount) {
    const h = s.hand;
    if (!h || s.phase !== 'hand') err('Aucune main en cours.');
    if (h.toAct !== id) err('Ce n’est pas ton tour.');
    const p = P(s, id), bet = h.bet[id] || 0, toCall = h.cur - bet;
    if (type === 'allin') {
      const total = bet + p.stack;
      type = total > h.cur ? 'raise' : 'call'; amount = total;
    }
    if (type === 'fold') {
      h.folded[id] = true; log(s, p.name + ' se couche');
    } else if (type === 'check') {
      if (toCall > 0) err('Tu ne peux pas checker, il faut suivre ' + toCall + '.');
      log(s, p.name + ' checke');
    } else if (type === 'call') {
      if (toCall <= 0) { log(s, p.name + ' checke'); }
      else { const a = put(s, id, toCall); log(s, p.name + ' suit ' + a + (h.allin[id] ? ' (tapis)' : '')); }
    } else if (type === 'raise') {
      amount = Math.floor(+amount || 0);
      const maxTo = bet + p.stack;
      if (amount > maxTo) err('Tu n’as que ' + p.stack + ' jetons.');
      if (amount <= h.cur) err('La relance doit dépasser ' + h.cur + '.');
      const isAllin = amount === maxTo;
      if (!isAllin && amount < h.cur + h.minRaise) err('Relance minimum : ' + (h.cur + h.minRaise) + '.');
      const inc = amount - h.cur;
      const wasBet = h.cur === 0;
      put(s, id, amount - bet);
      if (inc >= h.minRaise) { h.minRaise = inc; h.acted = {}; }
      h.cur = amount; h.lastAggr = id;
      log(s, p.name + (wasBet ? ' mise ' : ' relance à ') + amount + (isAllin ? ' (tapis)' : ''));
    } else err('Action inconnue');
    h.acted[id] = true;
    advance(s, false);
  };

  function advance(s, fromStart) {
    const h = s.hand;
    const live = h.order.filter(id => !h.folded[id]);
    if (live.length === 1) { return finish(s, [{ amount: E.pot(s), elig: live, winners: live }]); }
    const actors = live.filter(id => !h.allin[id]);
    let done;
    if (actors.length === 0) done = true;
    else if (actors.length === 1 && (h.bet[actors[0]] || 0) >= h.cur) done = true;
    else done = actors.every(id => h.acted[id] && (h.bet[id] || 0) === h.cur);
    if (!done) {
      const start = fromStart ? h.toAct : h.toAct;
      const need = id => canAct(h, id) && (!h.acted[id] || (h.bet[id] || 0) < h.cur);
      if (fromStart) { if (!need(h.toAct)) h.toAct = nextIn(h, start, need); }
      else h.toAct = nextIn(h, start, need);
      return;
    }
    // fin du tour d’enchères
    let next = STREETS[STREETS.indexOf(h.street) + 1];
    if (actors.length <= 1) next = 'showdown';
    h.bet = {}; h.cur = 0; h.minRaise = s.settings.bb; h.acted = {};
    h.street = next;
    if (next === 'showdown') {
      h.toAct = null;
      const pots = E.computePots(s);
      log(s, 'Abattage — désignez le(s) gagnant(s)');
      // pots à un seul prétendant : attribués d’office
      pots.forEach(p => { if (p.elig.length === 1) p.winners = p.elig.slice(); });
      h.pots = pots;
      if (pots.every(p => p.winners)) return finish(s, pots);
      return;
    }
    log(s, '· ' + E.STREET_LABEL[next] + ' (pot ' + E.pot(s) + ')');
    h.toAct = nextIn(h, h.dealer, id => canAct(h, id));
  }

  E.computePots = function (s) {
    const h = s.hand;
    // paliers = tapis des joueurs à tapis encore en lice, plus la mise maximale
    const live = h.order.filter(id => !h.folded[id]);
    const max = Math.max(0, ...Object.values(h.contrib));
    const levels = [...new Set(live.filter(id => h.allin[id]).map(id => h.contrib[id] || 0).concat(max).filter(x => x > 0))].sort((a, b) => a - b);
    const pots = []; let prev = 0;
    for (const lvl of levels) {
      let amount = 0;
      for (const id of h.order) { const c = h.contrib[id] || 0; amount += Math.min(c, lvl) - Math.min(c, prev); }
      const elig = h.order.filter(id => !h.folded[id] && (h.contrib[id] || 0) >= lvl);
      const last = pots[pots.length - 1];
      if (last && (elig.length === 0 || last.elig.join() === elig.join())) last.amount += amount;
      else if (elig.length) pots.push({ amount, elig, winners: null });
      prev = lvl;
    }
    return pots;
  };

  // winners : tableau (un par pot) de listes d’ids
  E.award = function (s, winners) {
    const h = s.hand;
    if (!h || h.street !== 'showdown') err('Pas d’abattage en cours.');
    const pots = h.pots.map((p, i) => {
      const w = p.winners || (winners[i] || []).filter(id => p.elig.includes(id));
      if (!w.length) err('Choisis au moins un gagnant pour chaque pot.');
      return Object.assign({}, p, { winners: w });
    });
    finish(s, pots);
  };

  function finish(s, pots) {
    const h = s.hand, pay = {};
    for (const p of pots) {
      // jeton indivisible : au premier gagnant après le bouton
      const w = h.order.filter(id => p.winners.includes(id));
      const startI = h.order.indexOf(h.dealer);
      w.sort((a, b) => ((h.order.indexOf(a) - startI - 1 + 99 * h.order.length) % h.order.length) - ((h.order.indexOf(b) - startI - 1 + 99 * h.order.length) % h.order.length));
      const share = Math.floor(p.amount / w.length); let rem = p.amount - share * w.length;
      for (const id of w) { const g = share + (rem > 0 ? 1 : 0); if (rem > 0) rem--; pay[id] = (pay[id] || 0) + g; }
    }
    for (const id in pay) P(s, id).stack += pay[id];
    const total = pots.reduce((a, p) => a + p.amount, 0);
    const parts = Object.keys(pay).map(id => name(s, id) + ' +' + pay[id]);
    log(s, 'Gagnant' + (parts.length > 1 ? 's' : '') + ' : ' + parts.join(', '));
    s.last = { handNo: s.handNo, pay, total, uncontested: pots.length === 1 && pots[0].elig.length === 1 && h.street !== 'showdown' };
    s.hand = null; s.phase = 'lobby';
  }

  E.cancelHand = function (s) {
    const h = s.hand; if (!h) return;
    for (const id in h.contrib) { const p = P(s, id); if (p) p.stack += h.contrib[id]; }
    s.hand = null; s.phase = 'lobby'; s.handNo -= 1;
    log(s, 'Main annulée, mises rendues');
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.Engine = E;
})(this);
