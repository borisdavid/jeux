// Tests de « Dame de Pique » (jeu de plis, cœurs et dame de pique) : node tests/dame.test.js
const D = require('../dame/jeu.js');
const assert = require('assert');
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = D.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) D.join(s, 'p' + i, 'Joueur' + i); return s; };
const clone = o => JSON.parse(JSON.stringify(o));

// paquet : 52 cartes, se partage pour 3 à 6 joueurs, 2♣ et dame de pique toujours là, 26 points en jeu
for (let n = 3; n <= 6; n++) {
  const d = D.deck(n);
  assert.strictEqual(d.length % n, 0, 'partage à ' + n);
  assert.ok(d.includes(D.C2) && d.includes(D.QS));
  assert.strictEqual(d.reduce((a, c) => a + D.penalty(c), 0), 26);
}
assert.strictEqual(D.label('P12'), 'D♠'); assert.strictEqual(D.label('H10'), '10♥'); assert.strictEqual(D.longName('C14'), 'as de trèfle');
assert.deepStrictEqual(D.sortHand(['H2', 'C14', 'P3', 'C2', 'K9']), ['C2', 'C14', 'K9', 'P3', 'H2']);

// joueurs et salon
assert.throws(() => D.join(mk(2), 'x', 'alice'), /déjà pris/);
assert.throws(() => D.start(mk(2), 0, rnd), /au moins 3/);
assert.throws(() => D.join(mk(6), 'x', 'Zoé'), /complète/);
{ const s = mk(4); D.move(s, 'p2', -1); assert.deepStrictEqual(s.players.map(p => p.id), ['p0', 'p2', 'p1', 'p3']); D.move(s, 'p0', -1); assert.strictEqual(s.players[0].id, 'p0'); }
{ const s = mk(4); D.setSettings(s, { limit: 50, moon: 0 }); assert.deepStrictEqual(s.settings, { limit: 50, moon: 0 }); D.setSettings(s, { limit: 42 }); assert.strictEqual(s.settings.limit, 50); }

// passage des cartes : sens selon la donne, 3 cartes, échangées quand tout le monde a choisi
assert.deepStrictEqual([0, 1, 2, 3, 4].map(n => D.passDir(n, 4)), ['left', 'right', 'across', 'none', 'left']);
assert.deepStrictEqual([0, 1, 2, 3].map(n => D.passDir(n, 5)), ['left', 'right', 'none', 'left']);
{
  const s = mk(4); D.start(s, 0, rnd); const g = s.game;
  assert.strictEqual(g.phase, 'pass'); assert.strictEqual(g.dir, 'left');
  g.order.forEach(id => assert.strictEqual(g.hands[id].length, 13));
  assert.strictEqual(D.passTarget(g, 'p0'), 'p1'); assert.strictEqual(D.passTarget(g, 'p3'), 'p0');
  assert.throws(() => D.pass(s, 'p0', g.hands.p0.slice(0, 2)), /3 cartes/);
  assert.throws(() => D.pass(s, 'p0', g.hands.p1.slice(0, 3)), /introuvable/);
  const give = {}; g.order.forEach(id => { give[id] = g.hands[id].slice(-3); });
  D.pass(s, 'p0', give.p0); D.unpass(s, 'p0'); assert.ok(!g.passed.p0);
  g.order.forEach(id => D.pass(s, id, give[id]));
  assert.strictEqual(g.phase, 'play');
  give.p0.forEach(c => assert.ok(g.hands.p1.includes(c) && !g.hands.p0.includes(c)));
  assert.deepStrictEqual(g.recv.p1, give.p0);
  assert.ok(g.hands[g.turn].includes(D.C2));
}

// règles de jeu sur une main construite
{
  const s = mk(4); D.start(s, 0, rnd); const g = s.game;
  g.phase = 'play'; g.dir = 'none';
  g.hands = { p0: ['C2', 'C5', 'H4'], p1: ['P12', 'H9', 'K3'], p2: ['C9', 'H2', 'P4'], p3: ['H5', 'H6', 'P5'] };
  g.turn = 'p0';
  assert.deepStrictEqual(D.legal(g, 'p0'), ['C2']);
  assert.throws(() => D.play(s, 'p1', 'K3', 0), /pas ton tour/);
  assert.throws(() => D.play(s, 'p0', 'C5', 0), /2♣/);
  D.play(s, 'p0', 'C2', 0);
  // p1 n'a pas de trèfle : au premier pli, ni cœur ni dame de pique
  assert.deepStrictEqual(D.legal(g, 'p1'), ['K3']);
  assert.throws(() => D.play(s, 'p1', 'P12', 0), /premier pli/);
  D.play(s, 'p1', 'K3', 0);
  assert.throws(() => D.play(s, 'p2', 'H2', 0), /fournir/);
  D.play(s, 'p2', 'C9', 0);
  // p3 n'a que cœurs et pique : il peut défausser le pique, pas les cœurs
  assert.deepStrictEqual(D.legal(g, 'p3'), ['P5']);
  D.play(s, 'p3', 'P5', 1000);
  assert.strictEqual(g.tn, 1); assert.strictEqual(g.turn, 'p2'); assert.strictEqual(g.last.w, 'p2'); assert.strictEqual(g.last.at, 1000);
  // cœurs pas encore ouverts : p2 ne peut entamer qu'à pique
  assert.deepStrictEqual(D.legal(g, 'p2'), ['P4']);
  D.play(s, 'p2', 'P4', 0); D.play(s, 'p3', 'H5', 0); // p3 n'a plus de pique : il défausse un cœur, les cœurs sont ouverts
  assert.ok(g.broken);
  D.play(s, 'p0', 'C5', 0); D.play(s, 'p1', 'P12', 0); // la dame gagne son propre pli
  assert.strictEqual(g.turn, 'p1'); assert.deepStrictEqual(g.taken.p1.sort(), ['H5', 'P12']);
  D.play(s, 'p1', 'H9', 0); D.play(s, 'p2', 'H2', 0); D.play(s, 'p3', 'H6', 0); D.play(s, 'p0', 'H4', 0);
  assert.strictEqual(g.phase, 'score');
  assert.deepStrictEqual(g.res.pts, { p0: 0, p1: 18, p2: 0, p3: 0 }); // dame + 5 cœurs
  assert.strictEqual(s.players[1].score, 18); assert.strictEqual(g.res.qs, 'p1');
}

// grand chelem : 0 pour lui, 26 pour les autres (sauf si l'option est coupée)
for (const moon of [1, 0]) {
  const s = mk(4); D.setSettings(s, { moon }); D.start(s, 0, rnd); const g = s.game;
  g.order.forEach(id => { g.taken[id] = []; g.hands[id] = []; });
  g.taken.p2 = D.deck(4).filter(D.penalty);
  D.endHand(s);
  assert.deepStrictEqual(g.res.pts, moon ? { p0: 26, p1: 26, p2: 0, p3: 26 } : { p0: 0, p1: 0, p2: 26, p3: 0 });
  assert.strictEqual(g.res.moon, moon ? 'p2' : null);
}

// parties complètes au hasard, de 3 à 6 joueurs : chaque donne distribue 26 points (ou 78/104/130 au chelem), fin à la limite
for (let n = 3; n <= 6; n++) for (let rep = 0; rep < 15; rep++) {
  let s = mk(n); D.setSettings(s, { limit: [50, 75, 100][rep % 3] }); D.start(s, 0, rnd);
  let guard = 0;
  while (s.game.phase !== 'end' && guard++ < 5000) {
    const g = s.game;
    if (g.phase === 'pass') { const id = g.order.find(x => !g.passed[x]); s = clone(s); D.pass(s, id, D.shuffle(s.game.hands[id].slice(), rnd).slice(0, 3)); continue; }
    if (g.phase === 'score') {
      const tot = Object.values(g.res.pts).reduce((a, b) => a + b, 0);
      assert.ok(tot === 26 || (g.res.moon && tot === 26 * (n - 1)), 'total ' + tot);
      s = clone(s); D.next(s, 0, rnd);
      const h = s.game.order.map(id => s.game.hands[id].length);
      assert.ok(h.every(x => x === (52 - D.REMOVED[n].length) / n));
      continue;
    }
    const L = D.legal(g, g.turn); assert.ok(L.length);
    s = clone(s); D.play(s, s.game.turn, L[Math.floor(rnd() * L.length)], 0);
  }
  assert.strictEqual(s.game.phase, 'end', 'partie terminée');
  assert.ok(s.players.some(p => p.score >= s.game.limit));
  assert.strictEqual(D.winners(s)[0].score, Math.min(...s.players.map(p => p.score)));
  assert.strictEqual(s.game.hist.length, s.game.n + 1);
}

// départ d'un joueur en cours de partie : retour au salon
{ const s = mk(4); D.start(s, 0, rnd); D.removePlayer(s, 'p0'); assert.strictEqual(s.game, null); assert.strictEqual(s.hostId, 'p1'); assert.ok(/Alice/.test(s.notice)); }
assert.throws(() => { const s = mk(3); D.start(s, 0, rnd); D.join(s, 'x', 'Zoé'); }, /en cours/);

console.log('Dame de Pique : tous les tests passent');
