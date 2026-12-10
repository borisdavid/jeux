// Tests des règles de Serpentins ! : node tests/serpentins.test.js
const assert = require('assert');
const SP = require('../serpentins/jeu.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const run = (sim, fn, max) => { let k = 0; while (!sim.over && k < (max || 60 * 60)) { sim.step(fn(k)); k++; } return k; };

t('même graine, même départ', () => {
  const a = new SP.Sim({ seed: 9, n: 4, sp: 100 }), b = new SP.Sim({ seed: 9, n: 4, sp: 100 });
  assert.deepStrictEqual(a.heads(), b.heads());
  a.pl.forEach((p, i) => a.pl.forEach((q, j) => { if (i < j) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 150); }));
});
t('tout droit : on finit dans le bord, pas dans sa propre trace', () => {
  const s = new SP.Sim({ seed: 3, n: 1, sp: 100 }); s.start();
  run(s, () => [0]);
  assert.ok(s.over); assert.strictEqual(s.ev.find(e => e.k === 'ko').by, 'mur');
});
t('tourner en rond : on se prend sa propre trace', () => {
  const s = new SP.Sim({ seed: 3, n: 1, sp: 100 }); s.start();
  s.pl[0].x = 600; s.pl[0].y = 400; s.pl[0].nextGap = 1e9;
  const k = run(s, () => [1]);
  assert.strictEqual(s.ev.find(e => e.k === 'ko').by, 'soi');
  // un tour complet prend 2π / 3 rad/s ≈ 2,1 s
  assert.ok(k > 1.9 * 60 && k < 2.4 * 60, 'pas ' + k);
});
t('les trous dans la trace laissent passer', () => {
  const s = new SP.Sim({ seed: 5, n: 2, sp: 100 }); s.start();
  // A trace une ligne verticale ; on fabrique un trou en effaçant la grille au milieu
  const A = s.pl[0], B = s.pl[1];
  A.x = 600; A.y = 100; A.a = Math.PI / 2; A.nextGap = 1e9;
  B.x = 300; B.y = 700; B.a = 0; B.nextGap = 1e9;
  for (let k = 0; k < 60 * 3.5; k++) s.step([0, 0]);
  assert.ok(A.alive);
  // B est encore loin ; on vide la grille sur 30 unités autour de y=700 dans la colonne de A
  for (let y = 685; y < 715; y++) for (let x = 590; x < 610; x++) s.grid[Math.floor(y / 2) * SP.W / 2 + Math.floor(x / 2)] = 0;
  A.x = 600; A.y = 790; A.a = 0; // A part le long du bas
  A.alive = false; // on le sort pour ne tester que B
  for (let k = 0; k < 60 * 3.5 && B.alive; k++) s.step([0, 0]);
  assert.ok(B.x > 620, 'B a traversé par le trou (' + Math.round(B.x) + ')');
});
t('percuter la trace d’un autre', () => {
  const s = new SP.Sim({ seed: 5, n: 2, sp: 100 }); s.start();
  const A = s.pl[0], B = s.pl[1];
  A.x = 600; A.y = 100; A.a = Math.PI / 2; A.nextGap = 1e9;
  B.x = 300; B.y = 300; B.a = 0; B.nextGap = 1e9;
  run(s, () => [0, 0]);
  const ko = s.ev.find(e => e.k === 'ko');
  assert.deepStrictEqual([ko.i, ko.by], [1, 0]);
  assert.deepStrictEqual(s.pts, [1, 0]); assert.deepStrictEqual(s.rank(), [0, 1]);
});
t('points : chaque élimination donne 1 point à tous les survivants', () => {
  const s = new SP.Sim({ seed: 11, n: 4, sp: 100 }); s.start();
  run(s, k => [1, -1, 0, k % 120 < 60 ? 1 : -1]);
  assert.ok(s.over);
  const r = s.rank();
  assert.strictEqual(r.length, 4);
  assert.strictEqual(s.pts.reduce((a, b) => a + b, 0) >= 3, true);
  assert.ok(s.pts[r[0]] >= s.pts[r[3]]);
});
t('les traces reconstruites = celles de l’arbitre, même avec des messages perdus', () => {
  const s = new SP.Sim({ seed: 21, n: 3, sp: 125, bonus: true }); s.start();
  const ring = []; let seq = 0;
  const T = new SP.Trails(), L = new SP.Trails(); // T reçoit tout, L en perd beaucoup
  let k = 0;
  while (!s.over && k < 60 * 40) {
    s.step([k % 90 < 30 ? 1 : 0, k % 70 < 20 ? -1 : 0, k % 50 < 25 ? 1 : -1]); k++;
    if (k % 4 === 0 || s.over) {
      const c = s.take(); ring.push([++seq, c.clr ? 1 : 0, c.p]); if (ring.length > 10) ring.shift();
      const msg = { r: 'x', h: s.heads(), c: ring.slice() };
      T.feed(msg);
      if (seq % 25 < 3 || s.over) L.feed(msg);
      if (L.need) L.snap({ r: 'x', k: seq, p: s.pl.map(p => p.hist) });
    }
  }
  assert.deepStrictEqual(T.p, s.pl.map(p => p.hist));
  assert.deepStrictEqual(L.p, s.pl.map(p => p.hist));
});
t('coup d’éponge : tout est effacé', () => {
  const s = new SP.Sim({ seed: 2, n: 2, sp: 100, bonus: true }); s.start();
  for (let k = 0; k < 60; k++) s.step([0, 0]);
  assert.ok(s.grid.some(v => v));
  s.apply(s.pl[0], 'gomme');
  assert.ok(!s.grid.some(v => v)); assert.ok(s.take().clr);
});
t('bonus : turbo, fantôme, pagaille, bords ouverts', () => {
  const s = new SP.Sim({ seed: 2, n: 2, sp: 100, bonus: true }); s.start();
  const [A, B] = s.pl;
  s.apply(A, 'turbo'); assert.ok(s.speed(A) > s.speed(B));
  s.apply(A, 'pagaille'); assert.ok(B.fx.pagaille > 0 && !A.fx.pagaille);
  s.apply(B, 'gros'); assert.ok(s.width(A) > s.width(B));
  s.apply(A, 'murs'); A.x = 5; A.y = 400; A.a = Math.PI; A.fx.fantome = 0;
  for (let k = 0; k < 10; k++) s.step([0, 0]);
  assert.ok(A.alive && A.x > SP.W - 100, 'ressorti à droite');
});
t('salle : couleurs, objectif, fin de partie avec 2 points d’avance', () => {
  const s = SP.newRoom('ABCD', 'a', 'Ana', 0);
  SP.join(s, 'b', 'Bob'); SP.join(s, 'c', 'Cléo');
  assert.deepStrictEqual(s.players.map(p => p.col), [0, 1, 2]);
  SP.setColor(s, 'c', 0); assert.deepStrictEqual(s.players.map(p => p.col), [2, 1, 0]);
  SP.setSettings(s, { goal: 3 }); assert.strictEqual(SP.target(s), 6);
  SP.startRound(s, 1000, 'tv-1');
  assert.strictEqual(s.round.auth, 'tv-1'); assert.strictEqual(s.round.goal, 6);
  assert.ok(!SP.finishRound(s, { id: 'autre', rank: [], pts: [] }, 2000));
  assert.ok(SP.finishRound(s, { id: s.round.id, rank: [0, 1, 2], pts: [2, 1, 0] }, 2000));
  assert.deepStrictEqual(s.round.rank, ['a', 'b', 'c']);
  assert.ok(!s.champ && s.next > 2000);
  s.players[0].pts = 6; s.players[1].pts = 5; s.round = null;
  SP.startRound(s, 3000, 'a'); SP.finishRound(s, { id: s.round.id, rank: [1, 0, 2], pts: [1, 2, 0] }, 4000);
  assert.ok(!s.champ, 'égalité 7-7 : on continue');
  s.round = null; SP.startRound(s, 5000, 'a'); SP.finishRound(s, { id: s.round.id, rank: [2, 0, 1], pts: [1, 0, 2] }, 6000);
  assert.ok(!s.champ, '8-7 : pas assez d’avance');
  s.round = null; SP.startRound(s, 7000, 'a'); SP.finishRound(s, { id: s.round.id, rank: [0, 1, 2], pts: [2, 1, 0] }, 8000);
  assert.strictEqual(s.champ.id, 'a'); assert.strictEqual(s.players[0].cups, 1);
  assert.throws(() => SP.startRound(s, 9000, 'a'));
  SP.newMatch(s); assert.ok(s.players.every(p => p.pts === 0) && !s.champ);
});
t('manche annulée si l’arbitre disparaît', () => {
  const s = SP.newRoom('ABCD', 'a', 'Ana', 0); SP.join(s, 'b', 'Bob');
  SP.startRound(s, 0, 'tv-1');
  assert.ok(SP.cancelRound(s, 9000, s.round.id));
  assert.ok(s.round.over && s.round.cancelled && s.next === 13000);
});
console.log(n + ' tests OK');
