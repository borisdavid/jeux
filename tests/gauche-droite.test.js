// Tests de « Gauche ou Droite ? » : node tests/gauche-droite.test.js
require('../gauche-droite/themes.js');
const C = require('../gauche-droite/jeu.js');
const assert = require('assert');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = C.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) C.join(s, 'p' + i, 'Joueur' + i); return s; };

// thèmes : nombreux, courts, sans doublon, toutes les familles ont un nom
const T = globalThis.GD_THEMES, F = globalThis.GD_FAMILLES, seen = new Set();
for (const f in T) {
  assert.ok(F[f], 'famille sans nom : ' + f);
  assert.ok(T[f].length >= 40, f);
  for (const x of T[f]) { assert.ok(x.length >= 3 && x.length <= 60, x); const k = C.norm(x); assert.ok(!seen.has(k), 'doublon : ' + x); seen.add(k); }
}
assert.ok(seen.size >= 400);
assert.strictEqual(C.pool('tout').length, seen.size);
assert.strictEqual(C.pool('geek').every(t => t.f === 'geek'), true);

// verdicts
assert.strictEqual(C.verdictOf(1)[1], 'Unanimement de gauche');
assert.strictEqual(C.verdictOf(0)[1], 'Unanimement de droite');
assert.strictEqual(C.verdictOf(.5)[1], 'Ni de gauche ni de droite');
assert.strictEqual(C.verdictOf(.45)[1], 'Plutôt de droite');
assert.strictEqual(C.verdictOf(.55)[1], 'Plutôt de gauche');
assert.strictEqual(C.verdictOf(.75)[1], 'De gauche');
assert.strictEqual(C.verdictOf(.2)[1], 'De droite');

// salle
assert.throws(() => C.join(mk(2), 'x', 'alice'), /déjà pris/);
assert.throws(() => C.start(mk(1), 0, rnd), /au moins 2/);
{ const s = mk(3); C.setSettings(s, { fam: 'geek', t: '15', n: '10', anon: 'true' }); assert.deepStrictEqual(s.settings, { fam: 'geek', t: 15, n: 10, anon: true, pts: true, pick: 4 });
  C.setSettings(s, { fam: 'nope', t: 7, n: 3 }); assert.strictEqual(s.settings.fam, 'geek'); assert.strictEqual(s.settings.t, 15); }

// une manche : vote, dépouillement automatique quand tout le monde a voté, points de majorité
{
  const s = mk(4);
  C.start(s, 1000, rnd);
  const g = s.game;
  assert.strictEqual(g.phase, 'vote'); assert.strictEqual(g.voteEnd, 1000 + 30000); assert.ok(g.theme.x);
  C.vote(s, 'p0', 'g', 1100); C.vote(s, 'p1', 'g', 1100); C.vote(s, 'p2', 'd', 1100);
  assert.throws(() => C.vote(s, 'p3', 'centre', 1100), /Gauche ou droite/);
  C.vote(s, 'p0', 'd', 1200); C.vote(s, 'p0', 'g', 1200); // changer d'avis
  assert.strictEqual(g.phase, 'vote');
  C.vote(s, 'p3', 'g', 1300);
  assert.strictEqual(g.phase, 'reveal');
  assert.strictEqual(g.res.g, 3); assert.strictEqual(g.res.d, 1); assert.strictEqual(g.res.pct, 75); assert.strictEqual(g.res.title, 'De gauche');
  assert.deepStrictEqual(g.res.pts, { p0: 1, p1: 1, p3: 1 });
  assert.strictEqual(C.player(s, 'p2').min, 1);
  assert.throws(() => C.vote(s, 'p2', 'g', 1400), /terminé/);
  // hémicycle : gauche d'abord, droite à la fin
  const items = C.hemiItems(s, { g: 'G', d: 'D', on: 'O', off: 'X' });
  assert.deepStrictEqual(items.map(i => i.c), ['G', 'G', 'G', 'D']);
  assert.ok(/<svg class="hemi"/.test(C.svgHemi(items)));
  // manche suivante, égalité : personne ne marque
  C.next(s, 2000, rnd);
  assert.strictEqual(g.phase, 'vote'); assert.strictEqual(g.i, 1);
  C.vote(s, 'p0', 'g', 2000); C.vote(s, 'p1', 'd', 2000);
  assert.ok(!C.due(s, 2000 + 29000)); assert.ok(C.due(s, 2000 + 30000));
  assert.ok(C.tick(s, 32000));
  assert.strictEqual(g.phase, 'reveal'); assert.strictEqual(g.res.title, 'Ni de gauche ni de droite'); assert.deepStrictEqual(g.res.pts, {});
  // fin anticipée et bilan
  C.finish(s); assert.strictEqual(g.phase, 'end');
  const aw = C.awards(s);
  assert.ok(aw.find(a => a.k === 'droite').who.includes('p2'));
  assert.ok(aw.find(a => a.k === 'gauche').who.includes('p3'));
  assert.ok(C.highlights(g).split.x);
  assert.strictEqual(C.leanLabel(C.lean(C.player(s, 'p3'))), 'Révolutionnaire');
}

// mode sans points : les votes sont comptés, personne ne marque
{
  const s = mk(3); C.setSettings(s, { pts: 'false', fam: 'clivant' }); C.start(s, 0, rnd);
  assert.strictEqual(s.game.pts, false); assert.strictEqual(s.game.theme.f, 'clivant');
  C.vote(s, 'p0', 'g', 0); C.vote(s, 'p1', 'g', 0); C.vote(s, 'p2', 'd', 0);
  assert.deepStrictEqual(s.game.res.pts, {}); assert.ok(s.players.every(p => p.score === 0));
  assert.strictEqual(C.player(s, 'p0').maj, 1); assert.strictEqual(C.player(s, 'p2').min, 1);
}

// un joueur choisit le thème une manche sur deux (jamais la première), chacun son tour
{
  const s = mk(3); C.setSettings(s, { pick: 2 }); C.start(s, 0, rnd);
  assert.strictEqual(s.game.phase, 'vote');
  C.reveal(s, 0, rnd); C.next(s, 1000, rnd);
  const g = s.game, who = g.picker;
  assert.strictEqual(g.phase, 'pick'); assert.ok(who); assert.strictEqual(g.sugg.length, 3); assert.strictEqual(g.pickEnd, 1000 + C.PICK_MS);
  const other = s.players.find(p => p.id !== who && p.id !== s.hostId);
  if (other) assert.throws(() => C.choose(s, other.id, 'Les crêpes', 1000), /pas à toi/);
  C.choose(s, who, '  Les   crêpes au sucre ', 2000);
  assert.strictEqual(g.phase, 'vote'); assert.strictEqual(g.theme.x, 'Les crêpes au sucre'); assert.strictEqual(g.theme.by, who); assert.strictEqual(g.voteEnd, 2000 + 30000);
  C.reveal(s, 0, rnd); C.next(s, 0, rnd); assert.strictEqual(s.game.phase, 'vote');
  C.reveal(s, 0, rnd); C.next(s, 5000, rnd);
  assert.strictEqual(g.phase, 'pick'); assert.notStrictEqual(g.picker, who); // un autre joueur
  assert.ok(!C.due(s, 5000 + C.PICK_MS - 1)); assert.ok(C.tick(s, 5000 + C.PICK_MS));
  assert.strictEqual(g.phase, 'vote'); assert.ok(g.theme.x && !g.theme.by);
  // le joueur désigné s'en va : thème tiré au sort
  C.reveal(s, 0, rnd); C.next(s, 0, rnd); C.reveal(s, 0, rnd); C.next(s, 0, rnd);
  assert.strictEqual(g.phase, 'pick'); C.removePlayer(s, g.picker, 0); assert.strictEqual(g.phase, 'vote');
}
{ const s = mk(2); C.setSettings(s, { pick: 0 }); C.start(s, 0, rnd); for (let i = 0; i < 6; i++) { C.reveal(s, 0, rnd); C.next(s, 0, rnd); assert.strictEqual(s.game.phase, 'vote'); } }

// personne ne vote : abstention ; thème perso et changement de thème
{
  const s = mk(2); C.setSettings(s, { t: 0 }); C.start(s, 0, rnd);
  assert.strictEqual(s.game.voteEnd, null); assert.ok(!C.due(s, 1e12));
  const x = s.game.theme.x; C.vote(s, 'p0', 'g', 0); C.skipTheme(s, 0, rnd);
  assert.notStrictEqual(s.game.theme.x, x); assert.deepStrictEqual(s.game.votes, {});
  C.customTheme(s, '  Le   ketchup sur les pâtes ', 0); assert.strictEqual(s.game.theme.x, 'Le ketchup sur les pâtes'); assert.strictEqual(s.game.theme.f, 'perso');
  assert.throws(() => C.customTheme(s, ' ', 0), /Écris/);
  C.reveal(s, 0, rnd); assert.strictEqual(s.game.res.title, 'Abstention générale');
}

// départ d'un joueur pendant le vote : on dépouille si les autres ont voté
{
  const s = mk(3); C.start(s, 0, rnd);
  C.vote(s, 'p0', 'g', 0); C.vote(s, 'p1', 'd', 0);
  C.removePlayer(s, 'p2', 0); assert.strictEqual(s.game.phase, 'reveal');
  C.removePlayer(s, 'p1', 0); assert.strictEqual(s.game, null);
}

// pas de thème répété dans une partie de 30 manches
{
  const s = mk(2); C.setSettings(s, { n: 30, pick: 0 }); C.start(s, 0, rnd);
  const xs = new Set([s.game.theme.x]);
  for (let i = 1; i < 30; i++) { C.reveal(s, 0, rnd); C.next(s, 0, rnd); xs.add(s.game.theme.x); }
  assert.strictEqual(xs.size, 30);
  C.reveal(s, 0, rnd); C.next(s, 0, rnd); assert.strictEqual(s.game.phase, 'end');
}
console.log('Gauche ou Droite ? : tous les tests passent (' + seen.size + ' thèmes)');
