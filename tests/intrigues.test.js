// Tests de « Intrigues » (déduction à une carte en main, façon jeu de cour) : node tests/intrigues.test.js
const I = require('../intrigues/jeu.js');
const assert = require('assert');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = I.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) I.join(s, 'p' + i, 'Joueur' + i); return s; };
// prépare une manche à la main : hands = { p0: [2 cartes], p1: [1], … }, c'est à p0
function setup(n, hands, deck, opts) {
  const s = mk(n); I.setSettings(s, opts || {}); I.start(s, 0, rnd); const g = s.game;
  g.hands = hands; g.deck = deck || ['G:90', 'G:91', 'G:92']; g.turn = 'p0'; g.prot = {}; g.out = {}; g.know = {}; g.jest = {}; g.syc = null;
  g.order.forEach(id => { g.disc[id] = []; });
  return s;
}

// les paquets
{
  const d = I.deck(0), e = I.deck(1);
  assert.strictEqual(d.length, 16); assert.strictEqual(e.length, 21);
  assert.strictEqual(d.filter(c => I.role(c) === 'G').length, 5); assert.strictEqual(e.filter(c => I.role(c) === 'G').length, 6);
  assert.strictEqual(I.val('X:1', 0), 8); assert.strictEqual(I.val('X:1', 1), 9); assert.strictEqual(I.val('S:1', 1), 0);
  assert.strictEqual(new Set(e).size, 21);
}

// salle, réglages, distribution
assert.throws(() => I.start(mk(1), 0, rnd), /au moins 2/);
assert.throws(() => I.join(mk(8), 'x', 'Zoé'), /complète/);
{
  const s = mk(2); I.start(s, 0, rnd); const g = s.game;
  assert.strictEqual(g.ext, 0); assert.strictEqual(g.goal, 7); assert.strictEqual(g.faceup.length, 3);
  assert.strictEqual(g.hands[g.turn].length, 2);
  assert.strictEqual(g.deck.length, 16 - 1 - 3 - 2 - 1);
}
{ const s = mk(5); I.start(s, 0, rnd); assert.strictEqual(s.game.ext, 1); assert.strictEqual(s.game.goal, 3); assert.strictEqual(s.game.faceup.length, 0); }
{ const s = mk(3); I.setSettings(s, { ext: 1, goal: 1 }); I.start(s, 0, rnd); assert.strictEqual(s.game.ext, 1); assert.strictEqual(s.game.goal, 1); }

// Garde : touché, raté, pas de « Garde », cible protégée
{
  const s = setup(3, { p0: ['G:1', 'P:10'], p1: ['B:12'], p2: ['T:20'] });
  assert.throws(() => I.play(s, 'p0', 'G:1', { target: 'p1', guess: 'G' }, 0), /pas Garde/);
  assert.throws(() => I.play(s, 'p0', 'G:1', { target: 'p0', guess: 'B' }, 0), /toi-même/);
  I.play(s, 'p0', 'G:1', { target: 'p1', guess: 'B' }, 0);
  assert.ok(s.game.out.p1); assert.deepStrictEqual(s.game.disc.p1, ['B:12']); assert.strictEqual(s.game.turn, 'p2');
  assert.match(I.actText(s, 'p2'), /Démasqué/);
}
{
  const s = setup(3, { p0: ['G:1', 'P:10'], p1: ['B:12'], p2: ['T:20'] });
  I.play(s, 'p0', 'G:1', { target: 'p1', guess: 'X' }, 0);
  assert.ok(!s.game.out.p1); assert.match(I.actText(s, null), /Raté/);
}
// Servante protège ; si personne n'est ciblable, l'effet tombe
{
  const s = setup(2, { p0: ['H:30', 'G:1'], p1: ['B:12'] }, ['G:2', 'P:3', 'P:4']);
  I.play(s, 'p0', 'H:30', null, 0);
  assert.ok(s.game.prot.p0); assert.strictEqual(s.game.turn, 'p1');
  s.game.hands.p1 = ['B:12', 'G:2'];
  assert.throws(() => I.play(s, 'p1', 'G:2', { target: 'p0', guess: 'P' }, 0), /protégé|toi-même|Cible/);
  I.play(s, 'p1', 'G:2', {}, 0);
  assert.match(I.actText(s, null), /sans effet/);
  assert.ok(!s.game.prot.p0, 'protection retirée au début de son tour');
}
// Prêtre : seul le joueur voit la carte
{
  const s = setup(3, { p0: ['P:10', 'G:1'], p1: ['R:12'], p2: ['T:20'] });
  I.play(s, 'p0', 'P:10', { target: 'p1' }, 0);
  assert.strictEqual(I.known(s.game, 'p0', 'p1'), 'R:12');
  assert.match(I.actText(s, 'p0'), /le Roi/); assert.doesNotMatch(I.actText(s, 'p2'), /Roi/);
}
// Baron : la plus faible sort ; égalité : personne
{
  const s = setup(3, { p0: ['B:10', 'T:2'], p1: ['N:12'], p2: ['G:20'] });
  I.play(s, 'p0', 'B:10', { target: 'p1' }, 0);
  assert.ok(s.game.out.p1); assert.ok(!s.game.out.p0); assert.strictEqual(I.known(s.game, 'p2', 'p0'), null);
}
{
  const s = setup(3, { p0: ['B:10', 'N:2'], p1: ['N:12'], p2: ['G:20'] });
  I.play(s, 'p0', 'B:10', { target: 'p1' }, 0);
  assert.ok(!s.game.out.p1 && !s.game.out.p0); assert.match(I.actText(s, null), /égalité/);
  assert.strictEqual(I.known(s.game, 'p1', 'p0'), 'N:2');
}
// Prince : défausse et repioche ; Princesse défaussée = hors jeu ; pioche vide = carte mise de côté
{
  const s = setup(3, { p0: ['N:10', 'G:1'], p1: ['X:12'], p2: ['G:20'] });
  I.play(s, 'p0', 'N:10', { target: 'p1' }, 0);
  assert.ok(s.game.out.p1);
}
{
  const s = setup(3, { p0: ['N:10', 'G:1'], p1: ['B:12'], p2: ['G:20'] }, ['P:50', 'H:51']);
  I.play(s, 'p0', 'N:10', { target: 'p0' }, 0);
  assert.deepStrictEqual(s.game.disc.p0, ['N:10', 'G:1']); assert.deepStrictEqual(s.game.hands.p0, ['H:51']);
}
{
  const s = setup(3, { p0: ['N:10', 'G:1'], p1: ['B:12'], p2: ['G:20'] }, []);
  s.game.aside = 'R:77';
  I.play(s, 'p0', 'N:10', { target: 'p1' }, 0);
  assert.deepStrictEqual(s.game.hands.p1, ['R:77']); assert.strictEqual(s.game.aside, null);
  assert.strictEqual(s.game.phase, 'score'); // pioche vide : fin de manche, le Roi (6) gagne
  assert.deepStrictEqual(s.game.res.w, ['p1']); assert.strictEqual(I.player(s, 'p1').tok, 1);
}
// Roi : échange ; Comtesse obligatoire avec le Roi ou un Prince
{
  const s = setup(3, { p0: ['R:10', 'G:1'], p1: ['X:12'], p2: ['G:20'] });
  I.play(s, 'p0', 'R:10', { target: 'p1' }, 0);
  assert.deepStrictEqual(s.game.hands.p0, ['X:12']); assert.deepStrictEqual(s.game.hands.p1.slice(0, 1), ['G:1']);
  assert.match(I.actText(s, 'p0'), /tu reçois la Princesse/);
}
{
  const s = setup(3, { p0: ['R:10', 'T:11'], p1: ['X:12'], p2: ['G:20'] });
  assert.deepStrictEqual(I.legal(s.game, 'p0'), ['T:11']);
  assert.throws(() => I.play(s, 'p0', 'R:10', { target: 'p1' }, 0), /Comtesse/);
  I.play(s, 'p0', 'T:11', null, 0); assert.strictEqual(s.game.turn, 'p1');
}
// Princesse jouée = hors jeu ; dernier en jeu gagne la manche
{
  const s = setup(2, { p0: ['X:10', 'G:1'], p1: ['B:12'] });
  I.play(s, 'p0', 'X:10', null, 0);
  assert.strictEqual(s.game.phase, 'score'); assert.deepStrictEqual(s.game.res.w, ['p1']); assert.strictEqual(s.game.res.why, 'last');
  I.next(s, 0, rnd); assert.strictEqual(s.game.turn, 'p1'); assert.strictEqual(s.game.n, 1);
}
// Chancelier : garde une carte, remet les autres sous la pioche
{
  const s = setup(3, { p0: ['C:10', 'G:1'], p1: ['B:12'], p2: ['G:20'] }, ['P:50', 'H:51', 'R:52'], { ext: 1 });
  I.play(s, 'p0', 'C:10', null, 0);
  assert.strictEqual(s.game.phase, 'chan'); assert.strictEqual(s.game.hands.p0.length, 3);
  assert.throws(() => I.keep(s, 'p1', 'B:12', 0), /moment/);
  I.keep(s, 'p0', 'R:52', 0);
  assert.deepStrictEqual(s.game.hands.p0, ['R:52']); assert.strictEqual(s.game.deck.length, 2); assert.strictEqual(s.game.turn, 'p1');
  assert.strictEqual(s.game.hands.p1.length, 2); // p1 a pioché la carte du dessus
}
// Fin par pioche vide : égalité départagée par les défausses ; Espionne seule = jeton bonus
{
  const s = setup(3, { p0: ['G:1', 'H:2'], p1: ['H:12'], p2: ['P:20'] }, [], { ext: 1 });
  s.game.disc.p1 = ['S:40']; s.game.disc.p2 = ['G:41'];
  I.play(s, 'p0', 'G:1', { target: 'p2', guess: 'B' }, 0);
  assert.strictEqual(s.game.res.why, 'deck');
  // p0 (Servante, défausses 1) et p1 (Servante, défausses 0) : p0 gagne ; p1 seul avec l'Espionne
  assert.deepStrictEqual(s.game.res.w, ['p0']); assert.strictEqual(s.game.res.spy, 'p1');
  assert.strictEqual(I.player(s, 'p0').tok, 1); assert.strictEqual(I.player(s, 'p1').tok, 1);
}
// fin de partie
{
  const s = setup(2, { p0: ['X:10', 'G:1'], p1: ['B:12'] }, null, { goal: 1 });
  s.game.goal = 1;
  I.play(s, 'p0', 'X:10', null, 0);
  assert.strictEqual(s.game.phase, 'end'); assert.deepStrictEqual(I.winners(s).map(p => p.id), ['p1']);
}


// ---------- Grande cour (jusqu'à 8 joueurs) ----------
{
  const d = I.deck(2);
  assert.strictEqual(d.length, 32); assert.strictEqual(d.filter(c => I.role(c) === 'G').length, 8);
  assert.ok(!d.some(c => 'SC'.includes(I.role(c))));
  const s = mk(7); I.start(s, 0, rnd); assert.strictEqual(s.game.ext, 2); assert.strictEqual(s.game.goal, 4);
  const s5 = mk(5); I.setSettings(s5, { ext: 0 }); assert.strictEqual(I.extFor(s5), 1);
  I.setSettings(s5, { ext: 2 }); assert.strictEqual(I.extFor(s5), 2);
}
const P2 = { ext: 2 };
// Garde en grande cour : un nombre, pas 1 ; l'Assassin retourne le Garde
{
  const s = setup(3, { p0: ['G:1', 'P:10'], p1: ['O:12'], p2: ['T:20'] }, null, P2);
  assert.throws(() => I.play(s, 'p0', 'G:1', { target: 'p1', guess: 1 }, 0), /pas 1/);
  I.play(s, 'p0', 'G:1', { target: 'p1', guess: 5 }, 0); assert.ok(s.game.out.p1);
}
{
  const s = setup(3, { p0: ['G:1', 'P:10'], p1: ['A:12'], p2: ['T:20'] }, ['P:50', 'H:51'], P2);
  I.play(s, 'p0', 'G:1', { target: 'p1', guess: 7 }, 0);
  assert.ok(s.game.out.p0); assert.ok(!s.game.out.p1); assert.deepStrictEqual(s.game.disc.p1, ['A:12']);
  assert.match(I.actText(s, null), /Assassin/);
}
// Cardinal : deux joueurs échangent, on regarde une main
{
  const s = setup(3, { p0: ['K:1', 'G:2'], p1: ['X:12'], p2: ['B:20'] }, null, P2);
  assert.throws(() => I.play(s, 'p0', 'K:1', { targets: ['p1'] }, 0), /deux/);
  I.play(s, 'p0', 'K:1', { targets: ['p1', 'p2'], look: 'p2' }, 0);
  assert.deepStrictEqual(s.game.hands.p2.slice(0, 1), ['X:12']); assert.deepStrictEqual(s.game.hands.p1.slice(0, 1), ['B:20']);
  assert.strictEqual(I.known(s.game, 'p0', 'p2'), 'X:12');
  assert.match(I.actText(s, 'p0'), /la Princesse/);
}
// Baronne : regarder une ou deux mains
{
  const s = setup(3, { p0: ['Y:1', 'G:2'], p1: ['X:12'], p2: ['B:20'] }, null, P2);
  I.play(s, 'p0', 'Y:1', { targets: ['p1', 'p2'] }, 0);
  assert.strictEqual(I.known(s.game, 'p0', 'p1'), 'X:12'); assert.strictEqual(I.known(s.game, 'p0', 'p2'), 'B:20');
}
// Courtisan : la carte suivante doit choisir ce joueur
{
  const s = setup(3, { p0: ['U:1', 'G:2'], p1: ['X:12'], p2: ['B:20'] }, ['G:50', 'P:51', 'P:52'], P2);
  I.play(s, 'p0', 'U:1', { target: 'p0' }, 0);
  s.game.hands.p1 = ['X:12', 'G:50'];
  assert.throws(() => I.play(s, 'p1', 'G:50', { target: 'p2', guess: 3 }, 0), /Courtisan/);
  I.play(s, 'p1', 'G:50', { target: 'p0', guess: 1 === 1 ? 2 : 2 }, 0);
  assert.strictEqual(s.game.syc, null);
}
// Reine mère : la plus forte sort
{
  const s = setup(3, { p0: ['M:1', 'G:2'], p1: ['X:12'], p2: ['B:20'] }, null, P2);
  I.play(s, 'p0', 'M:1', { target: 'p1' }, 0); assert.ok(s.game.out.p1); assert.ok(!s.game.out.p0);
}
// Connétable : jeton si mis hors jeu après l'avoir joué
{
  const s = setup(3, { p0: ['B:1', 'G:2'], p1: ['X:12'], p2: ['P:20'] }, null, P2);
  s.game.disc.p0 = ['Q:30'];
  I.play(s, 'p0', 'B:1', { target: 'p1' }, 0);
  assert.ok(s.game.out.p0); assert.strictEqual(I.player(s, 'p0').tok, 1); assert.match(I.actText(s, null), /Connétable/);
}
// Fou, Comte et Princesse contre Évêque en fin de manche
{
  const s = setup(3, { p0: ['F:1', 'G:2'], p1: ['N:12'], p2: ['R:20'] }, [], P2);
  s.game.disc.p1 = ['O:40', 'O:41'];
  I.play(s, 'p0', 'F:1', { target: 'p1' }, 0);
  // fin : p0 Garde 1, p1 Prince 5 + 2 Comtes = 7, p2 Roi 6
  assert.deepStrictEqual(s.game.res.w, ['p1']); assert.deepStrictEqual(s.game.res.jest, ['p0']);
  assert.strictEqual(I.player(s, 'p0').tok, 1); assert.strictEqual(s.game.res.vals.p1, 7);
}
{
  const s = setup(3, { p0: ['G:1', 'E:2'], p1: ['X:12'], p2: ['P:20'] }, [], P2);
  I.play(s, 'p0', 'G:1', { target: 'p2', guess: 7 }, 0);
  assert.deepStrictEqual(s.game.res.w, ['p1']);
}
// Évêque : un jeton s'il devine le nombre, puis la cible choisit de changer de carte
{
  const s = setup(3, { p0: ['E:1', 'G:2'], p1: ['N:12'], p2: ['P:20'] }, ['H:50', 'H:51'], P2);
  I.play(s, 'p0', 'E:1', { target: 'p1', guess: 5 }, 0);
  assert.strictEqual(I.player(s, 'p0').tok, 1); assert.strictEqual(s.game.phase, 'ev');
  assert.throws(() => I.bishop(s, 'p2', true, 0), /moment/);
  I.bishop(s, 'p1', true, 0);
  assert.deepStrictEqual(s.game.hands.p1.slice(0, 1), ['H:51']); assert.strictEqual(s.game.turn, 'p1');
}
{ // dernier jeton : la partie s'arrête tout de suite
  const s = setup(3, { p0: ['E:1', 'G:2'], p1: ['N:12'], p2: ['P:20'] }, null, P2);
  I.player(s, 'p0').tok = s.game.goal - 1;
  I.play(s, 'p0', 'E:1', { target: 'p1', guess: 5 }, 0);
  assert.strictEqual(s.game.phase, 'end'); assert.deepStrictEqual(I.winners(s).map(p => p.id), ['p0']);
}

// robots : un Garde sait qui viser ; la Princesse n'est jamais jouée ; le Prince vise une Princesse connue
{
  const s = setup(3, { p0: ['G:1', 'X:2'], p1: ['B:12'], p2: ['N:20'] });
  s.game.know = { p0: { p2: 'N:20' } };
  const m = I.botMove(s, s.game, 'p0', rnd);
  assert.deepStrictEqual([m.c, m.target, m.guess], ['G:1', 'p2', 'N']);
}
{
  const s = setup(3, { p0: ['N:1', 'H:2'], p1: ['X:12'], p2: ['G:20'] });
  s.game.know = { p0: { p1: 'X:12' } };
  const m = I.botMove(s, s.game, 'p0', rnd); assert.deepStrictEqual([m.c, m.target], ['N:1', 'p1']);
}
// parties complètes entre robots, 2 à 6 joueurs, paquets classique et étendu
for (let n = 2; n <= 8; n++) for (const ext of [0, 1, 2]) {
  const s = I.newRoom('ROBO', 'h', 'Hôte', 0); s.players = [];
  for (let i = 0; i < n; i++) I.addBot(s);
  I.setSettings(s, { ext }); I.start(s, 0, rnd);
  let t = 0, guard = 0;
  while (s.game.phase !== 'end' && guard++ < 5000) {
    t += 2000;
    if (s.game.phase === 'score') { I.next(s, t, rnd); continue; }
    const before = JSON.stringify(s.game.hands);
    assert.ok(I.tick(s, t, rnd), 'un robot doit jouer');
    // toujours une seule carte en main hors du tour (deux pour celui qui joue)
    if (s.game.phase === 'play') I.alive(s.game).forEach(id => assert.strictEqual(s.game.hands[id].length, id === s.game.turn ? 2 : 1, before));
    // conservation des cartes
    const g = s.game, all = [].concat(...Object.values(g.hands), ...Object.values(g.disc), g.deck, g.faceup, g.aside ? [g.aside] : []);
    assert.strictEqual(new Set(all).size, I.deck(g.ext).length);
    assert.ok(I.actText(s, null).length > 5);
  }
  assert.strictEqual(s.game.phase, 'end', 'partie finie (' + n + ' joueurs)');
  assert.ok(I.winners(s)[0].tok >= s.game.goal);
}
console.log('intrigues : tous les tests passent');
