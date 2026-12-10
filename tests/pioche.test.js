// Tests de « Pioche ! » (jeu de défausse par couleur ou valeur) : node tests/pioche.test.js
const P = require('../pioche/jeu.js');
const assert = require('assert');
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = P.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) P.join(s, 'p' + i, 'Joueur' + i); return s; };
const clone = o => JSON.parse(JSON.stringify(o));
// prépare une manche à la main
function setup(n, hands, topCard, opts) {
  const s = mk(n); P.setSettings(s, opts || {}); P.start(s, 0, rnd); const g = s.game;
  const used = new Set([].concat(...Object.values(hands), [topCard]));
  g.hands = hands; g.pile = [topCard]; g.color = P.col(topCard) === 'X' ? 'F' : P.col(topCard);
  g.deck = P.deck().filter(c => !used.has(c)); g.turn = 'p0'; g.dir = 1;
  return s;
}

// le paquet
{
  const d = P.deck();
  assert.strictEqual(d.length, 108); assert.strictEqual(new Set(d).size, 108);
  assert.strictEqual(d.filter(c => P.val(c) === '0').length, 4);
  assert.strictEqual(d.filter(c => P.val(c) === '7').length, 8);
  assert.strictEqual(d.filter(c => P.val(c) === 'D').length, 8);
  assert.strictEqual(d.filter(P.isWild).length, 8);
  assert.strictEqual(P.points('F7:1'), 7); assert.strictEqual(P.points('CS:3'), 20); assert.strictEqual(P.points('XP:107'), 50);
  assert.strictEqual(P.longName('MD:5'), '+2 menthe'); assert.strictEqual(P.longName('XW:100'), 'Caméléon');
}

// salon, réglages, distribution
assert.throws(() => P.start(mk(1), 0, rnd), /au moins 2/);
assert.throws(() => P.join(mk(10), 'x', 'Zoé'), /complète/);
{ const s = mk(3); P.setSettings(s, { deal: 5, goal: 0, stack: 1 }); assert.deepStrictEqual(s.settings, { deal: 5, goal: 0, stack: 1 }); P.setSettings(s, { deal: 3, goal: 42 }); assert.deepStrictEqual(s.settings, { deal: 5, goal: 0, stack: 1 }); }
{
  const s = mk(10); P.start(s, 0, rnd); const g = s.game;
  g.order.forEach(id => assert.strictEqual(g.hands[id].length, 7));
  assert.strictEqual(g.deck.length + g.pile.length + 70, 108);
  assert.ok(P.isNum(g.pile[0])); assert.strictEqual(g.color, P.col(g.pile[0]));
  assert.strictEqual(g.turn, 'p1'); // à gauche du donneur
}

// poser : couleur, valeur, caméléon ; refus sinon
{
  const s = setup(3, { p0: ['F3:1', 'C7:30', 'B2:80', 'XW:100'], p1: ['M5:50', 'M6:52'], p2: ['C1:27', 'C2:28'] }, 'F7:13');
  assert.deepStrictEqual(P.legal(s.game, 'p0').sort(), ['C7:30', 'F3:1', 'XW:100']);
  assert.throws(() => P.play(s, 'p0', 'B2:80', null, 0), /même couleur/);
  assert.throws(() => P.play(s, 'p1', 'M5:50', null, 0), /pas ton tour/);
  assert.throws(() => P.play(s, 'p0', 'XW:100', 'Z', 0), /couleur/);
  P.play(s, 'p0', 'C7:30', null, 0);
  assert.strictEqual(s.game.color, 'C'); assert.strictEqual(s.game.turn, 'p1');
  // p1 n'a rien : il pioche ; si la carte ne va pas, il passe tout seul
  s.game.deck.push('F9:20');
  P.draw(s, 'p1', 0); assert.strictEqual(s.game.turn, 'p2'); assert.ok(s.game.act.pass); assert.strictEqual(s.game.hands.p1.length, 3);
  // p2 pioche une carte qui va : il peut la poser, ou la garder
  s.game.deck.push('C9:21');
  P.draw(s, 'p2', 0); assert.strictEqual(s.game.turn, 'p2'); assert.strictEqual(s.game.drawn, 'C9:21');
  assert.deepStrictEqual(P.legal(s.game, 'p2'), ['C9:21']);
  assert.throws(() => P.play(s, 'p2', 'C1:27', null, 0), /piocher/);
  P.pass(s, 'p2', 0); assert.strictEqual(s.game.turn, 'p0'); assert.strictEqual(s.game.drawn, null);
  P.play(s, 'p0', 'XW:100', 'B', 0); assert.strictEqual(s.game.color, 'B');
  assert.ok(!P.canPlay(s.game, 'C7:31')); assert.ok(P.canPlay(s.game, 'B4:90'));
}

// Saute, Demi-tour, +2, +4
{
  const s = setup(4, { p0: ['FS:21', 'F1:1', 'F2:3'], p1: ['M5:50'], p2: ['C1:27'], p3: ['B1:77'] }, 'F7:13');
  P.play(s, 'p0', 'FS:21', null, 0); assert.strictEqual(s.game.turn, 'p2');
}
{
  const s = setup(4, { p0: ['FI:23', 'F1:1', 'F2:3'], p1: ['M5:50'], p2: ['C1:27'], p3: ['B1:77'] }, 'F7:13');
  P.play(s, 'p0', 'FI:23', null, 0); assert.strictEqual(s.game.turn, 'p3'); assert.strictEqual(s.game.dir, -1);
  assert.strictEqual(P.nextSeat(s.game, 'p3'), 'p2');
}
{ // à deux : Demi-tour et Saute font rejouer
  const s = setup(2, { p0: ['FI:23', 'FS:21', 'F1:1'], p1: ['M5:50'] }, 'F7:13');
  P.play(s, 'p0', 'FI:23', null, 0); assert.strictEqual(s.game.turn, 'p0');
  P.play(s, 'p0', 'FS:21', null, 0); assert.strictEqual(s.game.turn, 'p0');
}
{
  const s = setup(3, { p0: ['FD:25', 'F1:1', 'XP:104'], p1: ['M5:50'], p2: ['C1:27', 'C2:28'] }, 'F7:13');
  P.play(s, 'p0', 'FD:25', null, 0);
  assert.strictEqual(s.game.hands.p1.length, 3); assert.strictEqual(s.game.turn, 'p2'); assert.strictEqual(s.game.act.victim, 'p1');
  P.draw(s, 'p2', 0); if (s.game.drawn) P.pass(s, 'p2', 0);
  P.play(s, 'p0', 'XP:104', 'M', 0);
  assert.strictEqual(s.game.hands.p1.length, 7); assert.strictEqual(s.game.turn, 'p2'); assert.strictEqual(s.game.color, 'M');
}
{ // cumul : +2 sur +2, puis le suivant pioche tout
  const s = setup(3, { p0: ['FD:25', 'F1:1', 'F2:3'], p1: ['MD:57', 'M5:50'], p2: ['C1:27', 'C2:28'] }, 'F7:13', { stack: 1 });
  P.play(s, 'p0', 'FD:25', null, 0); assert.strictEqual(s.game.pending, 2); assert.strictEqual(s.game.turn, 'p1');
  assert.deepStrictEqual(P.legal(s.game, 'p1'), ['MD:57']);
  P.play(s, 'p1', 'MD:57', null, 0); assert.strictEqual(s.game.pending, 4); assert.strictEqual(s.game.turn, 'p2');
  assert.deepStrictEqual(P.legal(s.game, 'p2'), []);
  P.draw(s, 'p2', 0); assert.strictEqual(s.game.hands.p2.length, 6); assert.strictEqual(s.game.pending, 0); assert.strictEqual(s.game.turn, 'p0');
}

// « Dernière ! » et contre
{
  const s = setup(3, { p0: ['F1:1', 'F2:3'], p1: ['M5:50', 'M6:52'], p2: ['C1:27', 'C2:28'] }, 'F7:13');
  P.play(s, 'p0', 'F1:1', null, 100);
  assert.deepStrictEqual(s.game.one, { id: 'p0', called: false, at: 100 });
  assert.ok(P.canCounter(s.game, 'p1')); assert.ok(!P.canCounter(s.game, 'p0'));
  P.counter(s, 'p2', 'p0', 200); assert.strictEqual(s.game.hands.p0.length, 3); assert.strictEqual(s.game.one, null);
  assert.throws(() => P.counter(s, 'p1', 'p0', 300), /Trop tard/);
}
{ // annoncé en posant l'avant-dernière : à l'abri
  const s = setup(3, { p0: ['F1:1', 'F2:3'], p1: ['M5:50', 'M6:52'], p2: ['C1:27', 'C2:28'] }, 'F7:13');
  P.announce(s, 'p0', 0); P.play(s, 'p0', 'F1:1', null, 0);
  assert.ok(s.game.one.called); assert.throws(() => P.counter(s, 'p1', 'p0', 0), /Trop tard/);
}
{ // annoncé juste après ; et la fenêtre se ferme quand le suivant joue
  const s = setup(3, { p0: ['F1:1', 'F2:3'], p1: ['M5:50', 'F6:52'], p2: ['C1:27', 'C2:28'] }, 'F7:13');
  P.play(s, 'p0', 'F1:1', null, 0); P.announce(s, 'p0', 0); assert.ok(s.game.one.called);
  const t = setup(3, { p0: ['F1:1', 'F2:3'], p1: ['M5:50', 'F6:52'], p2: ['C1:27', 'C2:28'] }, 'F7:13');
  P.play(t, 'p0', 'F1:1', null, 0); P.play(t, 'p1', 'F6:52', null, 0);
  assert.strictEqual(t.game.one.id, 'p1'); assert.throws(() => P.counter(t, 'p2', 'p0', 0), /Trop tard/);
}

// fin de manche, points, objectif
{
  const s = setup(3, { p0: ['F1:1'], p1: ['M5:50', 'MS:71'], p2: ['XW:100', 'C2:28'] }, 'F7:13', { goal: 200 });
  P.play(s, 'p0', 'F1:1', null, 0);
  assert.strictEqual(s.game.phase, 'score'); assert.strictEqual(s.game.res.w, 'p0'); assert.strictEqual(s.game.res.tot, 25 + 52);
  assert.strictEqual(P.player(s, 'p0').score, 77); assert.strictEqual(P.player(s, 'p0').wins, 1);
  P.next(s, 0, rnd); assert.strictEqual(s.game.n, 1); assert.strictEqual(s.game.turn, 'p2'); assert.strictEqual(s.game.phase, 'play');
}
{ // dernière carte = +2 : le suivant pioche quand même, ses cartes comptent
  const s = setup(2, { p0: ['FD:25'], p1: ['M5:50'] }, 'F7:13', { goal: 0 });
  P.play(s, 'p0', 'FD:25', null, 0);
  assert.strictEqual(s.game.hands.p1.length, 3); assert.strictEqual(s.game.phase, 'end'); assert.ok(s.game.res.tot >= 5);
}

// la pioche vide : on remélange la défausse
{
  const s = setup(2, { p0: ['F1:1', 'F2:3'], p1: ['M5:50'] }, 'F7:13');
  s.game.pile = ['C3:30', 'B3:80', 'F7:13']; s.game.deck = [];
  P.draw(s, 'p0', 0, rnd);
  assert.strictEqual(s.game.pile.length, 1); assert.strictEqual(s.game.pile[0], 'F7:13'); assert.strictEqual(s.game.hands.p0.length + s.game.deck.length, 4);
}

// robots
{
  const s = setup(3, { p0: ['F1:1', 'XW:100', 'C7:30'], p1: ['M5:50'], p2: ['C1:27'] }, 'F7:13');
  const m = P.botMove(s.game, 'p0'); assert.strictEqual(m.t, 'play'); assert.notStrictEqual(m.c, 'XW:100');
  const s2 = setup(3, { p0: ['B1:76', 'XW:100', 'C7:30', 'C8:31'], p1: ['M5:50'], p2: ['C1:27'] }, 'F7:13');
  const m2 = P.botMove(s2.game, 'p0'); assert.strictEqual(m2.c, 'C7:30');
  const s3 = setup(3, { p0: ['B1:76', 'XW:100', 'B8:90', 'C9:31'], p1: ['M5:50'], p2: ['C1:27'] }, 'F2:3');
  const m3 = P.botMove(s3.game, 'p0'); assert.strictEqual(m3.c, 'XW:100'); assert.strictEqual(m3.color, 'B');
}
{ // les robots contrent un humain qui oublie, après un délai
  const s = mk(2); P.addBot(s); P.start(s, 0, rnd); const g = s.game;
  g.hands = { p0: ['F1:1', 'F2:3'], p1: ['M5:50', 'M6:51'], bot1: ['C1:27', 'C2:28'] }; g.pile = ['F7:13']; g.color = 'F'; g.turn = 'p0'; g.dir = 1;
  P.play(s, 'p0', 'F1:1', null, 1000);
  assert.ok(!P.due(s, 1000 + P.CATCH_MS - 1)); assert.ok(P.due(s, 1000 + P.CATCH_MS));
  P.tick(s, 1000 + P.CATCH_MS, rnd); assert.strictEqual(g.hands.p0.length, 3); assert.strictEqual(g.act.t, 'counter');
}

// parties complètes avec des robots seuls (2 à 10 joueurs, avec et sans cumul)
for (let n = 2; n <= 10; n++) for (const stack of [0, 1]) {
  let s = P.newRoom('ABCD', 'h', 'Hôte', 0); for (let i = 1; i < n; i++) P.addBot(s);
  s.players[0].bot = true; // l'hôte joue aussi en robot pour le test
  P.setSettings(s, { stack, goal: 200 }); P.start(s, 0, rnd);
  let t = 0, guard = 0, rounds = 0;
  while (s.game.phase !== 'end' && guard++ < 200000) {
    const g = s.game;
    if (g.phase === 'score') { rounds++; s = clone(s); P.next(s, t, rnd); continue; }
    const total = Object.values(g.hands).reduce((a, h) => a + h.length, 0) + g.deck.length + g.pile.length;
    assert.strictEqual(total, 108);
    t += 3500; s = clone(s); assert.ok(P.tick(s, t, rnd));
  }
  assert.strictEqual(s.game.phase, 'end', 'partie finie à ' + n);
  assert.ok(P.ranking(s)[0].score >= 200);
  const tot = {}; s.game.hist.forEach(h => { tot[h.w] = (tot[h.w] || 0) + h.tot; });
  s.players.forEach(p => assert.strictEqual(p.score, tot[p.id] || 0));
}

// départ d'un joueur : retour au salon
{ const s = mk(3); P.start(s, 0, rnd); P.removePlayer(s, 'p1'); assert.strictEqual(s.game, null); assert.ok(/quitté/.test(s.notice)); }

console.log('pioche : tous les tests passent');
