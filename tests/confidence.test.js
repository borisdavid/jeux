// Tests de « Dans la Confidence » (mot secret et Complice) : node tests/confidence.test.js
require('../confidence/mots.js');
const C = require('../confidence/jeu.js');
const assert = require('assert');
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = C.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) C.join(s, 'p' + i, 'Joueur' + i); return s; };

// mots : assez nombreux, sans doublon (accents et casse ignorés)
const W = globalThis.CONF_MOTS, seen = new Map();
for (const l of ['facile', 'moyen', 'difficile']) {
  assert.ok(W[l].length >= 200, l);
  for (const w of W[l]) {
    assert.ok(w.length >= 2 && w.length <= 30, w);
    const k = C.norm(w);
    assert.ok(!seen.has(k), 'doublon : ' + w + ' (' + l + ' / ' + seen.get(k) + ')');
    seen.set(k, l);
  }
}
assert.strictEqual(C.pool('mix').length, seen.size);

// joueurs
assert.throws(() => C.join(mk(2), 'x', 'alice'), /déjà pris/);
assert.throws(() => C.start(mk(3), 0, rnd), /au moins 4/);
{ const s = mk(4); C.removePlayer(s, 'p0'); assert.strictEqual(s.hostId, 'p1'); }

// une manche complète : Complice démasqué
function round(s, t) {
  const g = s.game;
  assert.strictEqual(g.phase, 'roles');
  assert.notStrictEqual(g.oracle, g.complice);
  assert.ok(g.word);
  return g;
}
{
  const s = mk(5);
  C.setSettings(s, { dur: 180, lvl: 'facile', n: 3 });
  C.setSettings(s, { dur: 7, lvl: 'nul', n: 4 }); // valeurs refusées
  assert.deepStrictEqual([s.settings.dur, s.settings.lvl, s.settings.n], [180, 'facile', 3]);
  C.start(s, 1000, rnd);
  const g = round(s);
  assert.strictEqual(g.total, 3);
  assert.ok(W.facile.includes(g.word));
  // l'Oracle change de mot, 3 fois maximum
  assert.throws(() => C.reroll(s, g.complice, rnd), /Seul l’Oracle/);
  const w0 = g.word; C.reroll(s, g.oracle, rnd); assert.notStrictEqual(g.word, w0);
  C.reroll(s, g.oracle, rnd); C.reroll(s, g.oracle, rnd);
  assert.throws(() => C.reroll(s, g.oracle, rnd), /Plus de changement/);
  assert.strictEqual(new Set(s.used).size, 4);
  // tout le monde prêt → chrono
  s.players.forEach(p => C.setReady(s, p.id, 2000));
  assert.strictEqual(g.phase, 'ask');
  assert.strictEqual(g.t0, 2000 + C.PREP);
  assert.strictEqual(g.end, g.t0 + 180000);
  assert.ok(!C.due(s, g.end - 1));
  // mot trouvé par un Enquêteur après 70 s
  const enq = s.players.map(p => p.id).filter(id => id !== g.oracle && id !== g.complice);
  assert.throws(() => C.found(s, g.oracle, g.t0 + 70000), /Choisis/);
  C.found(s, enq[0], g.t0 + 70000);
  assert.strictEqual(g.phase, 'debate');
  assert.strictEqual(g.deb, 70);
  assert.ok(C.tick(s, g.debEnd)); // fin du débat → vote
  assert.strictEqual(g.phase, 'vote');
  assert.throws(() => C.vote(s, enq[1], enq[1], 0), /contre toi/);
  assert.throws(() => C.vote(s, enq[1], g.oracle, 0), /Choisis/);
  // 3 votes contre le Complice, le Complice vote contre enq[0], l'Oracle contre enq[1]
  C.vote(s, enq[0], g.complice, 0); C.vote(s, enq[1], g.complice, 0); C.vote(s, enq[2], g.complice, 0);
  C.vote(s, g.complice, enq[0], 0);
  assert.strictEqual(g.phase, 'vote');
  C.vote(s, g.oracle, enq[1], 0);
  assert.strictEqual(g.phase, 'reveal');
  assert.ok(g.res.found && g.res.caught);
  const pts = id => g.res.pts[id];
  assert.strictEqual(pts(g.oracle), C.P.team);
  assert.strictEqual(pts(enq[0]), C.P.team + C.P.flair + C.P.finder);
  assert.strictEqual(pts(enq[1]), C.P.team + C.P.flair);
  assert.strictEqual(pts(g.complice), 0);
  assert.strictEqual(C.player(s, g.complice).caught, 1);
  // manche suivante : Oracle suivant
  const o1 = g.oracle;
  C.next(s, 5000, rnd);
  assert.strictEqual(s.game.i, 1);
  assert.notStrictEqual(s.game.oracle, o1);
  assert.strictEqual(s.players.findIndex(p => p.id === s.game.oracle), (s.players.findIndex(p => p.id === o1) + 1) % 5);
}

// Complice impuni (égalité) et a trouvé lui-même ; temps écoulé
{
  const s = mk(4);
  C.start(s, 0, rnd);
  const g = s.game;
  assert.strictEqual(g.total, 4); // chacun Oracle une fois
  C.go(s, 0);
  const enq = s.players.map(p => p.id).filter(id => id !== g.oracle && id !== g.complice);
  C.found(s, g.complice, g.t0 + 5000);
  assert.strictEqual(g.deb, C.DEB_MIN); // débat d'au moins 45 s
  C.toVote(s, 10);
  C.vote(s, enq[0], enq[1], 0); C.vote(s, enq[1], g.complice, 0);
  C.vote(s, g.complice, enq[0], 0); C.vote(s, g.oracle, enq[0], 0);
  // enq[0] : 2 voix, complice : 1 → enq[0] accusé à tort
  assert.strictEqual(g.res.accused, enq[0]);
  assert.ok(!g.res.caught);
  assert.strictEqual(g.res.pts[g.complice], C.P.escape + C.P.escapeFinder);
  assert.strictEqual(g.res.pts[enq[1]], C.P.flair);
  assert.strictEqual(g.res.pts[g.oracle], 0);
  C.next(s, 0, rnd);
  // égalité
  const h = s.game; C.go(s, 0);
  const e2 = s.players.map(p => p.id).filter(id => id !== h.oracle && id !== h.complice);
  C.found(s, e2[0], h.t0 + 300000);
  assert.strictEqual(h.deb, C.DEB_MAX);
  C.toVote(s, 0);
  C.vote(s, e2[0], h.complice, 0); C.vote(s, h.complice, e2[0], 0);
  assert.ok(C.tick(s, h.voteEnd)); // fin du temps de vote
  assert.ok(h.res.tie && !h.res.caught && h.res.accused === null);
  C.next(s, 0, rnd);
  // temps écoulé sans mot
  const k = s.game; C.go(s, 0);
  assert.ok(C.tick(s, k.end));
  assert.strictEqual(k.phase, 'reveal');
  assert.ok(!k.res.found);
  assert.ok(Object.values(k.res.pts).every(v => v === 0));
  C.next(s, 0, rnd);
  C.next(s, 0, rnd); // pas en reveal : ne fait rien
  assert.strictEqual(s.game.i, 3);
  C.go(s, 0); C.tick(s, s.game.end); C.next(s, 0, rnd);
  assert.strictEqual(s.game.phase, 'end');
  // l'Oracle a tourné : chacun une fois
}

// départs en cours de manche
{
  const s = mk(7);
  C.start(s, 0, rnd);
  const g = s.game, o = g.oracle;
  C.removePlayer(s, o, 0, rnd); // l'Oracle part : la manche est rejouée
  assert.strictEqual(s.game.phase, 'roles');
  assert.ok(s.game.restarted && s.game.i === 0 && s.game.oracle !== o);
  C.go(s, 0);
  const enq = s.players.map(p => p.id).filter(id => id !== s.game.oracle && id !== s.game.complice);
  C.found(s, enq[0], 0); C.toVote(s, 0);
  s.players.filter(p => p.id !== enq[3]).forEach(p => C.vote(s, p.id, p.id === enq[1] ? enq[2] : enq[1], 0));
  assert.strictEqual(s.game.phase, 'vote');
  C.removePlayer(s, enq[3], 0, rnd); // le dernier qui n'a pas voté part → dépouillement
  assert.strictEqual(s.game.phase, 'reveal');
  C.removePlayer(s, enq[2]); C.removePlayer(s, enq[1]); C.removePlayer(s, enq[0]); // moins de 4 → retour au salon
  assert.strictEqual(s.game, null);
}

// tous les mots finissent par être joués avant de recommencer la liste
{
  const s = mk(4); C.setSettings(s, { lvl: 'difficile' }); C.start(s, 0, rnd);
  const n = W.difficile.length, got = new Set([s.game.word]);
  for (let i = 1; i < n; i++) { s.game.phase = 'roles'; s.game.rerolls = 0; C.reroll(s, s.game.oracle, rnd); got.add(s.game.word); }
  assert.strictEqual(got.size, n);
  C.reroll(s, s.game.oracle, rnd); // liste épuisée : on recommence sans planter
}
console.log('Dans la Confidence : tous les tests passent');
