// Tests des règles d'Angle Mort : node tests/angle-mort.test.js
const assert = require('assert');
const AM = require('../angle-mort/jeu.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const steps = (s, k, inp) => { for (let i = 0; i < k && !s.over; i++) s.step(typeof inp === 'function' ? inp(i) : inp || {}); };
// une partie à deux sur une carte, A et B placés à la main
function duel(map, ax, ay, bx, by) {
  const s = new AM.Sim({ seed: 4, map: map || 'piliers', ids: ['a', 'b'], dur: 600 }); s.start();
  const [A, B] = s.pl; A.x = ax; A.y = ay; B.x = bx; B.y = by; A.shield = B.shield = 0;
  A.a = Math.atan2(by - ay, bx - ax); B.a = A.a + Math.PI;
  return [s, A, B];
}

t('cartes : 32 × 20, sol d’un seul tenant, objets sur le sol, 8 points d’apparition au moins', () => {
  for (const k of AM.MKEYS) {
    const m = AM.map(k);
    assert.strictEqual(m.g.length, 32 * 20);
    assert.strictEqual(m.items.length, AM.MAPS[k].items.length, k + ' : objet dans un mur');
    assert.ok(m.spawns.length >= 8, k);
    const free = []; m.g.forEach((v, i) => { if (!v) free.push(i); });
    const seen = new Set([free[0]]), q = [free[0]];
    while (q.length) { const c = q.pop(), x = c % 32, y = (c - x) / 32; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const i = b * 32 + a; if (!AM.solid(m, a, b) && !seen.has(i)) { seen.add(i); q.push(i); } } }
    assert.strictEqual(seen.size, free.length, k + ' : zones fermées');
    for (let x = 0; x < 32; x++) assert.ok(AM.solid(m, x, 0) && AM.solid(m, x, 19));
  }
});
t('rayons et ligne de vue : les murs arrêtent tout', () => {
  const m = AM.map('piliers');
  // pilier en (3..4, 3..4) : de (1,3.5) vers la droite on tape le mur à x = 150
  assert.ok(Math.abs(AM.cast(m, 75, 175, 0, 1000) - 75) < 0.01);
  assert.strictEqual(AM.cast(m, 75, 75, 0, 200), 200);
  assert.ok(!AM.los(m, 75, 175, 300, 175));
  assert.ok(AM.los(m, 75, 75, 700, 75));
});
t('vision : cône devant soi, petit cercle autour, rien derrière un mur', () => {
  const m = AM.map('piliers');
  assert.ok(AM.sees(m, 100, 75, 0, 0, 400, 75), 'droit devant');
  assert.ok(!AM.sees(m, 400, 75, 0, 0, 100, 75), 'dans le dos');
  assert.ok(AM.sees(m, 400, 75, 0, 0, 350, 75), 'collé dans le dos : on le sent');
  assert.ok(!AM.sees(m, 75, 175, 0, 0, 300, 175), 'derrière le pilier');
  assert.ok(!AM.sees(m, 75, 75, 0, 0, 75 + 600, 75), 'trop loin pour le pistolet');
  assert.ok(AM.sees(m, 75, 75, 0, 3, 75 + 600, 75), 'le fusil de précision voit plus loin');
  const poly = AM.visPoly(m, 400, 75, 0, 0);
  assert.ok(poly.length > 40 && poly.every(Number.isFinite));
});
t('déplacement : on glisse le long des murs sans les traverser', () => {
  const m = AM.map('piliers');
  let [x, y] = [100, 175];
  for (let k = 0; k < 120; k++) [x, y] = AM.slide(m, x, y, 4, 0.5, AM.PR);
  assert.ok(x <= 150 - AM.PR + 0.01, 'arrêté par le pilier : ' + x);
  [x, y] = [175, 100];
  for (let k = 0; k < 60; k++) [x, y] = AM.slide(m, x, y, 0, 6, AM.PR);
  assert.ok(y <= 150 - AM.PR + 0.01);
  [x, y] = AM.slide(m, 60, 60, -200, -200, AM.PR);
  assert.ok(x >= 50 + AM.PR - 0.01 && y >= 50 + AM.PR - 0.01, 'reste dans la carte');
});
t('pistolet : 5 balles pour éliminer, frag au tireur, retour 3 s plus tard protégé', () => {
  const [s, A, B] = duel('piliers', 300, 325, 650, 325);
  let shots = 0;
  steps(s, 60 * 5, () => { const f = !B.dead && A.cd <= 0; if (f) shots++; return { a: { a: A.a, f: !B.dead } }; });
  assert.strictEqual(A.frags, 1); assert.strictEqual(B.deaths, 1);
  assert.strictEqual(Math.ceil(AM.HP / AM.WEAPONS[0].dmg), 5);
  const k = s.ev.find(e => e.k === 'kill'); assert.deepStrictEqual([k.a, k.v, k.w], [0, 1, 0]);
  assert.ok(!B.dead, 'revenu');
  assert.ok(Math.hypot(A.x - B.x, A.y - B.y) > 200, 'réapparu loin');
});
t('protection au retour : les balles ne font rien, mais tirer l’enlève', () => {
  const [s, A, B] = duel('piliers', 300, 325, 650, 325);
  B.shield = 600;
  steps(s, 60, { a: { a: A.a, f: true } });
  assert.strictEqual(B.hp, AM.HP);
  steps(s, 1, { b: { a: B.a, f: true } });
  assert.strictEqual(B.shield, 0);
});
t('le mur arrête les balles', () => {
  const [s, A, B] = duel('piliers', 75, 175, 300, 175); // pilier entre les deux
  steps(s, 120, { a: { a: 0, f: true } });
  assert.strictEqual(B.hp, AM.HP);
});
t('fusil à pompe : terrible de près, rien de loin', () => {
  let [s, A, B] = duel('piliers', 300, 325, 380, 325);
  A.w = 2; A.ammo = 8;
  s.step({ a: { a: A.a, f: true } }); steps(s, 10);
  assert.ok(B.hp <= AM.HP - 5 * 14, 'de près : ' + B.hp);
  [s, A, B] = duel('piliers', 300, 325, 700, 325); A.w = 2; A.ammo = 8;
  s.step({ a: { a: A.a, f: true } }); steps(s, 40);
  assert.strictEqual(B.hp, AM.HP);
  assert.strictEqual(A.ammo, 7);
});
t('munitions épuisées : retour au pistolet', () => {
  const [s, A] = duel('piliers', 300, 325, 1200, 75);
  A.w = 3; A.ammo = 1;
  s.step({ a: { a: Math.PI, f: true } });
  assert.strictEqual(A.w, 0); assert.ok(s.ev.some(e => e.k === 'empty'));
});
t('bazooka : explosion qui touche autour, et le tireur aussi (moitié) ; −1 si on s’élimine', () => {
  let [s, A, B] = duel('piliers', 300, 325, 560, 325);
  A.w = 4; A.ammo = 4;
  s.step({ a: { a: A.a, f: true } }); steps(s, 60);
  assert.ok(B.dead || B.hp < 30, 'touché de plein fouet');
  assert.ok(s.ev.some(e => e.k === 'boom'));
  [s, A, B] = duel('piliers', 100, 175, 1400, 900); // A tire dans le pilier tout proche
  A.w = 4; A.ammo = 4; A.hp = 40;
  s.step({ a: { a: 0, f: true } }); steps(s, 30);
  assert.ok(A.dead); assert.strictEqual(A.frags, -1);
  assert.deepStrictEqual(s.ev.filter(e => e.k === 'kill').map(e => [e.a, e.v]), [[0, 0]]);
});
t('objets : arme ramassée avec ses munitions, soin, puis réapparition', () => {
  const s = new AM.Sim({ seed: 1, map: 'piliers', ids: ['a'], dur: 600 }); s.start();
  const A = s.pl[0], it = s.items.find(i => i.t === 3);
  A.x = it.x; A.y = it.y; s.step({});
  assert.strictEqual(A.w, 3); assert.strictEqual(A.ammo, AM.WEAPONS[3].ammo);
  assert.ok(s.itemState()[it.i] === '0');
  const h = s.items.find(i => i.t === AM.SOIN);
  A.x = h.x; A.y = h.y; s.step({});
  assert.ok(h.back <= s.t, 'pas de soin si on est en pleine forme');
  A.hp = 30; s.step({});
  assert.strictEqual(A.hp, 80);
  steps(s, AM.WEAPON_BACK * 60 + 2);
  assert.ok(s.itemState()[it.i] === '1');
});
t('fin de partie : à l’objectif de frags, ou au bout du temps ; classement frags puis morts', () => {
  const [s, A, B] = duel('piliers', 300, 325, 650, 325);
  s.goal = 2;
  steps(s, 60 * 30, () => { B.shield = 0; if (!B.dead) { B.x = 650; B.y = 325; } return { a: { a: Math.atan2(B.y - A.y, B.x - A.x), f: true } }; });
  assert.ok(s.over); assert.strictEqual(A.frags, 2); assert.deepStrictEqual(s.rank(), [0, 1]);
  const s2 = new AM.Sim({ seed: 2, map: 'bureaux', ids: ['a', 'b'], dur: 2 }); s2.start();
  steps(s2, 200); assert.ok(s2.over && s2.t === 120);
});
t('robots : une partie entière sans accroc, avec des éliminations', () => {
  for (const k of AM.MKEYS) {
    const ids = ['r1', 'r2', 'r3', 'r4', 'r5'], bots = {}; ids.forEach(i => { bots[i] = 1; });
    const s = new AM.Sim({ seed: 9, map: k, ids, bots, dur: 90 }); s.start();
    steps(s, 90 * 60 + 5);
    assert.ok(s.over, k);
    const kills = s.pl.reduce((a, p) => a + p.deaths, 0);
    assert.ok(kills >= 4, k + ' : ' + kills + ' éliminations');
    s.heads().forEach(h => h.forEach(v => assert.ok(Number.isFinite(v), k)));
    s.pl.forEach(p => assert.ok(!AM.wallAt(s.m, p.x, p.y), k + ' : robot dans un mur'));
  }
});
t('arrivée et départ en pleine partie', () => {
  const s = new AM.Sim({ seed: 3, map: 'entrepot', ids: ['a', 'b'], dur: 600 }); s.start();
  steps(s, 30);
  const c = s.add('c'); assert.ok(!c.dead && c.i === 2 && c.shield > 0);
  s.remove('b'); assert.ok(s.pl[1].gone);
  steps(s, 30); assert.ok(s.heads()[1][6] & AM.F.gone);
  s.add('b'); assert.ok(!s.pl[1].gone && !s.pl[1].dead && s.pl.length === 3);
});
t('salle : couleurs, réglages, robots, victoire', () => {
  const s = AM.newRoom('ABCD', 'a', 'Ana', 0);
  assert.throws(() => AM.startRound(s, 0, 'a'), /robot/);
  AM.join(s, 'b', 'Bob'); AM.join(s, 'c', 'ana');
  assert.deepStrictEqual(s.players.map(p => p.name), ['Ana', 'Bob', 'ana 2']);
  AM.setColor(s, 'c', 0); assert.deepStrictEqual(s.players.map(p => p.col), [2, 1, 0]);
  AM.setSettings(s, { map: 'ruelles', time: '3', frags: '10', bots: '9' });
  assert.deepStrictEqual(s.settings, { map: 'ruelles', time: 3, frags: 10, bots: 7 });
  AM.startRound(s, 1000, 'tv-1');
  const r = s.round;
  assert.strictEqual(r.bots.length, 5, '8 participants au plus');
  assert.ok(r.bots.every(b => ![0, 1, 2].includes(b.col)));
  assert.strictEqual(AM.nameOf(s, 'bot1'), 'Robot Boulon');
  assert.strictEqual(r.map, 'ruelles'); assert.strictEqual(r.auth, 'tv-1');
  assert.throws(() => AM.startRound(s, 1000, 'a'));
  assert.ok(!AM.finishRound(s, { id: 'autre' }, 2000));
  assert.ok(AM.finishRound(s, { id: r.id, ids: ['a', 'b', 'c', 'bot1'], rank: [1, 3, 0, 2], frags: [3, 9, 1, 4], deaths: [5, 2, 6, 3] }, 2000));
  assert.deepStrictEqual(r.rank, ['b', 'bot1', 'a', 'c']);
  assert.strictEqual(AM.player(s, 'b').wins, 1);
  AM.setSettings(s, { map: 'hasard' });
  AM.startRound(s, 3000, 'a'); assert.notStrictEqual(s.round.map, 'ruelles', 'au hasard : pas deux fois la même');
  assert.ok(AM.cancelRound(s, 9000, s.round.id) && s.round.cancelled);
  AM.toLobby(s); assert.strictEqual(s.round, null);
});
console.log(n + ' tests OK');
