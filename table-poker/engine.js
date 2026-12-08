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
      settings: Object.assign({ stack: 1000, sb: 5, bb: 10, mode: 'cash', levelMin: 15, shot: 0, value: 0, cards: 'physiques' }, settings || {}),
      players: [], phase: 'lobby', dealer: null, handNo: 0,
      hand: null, last: null, log: [],
      tourney: null, elim: [], stats: {}, best: null, hist: []
    };
  };

  E.addPlayer = function (s, id, nm) {
    nm = String(nm || '').trim().slice(0, 16) || 'Joueur';
    const p = P(s, id);
    if (p) { p.name = nm; return; }
    if (s.players.length >= 12) err('La table est pleine (12 joueurs).');
    s.players.push({ id, name: nm, stack: s.settings.stack, out: false, buyins: 1, pin: String(1000 + Math.floor(Math.random() * 9000)) });
    log(s, nm + ' rejoint la table');
  };

  function inHand(s, id) { return s.hand && s.hand.order.includes(id) && !s.hand.folded[id]; }

  // un téléphone reprend la place d'un joueur existant grâce à son code
  E.reclaim = function (s, newId, targetId, pin) {
    const t = P(s, targetId); if (!t) err('Joueur introuvable.');
    if (String(pin).trim() !== String(t.pin)) err('Code incorrect.');
    const ghost = P(s, newId);
    if (ghost && ghost.id !== targetId) {
      if (s.hand && s.hand.order.includes(newId)) err('Termine d’abord la main en cours.');
      s.players = s.players.filter(p => p.id !== newId);
    }
    log(s, t.name + ' reprend sa place sur un autre téléphone');
  };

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
    s.elim = (s.elim || []).filter(e => e.id !== id);
    log(s, p.name + ' recave (+' + s.settings.stack + ')');
  };

  E.toggleOut = function (s, id) {
    const p = P(s, id); if (!p) return;
    p.out = !p.out;
    log(s, p.name + (p.out ? ' s’absente' : ' revient en jeu'));
  };

  E.setSettings = function (s, st) {
    const o = s.settings;
    const pick = (k, d) => (st[k] === undefined || st[k] === '' ? d : st[k]);
    const n = {
      stack: Math.max(1, Math.floor(+pick('stack', o.stack) || o.stack)),
      sb: Math.max(0, Math.floor(+pick('sb', o.sb) || 0)),
      bb: Math.max(1, Math.floor(+pick('bb', o.bb) || o.bb)),
      mode: pick('mode', o.mode || 'cash') === 'tournoi' ? 'tournoi' : 'cash',
      levelMin: Math.max(1, Math.min(120, Math.floor(+pick('levelMin', o.levelMin || 15) || 15))),
      shot: Math.max(0, Math.min(600, Math.floor(+pick('shot', o.shot || 0) || 0))),
      value: Math.max(0, Math.round((+String(pick('value', o.value || 0)).replace(',', '.') || 0) * 100) / 100),
      cards: pick('cards', o.cards || 'physiques') === 'virtuelles' ? 'virtuelles' : 'physiques'
    };
    if (n.cards !== (o.cards || 'physiques')) log(s, n.cards === 'virtuelles' ? 'Cartes virtuelles activées (dès la prochaine main)' : 'Retour aux cartes physiques');
    if (n.sb > n.bb) err('La petite blinde doit être ≤ à la grosse.');
    const ch = n.sb !== o.sb || n.bb !== o.bb;
    if (n.mode !== (o.mode || 'cash')) { s.tourney = null; log(s, n.mode === 'tournoi' ? 'Mode tournoi activé' : 'Mode partie libre activé'); }
    else if (s.tourney && (ch || n.levelMin !== o.levelMin)) s.tourney = null; // structure modifiée : on repart du niveau 1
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

  /* ---- Tournoi : niveaux de blindes qui montent avec le temps ---- */
  const LADDER = [1, 2, 3, 4, 6, 8, 10, 15, 20, 30, 40, 60, 80, 100, 150, 200, 300, 400, 600, 800, 1000];
  E.levels = function (s) {
    const st = s.settings, bb0 = st.bb, sbr = st.bb ? st.sb / st.bb : 0.5;
    return LADDER.map(m => { const bb = bb0 * m; return [Math.round(bb * sbr), bb]; });
  };
  E.level = function (s, now) {
    const t = s.tourney; if (!t) return null;
    const lv = E.levels(s), ms = s.settings.levelMin * 60000;
    const el = (t.pausedAt || now) - t.start - (t.paused || 0);
    const idx = Math.min(lv.length - 1, Math.max(0, Math.floor(el / ms)));
    return { idx, sb: lv[idx][0], bb: lv[idx][1], next: lv[idx + 1] || null, left: Math.max(0, ms * (idx + 1) - el), paused: !!t.pausedAt };
  };
  E.startTourney = function (s, now) { s.tourney = { start: now, paused: 0, pausedAt: null }; log(s, 'Tournoi lancé · niveaux de ' + s.settings.levelMin + ' min'); };
  E.pauseTourney = function (s, now) {
    const t = s.tourney; if (!t) return;
    if (t.pausedAt) { t.paused += now - t.pausedAt; t.pausedAt = null; log(s, 'Reprise du chrono'); }
    else { t.pausedAt = now; log(s, 'Chrono en pause'); }
  };
  E.resetTourney = function (s) { s.tourney = null; s.elim = []; log(s, 'Chrono du tournoi remis à zéro'); };

  function stat(s, id) { s.stats = s.stats || {}; return s.stats[id] || (s.stats[id] = { hands: 0, won: 0, vpip: 0, raises: 0, calls: 0, folds: 0, best: 0 }); }

  /* ---- Cartes virtuelles : la clé publique de chaque téléphone, et les cartes révélées ---- */
  E.setPub = function (s, id, pub) { const p = P(s, id); if (!p) err('Joueur introuvable.'); if (p.pub === pub) err('inchangé'); p.pub = pub; };
  // ordre des joueurs qui recevront des cartes à la prochaine main
  E.nextOrder = function (s) { return s.players.filter(p => !p.out && p.stack > 0).map(p => p.id); };
  E.revealBoard = function (s, cards) {
    const h = s.hand; if (!h || !h.vc) err('inchangé');
    const need = E.BOARD_CARDS[h.street] || 0;
    if ((h.board || []).length >= need) err('inchangé');
    h.board = cards.slice(0, need);
  };
  E.showCards = function (s, id, cards) {
    const h = s.hand; if (!h || !h.vc || h.street !== 'showdown') err('inchangé');
    h.shown = h.shown || {};
    if (h.shown[id] || h.folded[id] || !h.order.includes(id)) err('inchangé');
    h.shown[id] = cards;
  };

  E.startHand = function (s, now, vc) {
    if (s.hand) err('Une main est déjà en cours.');
    if (now == null) now = Date.now();
    if (s.settings.mode === 'tournoi') {
      if (!s.tourney) E.startTourney(s, now);
      const L = E.level(s, now);
      if (L.sb !== s.settings.sb || L.bb !== s.settings.bb) { s.settings.sb = L.sb; s.settings.bb = L.bb; log(s, 'Niveau ' + (L.idx + 1) + ' · blindes ' + L.sb + ' / ' + L.bb); }
    }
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
    order.forEach(id => { stat(s, id).hands++; });
    h.vp = {};
    if (vc) {
      if (order.some(id => !vc.hole[id])) err('La table a changé pendant la distribution, réessaie.');
      h.vc = vc; h.board = []; h.shown = {};
    }
    log(s, '— Main n°' + s.handNo + ' · bouton : ' + name(s, dealer) + ' —');
    const a = put(s, h.sb, s.settings.sb), b = put(s, h.bb, s.settings.bb);
    log(s, name(s, h.sb) + ' petite blinde ' + a);
    log(s, name(s, h.bb) + ' grosse blinde ' + b);
    h.cur = s.settings.bb;
    h.toAct = nextIn(h, h.bb, id => canAct(h, id));
    advance(s, true);
    if (s.hand) s.hand.turnAt = now;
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
      h.folded[id] = true; stat(s, id).folds++; log(s, p.name + ' se couche');
    } else if (type === 'check') {
      if (toCall > 0) err('Tu ne peux pas checker, il faut suivre ' + toCall + '.');
      log(s, p.name + ' checke');
    } else if (type === 'call') {
      if (toCall <= 0) { log(s, p.name + ' checke'); }
      else { const a = put(s, id, toCall); stat(s, id).calls++; if (h.street === 'preflop') h.vp[id] = 1; log(s, p.name + ' suit ' + a + (h.allin[id] ? ' (tapis)' : '')); }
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
      h.cur = amount; h.lastAggr = id; stat(s, id).raises++; if (h.street === 'preflop') h.vp[id] = 1;
      log(s, p.name + (wasBet ? ' mise ' : ' relance à ') + amount + (isAllin ? ' (tapis)' : ''));
    } else err('Action inconnue');
    h.acted[id] = true;
    advance(s, false);
    if (s.hand) s.hand.turnAt = Date.now();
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
  // Désignation du gagnant : en attente quelques secondes pour laisser les autres contester
  E.award = function (s, winners, by, now) {
    const h = s.hand;
    if (!h || h.street !== 'showdown') err('Pas d’abattage en cours.');
    if (h.pending) err('Un gagnant est déjà proposé.');
    const w = h.pots.map((p, i) => {
      const x = p.winners || (winners[i] || []).filter(id => p.elig.includes(id));
      if (!x.length) err('Choisis au moins un gagnant pour chaque pot.');
      return x;
    });
    h.pending = { w, by: by || null, at: now || Date.now() };
    const names = [...new Set(w.flat())].map(id => name(s, id)).join(', ');
    log(s, (by ? name(s, by) : 'Quelqu’un') + ' désigne : ' + names);
  };
  E.contestAward = function (s, by) {
    const h = s.hand; if (!h || !h.pending) err('Rien à contester.');
    h.pending = null; log(s, '✋ ' + (by ? name(s, by) : 'Quelqu’un') + ' conteste, redésignez le gagnant');
  };
  E.confirmAward = function (s) {
    const h = s.hand; if (!h || !h.pending) err('Rien à valider.');
    const pots = h.pots.map((p, i) => Object.assign({}, p, { winners: h.pending.w[i] }));
    finish(s, pots);
  };
  E.AWARD_DELAY = 6000;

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
    if (h.vc) { s.last.board = h.board || []; s.last.shown = h.shown || {}; }
    for (const id in pay) { const st = stat(s, id); st.won++; st.best = Math.max(st.best || 0, total); }
    for (const id in h.vp || {}) stat(s, id).vpip++;
    if (!s.best || total > s.best.amount) s.best = { amount: total, ids: Object.keys(pay), handNo: s.handNo };
    s.hist = s.hist || [];
    s.hist.push({ n: s.handNo, s: Object.fromEntries(s.players.map(p => [p.id, p.stack])) });
    if (s.hist.length > 60) s.hist.splice(0, s.hist.length - 60);
    if (s.settings.mode === 'tournoi') {
      s.elim = s.elim || [];
      const alive = s.players.filter(p => p.stack > 0).length;
      const busted = h.order.filter(id => P(s, id) && P(s, id).stack === 0 && !s.elim.some(e => e.id === id));
      busted.forEach(id => { s.elim.push({ id, place: alive + busted.length, handNo: s.handNo }); log(s, name(s, id) + ' est éliminé(e) · ' + (alive + busted.length) + 'e'); });
      if (alive === 1) log(s, '🏆 ' + s.players.find(p => p.stack > 0).name + ' remporte le tournoi !');
    }
    s.hand = null; s.phase = 'lobby';
  }

  // Bilan : gains en jetons et en euros, et remboursements minimum
  E.settle = function (s) {
    const st = s.settings, val = st.value || 0;
    const rows = s.players.map(p => {
      const inPot = s.hand && s.hand.contrib[p.id] ? s.hand.contrib[p.id] : 0;
      const net = p.stack + inPot - st.stack * (p.buyins || 1);
      return { id: p.id, name: p.name, buyins: p.buyins || 1, chips: p.stack + inPot, net, eur: val ? Math.round(net / st.stack * val * 100) / 100 : null };
    });
    const tx = [];
    if (val) {
      const cr = rows.filter(r => r.eur > 0).map(r => ({ id: r.id, v: Math.round(r.eur * 100) })).sort((a, b) => b.v - a.v);
      const db = rows.filter(r => r.eur < 0).map(r => ({ id: r.id, v: Math.round(-r.eur * 100) })).sort((a, b) => b.v - a.v);
      let i = 0, j = 0;
      while (i < db.length && j < cr.length) {
        const m = Math.min(db[i].v, cr[j].v);
        if (m > 0) tx.push({ from: db[i].id, to: cr[j].id, eur: m / 100 });
        db[i].v -= m; cr[j].v -= m;
        if (!db[i].v) i++; if (!cr[j].v) j++;
      }
    }
    return { rows: rows.sort((a, b) => b.net - a.net), tx, pot: rows.reduce((a, r) => a + r.buyins, 0) * val };
  };

  E.cancelHand = function (s) {
    const h = s.hand; if (!h) return;
    for (const id in h.contrib) { const p = P(s, id); if (p) p.stack += h.contrib[id]; }
    s.hand = null; s.phase = 'lobby'; s.handNo -= 1;
    log(s, 'Main annulée, mises rendues');
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.Engine = E;
})(this);
