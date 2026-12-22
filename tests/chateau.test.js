// Tests de « Meurtre au Château de Brume-Verre » : node tests/chateau.test.js
require('../chateau/histoire.js');
require('../chateau/jeu.js');
const C = globalThis.Chateau, H = globalThis.CHATEAU, assert = require('assert');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = (n, st) => { const s = C.newRoom('ABCD', 'hote', 'Hôte', 0); for (let i = 0; i < n; i++) C.join(s, 'd' + i, 'J' + i, i % 2 ? 'f' : 'm', 0, rnd); if (st) C.setSettings(s, st); return s; };
const go = (s, t, from) => C.next(s, t, from, rnd);

// personnages : tout est rempli, sans doublon
for (const k of ['n', 's', 'o']) assert.strictEqual(new Set(H.PERSOS.map(p => p[k])).size, H.PERSOS.length, k);
H.PERSOS.forEach(p => { assert.ok(/^[fm]$/.test(p.g) && p.t && p.cos && p.p, p.n); ['a', 'm', 'b'].forEach(k => assert.ok(p[k] === 0 || p[k] === 1)); assert.ok(!/\.$/.test(p.s)); });

// salon : préférence respectée, doublons refusés, changement de personnage, reprise de place, animateur
{
  const s = mk(8);
  s.players.forEach((p, i) => assert.strictEqual(H.PERSOS[p.c].g, i % 2 ? 'f' : 'm'));
  assert.ok(C.isMJ(s, 'hote'));
  assert.throws(() => C.join(s, 'z', 'j1', '', 0, rnd), /déjà pris/);
  assert.throws(() => C.setPerso(s, s.players[0].id, s.players[1].c), /pris/);
  const f = C.freePersos(s)[0]; C.setPerso(s, s.players[0].id, f); assert.strictEqual(s.players[0].c, f);
  const id = s.players[3].id; C.reclaim(s, 'neuf', id); assert.strictEqual(C.byDev(s, 'neuf').id, id); assert.ok(!C.byDev(s, 'd3'));
  C.takeHost(s, 'd2'); assert.strictEqual(s.hostName, 'J2'); assert.ok(!C.isMJ(s, 'd2'));
  assert.throws(() => C.start(mk(5), 0, rnd), /au moins 6/);
  assert.throws(() => C.join(mk(26), 'x', 'Trop', '', 0, rnd), /complet/);
}

// distribution, sur de nombreuses parties
for (let k = 0; k < 400; k++) {
  const n = 6 + k % 21, s = mk(n); C.start(s, 0, rnd); const g = s.game, W = C.wolves(s);
  assert.strictEqual(W.length, C.nbWolves(s, n)); if (n === 20) assert.strictEqual(W.length, 3);
  assert.ok(W.includes(g.poison));
  assert.strictEqual(new Set(Object.values(g.roles).map(r => r.code)).size, n);
  let drinks = 0;
  for (const p of s.players) {
    const r = g.roles[p.id];
    assert.ok(r.obj && r.obj.x !== p.id && g.roles[r.obj.x], 'objectif');
    if (r.w) { assert.notStrictEqual(r.cov, r.bois); assert.ok(!r.tem); continue; }
    if (r.tem.k === 'vu') { assert.ok(!g.roles[r.tem.x].w && r.tem.x !== p.id); assert.strictEqual(g.roles[r.tem.x].lieu, r.lieu); }
    if (r.tem.k === 'boit') { assert.strictEqual(g.roles[r.tem.x].bois, r.tem.b); if (r.tem.x === g.poison) drinks++; }
    if (r.obj.k === 'chantage') { const c = C.secretChoices(s, p.id); assert.strictEqual(new Set(c).size, 4); assert.ok(c.includes(C.player(s, r.obj.x).c)); assert.deepStrictEqual(c, C.secretChoices(s, p.id)); }
  }
  assert.ok(drinks >= 1);
}

// une soirée jouée entièrement au hasard : indices toujours vrais, quotas respectés, fin garantie
for (let k = 0; k < 400; k++) {
  const s = mk(6 + k % 21, { acts: 3 + k % 3 }); C.start(s, 0, rnd); const g = s.game; let t = 0, guard = 0;
  while (g.phase !== 'epilogue') {
    assert.ok(guard++ < 60); t += 600000;
    const A = C.alive(s), w = A.find(x => C.isWolf(g, x));
    if (g.phase === 'soiree') {
      const q = C.bitesLeft(s); assert.ok(q >= 1 && q <= 2); let v;
      while (C.bitesLeft(s) && (v = A.find(x => !C.isWolf(g, x) && !g.dead[x] && !g.pend.some(p => p.v === x)))) C.bite(s, w, v, rnd() < .5 ? 'clin' : 'billet', t, rnd);
      if (!C.bitesLeft(s)) assert.throws(() => C.bite(s, w, A.find(x => !C.isWolf(g, x)), 'clin', t, rnd));
      if (rnd() < .2) C.removePlayer(s, C.alive(s)[0], t, rnd);
      if (g.phase !== 'soiree') continue;
    }
    if (g.phase === 'vote') { for (const id of A) { if (g.phase !== 'vote') break; const c = A.filter(x => x !== id); C.vote(s, id, rnd() < .1 ? '-' : c[Math.floor(rnd() * c.length)], t); } continue; }
    if (g.phase === 'final') Object.keys(g.roles).forEach((id, i, L) => { C.finalVote(s, id, 'acc', L[(i + 1) % L.length]); C.finalVote(s, id, 'rp', L[(i + 2) % L.length]); });
    go(s, t);
    if (g.phase === 'conseil') {
      assert.strictEqual(g.pend.length, 0);
      const L = g.ind.filter(c => c.act === g.act), pp = C.perso(s, g.poison); assert.strictEqual(L.length, 2);
      for (const c of L) {
        const x = C.clue(s, c); assert.ok(x.t && x.x && x.s && !/undefined|\?/.test(x.s), x.s);
        if (c.k === 'aile') assert.strictEqual(c.v, pp.a); if (c.k === 'mains') assert.strictEqual(c.v, pp.m); if (c.k === 'pieds') assert.strictEqual(c.v, pp.b);
        if (c.k === 'bois') assert.strictEqual(c.v, g.roles[g.poison].bois);
        if (c.k === 'liste') assert.ok(c.ids.includes(g.poison));
        if (c.k === 'meute') assert.ok(c.ids.some(x => C.isWolf(g, x)) && c.ids.some(x => !C.isWolf(g, x)));
        if (c.k === 'sauf') assert.ok(c.ids.length && c.ids.every(x => !C.isWolf(g, x)));
      }
    }
  }
  const R = g.res; assert.ok(['invites', 'loups'].includes(R.camp) && R.title.length >= 1);
  for (const id in R.pts) { const d = R.det[id]; assert.strictEqual(!!d.camp, (R.camp === 'loups') === C.isWolf(g, id)); assert.strictEqual(R.pts[id], Object.values(d).reduce((a, b) => a + b, 0)); }
}

// objectifs : vol, chantage, action confirmée
{
  const s = mk(20); C.start(s, 0, rnd); const g = s.game; go(s, 1);
  const of = k => Object.keys(g.roles).find(id => g.roles[id].obj.k === k);
  const v = of('vol'), code = g.roles[g.roles[v].obj.x].code;
  for (let i = 0; i < 5; i++) assert.strictEqual(C.steal(s, v, '000', 1), false);
  assert.throws(() => C.steal(s, v, code, 1), /essais/);
  g.act = 2; assert.strictEqual(C.steal(s, v, code, 1), true); assert.ok(C.goalDone(s, v)); assert.throws(() => C.steal(s, v, code, 1));
  const h = of('chantage'), ok = C.player(s, g.roles[h].obj.x).c;
  assert.strictEqual(C.blackmail(s, h, C.secretChoices(s, h).find(c => c !== ok), 1), false); assert.throws(() => C.blackmail(s, h, ok, 1), /tentative/);
  g.act = 3; assert.strictEqual(C.blackmail(s, h, ok, 1), true);
  const c = of('scene'), x = g.roles[c].obj.x;
  C.claim(s, c); assert.throws(() => C.claim(s, c)); C.answer(s, x, c, false); assert.ok(!C.goalDone(s, c)); C.claim(s, c); C.answer(s, x, c, true); assert.ok(C.goalDone(s, c));
}

// billet : délai, puis mort ; double appui de l'animateur sans effet ; retardataire innocent ; fin par la meute éliminée
{
  const s = mk(12); C.start(s, 0, rnd); const g = s.game;
  assert.notStrictEqual(go(s, 1, 'fiches0'), false); assert.strictEqual(go(s, 1, 'fiches0'), false); assert.strictEqual(g.phase, 'soiree');
  const w = C.wolves(s)[0], v = C.alive(s).find(x => !C.isWolf(g, x)); C.bite(s, w, v, 'billet', 1000, rnd);
  assert.ok(!g.dead[v] && !C.due(s, 30000) && C.due(s, 200000)); C.deliver(s, 200000); assert.strictEqual(g.dead[v].by, w);
  assert.throws(() => C.bite(s, w, w, 'clin', 1, rnd));
  const p = C.join(s, 'tard', 'Tardif', '', 0, rnd); assert.ok(!C.isWolf(g, p.id) && g.roles[p.id].obj);
  C.wolves(s).forEach(x => C.removePlayer(s, x, 1, rnd));
  assert.strictEqual(g.phase, 'final'); assert.deepStrictEqual(g.outcome, { camp: 'invites', why: 'meute' });
}
console.log('chateau : tous les tests passent');
