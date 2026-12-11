// Tests des règles de Caboches ! : node tests/caboches.test.js
const assert = require('assert');
const CB = require('../caboches/jeu.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const steps = (s, k, inp) => { for (let i = 0; i < k && !s.over; i++) s.step(typeof inp === 'function' ? inp(i) : inp || {}); };
const sim = o => { const s = new CB.Sim(Object.assign({ seed: 5, ids: ['a', 'b'], dur: 90 }, o || {})); s.start(); return s; };
// le ballon hors de portée, pour tester les joueurs seuls
const park = s => { s.ball.x = CB.W / 2; s.ball.y = CB.CEIL - CB.RB; s.ball.vx = s.ball.vy = 0; };

t('départ : chacun dans sa moitié, face au but adverse, ballon au milieu en l’air', () => {
  const s = sim(), [A, B] = s.pl;
  assert.ok(A.x < CB.W / 2 && B.x > CB.W / 2); assert.strictEqual(A.face, 1); assert.strictEqual(B.face, -1);
  assert.strictEqual(s.ball.x, CB.W / 2); assert.ok(s.ball.y > 3);
  assert.strictEqual(s.left(), 90);
});
t('course et saut : vitesse, hauteur de saut, retour au sol, bords', () => {
  const s = sim(), A = s.pl[0];
  steps(s, 30, () => { park(s); return { a: { m: 1 } }; });
  assert.ok(Math.abs(A.x - (CB.SPAWN + CB.SPEED * 0.5)) < 0.05, 'demi-seconde de course');
  let top = 0;
  steps(s, 1, () => { park(s); return { a: { j: 1 } }; });
  for (let i = 0; i < 90; i++) { park(s); s.step({ a: { j: 1 } }); top = Math.max(top, A.y); }
  assert.ok(top > CB.HY + 2 && top < CB.HY + 2.6, 'hauteur ' + top);
  assert.strictEqual(A.y, CB.HY, 'de retour au sol');
  // un seul saut par appui (le compteur ne bouge plus)
  steps(s, 10, () => { park(s); return { a: { j: 1 } }; }); assert.strictEqual(A.y, CB.HY);
  steps(s, 400, () => { park(s); return { a: { m: -1, j: 1 } }; }); assert.ok(A.x >= 0.75 && A.x < 1);
});
t('les cages : on se cogne au toit dessous, on ne passe pas par-dessus', () => {
  const s = sim(), A = s.pl[0];
  A.x = 1; A.y = CB.HY; A.ground = true;
  steps(s, 40, i => { park(s); return { a: { j: i === 0 ? 1 : 1, m: -1 } }; });
  assert.ok(A.y + CB.R <= CB.GH + 1e-6, 'sous le toit');
  const p = { x: 4, y: 4.5, vx: 0, vy: 0, face: 1, kick: 0, stun: 0, ground: false };
  for (let i = 0; i < 60; i++) { CB.movePlayer(p, -1, false); if (p.y > 3.4) assert.ok(p.x >= CB.GD + CB.R * 0.7 - 1e-9, 'pas au-dessus du but'); }
});
t('le ballon rebondit sur le sol, perd de la hauteur, roule et freine', () => {
  const s = sim(), b = s.ball;
  s.pl.forEach(p => { p.x = p.side ? CB.W - 1 : 1; });
  b.x = 4; b.y = 5; b.vx = 3; b.vy = 0;
  let bounces = 0, prev = 0;
  for (let i = 0; i < 200; i++) { s.moveBall(); if (prev < 0 && b.vy > 0) bounces++; prev = b.vy; }
  assert.ok(bounces >= 2, 'rebonds ' + bounces); assert.ok(Math.abs(b.y - CB.RB) < 1e-6, 'posé'); assert.ok(b.vx < 3 && b.vx > 0, 'freine');
});
t('tête : le ballon qui tombe sur un joueur repart vers le haut', () => {
  const s = sim(), A = s.pl[0], b = s.ball;
  b.x = A.x + 0.2; b.y = A.y + 2; b.vx = 0; b.vy = -6;
  for (let i = 0; i < 20; i++) s.step({});
  assert.ok(b.vy > 0 || b.y > A.y + CB.R, 'renvoyé'); assert.ok(b.x > A.x, 'du côté où il est tombé');
  assert.ok(s.ev.some(e => e.k === 'head' && e.i === 0));
});
t('frappe : le ballon au pied part fort vers le but adverse, la jauge se remplit', () => {
  const s = sim(), A = s.pl[0], b = s.ball;
  park(s); s.step({});
  b.x = A.x + 1.1; b.y = CB.RB; b.vx = 0; b.vy = 0;
  const g0 = A.gauge;
  s.step({ a: { k: 1 } });
  for (let i = 0; i < 12 && !s.ev.some(e => e.k === 'kick'); i++) s.step({ a: { k: 1 } });
  assert.ok(s.ev.some(e => e.k === 'kick' && e.i === 0), 'frappé');
  assert.ok(b.vx > 10 && b.vy > 0, 'vers la droite et en l’air : ' + b.vx + ',' + b.vy);
  assert.ok(A.gauge > g0 + 5);
});
t('super frappe : jauge pleine, ballon rapide et tendu, sonne l’adversaire touché à la tête', () => {
  const s = sim(), [A, B] = s.pl, b = s.ball;
  A.gauge = 100; B.x = A.x + 4;
  b.x = A.x + 1.1; b.y = CB.RB; b.vx = b.vy = 0;
  for (let i = 0; i < 12 && !s.ev.some(e => e.k === 'super'); i++) s.step({ a: { k: 1 } });
  assert.ok(s.ev.some(e => e.k === 'super')); assert.strictEqual(A.gauge, 0); assert.ok(b.vx > 20);
  B.y = b.y; // on place la tête de B sur la trajectoire
  for (let i = 0; i < 20 && !B.stun; i++) { B.y = b.y; s.step({ a: { k: 1 } }); }
  assert.ok(B.stun > 0, 'sonné'); assert.ok(s.ev.some(e => e.k === 'stun' && e.i === 1));
  const x0 = B.x; steps(s, 20, { b: { m: -1 } }); assert.ok(Math.abs(B.x - x0) < 0.2, 'ne bouge plus');
});
t('but : ballon entièrement dans la cage sous le toit, pause, remise en jeu, score', () => {
  const s = sim(), b = s.ball;
  s.pl.forEach(p => { p.x = 8; });
  b.x = CB.W - CB.GD + 0.2; b.y = 1; b.vx = 6; b.vy = 0;
  steps(s, 30);
  assert.deepStrictEqual(s.sc, [1, 0]); assert.strictEqual(s.ph, 'goal');
  const ev = s.ev.find(e => e.k === 'goal'); assert.strictEqual(ev.s, 0);
  steps(s, CB.PAUSE);
  assert.strictEqual(s.ph, 'go'); assert.ok(Math.abs(s.ball.x - CB.W / 2) < 1 && s.ball.vx > 0, 'remise en jeu vers celui qui a encaissé'); assert.ok(Math.abs(s.pl[0].x - CB.SPAWN) < 0.01);
  // au-dessus du toit, pas de but
  b.x = CB.W - 0.6; b.y = CB.GH + CB.BT + CB.RB + 0.01; b.vx = 0; b.vy = 0;
  steps(s, 5); assert.deepStrictEqual(s.sc, [1, 0]);
});
t('fin du temps : victoire au score, sinon but en or (et match nul au bout d’une minute)', () => {
  let s = sim({ dur: 1 }); s.sc = [2, 1];
  steps(s, 70, () => { park(s); return {}; }); assert.ok(s.over); assert.strictEqual(s.winner, 0);
  s = sim({ dur: 1 });
  steps(s, 61, () => { park(s); return {}; }); assert.ok(!s.over && s.gold); assert.ok(s.ev.some(e => e.k === 'gold'));
  s.goal(1); steps(s, CB.PAUSE + 2); assert.ok(s.over); assert.strictEqual(s.winner, 1);
  s = sim({ dur: 1 });
  steps(s, 60 + CB.GOLD * 60 + 5, () => { park(s); return {}; }); assert.ok(s.over); assert.strictEqual(s.winner, -1);
});
t('forfait : celui qui s’en va perd', () => {
  const s = sim(); s.remove('b'); assert.ok(s.over); assert.strictEqual(s.winner, 0);
});
t('robots : un match complet sans erreur, des buts, le plus fort gagne le plus souvent', () => {
  let w = 0;
  for (let k = 0; k < 6; k++) {
    const s = sim({ seed: 100 + k, ids: ['x', 'y'], bots: { x: 3, y: 1 }, dur: 60 });
    steps(s, 60 * 200);
    assert.ok(s.over); assert.ok(s.sc[0] + s.sc[1] > 0); assert.ok(!isNaN(s.ball.x));
    if (s.winner === 0) w++;
  }
  assert.ok(w >= 4, 'costaud gagne ' + w + '/6');
});
t('salle : file d’attente, le gagnant reste, on change de côté, robot en option', () => {
  const s = CB.newRoom('ABCD', 'h', 'Hôte', 0);
  assert.throws(() => CB.startRound(s, 0, 'h'), /adversaire/);
  CB.setSettings(s, { bot: 2 }); assert.strictEqual(s.bots.length, 1); assert.deepStrictEqual(s.queue, ['h', 'bot']);
  CB.join(s, 'p', 'Paul'); CB.join(s, 'q', 'Quentin');
  assert.deepStrictEqual(s.queue, ['h', 'bot', 'p', 'q']);
  CB.startRound(s, 1000, 'tv');
  assert.deepStrictEqual(s.round.ids, ['h', 'bot']); assert.deepStrictEqual(s.round.bots, { bot: 2 });
  assert.ok(CB.finishRound(s, { id: s.round.id, sc: [1, 3], win: 1 }, 5000));
  assert.strictEqual(s.round.win, 'bot'); assert.strictEqual(CB.bot(s, 'bot').pts, 1); assert.strictEqual(CB.player(s, 'h').gf, 1);
  assert.deepStrictEqual(s.queue, ['bot', 'p', 'q', 'h']);
  CB.startRound(s, 9000, 'tv');
  assert.deepStrictEqual(s.round.ids, ['p', 'bot'], 'côtés inversés au 2e match');
  CB.finishRound(s, { id: s.round.id, sc: [2, 2], win: -1 }, 10000);
  assert.strictEqual(s.round.win, null); assert.deepStrictEqual(s.queue, ['q', 'h', 'bot', 'p'], 'match nul : les deux en fin de file');
  // le robot retiré : il quitte la file ; un joueur qui part aussi
  CB.setSettings(s, { bot: 0 }); assert.deepStrictEqual(s.queue, ['q', 'h', 'p']);
  CB.removePlayer(s, 'q'); assert.deepStrictEqual(CB.nextPair(s), ['h', 'p']);
  CB.newMatch(s); assert.ok(s.players.every(p => !p.pts && !p.gf));
});
console.log(n + ' tests ok');
