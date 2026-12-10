// Tests des règles de Pétarade ! : node tests/petarade.test.js
const assert = require('assert');
const PT = require('../petarade/jeu.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const steps = (s, k, inp) => { for (let i = 0; i < k && !s.over; i++) s.step(typeof inp === 'function' ? inp(i) : inp || {}); };
// une arène vide (que des bornes fixes), joueurs posés à la main
function bare(ids, o) {
  const s = new PT.Sim(Object.assign({ seed: 3, ids: ids || ['a', 'b'], dur: 600 }, o || {})); s.start();
  for (let c = 0; c < s.g.length; c++) if (s.g[c] === 2) { s.g[c] = 0; s.hid[c] = 0; }
  return s;
}
const at = (s, p, x, y) => { p.x = x + 0.5; p.y = y + 0.5; };
const cell = (s, x, y) => y * s.W + x;

t('arène : taille selon le nombre, bornes une case sur deux, départs dégagés, cagettes et surprises', () => {
  for (const nb of [2, 4, 5, 8]) {
    const A = PT.arena({ n: nb, seed: 11 }), [W, H] = PT.size(nb);
    assert.strictEqual(A.W, W); assert.strictEqual(A.g.length, W * H);
    assert.strictEqual(A.sp.length, nb);
    for (let x = 0; x < W; x++) assert.ok(A.g[x] === 1 && A.g[(H - 1) * W + x] === 1, 'bord');
    assert.strictEqual(A.g[2 * W + 2], 1, 'borne fixe en (2,2)');
    A.sp.forEach(([x, y]) => {
      assert.strictEqual(A.g[y * W + x], 0, 'départ libre');
      // au moins deux voisins libres pour pouvoir s'abriter du premier pétard
      const free = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => A.g[(y + dy) * W + x + dx] === 0).length;
      assert.ok(free >= 2, 'départ ' + x + ',' + y);
    });
    const crates = A.g.filter(v => v === 2).length, hid = A.hid.filter(v => v).length;
    assert.ok(crates > W * H * 0.25, 'assez de cagettes'); assert.ok(hid > 3 && hid < crates, 'des surprises');
  }
  assert.deepStrictEqual(Array.from(PT.arena({ n: 3, seed: 5 }).g), Array.from(PT.arena({ n: 3, seed: 5 }).g), 'même graine, même arène');
});
t('spirale du resserrement : toutes les cases hors bornes, une seule fois, en commençant par le bord', () => {
  const [W, H] = PT.size(8), sp = PT.spiral(W, H);
  const want = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (!PT.pillar(W, H, x, y)) want.push(y * W + x);
  assert.strictEqual(new Set(sp).size, sp.length); assert.deepStrictEqual(sp.slice().sort((a, b) => a - b), want);
  assert.strictEqual(sp[0], W + 1);
});
t('déplacement : on suit les allées, on se recentre, on se glisse dans un passage, les bornes arrêtent', () => {
  const s = bare(['a']), blk = (x, y) => s.solid(x, y);
  // contre la borne (2,2) en descendant depuis (2,1) : impossible
  let [x, y] = PT.move(2.5, 1.5, 3, 0.2, blk); assert.strictEqual(y, 1.5);
  // vers la droite sur la ligne 1 : libre
  [x, y] = PT.move(1.5, 1.5, 2, 0.2, blk); assert.ok(Math.abs(x - 1.7) < 1e-9 && y === 1.5);
  // un peu décalé en hauteur, en allant à droite : on se recentre d'abord
  [x, y] = PT.move(1.5, 1.6, 2, 0.05, blk); assert.ok(Math.abs(y - 1.55) < 1e-9 && x === 1.5);
  // presque en face du passage de la colonne 3 en descendant depuis (2.8, 1.5) : on glisse vers x = 3.5
  [x, y] = PT.move(2.8, 1.5, 3, 0.1, blk); assert.ok(x > 2.8 && y === 1.5, 'glisse vers le passage');
  // le mur du bord
  [x, y] = PT.move(1.5, 1.5, 4, 0.4, blk); assert.strictEqual(x, 1.5);
  // à vitesse constante, on parcourt la ligne en (W-3)/v pas
  const p = s.pl[0]; at(s, p, 1, 1);
  steps(s, 400, { a: { d: 2 } }); assert.ok(Math.abs(p.x - (s.W - 1.5)) < 1e-6 && p.y === 1.5);
});
t('pétard : croix de portée 2, s’arrête aux bornes, casse une cagette (qui révèle sa surprise), éliminé dedans', () => {
  const s = bare(['a', 'b']), [A, B] = s.pl;
  at(s, A, 1, 1); at(s, B, 5, 1);
  s.g[cell(s, 4, 1)] = 2; s.hid[cell(s, 4, 1)] = 1; // cagette avec une flamme dedans
  s.step({ a: { b: 1 } });
  assert.strictEqual(s.bo.length, 1); assert.strictEqual(s.bo[0].c, cell(s, 1, 1)); assert.strictEqual(A.act, 1);
  s.step({ a: { b: 2 } }); assert.strictEqual(s.bo.length, 1, 'un seul pétard au départ');
  steps(s, PT.FUSE - 2, {});
  assert.strictEqual(s.bo.length, 0, 'éclaté');
  const fl = s.flames().sort((a, b) => a - b);
  assert.deepStrictEqual(fl, [cell(s, 1, 1), cell(s, 2, 1), cell(s, 3, 1), cell(s, 1, 2), cell(s, 1, 3)].sort((a, b) => a - b));
  assert.ok(!A.alive, 'A était dessus'); assert.ok(B.alive);
  assert.strictEqual(s.g[cell(s, 4, 1)], 2, 'la cagette à 3 cases est hors de portée');
});
t('cagette touchée : elle brûle puis laisse sa surprise, qu’on ramasse', () => {
  const s = bare(['a', 'b']), [A, B] = s.pl;
  at(s, A, 1, 1); at(s, B, 9, 9);
  s.g[cell(s, 3, 1)] = 2; s.hid[cell(s, 3, 1)] = 2;
  s.step({ a: { b: 1, d: 3 } });
  steps(s, 30, { a: { d: 3 } }); // A descend en (1,3)… dans la croix !
  steps(s, 40, { a: { d: 2 } }); // …puis va en (3,3)? (2,3) est libre, (3,3) aussi
  assert.ok(A.y > 3 && A.x > 2.5, 'A s’est abrité en ' + A.x + ',' + A.y);
  steps(s, PT.FUSE, {});
  assert.ok(A.alive);
  assert.strictEqual(s.g[cell(s, 3, 1)], 0); assert.strictEqual(s.it[cell(s, 3, 1)], 2, 'surprise posée');
  at(s, A, 3, 1); s.step({});
  assert.strictEqual(A.nb, 2); assert.strictEqual(s.it[cell(s, 3, 1)], 0);
});
t('pétards en chaîne, flammes qui détruisent une surprise au sol, victoire du dernier debout', () => {
  const s = bare(['a', 'b', 'c']), [A, B, C] = s.pl;
  at(s, A, 1, 1); at(s, B, 9, 9); at(s, C, 7, 1); A.nb = 2;
  s.step({ a: { b: 1 } }); // pétard en (1,1)
  at(s, A, 3, 1); s.step({ a: { b: 2 } }); // pétard en (3,1) dans la croix du premier
  at(s, A, 5, 3);
  s.it[cell(s, 1, 3)] = 3;
  // C traîne en (5,1) : touché par le second (portée 2), qui part en même temps que le premier
  at(s, C, 5, 1);
  s.bo[1].t = 999; // il n'éclaterait jamais seul
  steps(s, PT.FUSE, {});
  assert.ok(!C.alive, 'chaîne'); assert.strictEqual(C.died > 0, true);
  assert.strictEqual(s.it[cell(s, 1, 3)], 0, 'surprise brûlée');
  assert.strictEqual(A.kills, 1);
  // il reste A et B : B saute sur un pétard de A
  at(s, A, 9, 1); at(s, B, 5, 5); s.bo.push({ id: 99, o: 0, c: cell(s, 5, 5), t: 1, r: 2, m: 0, pr: 0 }); A.act = 1;
  steps(s, 2, {});
  assert.ok(!B.alive && A.alive);
  steps(s, PT.GRACE + 2, {});
  assert.ok(s.over); assert.strictEqual(s.winner, 0);
  assert.deepStrictEqual(s.rank(), [0, 1, 2]);
});
t('double élimination : manche nulle', () => {
  const s = bare(['a', 'b']), [A, B] = s.pl;
  at(s, A, 3, 1); at(s, B, 5, 1);
  s.bo.push({ id: 1, o: 0, c: cell(s, 4, 1), t: 3, r: 2, m: 0, pr: 0 });
  steps(s, 5, {});
  assert.ok(!A.alive && !B.alive);
  steps(s, PT.GRACE + 2, {});
  assert.ok(s.over); assert.strictEqual(s.winner, -1);
});
t('bulle : protège d’une explosion, puis invulnérable un instant', () => {
  const s = bare(['a', 'b']), [A, B] = s.pl;
  at(s, A, 1, 1); at(s, B, 9, 9); A.shield = true;
  s.bo.push({ id: 1, o: 1, c: cell(s, 1, 1), t: 1, r: 2, m: 0, pr: 0 });
  steps(s, 3, {});
  assert.ok(A.alive && !A.shield && A.safe > 0);
  assert.ok(s.ev.some(e => e.k === 'pop' && e.i === 0));
});
t('botte : on pousse un pétard, il glisse jusqu’au premier obstacle', () => {
  const s = bare(['a', 'b']), [A, B] = s.pl;
  at(s, A, 1, 1); at(s, B, 9, 9); A.kick = true;
  s.bo.push({ id: 1, o: 1, c: cell(s, 2, 1), t: 900, r: 2, m: 0, pr: 0 });
  steps(s, 10, { a: { d: 2 } });
  assert.strictEqual(s.bo[0].m, 2, 'en route');
  steps(s, 120, {});
  assert.strictEqual(s.bo[0].c, cell(s, s.W - 2, 1), 'arrêté contre le bord'); assert.strictEqual(s.bo[0].m, 0);
  // sans botte, le pétard bloque
  const s2 = bare(['a', 'b']), A2 = s2.pl[0]; at(s2, A2, 1, 1);
  s2.bo.push({ id: 1, o: 1, c: cell(s2, 2, 1), t: 900, r: 2, m: 0, pr: 0 });
  steps(s2, 30, { a: { d: 2 } });
  assert.strictEqual(A2.x, 1.5); assert.strictEqual(s2.bo[0].c, cell(s2, 2, 1));
});
t('on quitte la case de son pétard mais on n’y revient pas', () => {
  const s = bare(['a', 'b']), A = s.pl[0];
  at(s, A, 1, 1);
  s.step({ a: { b: 1 } });
  steps(s, 30, { a: { d: 2, b: 1 } });
  assert.ok(A.x > 2.4, 'parti');
  steps(s, 30, { a: { d: 4, b: 1 } });
  assert.ok(A.x >= 2.5 - 1e-9, 'bloqué par son pétard : ' + A.x);
});
t('resserrement : passé la durée, les bornes tombent en spirale et écrasent', () => {
  const s = bare(['a', 'b'], { dur: 1 }), [A, B] = s.pl;
  at(s, A, 1, 1); at(s, B, 5, 5);
  steps(s, PT.HZ + 2, {});
  assert.ok(s.shrinking); assert.strictEqual(s.g[cell(s, 1, 1)], 1);
  assert.ok(!A.alive); assert.ok(s.ev.some(e => e.k === 'out' && e.h === 'borne'));
});
t('message publié : grille codée, joueurs, pétards, flammes', () => {
  const s = bare(['a', 'b']), A = s.pl[0];
  s.it[cell(s, 3, 1)] = 5; s.g[cell(s, 5, 1)] = 2;
  s.step({ a: { b: 1 } });
  const g = s.grid();
  assert.strictEqual(g.length, s.W * s.H); assert.strictEqual(g[cell(s, 3, 1)], 'e'); assert.strictEqual(g[cell(s, 5, 1)], 'x'); assert.strictEqual(g[0], '#');
  const h = s.heads()[0]; assert.strictEqual(h[0], 150); assert.strictEqual(h[4], 1); assert.strictEqual(h[5], 2);
  assert.deepStrictEqual(s.bombList()[0].slice(0, 2), [150, 150]);
  const blk = PT.blocker({ w: s.W, h: s.H, g, b: s.bombList() });
  assert.ok(blk(1, 1), 'pétard'); assert.ok(blk(5, 1), 'cagette'); assert.ok(!blk(3, 1), 'surprise traversable'); assert.ok(blk(2, 2));
  void A;
});
t('robots : les manches entre robots se terminent, ils ne se font pas tous sauter tout de suite', () => {
  let early = 0, total = 0;
  for (let seed = 1; seed <= 16; seed++) {
    const nb = 2 + seed % 7, ids = Array.from({ length: nb }, (_, i) => 'r' + i), bots = {}; ids.forEach(i => { bots[i] = 1; });
    const s = new PT.Sim({ seed, ids, bots, dur: 90 }); s.start();
    let k = 0; while (!s.over && k < PT.HZ * 300) { s.step({}); k++; }
    assert.ok(s.over, 'manche finie (graine ' + seed + ')');
    s.pl.forEach(p => { total++; if (!p.alive && p.died < PT.HZ * 8) early++; });
    assert.ok(s.sk > 0 || s.t < 90 * PT.HZ, 'cohérent');
  }
  assert.ok(early / total < 0.25, 'trop d’éliminations dans les 8 premières secondes : ' + early + '/' + total);
});
t('robots : ils cassent des cagettes et ramassent des surprises', () => {
  const s = new PT.Sim({ seed: 9, ids: ['r0', 'r1'], bots: { r0: 1, r1: 1 }, dur: 120 }); s.start();
  const crates0 = s.g.filter(v => v === 2).length;
  steps(s, PT.HZ * 40, {});
  assert.ok(s.g.filter(v => v === 2).length < crates0 - 5, 'cagettes cassées');
  assert.ok(s.ev.length > 0);
});
t('salle : arrivées, couleurs, robots, manches, points, champion', () => {
  const s = PT.newRoom('ABCD', 'h', 'Hugo', 1000);
  assert.throws(() => PT.startRound(s, 1000, 'h'), /robot/);
  PT.join(s, 'm', 'Mia'); PT.join(s, 'x', 'hugo');
  assert.strictEqual(s.players[2].name, 'hugo 2'); assert.deepStrictEqual(s.players.map(p => p.col), [0, 1, 2]);
  PT.setColor(s, 'x', 0); assert.strictEqual(PT.player(s, 'h').col, 2);
  PT.setSettings(s, { bots: 2, goal: 5, time: 90, rich: 'true' });
  assert.strictEqual(s.bots.length, 2); assert.ok(s.bots.every(b => ![0, 1, 2].includes(b.col)), 'couleurs libres');
  assert.strictEqual(PT.participants(s), 5);
  PT.setSettings(s, { goal: 4 }); assert.strictEqual(s.settings.goal, 5, 'valeur refusée');
  PT.startRound(s, 2000, 'tv1');
  const r = s.round;
  assert.deepStrictEqual(r.ids, ['h', 'm', 'x', 'bot1', 'bot2']); assert.deepStrictEqual(r.bots, ['bot1', 'bot2']);
  assert.strictEqual(r.time, 90); assert.strictEqual(r.rich, true); assert.strictEqual(r.at, 5500); assert.strictEqual(r.auth, 'tv1');
  assert.throws(() => PT.startRound(s, 2100, 'h'), /en cours/);
  assert.ok(PT.finishRound(s, { id: r.id, rank: [3, 0, 1, 2, 4], win: 3, kills: [1, 0, 0, 2, 0] }, 9000));
  assert.ok(!PT.finishRound(s, { id: r.id, rank: [], win: 0 }, 9000), 'une seule fois');
  assert.strictEqual(r.win, 'bot1'); assert.strictEqual(PT.bot(s, 'bot1').pts, 1); assert.strictEqual(r.kills.bot1, 2);
  assert.strictEqual(s.next, 15000); assert.strictEqual(PT.nameOf(s, 'bot1'), 'Robot Pétoche');
  // manche nulle : pas de point
  PT.startRound(s, 16000, 'h'); PT.finishRound(s, { id: s.round.id, rank: [], win: -1 }, 20000);
  assert.strictEqual(PT.ranking(s).reduce((a, p) => a + p.pts, 0), 1);
  // Mia gagne 5 manches
  for (let k = 0; k < 5; k++) { PT.startRound(s, 30000 + k, 'h'); PT.finishRound(s, { id: s.round.id, rank: [1], win: 1 }, 31000 + k); }
  assert.deepStrictEqual(s.champ.id, 'm'); assert.strictEqual(PT.player(s, 'm').cups, 1); assert.strictEqual(PT.ranking(s)[0].id, 'm');
  assert.throws(() => PT.startRound(s, 40000, 'h'), /finie/);
  PT.newMatch(s); assert.ok(!s.champ && PT.ranking(s).every(p => !p.pts));
  // annulation
  PT.startRound(s, 50000, 'h'); assert.ok(PT.cancelRound(s, 51000, s.round.id)); assert.ok(s.round.cancelled);
  // départ de l'hôte, robots recalculés (8 au plus)
  PT.setSettings(s, { bots: 7 }); assert.strictEqual(s.bots.length, 5);
  PT.removePlayer(s, 'h'); assert.strictEqual(s.hostId, 'm'); assert.strictEqual(s.bots.length, 6);
});
console.log(n + ' tests ok');
