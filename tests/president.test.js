// Tests du « Président » (jeu de défausse, rôles et échanges) : node tests/president.test.js
const P = require('../president/jeu.js');
const assert = require('assert');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = P.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) P.join(s, 'p' + i, 'Joueur' + i); return s; };
// partie truquée : mains imposées, p0 commence
function rig(n, hands, opts) {
  const s = mk(n); P.setSettings(s, opts || {}); P.start(s, 0, rnd);
  const g = s.game; g.order.forEach((id, i) => { g.hands[id] = P.sortHand(hands[i]); }); g.turn = 'p0';
  return s;
}

// cartes
assert.strictEqual(P.deck().length, 52);
assert.ok(P.str(2) > P.str(14) && P.str(14) > P.str(3));
assert.ok(P.str(2, true) < P.str(3, true));
assert.deepStrictEqual(P.sortHand(['C2', 'H3', 'P14', 'K10']), ['H3', 'K10', 'P14', 'C2']);
assert.strictEqual(P.comboName(['C7', 'H7']), 'paire de 7');
assert.strictEqual(P.comboName(['C12', 'H12', 'P12']), 'brelan de dames');
assert.deepStrictEqual([0, 1, 2, 3].map(i => P.roleOf(i, 4)), ['pres', 'vp', 'vt', 'trou']);
assert.deepStrictEqual([0, 1, 2].map(i => P.roleOf(i, 3)), ['pres', 'neutre', 'trou']);
assert.deepStrictEqual([0, 1, 2, 3, 4].map(i => P.roleOf(i, 5)), ['pres', 'vp', 'neutre', 'vt', 'trou']);

// salon
assert.throws(() => P.start(mk(2), 0, rnd), /au moins 3/);
assert.throws(() => P.join(mk(8), 'x', 'Zoé'), /complète/);
{ const s = mk(2); P.addBot(s); P.addBot(s); assert.deepStrictEqual(s.players.map(p => p.name), ['Alice', 'Joueur1', 'Gaston', 'Lulu']); }
{ const s = mk(3); P.setSettings(s, { donnes: 5, ourien: 0, rev: 1, out: 1, carre: 0, suites: 1 }); assert.deepStrictEqual(s.settings, { donnes: 5, ourien: 0, carre: 0, rev: 1, out: 1, suites: 1 }); P.setSettings(s, { donnes: 7 }); assert.strictEqual(s.settings.donnes, 5); }

// distribution : tout le paquet, la dame de cœur commence
for (let n = 3; n <= 8; n++) {
  const s = mk(n); P.start(s, 0, rnd); const g = s.game;
  const all = g.order.flatMap(id => g.hands[id]);
  assert.strictEqual(all.length, 52); assert.strictEqual(new Set(all).size, 52);
  const sz = g.order.map(id => g.hands[id].length); assert.ok(Math.max(...sz) - Math.min(...sz) <= 1);
  assert.strictEqual(g.phase, 'play'); assert.ok(g.hands[g.turn].includes(P.OPENER));
}

// combinaisons et ordre
{
  const s = rig(3, [['C5', 'H5', 'K9', 'C2'], ['C6', 'H6', 'P4', 'K14'], ['C7', 'P7', 'H8', 'K8']]); const g = s.game;
  assert.throws(() => P.play(s, 'p0', ['C5', 'K9']), /même valeur/);
  assert.throws(() => P.play(s, 'p1', ['P4']), /pas ton tour/);
  assert.throws(() => P.pass(s, 'p0'), /ouvres/);
  P.play(s, 'p0', ['C5', 'H5'], 1);
  assert.throws(() => P.play(s, 'p1', ['K14']), /paire/);
  P.play(s, 'p1', ['C6', 'H6'], 2);
  assert.strictEqual(g.turn, 'p2');
  P.pass(s, 'p2', 3); assert.strictEqual(g.turn, 'p0');
  P.pass(s, 'p0', 4); // tout le monde a passé : p1 reprend la main
  assert.strictEqual(g.pile.length, 0); assert.strictEqual(g.turn, 'p1'); assert.strictEqual(g.last.why, 'pass'); assert.strictEqual(g.last.by, 'p1');
  // le 2 ferme le pli tout de suite
  P.play(s, 'p1', ['P4'], 5); P.play(s, 'p2', ['H8'], 6);
  P.play(s, 'p0', ['K9'], 7); assert.strictEqual(g.turn, 'p1'); // 9 > 8 : permis
}
{
  const s = rig(3, [['K9', 'C2', 'H3'], ['C6', 'K14', 'P4'], ['H8', 'K8', 'C10']]); const g = s.game;
  P.play(s, 'p0', ['K9'], 1); P.play(s, 'p1', ['K14'], 2);
  assert.throws(() => P.play(s, 'p2', ['C10']), /plus fort/);
  P.pass(s, 'p2', 3); P.play(s, 'p0', ['C2'], 4);
  assert.strictEqual(g.pile.length, 0); assert.strictEqual(g.last.why, 'top'); assert.strictEqual(g.turn, 'p0');
}
// « ou rien » : même valeur → la suivante doit suivre ou passer ; 4 cartes de même valeur ferment le pli
{
  const s = rig(4, [['C7', 'K10', 'C3'], ['H7', 'C9', 'C4'], ['P7', 'H9', 'C5'], ['K7', 'P9', 'C6']]); const g = s.game;
  P.play(s, 'p0', ['C7'], 1); P.play(s, 'p1', ['H7'], 2);
  assert.strictEqual(g.forced, 7);
  assert.throws(() => P.play(s, 'p2', ['H9']), /7 ou rien/);
  P.play(s, 'p2', ['P7'], 3); P.play(s, 'p3', ['K7'], 4);
  assert.strictEqual(g.last.why, 'carre'); assert.strictEqual(g.turn, 'p3');
}
{ // sans « ou rien », il faut strictement plus fort
  const s = rig(3, [['C7', 'C3'], ['H7', 'C9'], ['P8', 'C5']], { ourien: 0 });
  P.play(s, 'p0', ['C7'], 1); assert.throws(() => P.play(s, 'p1', ['H7']), /plus fort/);
}
// passer : on peut rejouer plus tard dans le pli (par défaut), ou on est éliminé du pli (option)
{
  const s = rig(3, [['C5', 'C3', 'H3'], ['C6', 'C14', 'P14'], ['C9', 'K4', 'H4']]); const g = s.game;
  P.play(s, 'p0', ['C5'], 1); P.pass(s, 'p1', 2); P.play(s, 'p2', ['C9'], 3);
  assert.strictEqual(g.turn, 'p0'); P.pass(s, 'p0', 4); assert.strictEqual(g.turn, 'p1'); P.play(s, 'p1', ['C14'], 5);
}
{
  const s = rig(3, [['C5', 'C3', 'H3'], ['C6', 'C14', 'P14'], ['C9', 'K4', 'H4']], { out: 1 }); const g = s.game;
  P.play(s, 'p0', ['C5'], 1); P.pass(s, 'p1', 2); P.play(s, 'p2', ['C9'], 3);
  P.pass(s, 'p0', 4); // p1 a déjà passé : pli fermé pour p2
  assert.strictEqual(g.pile.length, 0); assert.strictEqual(g.turn, 'p2');
}
// révolution (option) : un carré inverse l'ordre
{
  const s = rig(3, [['C9', 'H9', 'P9', 'K9', 'C3'], ['C14', 'C4'], ['K5', 'H6']], { rev: 1, carre: 0 }); const g = s.game;
  P.play(s, 'p0', ['C9', 'H9', 'P9', 'K9'], 1);
  assert.ok(g.revd); P.pass(s, 'p1', 2); P.pass(s, 'p2', 3);
  assert.strictEqual(g.turn, 'p0'); P.play(s, 'p0', ['C3'], 4); // le 3 est maintenant la plus forte : pli fermé, p0 a fini
}
// suites (option) : 3 cartes ou plus qui se suivent, même couleur, sans le 2 ; on y répond par une suite de même longueur plus haute
assert.ok(P.isSuite(['H5', 'H6', 'H7'])); assert.ok(!P.isSuite(['H5', 'H6'])); assert.ok(!P.isSuite(['H5', 'C6', 'H7'])); assert.ok(!P.isSuite(['H5', 'H7', 'H8'])); assert.ok(!P.isSuite(['H13', 'H14', 'H2']));
assert.strictEqual(P.comboName(['H7', 'H5', 'H6']), 'la suite 5♥ 6♥ 7♥');
{
  const hands = [['H5', 'H6', 'H7', 'C3'], ['P8', 'P9', 'P10', 'K4', 'K5', 'K6'], ['C9', 'C10', 'C11', 'C12', 'H3']];
  const off = rig(3, hands);
  assert.throws(() => P.play(off, 'p0', ['H5', 'H6', 'H7']), /même valeur/); // option désactivée
  const s = rig(3, hands, { suites: 1 }); const g = s.game;
  assert.throws(() => P.play(s, 'p0', ['H5', 'H6']), /suite d’au moins 3/);
  P.play(s, 'p0', ['H6', 'H5', 'H7'], 1);
  assert.throws(() => P.play(s, 'p1', ['K4', 'K5', 'K6']), /plus haute/);
  assert.throws(() => P.play(s, 'p1', ['K4']), /suite de 3 cartes/);
  assert.strictEqual(g.forced, null);
  P.play(s, 'p1', ['P8', 'P9', 'P10'], 2); // autre couleur, plus haute : permis
  assert.throws(() => P.play(s, 'p2', ['C9', 'C10', 'C11', 'C12']), /suite de 3 cartes/);
  P.play(s, 'p2', ['C10', 'C11', 'C12'], 3);
  P.pass(s, 'p0', 4); P.pass(s, 'p1', 5);
  assert.strictEqual(g.turn, 'p2'); assert.strictEqual(g.pile.length, 0);
  P.play(s, 'p2', ['H3'], 6);
  assert.deepStrictEqual(P.suitesIn(['H5', 'H6', 'H7', 'H8', 'C2', 'C3', 'C4'], 3), [['H5', 'H6', 'H7'], ['H6', 'H7', 'H8']]);
  assert.deepStrictEqual(P.suitesIn(['H5', 'H6', 'H7', 'H8', 'C2', 'C3', 'C4'], 0), [['H5', 'H6', 'H7', 'H8']]);
}
// fin de donne, rôles, points et échange à la donne suivante
{
  const s = rig(4, [['C3'], ['C4', 'H4'], ['C5', 'H5', 'P5'], ['C6', 'H6', 'P6', 'K6']]); const g = s.game;
  P.play(s, 'p0', ['C3'], 1); // p0 a fini, premier
  assert.deepStrictEqual(g.fin, ['p0']); assert.strictEqual(g.turn, 'p1');
  P.play(s, 'p1', ['C4'], 2); P.play(s, 'p2', ['C5'], 3); P.play(s, 'p3', ['C6'], 4);
  P.pass(s, 'p1', 5); P.pass(s, 'p2', 6); // p3 reprend
  P.play(s, 'p3', ['H6', 'P6', 'K6'], 7); P.pass(s, 'p1', 8); P.pass(s, 'p2', 9);
  assert.deepStrictEqual(g.fin, ['p0', 'p3']);
  P.play(s, 'p1', ['H4'], 10); // p1 a fini : il ne reste que p2, Trou du cul
  assert.strictEqual(g.phase, 'score');
  assert.deepStrictEqual(g.res.fin, ['p0', 'p3', 'p1', 'p2']);
  assert.deepStrictEqual(g.res.pts, { p0: 3, p3: 2, p1: 1, p2: 0 });
  P.next(s, 20, rnd);
  assert.strictEqual(g.phase, 'swap');
  assert.deepStrictEqual(g.roles, { p0: 'pres', p3: 'vp', p1: 'vt', p2: 'trou' });
  const w = P.swapOf(g, 'p0'); assert.strictEqual(w.lo, 'p2'); assert.strictEqual(w.best.length, 2);
  // les meilleures cartes du Trou du cul sont passées d'office
  w.best.forEach(c => assert.ok(g.hands.p0.includes(c) && !g.hands.p2.includes(c)));
  assert.ok(g.hands.p2.every(c => P.str(P.rank(c)) <= Math.min(...w.best.map(x => P.str(P.rank(x))))));
  assert.throws(() => P.give(s, 'p2', g.hands.p2.slice(0, 2)), /pas de cartes/);
  assert.throws(() => P.give(s, 'p0', g.hands.p0.slice(0, 1)), /2 cartes/);
  const back = g.hands.p0.slice(0, 2), back2 = g.hands.p3.slice(0, 1);
  P.give(s, 'p0', back); P.ungive(s, 'p0'); assert.strictEqual(w.back, null);
  P.give(s, 'p0', back); assert.strictEqual(g.phase, 'swap');
  P.give(s, 'p3', back2);
  assert.strictEqual(g.phase, 'play'); assert.strictEqual(g.turn, 'p2');
  back.forEach(c => assert.ok(g.hands.p2.includes(c))); back2.forEach(c => assert.ok(g.hands.p1.includes(c)));
  assert.deepStrictEqual(g.recv.p2, back);
  assert.strictEqual(g.order.reduce((a, id) => a + g.hands[id].length, 0), 52);
}
// fin de partie après le nombre de donnes choisi
{
  const s = rig(3, [['C3'], ['C4'], ['C5', 'H5']], { donnes: 5 }); s.game.n = 4;
  P.play(s, 'p0', ['C3'], 1); P.play(s, 'p1', ['C4'], 2);
  assert.strictEqual(s.game.phase, 'end'); assert.deepStrictEqual(P.winners(s).map(p => p.id), ['p0']);
}

// robots : des parties complètes sans blocage, avec toutes les options
function full(n, bots, opts, rounds) {
  const s = P.newRoom('ROBO', 'h', 'Hôte', 0); s.players = [];
  for (let i = 0; i < n; i++) P.addBot(s);
  s.hostId = s.players[0].id; P.setSettings(s, opts);
  P.start(s, 0, rnd);
  let t = 0, guard = 0;
  while (s.game.phase !== 'end') {
    t += 5000;
    if (s.game.phase === 'score') { P.next(s, t, rnd); continue; }
    assert.strictEqual(s.game.phase, 'play', 'les robots échangent tout seuls');
    assert.ok(P.tick(s, t), 'un robot doit jouer');
    const tot = s.game.order.reduce((a, id) => a + s.game.hands[id].length, 0) + s.game.pile.reduce((a, x) => a + x.c.length, 0);
    assert.ok(tot <= 52);
    assert.ok(++guard < 20000, 'partie infinie');
  }
  return s;
}
for (const opts of [{ donnes: 5 }, { donnes: 5, ourien: 0, carre: 0 }, { donnes: 5, rev: 1, out: 1 }, { donnes: 5, rev: 1, carre: 0 }, { donnes: 5, suites: 1 }, { donnes: 5, suites: 1, rev: 1, out: 1 }])
  for (let n = 3; n <= 8; n++) {
    const s = full(n, n, opts);
    assert.strictEqual(s.game.hist.length, 5);
    const sum = s.players.reduce((a, p) => a + p.score, 0);
    assert.strictEqual(sum, 5 * n * (n - 1) / 2);
  }

// un robot contre trois joueurs qui jouent au hasard (un coup permis au hasard, ou passer une fois sur trois)
{
  let botPts = 0, others = 0, hands = 0;
  for (let k = 0; k < 60; k++) {
    const s = mk(4); P.setSettings(s, { donnes: 0 }); s.players[0].bot = true; P.start(s, 0, rnd);
    let t = 0;
    for (let d = 0; d < 3; d++) {
      const g = s.game;
      while (g.phase === 'swap') { for (const w of g.swaps) if (!w.back) P.give(s, w.hi, g.hands[w.hi].slice(0, w.n)); }
      while (g.phase === 'play') {
        t += 5000;
        if (P.isBot(s, g.turn)) { P.tick(s, t); continue; }
        const id = g.turn, gs = P.groups(g.hands[id], g.revd), tp = P.top(g);
        const ms = gs.map(x => x.c.slice(0, tp ? tp.c.length : x.c.length)).filter(c => P.canPlay(g, id, c));
        const m = tp && rnd() < 0.33 ? null : ms[Math.floor(rnd() * ms.length)];
        if (m) P.play(s, id, m, t); else P.pass(s, id, t);
      }
      botPts += g.res.pts.p0; others += (g.res.pts.p1 + g.res.pts.p2 + g.res.pts.p3) / 3; hands++;
      P.next(s, t, rnd);
    }
  }
  console.log('robot : ' + (botPts / hands).toFixed(2) + ' pt/donne, joueurs au hasard : ' + (others / hands).toFixed(2));
  assert.ok(botPts > others, 'le robot doit faire mieux que des joueurs au hasard');
}
console.log('Président : tous les tests passent.');
