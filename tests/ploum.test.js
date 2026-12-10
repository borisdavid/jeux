// Tests du « Ploum » (plis à annonces sans atout) : node tests/ploum.test.js
const P = require('../ploum/jeu.js');
const assert = require('assert');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = P.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) P.join(s, 'p' + i, 'Joueur' + i); return s; };
const clone = o => JSON.parse(JSON.stringify(o));

// manches : max de cartes, une de moins à chaque fois ; aller-retour ; départ plus court
assert.strictEqual(P.maxCards(4), 13); assert.strictEqual(P.maxCards(5), 10); assert.strictEqual(P.maxCards(8), 6);
assert.deepStrictEqual(P.schedule(5, P.DEF), [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
assert.deepStrictEqual(P.schedule(8, { back: 1, start: 0 }), [6, 5, 4, 3, 2, 1, 1, 2, 3, 4, 5, 6]);
assert.deepStrictEqual(P.schedule(4, { back: 0, start: 5 }), [5, 4, 3, 2, 1]);
assert.deepStrictEqual(P.schedule(8, { back: 0, start: 7 }), [6, 5, 4, 3, 2, 1]); // départ plus grand que le max : le max
assert.deepStrictEqual(P.sortHand(['H2', 'C14', 'P3', 'C2', 'K9']), ['C2', 'C14', 'K9', 'P3', 'H2']);

// salon et réglages
assert.throws(() => P.start(mk(2), 0, rnd), /au moins 3/);
assert.throws(() => P.join(mk(8), 'x', 'Zoé'), /complète/);
{ const s = mk(4); P.setSettings(s, { zero: 1, back: 1, start: 7 }); assert.deepStrictEqual(s.settings, { zero: 1, back: 1, start: 7 }); P.setSettings(s, { start: 3 }); assert.strictEqual(s.settings.start, 7); }

// distribution et paris
{
  const s = mk(4); P.start(s, 0, rnd); const g = s.game;
  assert.strictEqual(g.cards, 13); assert.strictEqual(g.phase, 'bid'); assert.strictEqual(g.dealer, 0);
  g.order.forEach(id => assert.strictEqual(g.hands[id].length, 13));
  assert.strictEqual(new Set([].concat(...Object.values(g.hands))).size, 52);
  assert.deepStrictEqual(P.bidOrder(g), ['p1', 'p2', 'p3', 'p0']);
  assert.strictEqual(g.turn, 'p1');
  assert.throws(() => P.bid(s, 'p0', 2), /pas ton tour/);
  assert.throws(() => P.bid(s, 'p1', 14), /entre 0 et 13/);
  P.bid(s, 'p1', 3); P.bid(s, 'p2', 5); P.bid(s, 'p3', 5);
  // le dernier ne peut pas faire tomber la somme sur 13
  assert.strictEqual(P.forbidden(g, 'p0'), 0);
  assert.throws(() => P.bid(s, 'p0', 0), /Interdit/);
  assert.ok(!P.bidOptions(g, 'p0').includes(0));
  P.bid(s, 'p0', 2, 500);
  // plus gros pari : 5, annoncé d'abord par p2
  assert.strictEqual(g.phase, 'play'); assert.strictEqual(g.turn, 'p2'); assert.strictEqual(g.leader, 'p2'); assert.strictEqual(g.at, 500);
}
{ // somme déjà dépassée : pas d'interdit
  const s = mk(3); P.setSettings(s, { start: 5 }); P.start(s, 0, rnd); const g = s.game;
  P.bid(s, 'p1', 4); P.bid(s, 'p2', 3);
  assert.strictEqual(P.forbidden(g, 'p0'), null); assert.strictEqual(P.bidOptions(g, 'p0').length, 6);
}

// plis : fournir, pas d'atout, gagnant entame ; points
{
  const s = mk(3); P.setSettings(s, { start: 5 }); P.start(s, 0, rnd); const g = s.game;
  g.hands = { p0: ['C2', 'H14'], p1: ['C9', 'K3'], p2: ['P14', 'H5'] }; g.cards = 2;
  P.bid(s, 'p1', 1); P.bid(s, 'p2', 1);
  assert.strictEqual(P.forbidden(g, 'p0'), 0);
  P.bid(s, 'p0', 1);
  assert.strictEqual(g.turn, 'p1'); // égalité à 1 : p1 a parlé en premier
  P.play(s, 'p1', 'C9', 0);
  assert.deepStrictEqual(P.legal(g, 'p2'), ['P14', 'H5']); // pas de trèfle : ce qu'il veut
  P.play(s, 'p2', 'P14', 0); // l'as de pique ne gagne pas : pas d'atout
  assert.throws(() => P.play(s, 'p0', 'H14', 0), /fournir à trèfle/);
  P.play(s, 'p0', 'C2', 1000);
  assert.strictEqual(g.last.w, 'p1'); assert.strictEqual(g.turn, 'p1'); assert.strictEqual(g.won.p1, 1);
  P.play(s, 'p1', 'K3', 0); P.play(s, 'p2', 'H5', 0); P.play(s, 'p0', 'H14', 0);
  assert.strictEqual(g.last.w, 'p1');
  assert.strictEqual(g.phase, 'score');
  assert.deepStrictEqual(g.won, { p0: 0, p1: 2, p2: 0 });
  assert.deepStrictEqual(g.res.pts, { p0: 0, p1: 0, p2: 0 });
  assert.deepStrictEqual(g.hist[0].b, { p1: 1, p2: 1, p0: 1 });
  P.next(s, 0, rnd);
  assert.strictEqual(g.cards, 4); assert.strictEqual(g.dealer, 1); assert.strictEqual(g.turn, 'p2');
}
assert.strictEqual(P.points({ zero: 0 }, 3, 3), 13); assert.strictEqual(P.points({ zero: 0 }, 3, 2), 0);
assert.strictEqual(P.points({ zero: 0 }, 0, 0), 10); assert.strictEqual(P.points({ zero: 1 }, 0, 0), 5); assert.strictEqual(P.points({ zero: 1 }, 2, 2), 12);

// parties complètes au hasard, de 3 à 8 joueurs, avec et sans aller-retour
for (let n = 3; n <= 8; n++) for (const back of [0, 1]) {
  let s = mk(n); P.setSettings(s, { back, zero: back }); P.start(s, 0, rnd);
  const seq = s.game.seq; let guard = 0, rounds = [];
  while (s.game.phase !== 'end' && guard++ < 20000) {
    const g = s.game;
    if (g.phase === 'bid') {
      if (!g.bidSeq.length) { rounds.push(g.cards); assert.strictEqual(g.blind, g.cards === 1); g.order.forEach(id => assert.strictEqual(g.hands[id].length, g.cards)); }
      const o = P.bidOptions(g, g.turn); s = clone(s); P.bid(s, s.game.turn, o[Math.floor(rnd() * o.length)]);
      if (s.game.phase === 'play') assert.notStrictEqual(P.bidSum(s.game), s.game.cards);
      continue;
    }
    if (g.phase === 'score') {
      assert.strictEqual(Object.values(g.won).reduce((a, b) => a + b, 0), g.cards);
      s = clone(s); P.next(s, 0, rnd); continue;
    }
    const L = P.legal(g, g.turn); assert.ok(L.length);
    s = clone(s); P.play(s, s.game.turn, L[Math.floor(rnd() * L.length)], 0);
  }
  rounds.push(s.game.hist[s.game.hist.length - 1].k);
  assert.strictEqual(s.game.phase, 'end');
  assert.deepStrictEqual(s.game.hist.map(h => h.k), seq);
  const tot = {}; s.game.hist.forEach(h => Object.entries(h.pts).forEach(([id, v]) => { tot[id] = (tot[id] || 0) + v; }));
  s.players.forEach(p => assert.strictEqual(p.score, tot[p.id]));
  assert.strictEqual(P.winners(s)[0].score, Math.max(...s.players.map(p => p.score)));
}

// départ d'un joueur : retour au salon
{ const s = mk(4); P.start(s, 0, rnd); P.removePlayer(s, 'p0'); assert.strictEqual(s.game, null); assert.ok(/Alice/.test(s.notice)); }
assert.throws(() => { const s = mk(3); P.start(s, 0, rnd); P.join(s, 'x', 'Zoé'); }, /en cours/);

// robots
{
  const s = mk(1); for (let i = 0; i < 3; i++) P.addBot(s);
  assert.deepStrictEqual(s.players.map(p => p.name), ['Alice', 'Gaston', 'Lulu', 'Hector']);
  for (let i = 0; i < 4; i++) P.addBot(s); assert.throws(() => P.addBot(s), /complète/);
  const s2 = mk(1); P.addBot(s2); P.addBot(s2); P.addBot(s2); P.start(s2, 1000, rnd);
  assert.strictEqual(s2.game.turn, 'bot1');
  assert.ok(!P.due(s2, 1000 + P.BOT_MS - 1)); assert.ok(P.due(s2, 1000 + P.BOT_MS));
  P.tick(s2, 3000); assert.ok(s2.game.bids.bot1 != null);
}
// estimation : les as comptent, les petites cartes non
{ const g = { order: ['a', 'b', 'c', 'd'], cards: 5, hands: { a: ['C14', 'K14', 'P2', 'P3', 'H4'] } };
  const e = P.botEstimate(g, 'a'); assert.ok(e > 1.5 && e < 2.6, 'estimation ' + e); }
// manche à 1 carte : il voit l'as de pique d'un autre qui a dit 1
{ const g = { order: ['a', 'b', 'c'], cards: 1, blind: true, hands: { a: ['C5'], b: ['P14'], c: ['K2'] }, bids: { b: 1 }, bidSeq: ['b'] };
  assert.strictEqual(P.blindChance(g, 'a'), 0); assert.strictEqual(P.botBid(g, 'a'), 0);
  // personne n'a dit 1 et les autres ont de petites cartes : il tente sa chance
  const g2 = { order: ['a', 'b', 'c'], cards: 1, blind: true, hands: { a: ['C5'], b: ['P2'], c: ['K3'] }, bids: {}, bidSeq: [] };
  assert.ok(P.blindChance(g2, 'a') > 0.9); assert.strictEqual(P.botBid(g2, 'a'), 1); }
// 300 manches : un robot (place 0) contre 3 joueurs qui parient et jouent au hasard
{
  let botMade = 0, rndMade = 0, botPts = 0, rndPts = 0;
  for (let rep = 0; rep < 300; rep++) {
    const s = mk(4); P.setSettings(s, { start: [0, 10, 7, 5][rep % 4] }); P.start(s, 0, rnd); const g = s.game;
    for (let k = rep % 6; k > 0 && g.n + 1 < g.seq.length; k--) { g.phase = 'score'; P.next(s, 0, rnd); }
    while (g.phase === 'bid') { const id = g.turn, o = P.bidOptions(g, id); P.bid(s, id, id === 'p0' ? P.botBid(g, id) : o[Math.floor(rnd() * Math.min(o.length, 4))]); }
    while (g.phase === 'play') { const id = g.turn, L = P.legal(g, id); const c = id === 'p0' ? P.botMove(g, id) : L[Math.floor(rnd() * L.length)]; assert.ok(L.includes(c)); P.play(s, id, c, 0); }
    if (g.bids.p0 === g.won.p0) botMade++;
    ['p1', 'p2', 'p3'].forEach(id => { if (g.bids[id] === g.won[id]) rndMade++; });
    botPts += g.res.pts.p0; rndPts += (g.res.pts.p1 + g.res.pts.p2 + g.res.pts.p3) / 3;
  }
  console.log('paris réussis : robot', Math.round(botMade / 3) + ' %', '· hasard', Math.round(rndMade / 9) + ' %', '· points moyens', (botPts / 300).toFixed(1), 'contre', (rndPts / 300).toFixed(1));
  assert.ok(botMade / 300 > 1.5 * rndMade / 900, 'le robot doit réussir nettement plus de paris');
}
// robots entre eux : taux de réussite
{
  let made = 0, tot = 0;
  for (let rep = 0; rep < 40; rep++) {
    const s = mk(1); P.addBot(s); P.addBot(s); P.addBot(s); P.removePlayer(s, 'p0'); P.addBot(s);
    P.setSettings(s, { back: rep % 2 }); P.start(s, 0, rnd); let t = 0, guard = 0;
    while (s.game.phase !== 'end' && guard++ < 20000) { t += 3000; if (s.game.phase === 'score') P.next(s, t, rnd); else assert.ok(P.tick(s, t)); }
    assert.strictEqual(s.game.phase, 'end');
    s.game.hist.forEach(h => Object.keys(h.b).forEach(id => { tot++; if (h.b[id] === h.w[id]) made++; }));
  }
  console.log('robots entre eux : ' + Math.round(100 * made / tot) + ' % de paris réussis');
}

console.log('Ploum : tous les tests passent');
