// Tests de « C’est du Pipeau ! » (réponses chiffrées et menteur caché) : node tests/pipeau.test.js
require('../pipeau/questions.js');
const C = require('../pipeau/jeu.js');
const assert = require('assert');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = C.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) C.join(s, 'p' + i, 'Joueur' + i); return s; };

// questions : bon format, assez nombreuses, sans doublon
const Q = globalThis.PIPEAU_QUESTIONS, seen = new Set();
for (const l of ['tout', 'perso']) {
  assert.ok(Q[l].length >= 100, l);
  for (const line of Q[l]) {
    const q = C.parseQ(line);
    assert.ok(/\?/.test(q.q) && q.q.length <= 130, 'question : ' + line);
    assert.ok(Number.isInteger(q.min) && Number.isInteger(q.max) && q.max > q.min, 'échelle : ' + line);
    assert.ok(q.step >= 1 && (q.max - q.min) / q.step <= 200, 'pas : ' + line);
    const k = C.norm(q.q);
    assert.ok(!seen.has(k), 'doublon : ' + q.q);
    seen.add(k);
  }
}
assert.strictEqual(C.pool('mix').length, seen.size);
assert.strictEqual(C.niceStep(100), 1); assert.strictEqual(C.niceStep(1000), 5); assert.strictEqual(C.niceStep(30000), 200);
{ const q = C.parseQ('Test ?|0|10|/10'); assert.strictEqual(C.fmt(q, 7), '7/10'); assert.strictEqual(C.fmt(q, C.over(q)), 'Plus de 10/10');
  assert.ok(C.valid(q, 0) && C.valid(q, 10) && C.valid(q, 11) && !C.valid(q, 12) && !C.valid(q, -1) && !C.valid(q, 2.5));
  assert.strictEqual(C.fmt(C.parseQ('X ?|0|5000|€'), 1500), '1 500 €'); }

// joueurs
assert.throws(() => C.join(mk(2), 'x', 'alice'), /déjà pris/);
assert.throws(() => C.start(mk(2), 0, rnd), /au moins 3/);
{ const s = mk(4); C.removePlayer(s, 'p0'); assert.strictEqual(s.hostId, 'p1'); }

// une manche complète : Pipeau démasqué
{
  const s = mk(5);
  C.setSettings(s, { deb: 60, lvl: 'tout', n: 5 });
  C.setSettings(s, { deb: 7, lvl: 'nul', n: 4, liars: 5 }); // valeurs refusées
  assert.deepStrictEqual([s.settings.deb, s.settings.lvl, s.settings.n, s.settings.liars], [60, 'tout', 5, 1]);
  C.start(s, 1000, rnd);
  const g = s.game;
  assert.strictEqual(g.phase, 'answer');
  assert.strictEqual(g.total, 5);
  assert.strictEqual(g.liars.length, 1);
  assert.ok(Q.tout.some(l => l.startsWith(g.q.q + '|')));
  // on force une question connue pour les calculs
  g.q = C.parseQ('Combien ?|0|100|fois');
  const L = g.liars[0], H = s.players.map(p => p.id).filter(id => id !== L);
  assert.throws(() => C.answer(s, L, 90, null, 0), /vraie réponse/);
  assert.throws(() => C.answer(s, H[0], 150, null, 0), /hors de l’échelle/);
  C.answer(s, L, 95, 10, 0);
  C.answer(s, H[0], 20, null, 0); C.answer(s, H[1], 30, null, 0); C.answer(s, H[2], 40, null, 0);
  assert.strictEqual(g.phase, 'answer');
  assert.strictEqual(g.truth[H[0]], undefined); // seule la vérité du Pipeau est gardée
  C.answer(s, H[3], 101, null, 2000); // « Plus de 100 » : la plus haute
  assert.strictEqual(g.phase, 'debate');
  assert.strictEqual(g.debEnd, 2000 + 60000);
  assert.deepStrictEqual(C.board(s).map(x => x.v), [20, 30, 40, 95, 101]);
  assert.ok(C.tick(s, g.debEnd));
  assert.strictEqual(g.phase, 'vote');
  assert.throws(() => C.vote(s, H[0], H[0], 0), /contre toi/);
  // 2 sincères trouvent le Pipeau, 2 se trompent, le Pipeau vote pour H[0]
  C.vote(s, H[0], L, 0); C.vote(s, H[1], L, 0); C.vote(s, H[2], H[3], 0); C.vote(s, H[3], H[0], 0);
  C.vote(s, L, H[0], 0);
  assert.strictEqual(g.phase, 'reveal');
  const R = g.res, pts = id => R.pts[id];
  assert.strictEqual(pts(H[0]), C.P.flair);
  assert.strictEqual(pts(H[1]), C.P.flair);
  assert.strictEqual(pts(H[2]), 0);
  assert.ok(!R.liars[L].timid && !R.liars[L].extreme); // 95 n'est pas la plus haute (101)
  assert.strictEqual(R.liars[L].fooled, 2);
  assert.strictEqual(pts(L), 2 * C.P.fooled);
  assert.ok(R.liars[L].caught); // 2 voix, autant que H[0] : compte comme démasqué
  assert.strictEqual(C.player(s, L).lied, 1);
  C.next(s, 5000, rnd);
  assert.strictEqual(s.game.i, 1);
  assert.notStrictEqual(s.game.liars[0], L); // le Pipeau change (le moins souvent tiré)
}

// flair unique, réponse extrême, Pipeau timide
{
  const s = mk(4);
  C.start(s, 0, rnd);
  const g = s.game; g.q = C.parseQ('Sur 10 ?|0|10|/10');
  const L = g.liars[0], H = s.players.map(p => p.id).filter(id => id !== L);
  C.answer(s, L, 0, 9, 0); C.answer(s, H[0], 5, null, 0); C.answer(s, H[1], 6, null, 0); C.answer(s, H[2], 7, null, 0);
  C.toVote(s, 0);
  C.vote(s, H[0], L, 0); C.vote(s, H[1], H[2], 0); C.vote(s, H[2], H[1], 0); C.vote(s, L, H[0], 0);
  assert.strictEqual(g.res.pts[H[0]], C.P.flair + C.P.solo);
  assert.ok(g.res.liars[L].extreme);
  assert.strictEqual(g.res.pts[L], 2 * C.P.fooled + C.P.extreme);
  C.next(s, 0, rnd);
  const h = s.game; h.q = C.parseQ('Sur 10 ?|0|10|/10');
  const L2 = h.liars[0], H2 = s.players.map(p => p.id).filter(id => id !== L2);
  C.answer(s, L2, 10, 8, 0); // 2 d'écart sur 10 : trop timide
  H2.forEach((id, i) => C.answer(s, id, i, null, 0));
  C.toVote(s, 0);
  H2.forEach((id, i) => C.vote(s, id, H2[(i + 1) % 3], 0));
  assert.ok(C.tick(s, h.voteEnd)); // fin du temps : le Pipeau n'a pas voté
  assert.ok(h.res.liars[L2].timid && !h.res.liars[L2].caught);
  assert.strictEqual(h.res.pts[L2], 0);
}

// 2 Pipeaux, tirés équitablement ; manche annulée si le Pipeau ne répond pas
{
  const s = mk(6); C.setSettings(s, { liars: 2, n: 6 });
  C.start(s, 0, rnd);
  assert.strictEqual(s.game.liars.length, 2);
  const count = {};
  for (let i = 0; i < 6; i++) {
    const g = s.game; g.liars.forEach(id => { count[id] = (count[id] || 0) + 1; });
    assert.notStrictEqual(g.liars[0], g.liars[1]);
    C.showBoard(s, 0); // personne n'a répondu
    assert.strictEqual(g.phase, 'reveal'); assert.ok(g.void);
    assert.ok(Object.values(g.res.pts).every(v => v === 0));
    C.next(s, 0, rnd);
  }
  assert.strictEqual(s.game.phase, 'end');
  assert.ok(Object.values(count).every(n => n === 2), JSON.stringify(count)); // 12 tirages, 6 joueurs : 2 chacun
  const t = mk(5); C.setSettings(t, { liars: 2 }); C.start(t, 0, rnd);
  assert.strictEqual(t.game.liars.length, 1); // moins de 6 joueurs : un seul
}

// départs en cours de manche, changement de question
{
  const s = mk(5);
  C.start(s, 0, rnd);
  const q0 = s.game.q.q, any = s.players.find(p => !s.game.liars.includes(p.id)).id;
  C.answer(s, any, 1, null, 0);
  C.skipQuestion(s, rnd);
  assert.notStrictEqual(s.game.q.q, q0); assert.deepStrictEqual(s.game.ans, {});
  const L = s.game.liars[0];
  C.removePlayer(s, L, 0, rnd); // le Pipeau part : la manche est rejouée
  assert.ok(s.game.restarted && s.game.i === 0 && !s.game.liars.includes(L));
  const H = s.players.map(p => p.id).filter(id => !s.game.liars.includes(id));
  C.answer(s, s.game.liars[0], s.game.q.max, s.game.q.min, 0);
  H.slice(0, 2).forEach(id => C.answer(s, id, s.game.q.min, null, 0));
  assert.strictEqual(H.length, 3);
  C.removePlayer(s, H[2], 0, rnd); // le dernier qui n'a pas répondu part → débat
  assert.strictEqual(s.game.phase, 'debate');
  C.removePlayer(s, H[1]); // moins de 3 → retour au salon
  assert.strictEqual(s.game, null);
}

// toutes les questions finissent par être posées avant de recommencer la liste
{
  const s = mk(3); C.setSettings(s, { lvl: 'perso' }); C.start(s, 0, rnd);
  const n = Q.perso.length, got = new Set([s.game.q.q]);
  for (let i = 1; i < n; i++) { C.skipQuestion(s, rnd); got.add(s.game.q.q); }
  assert.strictEqual(got.size, n);
  C.skipQuestion(s, rnd); // liste épuisée : on recommence sans planter
}
console.log('C’est du Pipeau ! : tous les tests passent');
