// Tests des règles de Dégringole ! : node tests/blocs.test.js
const assert = require('assert');
const DG = require('../blocs/jeu.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };

t('9 pièces, 4 rotations, 3 ou 4 cubes', () => {
  for (let i = 1; i <= 9; i++) { const s = DG.SHAPES[i]; assert.strictEqual(s.rots.length, 4); s.rots.forEach(r => assert.ok(r.length === 3 || r.length === 4)); }
});
t('même graine, même suite de pièces', () => {
  const a = new DG.Game({ seed: 42 }), b = new DG.Game({ seed: 42 });
  assert.deepStrictEqual(a.queue, b.queue); assert.strictEqual(a.cur.t, b.cur.t);
  // un sac contient les 9 pièces
  const c = new DG.Game({ seed: 5 }); const first = [c.cur.t, ...c.queue.slice(0, 8)].sort(); assert.deepStrictEqual(first, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
});
t('déplacement bloqué par les bords', () => {
  const g = new DG.Game({ seed: 1 }); for (let i = 0; i < 20; i++) g.move(-1);
  assert.ok(g.cells().some(([x]) => x === 0)); assert.ok(!g.move(-1));
});
t('chute directe pose la pièce en bas', () => {
  const g = new DG.Game({ seed: 3 }); const t0 = g.cur.t; g.drop();
  assert.ok(g.grid[DG.H + DG.HID - 1].some(v => v === t0)); assert.ok(g.score > 0);
});
t('lignes effacées et lignes envoyées', () => {
  const g = new DG.Game({ seed: 9 });
  const R = DG.H + DG.HID;
  for (let y = R - 4; y < R; y++) for (let x = 0; x < 9; x++) g.grid[y][x] = 3; // trou en colonne 9
  g.cur = { t: 1, r: 1, x: 7, y: 0 }; // barre verticale (colonne x+2 = 9)
  assert.ok(g.cells().every(([x]) => x === 9));
  g.drop();
  const e = g.take().find(e => e.k === 'clear');
  assert.strictEqual(e.n, 4); assert.strictEqual(e.out, 4 + 4); // 4 lignes + plateau vide
  assert.ok(e.clean); assert.strictEqual(g.lines, 4); assert.strictEqual(g.sent, 8);
});
t('les pénalités montent avec un trou, et s\'annulent en effaçant', () => {
  const g = new DG.Game({ seed: 2 }); g.attack(3); assert.strictEqual(g.pending(), 3);
  g.drop(); // pas de ligne : elles montent
  const R = DG.H + DG.HID; const rows = g.grid.slice(R - 3);
  rows.forEach(r => { assert.strictEqual(r.filter(v => v === DG.GARB).length, 9); assert.strictEqual(r.filter(v => !v).length, 1); });
  assert.strictEqual(g.pending(), 0);
  const h = new DG.Game({ seed: 2 }); h.attack(2);
  for (let y = R - 2; y < R; y++) for (let x = 0; x < 9; x++) h.grid[y][x] = 4;
  h.cur = { t: 1, r: 1, x: 7, y: 0 }; h.drop();
  const e = h.take().find(e => e.k === 'clear'); assert.strictEqual(e.cancel, 1); assert.strictEqual(h.pending(), 1);
});
t('perdu quand ça déborde', () => {
  const g = new DG.Game({ seed: 4 }); let k = 0;
  while (!g.over && k++ < 200) g.drop();
  assert.ok(g.over); assert.ok(g.take().some(e => e.k === 'ko'));
});
t('réserve : une fois par pièce', () => {
  const g = new DG.Game({ seed: 8 }); const a = g.cur.t; assert.ok(g.swap()); assert.strictEqual(g.hold, a); assert.ok(!g.swap());
  g.drop(); assert.ok(g.swap()); 
});
t('gravité : la pièce descend toute seule, et accélère', () => {
  const g = new DG.Game({ seed: 6 }); const y = g.cur.y; g.update(DG.gravity(1) + 1); assert.strictEqual(g.cur.y, y + 1);
  assert.ok(DG.gravity(10) < DG.gravity(1)); 
  const r = new DG.Game({ seed: 6, rush: true }); r.elapsed = 70000; r.update(1); assert.ok(r.level >= 3);
});
t('plateau publié : 200 cases', () => {
  const g = new DG.Game({ seed: 1 }); const s = g.summary(); assert.strictEqual(s.b.length, 200);
  assert.strictEqual(DG.decode(s.b).length, 20);
});
t('salle : manche, K.O., vainqueur', () => {
  const s = DG.newRoom('ABCD', 'a', 'Boris', 0); DG.join(s, 'b', 'Léa'); DG.join(s, 'c', 'boris');
  assert.strictEqual(s.players[2].name, 'boris 2');
  DG.startRound(s, 1000); const r = s.round; assert.strictEqual(r.ids.length, 3);
  const T = r.at + 10000;
  const lives = { a: { n: 1, ts: T }, b: { n: 1, ts: T - 100, dead: T - 5000 }, c: { n: 1, ts: T } };
  assert.ok(!DG.due(s, lives, T));
  lives.c.dead = T - 50;
  assert.ok(DG.finish(s, lives, T));
  assert.deepStrictEqual(r.rank, ['a', 'c', 'b']); assert.strictEqual(DG.player(s, 'a').wins, 1);
  assert.throws(() => { s.round.over = false; DG.startRound(s, T); });
});
t('salle : téléphone muet compté K.O., solo fini quand on perd', () => {
  const s = DG.newRoom('ABCD', 'a', 'Boris', 0); DG.join(s, 'b', 'Léa'); DG.startRound(s, 0);
  const T = s.round.at + 60000; const lives = { a: { n: 1, ts: T }, b: { n: 1, ts: T - 20000 } };
  assert.ok(DG.finish(s, lives, T)); assert.deepStrictEqual(s.round.rank, ['a', 'b']);
  const solo = DG.newRoom('WXYZ', 'a', 'Boris', 0); DG.startRound(solo, 0);
  const L = { a: { n: 1, ts: solo.round.at + 100 } }; assert.ok(!DG.due(solo, L, solo.round.at + 200));
  L.a.dead = solo.round.at + 300; assert.ok(DG.finish(solo, L, solo.round.at + 400)); assert.strictEqual(DG.player(solo, 'a').wins, 0);
});
t('cible : un adversaire en vie', () => {
  const s = DG.newRoom('ABCD', 'a', 'A', 0); DG.join(s, 'b', 'B'); DG.join(s, 'c', 'C'); DG.startRound(s, 0);
  const T = s.round.at + 1000; const lives = { a: { n: 1, ts: T }, b: { n: 1, ts: T, dead: T }, c: { n: 1, ts: T } };
  for (let i = 0; i < 10; i++) assert.strictEqual(DG.target(s, lives, 'a', T), 'c');
});
t('option : seulement les pièces de quatre cubes', () => {
  const g = new DG.Game({ seed: 11, four: true });
  for (let i = 0; i < 60; i++) { g.queue.slice(0, 7).forEach(p => assert.ok(p <= 7)); g.drop(); if (g.over) break; }
  const s = DG.newRoom('ABCD', 'a', 'A', 0); DG.setSettings(s, { four: 'true' }); DG.startRound(s, 0); assert.strictEqual(s.round.four, true);
  const g9 = new DG.Game({ seed: 11 }); assert.ok([g9.cur.t, ...g9.queue.slice(0, 8)].some(p => p > 7));
});
console.log(n + ' tests ok');
