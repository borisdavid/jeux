// Tests de « Méninges » (lettres et calcul) : node tests/meninges.test.js
const M = require('../meninges/jeu.js');
const assert = require('assert');
const fs = require('fs');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = M.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) M.join(s, 'p' + i, 'Joueur' + i); return s; };

// dictionnaire
const D = M.dico(fs.readFileSync(__dirname + '/../meninges/mots.txt', 'utf8'));
M.setDico(D);
assert.ok(D.size > 150000);
for (const w of ['maison', 'ÉLÉPHANT', 'relations', 'mangeaient', 'oeuvre', 'chats']) assert.ok(D.has(w), w);
for (const w of ['xqzt', 'zorglub', 'maisonn']) assert.ok(!D.has(w), w);
assert.ok(fs.readFileSync(__dirname + '/../meninges/mots.txt', 'utf8').split('\n').filter(Boolean).every(w => /^[a-z]{2,10}$/.test(w)));
assert.strictEqual(D.best('ESARTINLO').len, 9);
assert.ok(D.best('ESARTINLO').words.includes('RELATIONS'));

// solveur
const check = (plates, target) => {
  const r = M.solve(plates, target);
  const pool = M.replay(plates, r.steps);
  assert.ok(pool.includes(r.v), 'résultat dans le calcul');
  assert.strictEqual(r.d, Math.abs(r.v - target));
  return r;
};
assert.strictEqual(check([75, 50, 2, 3, 8, 7], 812).d, 0);
assert.strictEqual(check([100, 25, 9, 4, 6, 1], 347).d, 0);
assert.strictEqual(check([1, 1, 2, 2, 3, 3], 999).v, 81);
assert.strictEqual(check([100, 2, 3, 4, 5, 6], 100).steps.length, 0);
for (let k = 0; k < 30; k++) { const p = [25, 50, 75, 100].slice(0, k % 3).concat([3, 7, 9, 2, 5, 8]).slice(0, 6); check(p, 101 + (k * 37) % 899); }
assert.throws(() => M.replay([5, 3], [[3, '-', 5, -2]]), /positifs/);
assert.throws(() => M.replay([5, 3], [[5, '÷', 3, 1]]), /juste/);
assert.throws(() => M.replay([5, 3], [[5, '+', 5, 10]]), /indisponible/);

// joueurs
assert.throws(() => M.join(mk(2), 'x', 'alice'), /déjà pris/);
{ const s = mk(3); M.removePlayer(s, 'p0'); assert.strictEqual(s.hostId, 'p1'); }

// partie : lettres puis calcul
{
  const s = mk(3); M.setSettings(s, { n: 4, nl: 9, dur: 30 });
  M.start(s, 1000);
  const g = s.game;
  assert.strictEqual(g.kind, 'L'); assert.strictEqual(g.phase, 'draw'); assert.strictEqual(g.drawer, 'p0');
  assert.throws(() => M.pickLetter(s, 'p1', 'V', 1000), /pas à toi/);
  // pas assez de voyelles possibles → consonne refusée
  for (let i = 0; i < 6; i++) M.pickLetter(s, 'p0', 'C', 1000, rnd);
  assert.throws(() => M.pickLetter(s, 'p0', 'C', 1000, rnd), /voyelles/);
  for (let i = 0; i < 3; i++) M.pickLetter(s, 'p0', 'V', 1000, rnd);
  assert.strictEqual(g.letters.length, 9); assert.strictEqual(g.phase, 'think');
  assert.strictEqual(M.vowels(g.letters), 3);
  // réponses
  g.letters = 'ESARTINLO';
  const t = g.t0 + 1000;
  assert.throws(() => M.answer(s, 'p0', { w: 'ZOO' }, t), /pas dans le tirage/);
  M.answer(s, 'p0', { w: 'relations' }, t);
  M.answer(s, 'p1', { w: 'sali' }, t);
  M.answer(s, 'p2', { w: 'TRALION' }, t + 5);
  assert.strictEqual(g.phase, 'reveal'); // tout le monde a répondu
  assert.deepStrictEqual([g.res.p0.pts, g.res.p1.pts, g.res.p2.pts], [18, 4, 0]); // 9 lettres sur 9 : doublé
  assert.ok(g.res.p0.top && !g.res.p2.ok);
  assert.strictEqual(g.best.len, 9);
  assert.strictEqual(M.player(s, 'p0').score, 18);
  // manche 2 : calcul, tirée par p1 ; temps écoulé pendant le tirage → tirage automatique
  M.next(s, 50000);
  assert.strictEqual(g.kind, 'C'); assert.strictEqual(g.drawer, 'p1');
  assert.ok(!M.due(s, 50000)); assert.ok(M.tick(s, D, 50000 + M.DRAW_MS));
  assert.strictEqual(g.phase, 'think'); assert.strictEqual(g.plates.length, 6); assert.ok(g.target >= 101 && g.target <= 999);
  g.plates = [75, 50, 2, 3, 8, 7]; g.target = 812;
  const u = g.t0 + 10;
  M.answer(s, 'p0', { v: 812, steps: [[50, '+', 8, 58], [7, '×', 2, 14], [58, '×', 14, 812]] }, u);
  assert.throws(() => M.answer(s, 'p1', { v: 800, steps: [[8, '×', 100, 800]] }, u), /indisponible/);
  assert.throws(() => M.answer(s, 'p1', { v: 99, steps: [] }, u), /pas dans ton calcul/);
  M.answer(s, 'p1', { v: 800, steps: [[8, '×', 2, 16], [50, '×', 16, 800]] }, u);
  M.cancel(s, 'p1'); assert.ok(!g.ans.p1);
  M.answer(s, 'p1', { v: 800, steps: [[8, '×', 2, 16], [50, '×', 16, 800]] }, u);
  assert.strictEqual(g.phase, 'think');
  assert.ok(M.tick(s, D, g.end));
  assert.strictEqual(g.phase, 'reveal');
  assert.deepStrictEqual([g.res.p0.pts, g.res.p1.pts, g.res.p2], [10, 0, undefined]);
  assert.strictEqual(g.best.d, 0);
  assert.strictEqual(M.player(s, 'p0').score, 28); assert.strictEqual(M.player(s, 'p0').exact, 1); assert.strictEqual(M.player(s, 'p0').best, 9);
  // sans compte exact, le plus proche marque
  M.next(s, 90000); M.next(s, 90000); // (pas en phase de résultats : ignoré)
  assert.strictEqual(g.i, 2);
  M.skip(s, D, 90000); assert.strictEqual(g.phase, 'think');
  M.reveal(s, D, 90000); M.next(s, 91000);
  assert.strictEqual(g.kind, 'C'); M.pickPlates(s, g.drawer, 2, 91000, rnd);
  assert.strictEqual(g.plates.filter(x => x >= 25).length, 2);
  g.plates = [1, 1, 2, 2, 3, 3]; g.target = 999;
  M.answer(s, 'p0', { v: 3, steps: [] }, g.t0);
  M.answer(s, 'p1', { v: 9, steps: [[3, '×', 3, 9]] }, g.t0);
  M.answer(s, 'p2', { v: 9, steps: [[3, '×', 3, 9]] }, g.t0);
  assert.deepStrictEqual([g.res.p0.pts, g.res.p1.pts, g.res.p2.pts], [0, 7, 7]);
  assert.strictEqual(g.best.v, 81);
  M.next(s, 99000); assert.strictEqual(g.phase, 'end');
  // rejouer remet les scores à zéro
  M.start(s, 100000); assert.ok(s.players.every(p => p.score === 0)); assert.strictEqual(s.game.n, 2);
}

// séquences et réglages
{
  const s = mk(2); M.setSettings(s, { seq: 'C', n: 99, nl: 7 }); assert.strictEqual(s.settings.n, 6); assert.strictEqual(s.settings.nl, 9);
  M.start(s, 0); assert.strictEqual(s.game.kind, 'C');
  // tirage automatique des lettres : contraintes respectées
  for (const nl of [8, 9, 10]) for (let k = 0; k < 200; k++) {
    const t = mk(1); M.setSettings(t, { nl }); M.start(t, 0); M.autoLetters(t, 0, rnd);
    const L = t.game.letters, v = M.vowels(L);
    assert.strictEqual(L.length, nl); assert.ok(v >= M.MINV[nl] && nl - v >= M.MINC, L);
    for (const c of new Set(L)) assert.ok([...L].filter(x => x === c).length <= 3, L);
  }
}
console.log('Méninges : tous les tests passent');

// réclamations : vote des autres joueurs
{
  const s = mk(4); M.setSettings(s, { n: 4, nl: 9 }); M.start(s, 0);
  const g = s.game; M.autoLetters(s, 0, rnd); g.letters = 'ESARTINLO';
  M.answer(s, 'p0', { w: 'TRALION' }, g.t0); M.answer(s, 'p1', { w: 'SALE' }, g.t0); M.answer(s, 'p2', { w: 'RAINOS' }, g.t0);
  M.reveal(s, D, g.t0 + 1);
  assert.ok(!g.res.p0.ok && g.res.p1.top);
  assert.throws(() => M.claim(s, 'p3'), /Rien/);
  M.claim(s, 'p0'); M.claim(s, 'p2');
  assert.throws(() => M.vote(s, 'p0', 'p0', true), /propre mot/);
  M.vote(s, 'p1', 'p0', true); assert.ok(!g.res.p0.ok);
  M.vote(s, 'p2', 'p0', false); M.vote(s, 'p2', 'p0', true); // on peut changer d'avis
  assert.ok(g.res.p0.ok && g.res.p0.pts === 7 && g.res.p0.top && !g.res.p1.top);
  assert.strictEqual(M.player(s, 'p0').score, 7);
  assert.throws(() => M.vote(s, 'p3', 'p0', false), /terminé/);
  M.vote(s, 'p0', 'p2', false); M.vote(s, 'p1', 'p2', false);
  assert.strictEqual(g.res.p2.claim.done, 'no'); assert.ok(!g.res.p2.ok);
  // le mot accepté l'est d'office pour la suite de la salle
  M.next(s, 1); M.next(s, 1); M.skip(s, D, 2); M.skip(s, D, 2); M.next(s, 3);
  assert.strictEqual(g.kind, 'L'); M.autoLetters(s, 3, rnd); g.letters = 'TRALIONXE';
  M.answer(s, 'p3', { w: 'tralion' }, g.t0); M.reveal(s, D, g.t0);
  assert.ok(g.res.p3.ok);
  // seul joueur : accepté directement
  const t = mk(1); M.start(t, 0); M.autoLetters(t, 0, rnd); t.game.letters = 'ESARTINLO';
  M.answer(t, 'p0', { w: 'LOTERNA' }, t.game.t0); M.claim(t, 'p0'); assert.ok(t.game.res.p0.ok);
}
console.log('Réclamations : OK');
