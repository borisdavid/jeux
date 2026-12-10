// Tests de « Tac au Bac ! » (petit bac éclair) : node tests/bac.test.js
require('../bac/cats.js');
const C = require('../bac/jeu.js');
const assert = require('assert');
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = C.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) C.join(s, 'p' + i, 'Joueur' + i); return s; };

// catégories : assez nombreuses, sans doublon
const K = globalThis.BAC_CATS, seen = new Set();
assert.ok(K.classique.length >= 30 && K.fun.length >= 100);
assert.ok(K.geek.length >= 60 && K.geek.filter(c => K.groups[c] === 'Pokémon').length >= 20);
assert.ok(K.geek.includes('Pokémon de type Fée') && K.geek.includes('Personnage de Dragon Ball') && K.geek.includes('Personnage de One Piece'));
for (const c of K.classique.concat(K.fun, K.geek)) {
  assert.ok(c.length <= 45, 'trop long : ' + c);
  assert.ok(!seen.has(C.plain(c)), 'doublon : ' + c);
  seen.add(C.plain(c));
}

// mots : lettre, articles, clés de comparaison
assert.ok(C.fits('S', 'Seine') && C.fits('S', 'la Seine') && C.fits('O', 'l’Oréal') && C.fits('E', 'Éléphant') && C.fits('E', 'un éléphant'));
assert.ok(C.fits('L', 'la Seine')); // l'article compte aussi
assert.ok(!C.fits('S', 'Paris') && !C.fits('S', 'S') && !C.fits('S', '') && !C.fits('S', ' . '));
assert.strictEqual(C.key('Les Éléphants'), C.key('éléphant'));
assert.strictEqual(C.key('Choux'), C.key('chou'));
assert.strictEqual(C.key('Saint-Malo'), C.key('saint malo'));
assert.notStrictEqual(C.key('Paris'), C.key('Pari'.slice(0, 3))); // « par » trop court pour être singularisé
assert.strictEqual(C.tidy('  a   b '), 'a b');
assert.strictEqual(C.tidy('x'.repeat(80)).length, C.MAXLEN);

// joueurs et réglages
assert.throws(() => C.join(mk(2), 'x', 'alice'), /déjà pris/);
assert.throws(() => C.start(mk(1), 0, rnd), /au moins 2/);
{ const s = mk(3); C.removePlayer(s, 'p0'); assert.strictEqual(s.hostId, 'p1'); }
{
  const s = mk(3);
  C.setSettings(s, { t: 60, k: 5, n: 3, cats: 'classique', hard: 'true' });
  C.setSettings(s, { t: 7, k: 99, n: 2, cats: 'nul' }); // valeurs refusées
  assert.deepStrictEqual([s.settings.t, s.settings.k, s.settings.n, s.settings.cats, s.settings.hard], [60, 5, 3, 'classique', true]);
}

// une manche complète
{
  const s = mk(4);
  C.setSettings(s, { t: 60, k: 4, n: 3 });
  C.start(s, 1000, rnd);
  const g = s.game;
  assert.strictEqual(g.phase, 'write');
  assert.strictEqual(g.list.length, 4);
  assert.strictEqual(new Set(g.list).size, 4);
  assert.ok(C.EASY.includes(g.letter));
  assert.strictEqual(g.start, 1000 + C.COUNT_MS);
  assert.strictEqual(g.end, g.start + 60000);
  // grille connue pour les calculs
  g.letter = 'P'; g.list = ['Pays', 'Animal', 'Prénom', 'Métier'];
  assert.throws(() => C.write(s, 'p0', ['Pérou'], 1000), /compte à rebours/);
  const t = g.start + 1000;
  C.write(s, 'p0', ['Pérou', 'Panda', 'Paul', 'Pompier'], t);
  C.write(s, 'p1', ['le Pérou', 'Pingouin', 'Pierre', ''], t);
  C.write(s, 'p2', ['Portugal', 'Panthère', 'Zoé', 'Plombier'], t);
  C.write(s, 'p3', ['', '', '', ''], t);
  assert.strictEqual(g.ans.p3, undefined); // grille vide : rien d'enregistré
  assert.strictEqual(C.filled(g, 'p1'), 3);
  assert.throws(() => C.stop(s, 'p1', g.ans.p1, t), /toutes les cases/);
  C.stop(s, 'p0', g.ans.p0, t + 2000);
  assert.strictEqual(g.stopBy, 'p0');
  assert.strictEqual(g.end, t + 2000 + C.STOP_MS);
  assert.strictEqual(C.player(s, 'p0').stops, 1);
  C.write(s, 'p3', ['Paris', 'Poney', '', 'Peintre'], g.end + 1000); // dans le délai de grâce
  assert.throws(() => C.write(s, 'p3', ['x'], g.end + C.GRACE + 1), /écoulé/);
  assert.ok(!C.due(s, g.end + 100));
  assert.ok(C.tick(s, g.end + C.GRACE));
  assert.strictEqual(g.phase, 'check');
  // correction : « Panda » refusé par 2 sur 3, « Pompier » refusé par 1 seul (gardé)
  assert.throws(() => C.reject(s, 'p0', 1, 'p0', true), /propre/);
  assert.throws(() => C.reject(s, 'p0', 3, 'p1', true), /rien à refuser/);
  C.reject(s, 'p1', 1, 'p0', true); C.reject(s, 'p2', 1, 'p0', true); C.reject(s, 'p3', 3, 'p0', true);
  C.reject(s, 'p3', 1, 'p0', true); C.reject(s, 'p3', 1, 'p0', false); // change d'avis
  assert.deepStrictEqual(g.rej['1|p0'], ['p1', 'p2']);
  assert.ok(C.refused(s, 1, 'p0') && !C.refused(s, 3, 'p0'));
  ['p0', 'p1', 'p2'].forEach(id => C.done(s, id, true, 0));
  assert.strictEqual(g.phase, 'check');
  C.reject(s, 'p2', 0, 'p3', true); // revoir sa copie annule son « fini »
  assert.ok(!g.ok.p2);
  C.reject(s, 'p2', 0, 'p3', false);
  C.done(s, 'p2', true, 0); C.done(s, 'p3', true, 0);
  assert.strictEqual(g.phase, 'reveal');
  const c = (ci, id) => g.res.cells[ci + '|' + id];
  // Pays : Pérou ×2 (partagé), Portugal unique, Paris unique
  assert.deepStrictEqual([c(0, 'p0').pts, c(0, 'p1').pts, c(0, 'p2').pts, c(0, 'p3').pts], [5, 5, 10, 10]);
  // Animal : Panda refusé ; Pingouin, Panthère, Poney uniques
  assert.strictEqual(c(1, 'p0').st, 'rej');
  assert.deepStrictEqual([c(1, 'p1').pts, c(1, 'p2').pts, c(1, 'p3').pts], [10, 10, 10]);
  // Prénom : Zoé mauvaise lettre, p3 vide
  assert.strictEqual(c(2, 'p2').st, 'letter'); assert.strictEqual(c(2, 'p3').st, 'empty');
  assert.deepStrictEqual([c(2, 'p0').pts, c(2, 'p1').pts], [10, 10]);
  // Métier : Pompier, Plombier, Peintre
  assert.deepStrictEqual([c(3, 'p0').pts, c(3, 'p2').pts, c(3, 'p3').pts], [10, 10, 10]);
  assert.deepStrictEqual(g.res.pts, { p0: 25, p1: 25, p2: 30, p3: 30 });
  assert.strictEqual(C.player(s, 'p3').score, 30);
  assert.strictEqual(C.player(s, 'p3').found, 3);
  // manche suivante : autre lettre
  C.next(s, 5000, rnd);
  assert.strictEqual(s.game.i, 1); assert.notStrictEqual(s.game.letter, 'P');
  C.next(s, 0, rnd); // pas en phase résultats : rien
  assert.strictEqual(s.game.i, 1);
}

// seule bonne réponse de la catégorie : 15 ; 2 joueurs : un refus suffit
{
  const s = mk(2);
  C.start(s, 0, rnd);
  const g = s.game; g.letter = 'B'; g.list = ['Ville', 'Fruit'];
  C.write(s, 'p0', ['Brest', 'Banane'], g.start);
  C.write(s, 'p1', ['', 'Bof'], g.start);
  C.toCheck(s, g.start + 5000);
  C.reject(s, 'p0', 1, 'p1', true);
  C.done(s, 'p0', true); C.done(s, 'p1', true);
  assert.deepStrictEqual(g.res.pts, { p0: 30, p1: 0 });
  assert.strictEqual(g.res.cells['0|p0'].st, 'alone');
}

// personne n'écrit : résultats directs ; lettres sans répétition ; lettres difficiles
{
  const s = mk(3); C.setSettings(s, { n: 10 });
  C.start(s, 0, rnd);
  const L = [];
  for (let i = 0; i < 10; i++) {
    L.push(s.game.letter);
    C.tick(s, s.game.end + C.GRACE);
    assert.strictEqual(s.game.phase, 'reveal');
    C.next(s, 0, rnd);
  }
  assert.strictEqual(new Set(L).size, 10);
  assert.ok(L.every(l => !C.HARD.includes(l)));
  assert.strictEqual(s.game.phase, 'end');
  const h = mk(2); C.setSettings(h, { hard: true, n: 10 }); C.start(h, 0, rnd);
  const all = new Set();
  for (let i = 0; i < 26; i++) { all.add(h.game.letter); h.game.phase = 'reveal'; h.game.i = 0; C.next(h, 0, rnd); }
  assert.ok([...all].some(l => C.HARD.includes(l)));
}

// catégories : pas de répétition d'une manche à l'autre, mélange classiques / originales
{
  const s = mk(2); C.setSettings(s, { k: 10, n: 10 });
  C.start(s, 0, rnd);
  const seenCats = new Set(s.game.list);
  assert.ok(s.game.list.filter(c => K.classique.includes(c)).length >= 5);
  for (let i = 0; i < 5; i++) { s.game.phase = 'reveal'; C.next(s, 0, rnd); s.game.list.forEach(c => { assert.ok(!seenCats.has(c), c); seenCats.add(c); }); }
  const t = mk(2); C.setSettings(t, { cats: 'classique', k: 10, n: 10 }); C.start(t, 0, rnd);
  for (let i = 0; i < 9; i++) { assert.ok(t.game.list.every(c => K.classique.includes(c))); t.game.phase = 'reveal'; C.next(t, 0, rnd); } // la liste se recycle sans erreur
}

// mode geek : jamais plus d'un tiers de catégories d'un même groupe ; « tout » mélange les trois listes
{
  for (const k of [4, 6, 10]) {
    const s = mk(2); C.setSettings(s, { cats: 'geek', k, n: 10 }); C.start(s, 0, rnd);
    for (let i = 0; i < 9; i++) {
      const L = s.game.list, per = {};
      assert.strictEqual(new Set(L).size, k);
      L.forEach(c => { assert.ok(K.geek.includes(c)); per[C.group(c)] = (per[C.group(c)] || 0) + 1; });
      assert.ok(Math.max(...Object.values(per)) <= Math.ceil(k / 3), JSON.stringify(per));
      s.game.phase = 'reveal'; C.next(s, 0, rnd);
    }
  }
  assert.strictEqual(C.pool('tout').length, K.classique.length + K.fun.length + K.geek.length);
  const t = mk(2); C.setSettings(t, { cats: 'tout', k: 10 }); C.start(t, 0, rnd);
  assert.ok(t.game.list.filter(c => K.classique.includes(c)).length >= 5);
}

// doublons indiqués à la main, bonus « seul·e » désactivable
{
  const s = mk(4); C.setSettings(s, { alone: false });
  assert.strictEqual(s.settings.alone, false);
  C.start(s, 0, rnd);
  const g = s.game; g.letter = 'P'; g.list = ['Pokémon', 'Pays'];
  C.write(s, 'p0', ['Pikachu', 'Pérou'], g.start); C.write(s, 'p1', ['Pikatchu', ''], g.start);
  C.write(s, 'p2', ['Psykokwak', ''], g.start); C.write(s, 'p3', ['Pikachou', ''], g.start);
  C.toCheck(s, g.start);
  assert.throws(() => C.link(s, 'p0', 1, 'p0', 'p1', true), /même catégorie/);
  C.link(s, 'p2', 0, 'p0', 'p1', true); C.link(s, 'p0', 0, 'p3', 'p1', true); // p0 ~ p1 ~ p3 (en chaîne)
  C.link(s, 'p2', 0, 'p2', 'p3', true); C.link(s, 'p2', 0, 'p3', 'p2', false); // lié puis délié
  assert.ok(C.linked(g, 0, 'p1', 'p0') && !C.linked(g, 0, 'p2', 'p3'));
  assert.deepStrictEqual(C.groups(s, 0, C.valid(s, 0)).p0.sort(), ['p1', 'p3']);
  C.reveal(s, 0);
  assert.deepStrictEqual(g.res.pts, { p0: 15, p1: 5, p2: 10, p3: 5 }); // Pérou seul : 10 sans le bonus
  assert.strictEqual(g.res.cells['1|p0'].st, 'unique');
  const t = mk(2); C.start(t, 0, rnd); assert.strictEqual(t.game.alone, true); // bonus actif par défaut
}

// relance de la manche, départs
{
  const s = mk(3);
  C.start(s, 0, rnd);
  const l0 = s.game.letter;
  C.reroll(s, 100, rnd);
  assert.strictEqual(s.game.i, 0); assert.notStrictEqual(s.game.letter, l0);
  const g = s.game; g.letter = 'M'; g.list = ['Pays'];
  C.write(s, 'p0', ['Mali'], g.start); C.write(s, 'p1', ['Maroc'], g.start); C.write(s, 'p2', ['Mexique'], g.start);
  C.toCheck(s, g.start);
  C.reject(s, 'p2', 0, 'p0', true); C.reject(s, 'p0', 0, 'p2', true);
  C.done(s, 'p0', true); C.done(s, 'p1', true);
  C.removePlayer(s, 'p2', 0); // le dernier part : ses refus disparaissent, on compte
  assert.strictEqual(g.phase, 'reveal');
  assert.deepStrictEqual(g.res.pts, { p0: 10, p1: 10 });
  C.removePlayer(s, 'p1', 0);
  assert.strictEqual(s.game, null); // moins de 2 joueurs : retour au salon
}

console.log('Tac au Bac ! : tous les tests passent');
