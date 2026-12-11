// Tests de « Gribouille ! » (dessine et devine) : node tests/gribouille.test.js
require('../gribouille/mots.js');
require('../gribouille/draw.js');
const C = require('../gribouille/jeu.js');
const D = globalThis.Draw;
const assert = require('assert');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = C.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) C.join(s, 'p' + i, 'Joueur' + i); return s; };

// mots : assez nombreux, sans doublon, pas trop longs
const W = globalThis.GRIB_MOTS, seen = new Set();
assert.ok(W.facile.length >= 250 && W.moyen.length >= 250 && W.difficile.length >= 120 && W.geek.length >= 120);
for (const w of C.allWords()) {
  assert.ok(w.length <= 40, 'trop long : ' + w);
  assert.ok(!/[()]/.test(w), 'parenthèses : ' + w);
  assert.ok(!seen.has(C.key(w)), 'doublon : ' + w);
  seen.add(C.key(w));
}

// réponses : trouvé, presque, rien
assert.strictEqual(C.judge('chat', 'Chat'), 'ok');
assert.strictEqual(C.judge('chat', 'les chats'), 'ok');
assert.strictEqual(C.judge('chat', 'c’est un chat !'), 'ok');
assert.strictEqual(C.judge('œuf', 'oeuf'), 'ok');
assert.strictEqual(C.judge('arc-en-ciel', 'arc en ciel'), 'ok');
assert.strictEqual(C.judge('éléphant', 'elephant'), 'ok');
assert.strictEqual(C.judge('chateau', 'chat'), '');
assert.strictEqual(C.judge('éléphant', 'elefant'), 'close');
assert.strictEqual(C.judge('pomme', 'pome'), 'close');
assert.strictEqual(C.judge('tasse', 'tas'), '');
assert.strictEqual(C.judge('chat', 'chien'), '');
assert.strictEqual(C.judge('chat', ''), '');

// lettres dévoilées : aucune avant 40 % du temps, jamais toutes
{
  const g = { phase: 'draw', start: 0, end: 100000, word: 'éléphant', hint: [0, 2, 4] };
  assert.strictEqual(C.hintCount(g, 30000), 0);
  assert.strictEqual(C.hintCount(g, 41000), 1);
  assert.strictEqual(C.hintCount(g, 99000), 3);
  assert.strictEqual(C.mask(g, 0).join(''), '________');
  assert.strictEqual(C.mask(g, 99000).join(''), 'é_é_h___');
  assert.strictEqual(C.mask({ word: 'tour Eiffel', hint: [] }, 0).join(''), '____ ______');
  assert.deepStrictEqual(C.lengths('arc-en-ciel'), [9]);
  assert.deepStrictEqual(C.lengths('tour Eiffel'), [4, 6]);
}

// joueurs et réglages
assert.throws(() => C.join(mk(2), 'x', 'alice'), /déjà pris/);
assert.throws(() => C.start(mk(1), 0, rnd), /au moins 2/);
{
  const s = mk(3);
  C.setSettings(s, { t: 60, n: 2, mots: 'geek', hints: 'aucun' });
  C.setSettings(s, { t: 7, n: 99, mots: 'nul', hints: 'x' });
  assert.deepStrictEqual([s.settings.t, s.settings.n, s.settings.mots, s.settings.hints], [60, 2, 'geek', 'aucun']);
}

// une partie complète à 3 joueurs, 1 manche
{
  const s = mk(3);
  C.setSettings(s, { t: 60, n: 1 });
  C.start(s, 1000, rnd);
  let g = s.game;
  assert.strictEqual(g.phase, 'choose');
  assert.strictEqual(g.drawer, 'p0');
  assert.strictEqual(g.choices.length, 3);
  assert.strictEqual(new Set(g.choices).size, 3);
  assert.throws(() => C.choose(s, 'p1', 0, 1000), /pas à toi/);
  assert.throws(() => C.guess(s, 'p1', 'chat', 1000), /fini/);
  C.choose(s, 'p0', 1, 2000, rnd);
  assert.strictEqual(g.phase, 'draw');
  assert.strictEqual(g.word, g.choices[1]);
  assert.strictEqual(g.end, 2000 + 60000);
  assert.ok(g.hint.length <= Math.floor(C.letterIdx(g.word).length / 3));
  g.word = 'girafe';
  assert.throws(() => C.guess(s, 'p0', 'girafe', 3000), /dessines/);
  C.guess(s, 'p1', 'lion', 3000);
  C.guess(s, 'p1', 'giraffe', 3500);
  assert.deepStrictEqual(g.log.map(e => e.k), ['g', 'close']);
  C.guess(s, 'p1', 'Girafe', 2000);           // tout de suite : 300
  assert.strictEqual(g.found.p1.pts, 300);
  assert.strictEqual(g.log[2].x, undefined);   // la bonne réponse n'est pas affichée
  assert.throws(() => C.guess(s, 'p1', 'girafe', 4000), /déjà trouvé/);
  assert.strictEqual(g.phase, 'draw');
  C.guess(s, 'p2', 'une girafe', 62000);       // dernière seconde : 50
  assert.strictEqual(g.phase, 'show');
  assert.strictEqual(g.why, 'all');
  assert.strictEqual(g.gain.p2, 50);
  assert.strictEqual(g.gain.p0, 175);          // moyenne (300 + 50) / 2
  assert.deepStrictEqual(s.players.map(p => p.score), [175, 300, 50]);
  // tour suivant automatique
  assert.ok(!C.due(s, 62000 + C.SHOW_MS - 1));
  assert.ok(C.tick(s, 62000 + C.SHOW_MS, rnd));
  g = s.game;
  assert.strictEqual(g.drawer, 'p1');
  assert.strictEqual(g.phase, 'choose');
  assert.deepStrictEqual(g.log, []);
  // personne ne choisit : mot au hasard
  const t0 = 62000 + C.SHOW_MS;
  assert.ok(C.tick(s, t0 + C.CHOOSE_MS, rnd));
  assert.strictEqual(g.phase, 'draw');
  assert.ok(g.choices.includes(g.word));
  // personne ne trouve : fin du chrono, pas de points
  assert.ok(!C.due(s, g.end));
  assert.ok(C.tick(s, g.end + C.GRACE, rnd));
  assert.strictEqual(g.phase, 'show');
  assert.strictEqual(g.why, 'time');
  assert.deepStrictEqual(g.gain, {});
  // dernier dessinateur, puis fin
  C.tick(s, g.end, rnd); assert.strictEqual(g.drawer, 'p2');
  C.skip(s, g.end, rnd); assert.strictEqual(g.phase, 'show'); assert.strictEqual(g.why, 'skip');
  C.tick(s, g.end, rnd);
  assert.strictEqual(g.phase, 'end');
  assert.strictEqual(C.ranking(s)[0].id, 'p1');
}

// départs : le dessinateur part → tour fini ; le dernier devineur part → tout le monde a trouvé
{
  const s = mk(3);
  C.start(s, 0, rnd); C.choose(s, 'p0', 0, 0, rnd); s.game.word = 'chat';
  C.removePlayer(s, 'p0', 100);
  assert.strictEqual(s.game.phase, 'show'); assert.strictEqual(s.game.why, 'left');
  C.tick(s, s.game.end, rnd);
  assert.strictEqual(s.game.drawer, 'p1');
  C.choose(s, 'p1', 0, 0, rnd); s.game.word = 'chat';
  C.join(s, 'p3', 'Dora');
  C.guess(s, 'p2', 'chat', 1000);
  assert.strictEqual(s.game.phase, 'draw');   // Dora n'a pas trouvé
  C.removePlayer(s, 'p3', 2000);
  assert.strictEqual(s.game.phase, 'show');
  // trop peu de joueurs : retour au salon
  C.removePlayer(s, 'p2', 3000);
  assert.strictEqual(s.game, null);
}

// nouvelle manche : les nouveaux venus dessinent aussi
{
  const s = mk(2);
  C.setSettings(s, { n: 2 });
  C.start(s, 0, rnd);
  C.join(s, 'p9', 'Zoé');
  const drawers = [];
  for (let i = 0; i < 10 && s.game.phase !== 'end'; i++) { drawers.push(s.game.drawer); C.skip(s, 0, rnd); C.skip(s, 0, rnd); }
  assert.deepStrictEqual(drawers, ['p0', 'p1', 'p0', 'p1', 'p9']);
}

// pas deux fois le même mot proposé
{
  const s = mk(2); C.setSettings(s, { n: 5 }); C.start(s, 0, rnd);
  const words = [];
  while (s.game.phase !== 'end') { if (s.game.phase === 'choose') { C.choose(s, s.game.drawer, 0, 0, rnd); words.push(s.game.word); } C.skip(s, 0, rnd); }
  assert.strictEqual(new Set(words).size, words.length);
}

// codage des points du dessin
{
  const pts = [10, 20, 13.4, 25.6, 500, 740, 0, 0];
  assert.deepStrictEqual(D.dec(D.enc(pts)), [10, 20, 13, 26, 500, 740, 0, 0]);
  assert.deepStrictEqual(D.dec(''), []);
}
console.log('Gribouille ! : tous les tests passent');
