// Tests de « Fine Équipe » (poker coopératif) : node tests/equipe.test.js
const E = require('../equipe/jeu.js');
const assert = require('assert');
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = E.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) E.join(s, 'p' + i, 'Joueur' + i); return s; };
const all = (s, nums) => { const g = s.game; g.order.forEach((id, i) => E.take(s, id, nums[i], 1)); g.order.forEach(id => E.setReady(s, id, true, 2)); };

// salon
assert.throws(() => E.start(mk(2), 0, rnd), /au moins 3/);
assert.throws(() => E.join(mk(6), 'x', 'Zoé'), /complète/);
assert.throws(() => E.join(mk(3), 'x', 'alice'), /déjà pris/);
{ const s = mk(1); E.addBot(s); E.addBot(s); assert.deepStrictEqual(s.players.map(p => p.name), ['Alice', 'Gaston', 'Lulu']); }
{ const s = mk(3); E.setSettings(s, { goal: 5, imp: 1 }); assert.deepStrictEqual(s.settings, { goal: 5, imp: 1 }); E.setSettings(s, { goal: 9 }); assert.strictEqual(s.settings.goal, 5); }

// distribution
for (let n = 3; n <= 6; n++) {
  const s = mk(n); E.start(s, 0, rnd); const g = s.game;
  const cards = g.order.flatMap(id => g.hands[id]).concat(g.board, g.deck);
  assert.strictEqual(cards.length, 52); assert.strictEqual(new Set(cards).size, 52);
  assert.ok(g.order.every(id => g.hands[id].length === 2));
  assert.strictEqual(g.phase, 'bet'); assert.strictEqual(g.st, 0); assert.deepStrictEqual(E.boardNow(g), []);
}

// jetons : prendre, voler, reposer, prêt
{
  const s = mk(3); E.start(s, 0, rnd); const g = s.game;
  E.take(s, 'p0', 2, 1); assert.strictEqual(g.tok[0].p0, 2);
  E.take(s, 'p0', 3, 1); assert.strictEqual(g.tok[0].p0, 3); assert.deepStrictEqual(E.free(g, 0), [1, 2]);
  assert.throws(() => E.setReady(s, 'p1', true, 1), /Prends/);
  E.take(s, 'p1', 1, 1); E.setReady(s, 'p1', true, 1); assert.ok(g.ready.p1);
  E.take(s, 'p2', 3, 1); // vol : p0 n'a plus de jeton, et les « prêt » sont effacés
  assert.strictEqual(g.tok[0].p2, 3); assert.ok(!('p0' in g.tok[0])); assert.deepStrictEqual(g.ready, {});
  assert.strictEqual(g.stole.from, 'p0');
  E.drop(s, 'p2', 1); assert.deepStrictEqual(E.free(g, 0), [2, 3]);
  all(s, [1, 2, 3]); assert.strictEqual(g.st, 1); assert.strictEqual(E.boardNow(g).length, 3);
  all(s, [1, 2, 3]); assert.strictEqual(g.st, 2); assert.strictEqual(E.boardNow(g).length, 4);
  all(s, [1, 2, 3]); assert.strictEqual(g.st, 3);
  assert.throws(() => E.take(s, 'p0', 7, 1), /inconnu/);
}

// abattage : ordre juste, ordre faux, égalités
function rigged(hands, board, mod) {
  const s = mk(hands.length); E.start(s, 0, rnd); const g = s.game; g.mod = mod || null;
  g.order.forEach((id, i) => { g.hands[id] = hands[i]; }); g.board = board;
  g.st = 3; return s;
}
const BOARD = ['2c', '7d', '9h', 'Js', '4c'];
{
  // p0 : paire de 9, p1 : hauteur as, p2 : brelan de 7
  const s = rigged([['9s', '3d'], ['Ah', '5s'], ['7h', '7c']], BOARD);
  all(s, [2, 1, 3]); const g = s.game;
  assert.strictEqual(g.phase, 'show'); assert.ok(g.show.ok); assert.strictEqual(g.wins, 1);
  assert.deepStrictEqual(g.show.seq, ['p1', 'p0', 'p2']); assert.deepStrictEqual(g.show.rk, { p0: 2, p1: 1, p2: 3 });
  assert.strictEqual(g.show.names.p2, 'Brelan de sept');
}
{
  const s = rigged([['9s', '3d'], ['Ah', '5s'], ['7h', '7c']], BOARD);
  all(s, [1, 2, 3]); const g = s.game;
  assert.ok(!g.show.ok); assert.strictEqual(g.fails, 1); assert.deepStrictEqual(g.show.bad, [1]);
}
{
  // égalité : la planche joue pour les deux premiers, n'importe quel ordre convient
  const B = ['As', 'Ks', 'Qd', 'Jc', 'Th'];
  for (const nums of [[1, 2, 3], [2, 1, 3]]) { const s = rigged([['2c', '3d'], ['4c', '5d'], ['As', 'Ah'].map((c, i) => i ? 'Ac' : 'Ad')], B); all(s, nums); assert.ok(s.game.show.ok, nums.join()); }
}
// imprévus
{
  // Tête en bas : 1 = la plus forte
  const s = rigged([['9s', '3d'], ['Ah', '5s'], ['7h', '7c']], BOARD, 'envers'); all(s, [2, 3, 1]); assert.ok(s.game.show.ok);
  // Droit à l'erreur : une inversion pardonnée
  const s2 = rigged([['9s', '3d'], ['Ah', '5s'], ['7h', '7c']], BOARD, 'fauxpas'); all(s2, [1, 2, 3]); assert.ok(s2.game.show.ok);
  // Chacun pour soi : pas de vol
  const s3 = mk(3); E.start(s3, 0, rnd); s3.game.mod = 'sansvol'; E.take(s3, 'p0', 1, 1); assert.throws(() => E.take(s3, 'p1', 1, 1), /pas de vol/);
}
{
  // Main lourde : 3 cartes, on en jette une après le flop
  const s = mk(3); E.start(s, 0, rnd); const g = s.game; g.mod = 'lourde'; E.deal(s, 0, rnd);
  assert.ok(g.order.every(id => g.hands[id].length === 3));
  all(s, [1, 2, 3]); assert.strictEqual(g.phase, 'pick'); assert.strictEqual(g.pick.type, 'discard');
  assert.throws(() => E.pick(s, 'p0', null, 1), /jeter/);
  g.order.forEach(id => E.pick(s, id, g.hands[id][0], 1));
  assert.strictEqual(g.phase, 'bet'); assert.ok(g.order.every(id => g.hands[id].length === 2));
}
{
  // Seconde chance : changer une carte ou garder
  const s = mk(3); E.start(s, 0, rnd); const g = s.game; g.mod = 'rejoue'; E.deal(s, 0, rnd);
  all(s, [1, 2, 3]); assert.strictEqual(g.pick.type, 'swap');
  const old = g.hands.p0[0], top = g.deck[0];
  E.pick(s, 'p0', old, 1); assert.ok(g.hands.p0.includes(top) && !g.hands.p0.includes(old));
  E.pick(s, 'p1', null, 1); E.pick(s, 'p2', null, 1); assert.strictEqual(g.phase, 'bet');
}
{
  // Sans échauffement : on commence au flop ; Annonce : combinaisons au turn
  const s = mk(3); E.start(s, 0, rnd); const g = s.game; g.mod = 'muet'; E.deal(s, 0, rnd); assert.strictEqual(g.st, 1);
  g.mod = 'annonce'; E.deal(s, 0, rnd); all(s, [1, 2, 3]); all(s, [1, 2, 3]); assert.strictEqual(g.st, 2); assert.ok(E.CATS.includes(g.ann.p0));
}
// fin de partie et imprévus suivants
{
  const s = mk(3); E.setSettings(s, { goal: 2, imp: 1 }); E.start(s, 0, rnd); const g = s.game;
  g.wins = 1; g.hist.push({ ok: true });
  for (let k = 0; k < 4; k++) all(s, [1, 2, 3]);
  assert.strictEqual(g.phase, 'show');
  const won = g.show.ok;
  E.next(s, 5, rnd);
  if (won) assert.strictEqual(g.phase, 'end');
  else { assert.strictEqual(g.phase, 'bet'); assert.ok(E.POUCES.includes(g.mod)); }
}
// robots : force estimée et partie complète
{
  assert.ok(E.strength(['As', 'Ad'], [], 300, rnd) > 0.75);
  assert.ok(E.strength(['7c', '2d'], [], 300, rnd) < 0.4);
  assert.ok(E.strength(['7c', '7d'], ['7h', '7s', 'Kd'], 100, rnd) > 0.98);
  let wins = 0, total = 0;
  for (let t = 0; t < 8; t++) {
    const s = E.newRoom('ROBO', 'bot0', 'x', 0); s.players = []; for (let i = 0; i < 4; i++) E.addBot(s);
    E.setSettings(s, { goal: 3, imp: 1 }); E.start(s, 0, rnd);
    let now = 0, guard = 0;
    while (s.game.phase !== 'end' && guard++ < 2000) {
      now += 1500;
      if (s.game.phase === 'show') E.next(s, now, rnd); else assert.ok(E.tick(s, now, rnd), 'le robot doit agir');
    }
    assert.strictEqual(s.game.phase, 'end');
    wins += s.game.wins; total += s.game.wins + s.game.fails;
  }
  console.log('robots seuls : ' + Math.round(100 * wins / total) + ' % de manches réussies');
}
console.log('equipe : OK');
