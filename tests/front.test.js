// Tests de « Sur le Front ! » (faire deviner en équipe) : node tests/front.test.js
const C = require('../front/jeu.js');
const assert = require('assert');
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// contenu : 12 épreuves, assez de mots, sans doublon dans une épreuve
assert.strictEqual(C.KEYS.length, 12);
for (const k of C.KEYS) {
  const t = C.THEMES[k];
  assert.ok(t.mots.length >= 75, k + ' : ' + t.mots.length);
  assert.strictEqual(new Set(t.mots.map(w => w.toLowerCase())).size, t.mots.length, 'doublon dans ' + k);
  assert.ok(t.nom && t.ico && t.regle && t.d);
  t.mots.forEach(w => assert.ok(w.length <= 45, 'trop long : ' + w));
}
assert.ok(C.allWords().length >= 1000);
assert.ok(C.GAGES.filter(g => g.k === 'c').length >= 12 && C.GAGES.filter(g => g.k === 'v').length >= 12);

// multi : équipes équilibrées, 2 joueurs par équipe pour lancer
const s = C.newRoom('ABCD', 'p0', 'Alice', 0);
C.join(s, 'p1', 'Bob'); C.join(s, 'p2', 'Chloé');
assert.deepStrictEqual(s.players.map(p => p.team), [0, 1, 0]);
assert.strictEqual(C.canStart(s), false);
assert.throws(() => C.start(s, 0, rnd));
C.join(s, 'p3', 'Dan');
assert.strictEqual(C.canStart(s), true);
C.setSettings(s, { t: 45, n: 4, gages: 'true' });
assert.strictEqual(s.settings.t, 45); assert.strictEqual(s.settings.n, 4);
C.setSettings(s, { t: 999 }); assert.strictEqual(s.settings.t, 45);
C.start(s, 1000, rnd);
const g = s.game;
assert.strictEqual(g.board.length, 4); assert.strictEqual(g.phase, 'pick');
const ch = g.chooser;
assert.throws(() => C.choose(s, 1 - ch, g.board[0], rnd), e => /autre équipe/.test(e.message));
C.choose(s, ch, g.board[0], rnd);
assert.strictEqual(g.phase, 'ready'); assert.strictEqual(g.team, ch);
assert.strictEqual(C.teamOf(s, g.guesser), ch);
assert.ok(g.gage);
// les contraintes « voix » ne tombent pas sur une épreuve muette
for (const k of C.KEYS) if (!C.THEMES[k].voix) for (let i = 0; i < 50; i++) {
  const t = C.newRoom('X', 'a', 'A', 0); ['b', 'c', 'd'].forEach(x => C.join(t, x, x)); C.start(t, 0, rnd); t.game.board = [k];
  C.choose(t, t.game.chooser, k, rnd);
  const gg = C.GAGES.find(x => x.x === t.game.gage); assert.strictEqual(gg.k, 'c', k + ' : ' + t.game.gage);
}

// la manche : compte à rebours, mots, fin du chrono
C.go(s, 2000, rnd);
assert.strictEqual(g.phase, 'play'); assert.strictEqual(g.start, 2000 + C.COUNT); assert.strictEqual(g.end, g.start + 45000);
assert.strictEqual(C.current(g), 0);
assert.strictEqual(C.mark(s, 0, 'ok', 2500, rnd), false, 'pas avant la fin du compte à rebours');
C.mark(s, 0, 'ok', 6000, rnd);
assert.strictEqual(C.mark(s, 0, 'ok', 6100, rnd), false, 'double appui ignoré');
C.mark(s, 1, 'pass', 7000, rnd);
C.mark(s, 2, 'foul', 8000, rnd);
C.mark(s, 3, 'ok', 9000, rnd);
assert.strictEqual(C.found(g), 2);
const words = g.words.map(w => w.w);
assert.strictEqual(new Set(words).size, words.length);
assert.strictEqual(C.due(s, 9000), false);
assert.strictEqual(C.tick(s, g.end), true);
assert.strictEqual(g.phase, 'review');
assert.strictEqual(g.words.length, 4, 'le mot à l’écran à la fin ne compte pas');
C.toggle(s, 1); assert.strictEqual(C.found(g), 3); C.toggle(s, 1); assert.strictEqual(C.found(g), 2);
C.validate(s);
assert.strictEqual(g.pts[ch], 2); assert.strictEqual(g.phase, 'ready'); assert.strictEqual(g.team, 1 - ch); assert.strictEqual(g.step, 1);
// deuxième équipe, même épreuve, pas les mêmes mots
C.go(s, 100000, rnd);
for (let i = 0; i < 5; i++) C.mark(s, i, 'ok', 104000 + i * 100, rnd);
assert.ok(!g.words.some(w => words.includes(w.w)));
C.stop(s, 105000); C.tick(s, 105000);
C.validate(s);
assert.strictEqual(g.pts[1 - ch], 5);
assert.deepStrictEqual(g.res[g.board[0]][ch], 2);
assert.strictEqual(g.phase, 'pick');
assert.strictEqual(g.chooser, ch, 'l’équipe en retard choisit');
// on joue le reste du plateau
while (g.phase !== 'end') {
  C.chooseRandom(s, g.chooser, rnd);
  for (let k = 0; k < 2; k++) { C.go(s, 0, rnd); C.mark(s, 0, 'ok', C.COUNT + 10, rnd); C.tick(s, g.end); C.validate(s); }
}
assert.strictEqual(s.parties, 1);
assert.strictEqual(C.left(g).length, 0);
assert.strictEqual(C.winner(g), g.pts[0] > g.pts[1] ? 0 : 1);
// les devineurs tournent dans chaque équipe
assert.ok(g.gi[0] >= 4 && g.gi[1] >= 4);
const who = g.done.filter(d => d.team === 0).map(d => d.who);
assert.ok(new Set(who).size === 2, 'chacun devine à son tour : ' + who);

// 3 et 4 équipes
for (const nt of [3, 4]) {
  const q = C.newRoom('Q', 'p0', 'P0', 0); C.setSettings(q, { nt });
  for (let i = 1; i < nt * 2; i++) C.join(q, 'p' + i, 'P' + i);
  for (let t = 0; t < nt; t++) assert.strictEqual(C.members(q, t).length, 2);
  assert.strictEqual(C.canStart(q), true);
  C.setSettings(q, { n: 4 }); C.start(q, 0, rnd);
  const g = q.game; assert.strictEqual(g.nt, nt); assert.strictEqual(g.pts.length, nt);
  const ch = g.chooser; C.choose(q, ch, g.board[0], rnd);
  assert.deepStrictEqual(g.order, Array.from({ length: nt }, (_, i) => (ch + i) % nt));
  for (let k = 0; k < nt; k++) {
    assert.strictEqual(g.team, g.order[k]); assert.strictEqual(C.teamOf(q, g.guesser), g.team);
    C.go(q, 0, rnd); for (let i = 0; i <= g.team; i++) C.mark(q, i, 'ok', C.COUNT + 10 + i, rnd); C.tick(q, g.end); C.validate(q);
  }
  assert.strictEqual(g.phase, 'pick'); assert.strictEqual(g.chooser, 0, 'l’équipe qui a le moins de points choisit');
  assert.deepStrictEqual(C.wins(g)[nt - 1], 1);
  while (g.phase !== 'end') { C.chooseRandom(q, g.chooser, rnd); for (let k = 0; k < nt; k++) { C.go(q, 0, rnd); C.tick(q, g.end); C.validate(q); } }
  assert.strictEqual(C.winner(g), nt - 1); assert.strictEqual(C.teamRanking(g)[0], nt - 1);
  // retour à 2 équipes : les joueurs des équipes en trop sont répartis
  C.toLobby(q); C.setSettings(q, { nt: 2 }); assert.ok(q.players.every(p => p.team < 2));
  C.nextTeam(q, 'p0'); C.nextTeam(q, 'p0'); assert.strictEqual(C.teamOf(q, 'p0'), 0);
}
{ const g = { nt: 3, pts: [5, 5, 2], res: { a: [3, 1, 0], b: [2, 4, 2] } }; assert.strictEqual(C.winner(g), -1); g.res.c = [1, 0, 0]; assert.strictEqual(C.winner(g), 0); }
// épreuves à la carte
{
  const t = C.newRoom('T', 'a', 'A', 0); ['b', 'c', 'd'].forEach(x => C.join(t, x, x));
  C.setSettings(t, { n: 0 }); C.setSettings(t, { sel: 'betes' });
  assert.throws(() => C.start(t, 0, rnd), e => /2 épreuves/.test(e.message));
  C.setSettings(t, { sel: 'expr' }); C.setSettings(t, { sel: 'films' }); C.setSettings(t, { sel: 'expr' });
  C.start(t, 0, rnd); assert.deepStrictEqual(t.game.board.slice().sort(), ['betes', 'films']);
}
// un seul téléphone : pas de minimum, prénoms facultatifs
const o = C.newRoom('SOLO', 'dev', '', 0, true);
assert.strictEqual(o.players.length, 0); assert.strictEqual(C.canStart(o), true);
C.start(o, 0, rnd); C.choose(o, -1, o.game.board[2], rnd);
assert.strictEqual(o.game.guesser, null);
C.toLobby(o); C.join(o, 's1', 'Léa', 1); C.join(o, 's2', 'Max', 1); C.start(o, 0, rnd); o.game.chooser = 1; C.choose(o, -1, o.game.board[0], rnd);
assert.strictEqual(o.game.guesser, 's1'); C.nextGuesser(o); assert.strictEqual(o.game.guesser, 's2');
// joueur qui part pendant qu'il devine
const m = C.newRoom('M', 'a', 'A', 0); ['b', 'c', 'd', 'e'].forEach(x => C.join(m, x, x)); C.start(m, 0, rnd);
C.choose(m, m.game.chooser, m.game.board[0], rnd);
const gone = m.game.guesser; C.removePlayer(m, gone, 0);
assert.ok(m.game.guesser && m.game.guesser !== gone);
C.shuffleTeams(m, rnd); assert.ok(Math.abs(C.members(m, 0).length - C.members(m, 1).length) <= 1);
// sans équipes : chacun devine à son tour, une épreuve au hasard à chaque tour, fin quand on veut
{
  const f = C.newRoom('F', 'a', 'Ana', 0);
  C.setSettings(f, { libre: 'true' });
  assert.strictEqual(C.canStart(f), false);
  C.join(f, 'b', 'Ben'); C.join(f, 'c', 'Cyd');
  assert.strictEqual(C.canStart(f), true);
  C.start(f, 0, rnd);
  const g = f.game;
  assert.ok(g.libre); assert.strictEqual(g.phase, 'pick'); assert.strictEqual(g.guesser, 'a');
  C.choose(f, -1, 'films', rnd); assert.strictEqual(g.cur, 'films'); assert.strictEqual(g.phase, 'ready');
  C.reroll(f); assert.strictEqual(g.phase, 'pick'); C.choose(f, -1, 'films', rnd);
  const th = []; const seen = [];
  for (let k = 0; k < 4; k++) {
    if (k) { assert.strictEqual(g.phase, 'pick'); C.chooseRandom(f, -1, rnd); }
    th.push(g.cur); seen.push(g.guesser);
    C.go(f, 0, rnd); for (let i = 0; i <= k; i++) C.mark(f, i, 'ok', C.COUNT + 10 + i, rnd);
    C.tick(f, g.end); C.validate(f);
    assert.strictEqual(g.phase, 'pick');
  }
  assert.deepStrictEqual(seen, ['a', 'b', 'c', 'a']);
  for (let i = 1; i < th.length; i++) assert.notStrictEqual(th[i], th[i - 1], 'pas deux fois la même épreuve de suite');
  assert.deepStrictEqual(g.ps, { a: 1 + 4, b: 2, c: 3 }); assert.strictEqual(g.total, 10);
  C.choose(f, -1, 'plats', rnd); assert.strictEqual(g.cur, 'plats'); assert.strictEqual(g.guesser, 'b');
  C.nextGuesser(f); assert.strictEqual(g.guesser, 'c');
  C.finish(f); assert.strictEqual(g.phase, 'end'); assert.strictEqual(f.parties, 1);
  assert.deepStrictEqual(C.ranking(f).map(p => p.id), ['a', 'c', 'b']);
  // un seul téléphone sans équipes, sans prénoms
  const o2 = C.newRoom('SOLO', 'dev', '', 0, true); C.setSettings(o2, { libre: true }); C.start(o2, 0, rnd);
  assert.strictEqual(o2.game.guesser, null); C.chooseRandom(o2, -1, rnd); C.go(o2, 0, rnd); C.tick(o2, o2.game.end); C.validate(o2); assert.strictEqual(o2.game.turn, 1);
}
// mode meneur : réglage gardé dans la partie
{ const m = C.newRoom('M', 'a', 'A', 0); ['b', 'c', 'd'].forEach(x => C.join(m, x, x)); C.setSettings(m, { meneur: 'true' }); C.start(m, 0, rnd); assert.strictEqual(m.game.meneur, true); C.setSettings(m, { meneur: false }); assert.strictEqual(m.game.meneur, true); }
console.log('front : tous les tests passent');
