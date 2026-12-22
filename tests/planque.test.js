// Tests de « Planque-toi ! » (cache-cache GPS) : node tests/planque.test.js
const C = require('../planque/jeu.js');
const assert = require('assert');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const M = 60000, Z = { lat: 45.7772, lng: 4.8559, r: 300 };
const mk = (n, set) => {
  const s = C.newRoom('ABCDEF', 'p1', 'Un', 0);
  for (let i = 2; i <= n; i++) C.join(s, 'p' + i, 'J' + i, 0);
  C.setZone(s, Z); C.setSettings(s, Object.assign({ hide: 3, dur: 30, ping: 3 }, set)); return s;
};
const go = s => { C.setWish(s, 'p1', 'H'); C.start(s, 1000, rnd); return s; };
const at = m => 1000 + m * M;

// géographie : offset et dist s'accordent, bearing aussi
for (let k = 0; k < 20; k++) { const d = 10 + rnd() * 900, a = rnd() * 6 - 3, p = C.offset(Z, d, a); assert.ok(Math.abs(C.dist(Z, p) - d) < 1); assert.ok(Math.abs(C.bearing(Z, p) - a) < 0.03); }

// salon
{ const s = mk(2); C.join(s, 'p3', 'j2', 0); assert.strictEqual(C.nameOf(s, 'p3'), 'j2 2');
  C.setSettings(s, { preset: 'grand' }); assert.strictEqual(s.zone.r, 800); assert.strictEqual(s.cfg.dur, 60);
  C.setSettings(s, { dur: 7, mode: 'xx' }); assert.strictEqual(s.cfg.dur, 60); assert.strictEqual(s.cfg.mode, 'classique');
  C.setZone(s, { lat: 1, lng: 2, r: 99999 }); assert.strictEqual(s.zone.r, C.RMAX);
  assert.throws(() => C.start(C.newRoom('A', 'a', 'a', 0), 0)); }
{ const s = mk(3); s.zone = null; assert.throws(() => C.start(s, 0), /zone/); C.setSettings(s, { zone: 'sans' }); C.start(s, 0, rnd); assert.strictEqual(C.zoneAt(s.game, 5 * M), null); }

// rôles
for (const [n, h] of [[2, 1], [5, 1], [8, 2], [20, 4]]) { const s = mk(n); C.start(s, 0, rnd); assert.strictEqual(C.of(s, 'H').length, h, n + ' joueurs'); }
{ const s = mk(4); s.players.forEach(p => C.setWish(s, p.id, 'H')); C.start(s, 0, rnd); assert.strictEqual(C.of(s, 'R').length, 1); }
{ const s = mk(4); s.players.forEach(p => C.setWish(s, p.id, 'R')); C.setWish(s, 'p4', 'A'); C.start(s, 0, rnd); assert.strictEqual(C.of(s, 'H').length, 1); assert.strictEqual(C.role(s, 'p4'), 'A'); }

// temps, pause
{ const s = go(mk(3)); assert.strictEqual(C.phase(s, at(2.9)), 'hide'); assert.strictEqual(C.phase(s, at(3.1)), 'hunt');
  C.pause(s, 'p2', at(10)); assert.strictEqual(C.elapsed(s, at(99)), 10 * M); assert.ok(!C.due(s, at(99)));
  assert.throws(() => C.tag(s, 'p1', 'p2', at(12)), /pause/);
  C.resume(s, at(15)); assert.strictEqual(C.elapsed(s, at(20)), 15 * M);
  assert.ok(!C.due(s, at(37.9))); assert.ok(C.tick(s, at(38.5))); assert.strictEqual(s.game.end.win, 'R'); assert.strictEqual(s.game.end.el, 33 * M);
  assert.ok(C.winner(s, 'p2') && !C.winner(s, 'p1')); assert.strictEqual(C.player(s, 'p2').wins, 1); }

// zone : continue, toujours dans la zone de départ, finit petite ; paliers emboîtés et annoncés
for (let k = 0; k < 30; k++) for (const zone of ['continu', 'paliers']) {
  const s = go(mk(3, { zone })), g = s.game; let prev = C.zoneAt(g, 0); assert.strictEqual(prev.r, 300);
  for (let m = 0; m <= 33; m += 0.25) { const z = C.zoneAt(g, m * M); assert.ok(z.r <= prev.r + 1e-9); assert.ok(C.dist(z, prev) + z.r <= prev.r + 2, zone + ' ' + m); prev = z; }
  assert.ok(prev.r <= 46);
  assert.strictEqual(C.zoneAt(g, 3 * M).r, 300);
}
{ const g = go(mk(3, { zone: 'paliers' })).game, b = g.z[1]; assert.strictEqual(C.nextZone(g, b.el - 61000), null); assert.strictEqual(C.nextZone(g, b.el - 30000).left, 30000); }
{ const g = go(mk(3, { zone: 'fixe' })).game; assert.ok(!C.outside(g, 9e5, Object.assign({ acc: 20 }, C.offset(Z, 310, 1)))); assert.ok(C.outside(g, 9e5, Object.assign({ acc: 500 }, C.offset(Z, 330, 1)))); }

// signalements, jokers, radar
{ const s = go(mk(4)), g = s.game, pos = Object.assign({ acc: 5, el: 1 }, C.offset(Z, 100, 2));
  assert.deepStrictEqual(C.pings(g).slice(0, 2), [6 * M, 9 * M]); assert.strictEqual(C.lastPing(g, 5 * M), null); assert.strictEqual(C.lastPing(g, 6 * M), 6 * M);
  assert.strictEqual(C.nextPing(g, 0), 6 * M); assert.strictEqual(C.nextPing(g, 6 * M), 9 * M); assert.strictEqual(C.nextPing(g, 32 * M), null);
  C.useJoker(s, 'p2', 'leurre', at(5)); C.useJoker(s, 'p3', 'brouille', at(7)); assert.throws(() => C.useJoker(s, 'p2', 'brouille', at(5)));
  assert.strictEqual(C.useJoker(s, 'p1', 'leurre', at(5)), false);
  assert.ok(C.jokerPending(g, 'p2', 5.5 * M) && !C.jokerPending(g, 'p2', 6 * M));
  const f = C.pingOf(g, 'p2', 6 * M, pos, rnd), d = C.dist(f, pos); assert.ok(d > 70 && d < 210, 'leurre à ' + d); assert.ok(C.dist(f, Z) <= 301);
  assert.strictEqual(C.dist(C.pingOf(g, 'p2', 9 * M, pos, rnd), pos), 0);
  assert.throws(() => C.useRadar(s, 'p1', at(1)));
  C.useRadar(s, 'p1', at(8)); assert.strictEqual(C.lastPing(g, 8.1 * M), 8 * M); assert.throws(() => C.useRadar(s, 'p1', at(9)));
  assert.strictEqual(C.pingOf(g, 'p3', 8 * M, pos).x, 1); assert.ok(C.pingOf(g, 'p3', 9 * M, pos).lat); }
{ const s = go(mk(3, { ping: 0 })); assert.strictEqual(C.lastPing(s.game, 20 * M), null); assert.strictEqual(C.nextPing(s.game, 5 * M), null); }

// captures
{ const s = go(mk(3)); assert.throws(() => C.tag(s, 'p1', 'p2', at(1))); assert.strictEqual(C.tag(s, 'p2', 'p3', at(4)), false);
  C.tag(s, 'p1', 'p2', at(5)); C.answer(s, 'p2', false, at(5)); assert.strictEqual(C.role(s, 'p2'), 'R'); assert.strictEqual(s.game.tags.length, 0);
  C.tag(s, 'p1', 'p2', at(6)); C.answer(s, 'p2', true, at(6)); assert.strictEqual(C.role(s, 'p2'), 'X'); assert.ok(C.running(s));
  C.caught(s, 'p3', null, 'zone', at(9)); assert.strictEqual(s.game.end.win, 'H'); assert.ok(C.winner(s, 'p1') && !C.winner(s, 'p2'));
  const r = C.results(s); assert.deepStrictEqual(r.runners.map(x => x.id), ['p3', 'p2']); assert.strictEqual(r.runners[1].el, 3 * M); assert.strictEqual(r.hunters[0].n, 1);
  assert.strictEqual(C.caught(s, 'p3', null, 'zone', at(9)), false); }
{ const s = go(mk(4, { mode: 'infection' })); C.caught(s, 'p2', 'p1', 'pris', at(5)); assert.strictEqual(C.role(s, 'p2'), 'H'); C.tag(s, 'p2', 'p3', at(6)); C.answer(s, 'p3', true, at(6));
  assert.ok(C.running(s)); C.tick(s, at(40)); assert.ok(C.winner(s, 'p4') && !C.winner(s, 'p2') && !C.winner(s, 'p1')); assert.strictEqual(C.results(s).hunters.length, 2); }

// départs et arrivées en cours
{ const s = go(mk(3)); C.join(s, 'p9', 'Tard', at(5)); assert.strictEqual(C.role(s, 'p9'), 'H'); C.removePlayer(s, 'p1', at(6)); assert.ok(C.running(s)); assert.notStrictEqual(s.hostId, 'p1');
  C.removePlayer(s, 'p9', at(7)); assert.strictEqual(s.game.end.win, 'R'); }

// tracés
{ const t = Array.from({ length: 1000 }, (_, i) => { const p = C.offset(Z, i, 1); return [i, p.lat, p.lng]; }); const u = C.thin(t, 100); assert.strictEqual(u.length, 100); assert.strictEqual(u[99][0], 999);
  assert.ok(Math.abs(C.length(t) - 999) < 12); assert.ok(C.dist(C.trackAt(u, 500), { lat: t[500][1], lng: t[500][2] }) < 3); assert.strictEqual(C.trackAt([], 3), null); }

// robots : le fuyard reste dans la zone presque tout le temps, le chasseur rejoint sa cible
{ const s = mk(1); C.addBot(s, 'R'); C.setSettings(s, { zone: 'continu' }); C.setWish(s, 'p1', 'H'); C.start(s, 0, rnd); const g = s.game; let b = { lat: Z.lat, lng: Z.lng, el: 0 }, bad = 0, n = 0;
  for (let e = 2000; e < 33 * M; e += 2000) { C.botStep(g, 'R', b, e, null, rnd); n++; if (C.outside(g, e, Object.assign({ acc: 0 }, b))) bad++; } assert.ok(bad / n < 0.03, 'hors zone ' + bad + '/' + n);
  const h = Object.assign({ el: 3 * M }, C.offset(Z, 200, 0)), c = C.offset(Z, 100, 3); for (let e = 3 * M; e < 7 * M; e += 2000) C.botStep(g, 'H', h, e, c, rnd); assert.ok(C.dist(h, c) < 10); }

console.log('planque : ok');
