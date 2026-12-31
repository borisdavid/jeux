// Tests de « Missions secrètes » : node tests/missions.test.js
require('../missions/missions.js');
const C = require('../missions/jeu.js');
const assert = require('assert');
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = C.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) C.join(s, 'p' + i, 'Joueur' + i, 0, rnd); return s; };
const T0 = 1e12, min = 60000;

// catalogue : pas de doublon ni de collision d'empreinte, longueur raisonnable, assez pour vingt joueurs
let lines = 0;
for (const f in MS_MISSIONS) for (const lv of C.SLOTS) for (const x of MS_MISSIONS[f][lv]) { lines++; assert.ok(x.length <= C.PERSOLEN && /[.?!)]$/.test(x), x); assert.ok(!/\{(?!cible\})/.test(x), x); }
for (const lv of C.SLOTS) lines += MS_MOTS[lv].length;
assert.strictEqual(Object.keys(C.catalog()).length, lines);
C.SLOTS.forEach(lv => assert.ok(Object.values(C.catalog()).filter(d => d.lv === lv).length >= 60, 'niveau ' + lv));

// élision
assert.strictEqual(C.fill('Obtiens de {cible} un avis.', 'Alice'), 'Obtiens d’Alice un avis.');
assert.strictEqual(C.fill('Obtiens de {cible} un avis.', 'Karim'), 'Obtiens de Karim un avis.');
assert.strictEqual(C.fill('Fais dire à {cible} oui.', 'Élodie'), 'Fais dire à Élodie oui.');

assert.strictEqual(C.listNames(['A', 'B', 'C']), 'A, B et C');

// invariants d'une partie en cours
function check(s) {
  const ids = new Set(s.players.map(p => p.id));
  s.players.forEach(p => {
    assert.strictEqual(p.ms.length, 3);
    const all = p.ms.flatMap(m => [m, ...m.d]);
    assert.strictEqual(all.length, 12);
    assert.strictEqual(new Set(all.map(m => m.k)).size, 12, 'options en double');
    p.ms.forEach((m, i) => [m, ...m.d].forEach(x => {
      const d = C.lookup(s, x.k); assert.ok(d); assert.strictEqual(d.lv, i + 1);
      if (d.x.includes('{cible}')) { assert.ok(ids.has(x.c)); assert.notStrictEqual(x.c, p.id); }
      assert.ok(!C.text(s, x).includes('{') && !C.text(s, x).includes('?,'));
      assert.notStrictEqual(d.by, p.id);
    }));
  });
}
assert.throws(() => C.start(mk(2), T0, null, rnd), /au moins 3/);
assert.throws(() => C.join(mk(3), 'x', 'alice', 0, rnd), /déjà pris/);

// vingt joueurs : missions toutes différentes, cibles bien réparties
let s = C.start(mk(20), T0, null, rnd);
check(s);
assert.strictEqual(new Set(s.players.flatMap(p => p.ms.map(m => m.k))).size, 60);
const hit = {}; s.players.forEach(p => p.ms.forEach(m => { if (m.c) hit[m.c] = (hit[m.c] || 0) + 1; }));
assert.ok(Math.max(...Object.values(hit)) <= 4);
assert.ok(JSON.stringify(s).length < 30000);

// réussite confirmée, contestée, sans réponse
let p = s.players[3], m = p.ms.find(m => m.c), i = p.ms.indexOf(m);
C.claim(s, p.id, i, m.k, null, T0, rnd);
assert.strictEqual(p.score, 0); assert.notStrictEqual(p.ms[i].k, m.k); check(s);
assert.throws(() => C.claim(s, p.id, i, m.k, null, T0, rnd), /changer/);
let c = s.game.claims[0]; assert.strictEqual(c.b, m.c);
assert.throws(() => C.answer(s, p.id, c.i, true, T0), /pas à toi/);
C.answer(s, c.b, c.i, true, T0 + 1);
assert.strictEqual(p.score, i + 1); assert.strictEqual(C.player(s, m.c).vic, 1);
assert.strictEqual(C.answer(s, c.b, c.i, true, T0 + 1), false);
assert.strictEqual(C.news(s, p.id, 0).length, 1); assert.strictEqual(C.news(s, p.id, s.game.ev).length, 0);
let before = p.score; m = p.ms[0]; C.claim(s, p.id, 0, m.k, 'p5', T0, rnd); c = s.game.claims[0]; C.answer(s, c.b, c.i, false, T0);
assert.strictEqual(p.score, before); assert.strictEqual(s.game.claims.length, 0);
m = p.ms[2]; C.claim(s, p.id, 2, m.k, 'p5', T0, rnd);
assert.ok(!C.due(s, T0 + 9 * min)); assert.ok(C.due(s, T0 + 10 * min)); C.tick(s, T0 + 10 * min);
assert.strictEqual(p.score, before + 3);
// sans cible : témoin obligatoire
{ const q = C.start(mk(4), T0, null, rnd); const a = q.players[0]; a.ms[0] = { k: Object.values(C.catalog()).find(d => d.lv === 1 && !d.x.includes('{cible}')).k, d: a.ms[0].d };
  assert.throws(() => C.claim(q, 'p0', 0, a.ms[0].k, null, T0, rnd), /témoin/); assert.throws(() => C.claim(q, 'p0', 0, a.ms[0].k, 'p0', T0, rnd), /témoin/);
  C.setSettings(q, { verif: 'false' }); C.claim(q, 'p0', 0, a.ms[0].k, null, T0, rnd); assert.strictEqual(a.score, 1); }

// démasquer : liste stable, 12 choix, 3 vrais
const A = s.players[7], B = s.players[8]; const o1 = C.options(s, B.id);
assert.strictEqual(o1.length, 12); assert.deepStrictEqual(o1, C.options(s, B.id));
const real = B.ms.map(C.optId), sa = A.score, sb = B.score;
C.accuse(s, A.id, B.id, real[1], T0, rnd);
assert.strictEqual(A.score, sa + 2); assert.strictEqual(B.score, sb - 1); assert.notStrictEqual(C.optId(B.ms[1]), real[1]);
const o2 = C.options(s, B.id).map(x => x.o); assert.strictEqual(o1.filter(x => o2.includes(x.o)).length, 8, 'les deux autres missions gardent leurs leurres');
assert.throws(() => C.accuse(s, A.id, B.id, real[0], T0 + min, rnd), /attends/);
const fake = o2.find(x => !B.ms.map(C.optId).includes(x));
C.accuse(s, A.id, B.id, fake, T0 + 15 * min, rnd); assert.strictEqual(A.score, sa + 1);
assert.throws(() => C.accuse(s, 'p9', B.id, 'rien', T0, rnd), /Trop tard/);
check(s);

// démasquer à l'écrit : l'accusé tranche, ne peut pas se défiler, et tout est gardé pour la fin
{ const q = C.start(mk(5), T0, null, rnd), [a, b] = q.players;
  assert.throws(() => C.guess(q, 'p0', 'p1', 'ok', T0), /Écris/);
  C.guess(q, 'p0', 'p1', 'Faire dire un mot bizarre', T0);
  assert.throws(() => C.guess(q, 'p0', 'p1', 'autre idée', T0 + 20 * min), /attend encore/);
  assert.throws(() => C.swap(q, 'p1', 0, b.ms[0].k, T0, rnd), /accusation/);
  assert.throws(() => C.claim(q, 'p1', 0, b.ms[0].k, 'p2', T0, rnd), /accusation/);
  const id = C.accs(q)[0].i, was = b.ms[2].k;
  assert.throws(() => C.judge(q, 'p2', id, '', T0, rnd), /pas à toi/);
  C.judge(q, 'p1', id, was, T0, rnd);
  assert.deepStrictEqual([a.score, b.score, a.det, b.gr], [2, -1, 1, 1]); assert.notStrictEqual(b.ms[2].k, was);
  assert.strictEqual(C.news(q, 'p0', 0).length, 1); assert.strictEqual(C.judge(q, 'p1', id, '', T0, rnd), false);
  assert.throws(() => C.guess(q, 'p0', 'p1', 'encore toi', T0 + min), /attends/);
  C.guess(q, 'p2', 'p1', 'Faire danser Alice', T0); C.judge(q, 'p1', C.accs(q)[0].i, '', T0, rnd);
  const h = q.game.hist[q.game.hist.length - 1]; assert.deepStrictEqual([h.e, h.x, h.ms.length, q.players[2].score], ['miss', 'Faire danser Alice', 3, -1]);
  C.guess(q, 'p3', 'p1', 'Quelque chose', T0); C.guess(q, 'p4', 'p2', 'Quelque chose', T0);
  C.removePlayer(q, 'p1', T0, rnd); assert.strictEqual(C.accs(q).length, 1); C.finish(q, T0); assert.strictEqual(C.accs(q).length, 0); check(q); }

// changer de mission
const k0 = A.ms[0].k; C.swap(s, A.id, 0, k0, T0, rnd); assert.notStrictEqual(A.ms[0].k, k0);
assert.throws(() => C.swap(s, A.id, 1, A.ms[1].k, T0 + 4 * min, rnd), /5 minutes/);
C.setSettings(s, { chg: '2' }); C.swap(s, A.id, 1, A.ms[1].k, T0 + 4 * min, rnd);
assert.throws(() => C.swap(s, A.id, 1, A.ms[1].k, T0 + 5 * min, rnd), /2 minutes/);
C.setSettings(s, { chg: '0' }); C.swap(s, A.id, 1, A.ms[1].k, T0 + 4 * min, rnd); C.setSettings(s, { chg: '7' }); assert.strictEqual(C.cfg(s).chg, 0);

// arrivée en retard, départ (l'hôte aussi), confirmation en attente d'un parti
C.join(s, 'late', 'Zoé', T0, rnd); check(s);
m = A.ms[2]; const sc = A.score; C.claim(s, A.id, 2, m.k, 'p0', T0, rnd); const wit = s.game.claims[0].b;
C.removePlayer(s, wit, T0, rnd); assert.strictEqual(A.score, sc + 3); check(s);
if (wit !== 'p0') C.removePlayer(s, 'p0', T0, rnd);
assert.notStrictEqual(s.hostId, 'p0'); check(s); assert.strictEqual(C.nameOf(s, 'p0'), 'Alice');

// missions maison : jamais pour leur auteur, retirables
{ const q = mk(6); for (let j = 0; j < 9; j++) C.addPerso(q, 'p1', 'Fais une chose précise numéro ' + j + ' avec {cible}', 1 + j % 3);
  assert.throws(() => C.addPerso(q, 'p1', 'court', 1), /longue/);
  C.start(q, T0, null, rnd); check(q);
  assert.ok(q.players.some(p => p.ms.some(m => m.k.startsWith('p-'))));
  assert.throws(() => C.delPerso(q, 'p2', 1, rnd), /pas ta mission/);
  for (let j = 1; j <= 9; j++) C.delPerso(q, 'p0', j, rnd);
  check(q); assert.ok(!JSON.stringify(q.players).includes('"p-')); }

// heure de fin
const d = new Date(2026, 11, 31, 21, 0).getTime();
assert.strictEqual(C.nextAt('00:00', d), new Date(2027, 0, 1).getTime());
assert.strictEqual(C.nextAt('23:30', d), new Date(2026, 11, 31, 23, 30).getTime());
C.setEnd(s, T0 + 60 * min); assert.ok(C.due(s, T0 + 60 * min)); C.tick(s, T0 + 60 * min);
assert.strictEqual(s.game.phase, 'end'); assert.ok(C.awards(s).length >= 3);
assert.throws(() => C.accuse(s, 'p9', 'p10', 'x', T0, rnd), /terminée/);

// longue soirée simulée : 25 joueurs, 2 000 actions, départs et arrivées, familles coupées
{ const q = mk(25); C.setSettings(q, { culot: 'false', fete: 'false' }); C.start(q, T0, null, rnd); let t = T0;
  for (let n = 0; n < 2000; n++) {
    t += 20000; const a = q.players[Math.floor(rnd() * q.players.length)], b = q.players[Math.floor(rnd() * q.players.length)], r = rnd(), k = Math.floor(rnd() * 3);
    try {
      if (r < .4) C.claim(q, a.id, k, a.ms[k].k, b.id, t, rnd);
      else if (r < .7 && q.game.claims[0]) C.answer(q, q.game.claims[0].b, q.game.claims[0].i, rnd() < .9, t);
      else if (r < .85) { const o = C.options(q, b.id); C.accuse(q, a.id, b.id, o[Math.floor(rnd() * 12)].o, t, rnd); }
      else if (r < .95) C.swap(q, a.id, k, a.ms[k].k, t, rnd);
      else if (r < .97 && q.players.length > 5) C.removePlayer(q, a.id, t, rnd);
      else C.join(q, 'n' + n, 'Nouveau' + n, t, rnd);
    } catch (e) { if (!e.user) throw e; }
    C.tick(q, t); check(q);
  }
  q.players.forEach(p => p.ms.forEach(m => assert.ok(!['fete', 'culot'].includes(C.lookup(q, m.k).f))));
  console.log('taille de l’état après une très longue soirée :', JSON.stringify(q).length); }
console.log('missions : ' + lines + ' missions, tout est bon');
