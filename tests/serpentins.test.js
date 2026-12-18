// Tests des règles de Serpentins ! : node tests/serpentins.test.js
const assert = require('assert');
const SP = require('../serpentins/jeu.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const env = (o) => Object.assign({ now: 1e6, walls: false, bon: [] }, o);
const solo = (o) => { const R = new SP.Racer(Object.assign({ seed: 3, i: 0, n: 1, sp: 100 }, o)); R.start(); return R; };
const runTo = (R, d, max) => { let k = 0; while (R.alive && k < (max || 3600)) { R.step(typeof d === 'function' ? d(k) : d, env()); k++; } return k; };

t('même graine, mêmes départs pour tout le monde, bien écartés', () => {
  const a = SP.starts(9, 6), b = SP.starts(9, 6);
  assert.deepStrictEqual(a, b);
  a.forEach((p, i) => a.forEach((q, j) => { if (i < j) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 130); }));
  const R = new SP.Racer({ seed: 9, i: 2, n: 6, sp: 88 }); assert.strictEqual(R.x, a[2].x);
});
t('tout droit : on finit dans le bord', () => { const R = solo(); runTo(R, 0); assert.strictEqual(R.by, 'mur'); });
t('tourner en rond : on se prend sa propre trace', () => {
  const R = solo(); R.x = 360; R.y = 540; R.nextGap = 1e9;
  const k = runTo(R, 1);
  assert.strictEqual(R.by, 'soi');
  assert.ok(k > 1.9 * 60 && k < 2.4 * 60, 'pas ' + k);
});
t('un virage, même tout petit, est pris en compte tout de suite', () => {
  const A = solo(), B = solo();
  A.step(1, env()); B.step(0, env());
  assert.ok(A.a > B.a);
});
t('percuter la trace d’un autre, reçue par message', () => {
  // le joueur 0 a tracé une ligne verticale x=400 ; le joueur 1 la reçoit et fonce dessus
  const pts = []; for (let y = 100; y <= 1000; y += 5) pts.push(800, y * 2, y === 100 ? 0 : 6.5);
  const B = new SP.Racer({ seed: 1, i: 1, n: 2, sp: 100 }); B.start();
  B.ingest(0, { r: 'x', k: 1, h: [[0, 0, 0, 0, 0]], c: [[1, 0, [pts]]] });
  B.x = 200; B.y = 500; B.a = 0; B.nextGap = 1e9;
  runTo(B, 0);
  assert.strictEqual(B.by, 0); assert.ok(Math.abs(B.x - 400) < 10);
});
t('tête contre tête : on tombe sur la tête de l’autre telle qu’affichée', () => {
  const A = new SP.Racer({ seed: 1, i: 0, n: 2, sp: 100 }); A.start();
  A.x = 300; A.y = 500; A.a = 0; A.nextGap = 1e9;
  let k = 0; while (A.alive && k < 200) { A.step(0, env({ tips: [{ i: 1, x: 340, y: 500, hw: 3.25, pen: false }] })); k++; }
  assert.strictEqual(A.by, 1); assert.ok(A.tete); assert.ok(A.x > 330 && A.x < 335);
});
t('le petit bout de trace entre le dernier point reçu et la tête tue aussi', () => {
  const A = new SP.Racer({ seed: 1, i: 0, n: 2, sp: 100 }); A.start();
  A.x = 300; A.y = 500; A.a = 0; A.nextGap = 1e9;
  const tip = { i: 1, x: 350, y: 520, lx: 350, ly: 480, hw: 3.25, pen: true }; // segment vertical x=350, tête loin de ma route
  let k = 0; while (A.alive && k < 200) { A.step(0, env({ tips: [tip] })); k++; }
  assert.strictEqual(A.by, 1); assert.ok(!A.tete); assert.ok(A.x > 340 && A.x < 348);
  const G = new SP.Racer({ seed: 1, i: 0, n: 2, sp: 100 }); G.start(); G.x = 300; G.y = 500; G.a = 0; G.nextGap = 1e9;
  for (let j = 0; j < 60; j++) G.step(0, env({ tips: [Object.assign({}, tip, { ghost: true })] }));
  assert.ok(G.alive, 'un fantôme ne bloque personne');
});
t('éliminé de l’extérieur (tête contre tête vue par l’autre)', () => {
  const A = solo(); A.kill(1, 5000, true);
  assert.ok(!A.alive && A.tete && A.by === 1 && A.die === 5000);
});
t('les trous dans la trace laissent passer', () => {
  const pts = []; for (let y = 100; y <= 1000; y += 5) if (y <= 490 || y >= 525) pts.push(800, y * 2, (y === 100 || y === 525) ? 0 : 6.5); // trou de 490 à 525
  const B = new SP.Racer({ seed: 1, i: 1, n: 2, sp: 100 }); B.start();
  B.ingest(0, { r: 'x', k: 1, h: [[0, 0, 0, 0, 0]], c: [[1, 0, [pts]]] });
  B.x = 200; B.y = 508; B.a = 0; B.nextGap = 1e9;
  runTo(B, 0);
  assert.strictEqual(B.by, 'mur', 'B passe par le trou et finit dans le bord');
});
t('traces reçues = traces envoyées, même avec des messages perdus (copie complète)', () => {
  const A = solo({ seed: 21, sp: 110 }); A.x = 360; A.y = 540; const ring = []; let seq = 0;
  const T = new SP.Trails(), L = new SP.Trails();
  for (let k = 0; k < 60 * 6 && A.alive; k++) {
    A.step(k % 90 < 25 ? 1 : k % 90 < 50 ? -1 : 0, env());
    if (k % 3 === 2 || !A.alive) {
      const c = A.take(); ring.push([++seq, c.clr ? 1 : 0, c.p]); if (ring.length > 8) ring.shift();
      const msg = { r: 'x', h: [A.head(0)], c: ring.slice() };
      T.feed(msg); if (seq % 25 < 3) L.feed(msg);
      if (L.need) L.snap({ r: 'x', k: seq, p: [A.hist] });
    }
  }
  const c = A.take(); ring.push([++seq, 0, c.p]); T.feed({ r: 'x', h: [A.head(0)], c: ring.slice() }); L.feed({ r: 'x', h: [A.head(0)], c: ring.slice() });
  if (L.need) L.snap({ r: 'x', k: seq, p: [A.hist] });
  assert.deepStrictEqual(T.p[0], A.hist); assert.deepStrictEqual(L.p[0], A.hist);
});
t('bonus : on le ramasse en passant dessus, effet immédiat pour soi', () => {
  const R = solo(); R.x = 300; R.y = 540; R.a = 0;
  const e = env({ bon: [{ id: 7, k: 'turbo', x: 330, y: 540 }] });
  let got = null; for (let k = 0; k < 30 && !got; k++) got = R.step(0, e);
  assert.strictEqual(got.id, 7); assert.deepStrictEqual(R.cl, [7]);
  assert.ok(R.speed(e.now) > R.speed(e.now + 6000));
});
t('fantôme : on traverse les traces ; bords ouverts : on ressort de l’autre côté', () => {
  const R = solo(); R.x = 360; R.y = 540; R.nextGap = 1e9; R.fx.fantome = 2e6;
  for (let k = 0; k < 60 * 3; k++) R.step(1, env()); assert.ok(R.alive);
  const W = solo(); W.x = 10; W.y = 540; W.a = Math.PI;
  for (let k = 0; k < 20; k++) W.step(0, env({ walls: true }));
  assert.ok(W.alive && W.x > SP.W - 40);
});
t('coup d’éponge : la grille est vidée et la trace repart marquée « éponge »', () => {
  const R = solo(); for (let k = 0; k < 60; k++) R.step(0, env());
  assert.ok(R.grid.some(v => v));
  R.take(); R.sponge();
  assert.ok(!R.grid.some(v => v)); const c = R.take(); assert.ok(c.clr); assert.strictEqual(R.hist.length, 3);
});
t('arbitre : bonus réclamé par le premier, effets annoncés', () => {
  const ref = new SP.Ref({ seed: 4, n: 2, bonus: true, at: 0 });
  let m = null; for (let now = 0; now < 20000 && !(m && m.b.length); now += 100) m = ref.update(now, [null, null]);
  assert.ok(m.b.length);
  const id = m.b[0][0], k = m.b[0][1];
  m = ref.update(30000, [{ cl: [id] }, { cl: [id] }]);
  assert.ok(!m.b.some(b => b[0] === id));
  const e = m.ev[m.ev.length - 1]; assert.strictEqual(e.i, 0); assert.strictEqual(e.b, k);
  assert.strictEqual(m.ev.filter(x => x.k === 'bonus').length, 1);
});
t('état de la manche : points, fin, joueur muet', () => {
  const r = { id: 'x', at: 1000, ids: ['a', 'b', 'c'] };
  const msg = (dead, ts) => ({ r: 'x', dead, ts });
  let st = SP.status(r, [msg(0, 3000), msg(2500, 3000), msg(0, 3000)], 3000);
  assert.deepStrictEqual(st.pts, [1, 0, 1]); assert.ok(!st.over);
  st = SP.status(r, [msg(0, 4000), msg(2500, 3000), msg(3900, 4000)], 4000);
  assert.deepStrictEqual(st.pts, [2, 0, 1]); assert.ok(st.over); assert.deepStrictEqual(st.rank, [0, 2, 1]);
  st = SP.status(r, [msg(0, 10000), msg(0, 3000), msg(0, 10000)], 10000);
  assert.deepStrictEqual(st.die, [null, 3000, null], 'muet 7 s = éliminé');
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
  s.players[0].pts = 6; s.players[1].pts = 5; s.round = null;
  SP.startRound(s, 3000, 'a'); SP.finishRound(s, { id: s.round.id, rank: [1, 0, 2], pts: [1, 2, 0] }, 4000);
  assert.ok(!s.champ);
  s.round = null; SP.startRound(s, 5000, 'a'); SP.finishRound(s, { id: s.round.id, rank: [0, 1, 2], pts: [2, 0, 1] }, 6000);
  assert.strictEqual(s.champ.id, 'a'); assert.strictEqual(s.players[0].cups, 1);
  SP.newMatch(s); assert.ok(s.players.every(p => p.pts === 0) && !s.champ);
});
console.log(n + ' tests OK');
