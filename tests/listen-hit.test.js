// Tests de « Listen Hit » : node tests/listen-hit.test.js
const H = require('../listen-hit/jeu.js'), N = require('../listen-hit/sons.js'), assert = require('assert');
const x = (i, k) => ({ k: k || 'yt', ref: 'abcdefghij' + i, start: 12.34, dur: 20, t: 'Titre ' + i, a: 'Auteur ' + i });
const rd = (id, theme) => ({ id, theme, alt: 'averse; orage', clue: 'Couvrez-vous', ex: [0, 1, 2, 3].map(i => x(i)) });
const mk = () => {
  const s = H.newRoom('ABCDE', 'CLE', 'h', 'Boris', 0);
  H.join(s, 'a', 'Ana'); H.join(s, 'b', 'Bob'); H.join(s, 'c', 'Cyd');
  H.addTeam(s, 't1', 'Rouges'); H.addTeam(s, 't2', ''); H.setTeam(s, 'a', 't1'); H.setTeam(s, 'b', 't2'); H.setTeam(s, 'c', 't2');
  H.saveRound(s, rd('r1', 'La pluie')); H.saveRound(s, rd('r2', 'Les couleurs')); return s;
};
// version de la page (les pages ouvertes se mettent à jour quand elle change) : après une modification, node tests/listen-hit.test.js --version
{
  const fs = require('fs'), d = __dirname + '/../listen-hit/', html = fs.readFileSync(d + 'index.html', 'utf8');
  const at = v => html.replace(/(name="version" content=")\w+/, '$1' + v).replace(/\.js\?v=\w+/g, '.js?v=' + v);
  const h = require('crypto').createHash('sha1').update(at('0'));
  ['sync', 'jeu', 'sons', 'idees', 'atelier', 'notes', 'app'].forEach(f => h.update(fs.readFileSync(d + f + '.js')));
  const good = at(h.digest('hex').slice(0, 8));
  if (process.argv.includes('--version')) fs.writeFileSync(d + 'index.html', good);
  else assert.ok(html === good, 'version à mettre à jour : node tests/listen-hit.test.js --version');
}
let s = mk();
// préparation
assert.throws(() => H.join(s, 'z', 'ana')); assert.throws(() => H.addTeam(s, 't3', 'rouges'));
H.setTeam(s, 'h', 't1'); assert.strictEqual(H.player(s, 'h').team, null, 'l’animateur ne joue pas');
assert.throws(() => H.addHost(s, 'c', 'faux')); assert.throws(() => H.removePlayer(s, 'h'));
H.addHost(s, 'ordi', 'CLE', 'Boris'); assert.ok(H.isHost(s, 'ordi') && H.nameOf(s, 'ordi') === 'Boris 2');
assert.strictEqual(s.rounds[0].ex[0].start, 12.3);
assert.strictEqual(H.cleanEx({ k: 'yt', ref: '"><img>' }), null);
H.saveRound(s, { id: 'r3', theme: '', ex: [x(1)] }); assert.deepStrictEqual(H.missing(s.rounds[2]), ['le thème', '3 extraits']);
H.toggleRound(s, 'r2'); assert.strictEqual(H.playable(s).length, 1); H.toggleRound(s, 'r2');
H.moveRound(s, 'r2', -1); assert.strictEqual(s.rounds[0].id, 'r2'); H.moveRound(s, 'r2', 1);
// partie
H.start(s, 1000, 'h'); const g = s.game;
assert.ok(g.phase === 'intro' && g.order.length === 2); assert.throws(() => H.removeRound(s, 'r1'));
H.next(s, 1000); assert.strictEqual(g.phase, 'step');
assert.strictEqual(g.end, 1000 + H.PREP + 20000 + 60000, 'une minute après la fin de l’extrait');
assert.throws(() => H.act(s, 't1', 'p', 'pluie', 'a', 1500), /Écoutez/);
assert.throws(() => H.act(s, 't2', 'p', 'pluie', 'a', 9000), /équipe/);
H.act(s, 't1', 'i', '', 'a', 9000); assert.deepStrictEqual(H.hints(H.hist(s), 't1'), [0]);
assert.throws(() => H.act(s, 't1', 'p', 'pluie', 'a', 9100), /déjà joué/, 'indice OU proposition');
H.act(s, 't2', 'p', 'le soleil', 'c', 9200); assert.ok(g.phase === 'step' && g.end && g.au, 'tout le monde a joué : l’extrait et le chrono continuent'); H.next(s, 9300); assert.strictEqual(g.phase, 'judge', 'l’animateur passe à la suite');
assert.strictEqual(H.props(s)[0].ok, false);
H.next(s, 9300); assert.ok(g.phase === 'point' && H.score(s, 't2') === 0);
H.next(s, 9400); assert.ok(g.phase === 'step' && g.step === 1);
H.act(s, 't1', 'p', 'les chansons sur la pluie', 'a', 20000);
assert.ok(!H.due(s, g.end) && H.due(s, g.end + 2000)); H.tick(s, g.end + 2000);
assert.ok(g.phase === 'judge' && H.props(s)[0].ok, 'pré-coché juste'); H.next(s, 1e5);
assert.strictEqual(H.score(s, 't1'), 3);
H.next(s, 1e5); assert.strictEqual(g.step, 2); assert.throws(() => H.act(s, 't1', 'p', 'x', 'a', 1.1e5), /déjà trouvé/);
H.act(s, 't2', 'x', '', 'b', 1.1e5); H.next(s, 1.1e5); assert.strictEqual(g.phase, 'point', 'personne n’a proposé : rien à juger');
H.next(s, 2e5); H.act(s, 't2', 'p', 'arroser', 'h', 2.1e5); H.next(s, 2.1e5); H.judge(s, 't2', true); H.next(s, 2.2e5);
assert.strictEqual(H.score(s, 't2'), 1, '4e extrait : 1 point, jugé juste par l’animateur');
H.next(s, 2.3e5); assert.strictEqual(g.phase, 'reveal'); H.setPts(s, 't2', 2); assert.strictEqual(H.score(s, 't2'), 2);
H.replay(s, 3, 2.4e5); assert.strictEqual(g.au.j, 3);
H.next(s, 3e5); assert.ok(g.phase === 'intro' && g.r === 1); H.next(s, 3e5);
H.replay(s, 2, 3.1e5); assert.strictEqual(g.au.j, 0, 'pas d’extrait à venir');
const e = g.end; H.addTime(s, 30, 3.1e5); assert.strictEqual(g.end, e + 30000);
H.act(s, 't1', 'p', 'couleur', 'a', 3.1e5); H.act(s, 't2', 'p', 'Couleurs !', 'b', 3.1e5); H.next(s, 3.1e5); H.next(s, 3.2e5);
assert.ok(H.score(s, 't1') === 7 && H.score(s, 't2') === 6, 'plusieurs équipes au même extrait'); H.next(s, 3.3e5); assert.strictEqual(g.phase, 'reveal');
H.next(s, 3.4e5); assert.strictEqual(g.phase, 'end'); assert.strictEqual(H.ranking(s)[0].t.id, 't1');
assert.strictEqual(s.rounds.length, 3); H.stop(s); H.removeRound(s, 'r1');
// salon : tirage au sort, joueurs restants, équipes fixées
{
  const a = H.newRoom('ABCDE', 'CLE', 'h', 'Boris', 0); for (let i = 0; i < 20; i++) H.join(a, 'p' + i, 'J' + i);
  H.addTeam(a, 't1', 'Rouges'); H.setTeam(a, 'p0', 't1');
  const sizes = () => a.teams.map(t => H.members(a, t.id).length).sort().join();
  for (let k = 0; k < 50; k++) { H.draw(a, 6); assert.strictEqual(sizes(), '3,3,3,3,4,4'); assert.ok(a.teams[0].name === 'Rouges' && new Set(a.teams.map(t => t.id)).size === 6 && !H.player(a, 'h').team); }
  const seen = new Set(); for (let k = 0; k < 60; k++) { H.draw(a, 6); seen.add(H.player(a, 'p0').team); } assert.strictEqual(seen.size, 6, 'chacun peut tomber partout');
  H.draw(a, 4); assert.strictEqual(sizes(), '5,5,5,5'); assert.throws(() => H.draw(a, 1)); assert.throws(() => H.draw(a, 21));
  const was = H.player(a, 'p1').team; H.setTeam(a, 'p2', null); H.setTeam(a, 'p3', null); H.dealFree(a); assert.ok(sizes() === '5,5,5,5' && H.player(a, 'p1').team === was, 'les joueurs déjà placés ne bougent pas');
  H.setSettings(a, { lock: '1' }); assert.ok(a.settings.lock === true); assert.throws(() => H.pickTeam(a, 'p1', null)); H.setTeam(a, 'p1', null); H.luck(a, 'p1'); assert.strictEqual(sizes(), '5,5,5,5');
  H.setSettings(a, { talk: 90 }); assert.ok(a.settings.lock); H.setSettings(a, { lock: '0' }); H.pickTeam(a, 'p1', null); assert.ok(!H.player(a, 'p1').team);
  a.game = { phase: 'step' }; assert.throws(() => H.draw(a, 2));
}
// paires forcées
{
  const a = H.newRoom('ABCDE', 'CLE', 'h', 'Boris', 0); for (let i = 0; i < 20; i++) H.join(a, 'p' + i, 'J' + i);
  H.togglePair(a, 'p0', 'p1'); H.togglePair(a, 'p2', 'p3'); H.togglePair(a, 'p3', 'p4'); H.togglePair(a, 'p5', 'p6'); H.togglePair(a, 'h', 'p7');
  const tm = i => H.player(a, 'p' + i).team, sizes = () => a.teams.map(t => H.members(a, t.id).length).sort().join(), seen = new Set(); assert.strictEqual(H.pairs(a).length, 4);
  for (let k = 0; k < 200; k++) { H.draw(a, 4); assert.ok(tm(0) === tm(1) && tm(2) === tm(3) && tm(3) === tm(4) && tm(5) === tm(6) && sizes() === '5,5,5,5'); seen.add(a.teams.findIndex(t => t.id === tm(0))); }
  assert.strictEqual(seen.size, 4, 'la paire tombe dans toutes les équipes');
  H.setTeam(a, 'p1', null); H.dealFree(a); assert.strictEqual(tm(0), tm(1)); H.setTeam(a, 'p1', null); H.luck(a, 'p1'); assert.strictEqual(tm(0), tm(1));
  H.togglePair(a, 'p1', 'p0'); H.removePlayer(a, 'p3'); assert.strictEqual(H.pairs(a).length, 1); H.draw(a, 5); assert.strictEqual(sizes(), '3,4,4,4,4');
}
// deux animateurs sur la même manche : chacun ne change que ce qu'il a touché
{
  const a = mk(), base = JSON.parse(JSON.stringify(a.rounds[0])), ed = JSON.parse(JSON.stringify(base));
  a.rounds[0].lvl = 6; a.rounds[0].ex[3].t = 'Autre'; ed.theme = 'La mer'; ed.ex[0] = null;
  H.saveRound(a, H.mergeRound(base, ed, a.rounds[0])); const r = a.rounds[0];
  assert.ok(r.lvl === 6 && r.theme === 'La mer' && r.ex[0] === null && r.ex[3].t === 'Autre');
  const b2 = JSON.parse(JSON.stringify(r)), e2 = JSON.parse(JSON.stringify(r)); delete e2.lvl;
  H.saveRound(a, H.mergeRound(b2, e2, a.rounds[0])); assert.ok(!a.rounds[0].lvl, 'on peut toujours enlever le niveau');
}
// tout le monde a trouvé au 1er extrait : l'animateur peut faire écouter la suite, sans chrono ni points
{
  const a = mk(); H.start(a, 0, 'h'); const g = a.game; H.next(a, 0);
  H.act(a, 't1', 'p', 'pluie', 'a', 5000); H.act(a, 't2', 'p', 'averse', 'b', 5000); H.next(a, 5500); H.next(a, 6000); assert.strictEqual(g.phase, 'point');
  H.more(a, 7000); assert.ok(g.phase === 'step' && g.step === 1 && g.au.j === 1); assert.ok(!H.due(a, 9e9), 'pas de fin automatique');
  H.next(a, 8000); assert.ok(g.phase === 'step' && g.step === 2); H.next(a, 9000); H.next(a, 9500); assert.strictEqual(g.phase, 'reveal');
  assert.ok(H.score(a, 't1') === 4 && H.score(a, 't2') === 4);
}
// classement caché par défaut, points bonus à tout moment
{
  const a = mk(); H.addBonus(a, 't1', 1); assert.strictEqual(H.score(a, 't1'), 0, 'pas de bonus hors partie');
  H.start(a, 0, 'h'); assert.ok(!a.game.board); H.setBoard(a, true); H.addBonus(a, 't2', 1); H.addBonus(a, 't2', '1'); H.addBonus(a, 't1', -1);
  assert.ok(a.game.board && H.score(a, 't2') === 2 && H.score(a, 't1') === 0 && H.ranking(a)[0].t.id === 't2');
  H.next(a, 0); assert.ok(!a.game.board && H.bonus(a, 't2') === 2, 'le classement se referme, le bonus reste'); H.addBonus(a, 't2', -1); assert.strictEqual(H.score(a, 't2'), 1);
}
// annuler la dernière étape
{
  const a = mk(); H.start(a, 0, 'h'); const g = a.game; assert.ok(!H.canBack(a)); H.next(a, 0);
  const end = g.end, t0 = g.au.t0; H.act(a, 't1', 'p', 'pluie', 'a', 5000); H.next(a, 6000); assert.strictEqual(g.phase, 'judge');
  H.back(a, 9000); assert.ok(g.phase === 'step' && g.end === end + 3000 && g.au.t0 === t0 + 3000 && H.hist(a).acts[0].t1.x === 'pluie', 'le chrono, l’extrait et les réponses reviennent');
  H.next(a, 10000); H.next(a, 11000); assert.strictEqual(H.score(a, 't1'), 4); H.addBonus(a, 't2', 1); H.back(a, 12000);
  assert.ok(g.phase === 'judge' && H.score(a, 't1') === 0 && H.score(a, 't2') === 1, 'les points repartent, le bonus reste');
  H.next(a, 13000); H.reveal(a, 14000); H.back(a, 15000); assert.ok(g.phase === 'point'); H.reveal(a, 15000); H.setPts(a, 't2', 2);
  H.next(a, 16000); assert.strictEqual(g.r, 1); H.back(a, 17000); assert.ok(g.r === 0 && g.phase === 'reveal' && g.hist.length === 1 && H.score(a, 't2') === 3);
  H.next(a, 18000); H.next(a, 18000); H.tick(a, g.end + 2000); assert.strictEqual(g.phase, 'point'); H.back(a, 5e5); assert.ok(g.phase === 'step' && g.end === 530000, 'après la fin du temps : 30 s de plus');
  H.reveal(a, 5e5); H.next(a, 5e5); assert.strictEqual(g.phase, 'end'); H.back(a, 5e5); assert.strictEqual(g.phase, 'reveal'); assert.ok(g.undo.length <= 10 && JSON.stringify(a).length < 20000);
}
// réponses validées pendant le chrono : l'équipe le sait et marque tout de suite
{
  const a = mk(); H.start(a, 0, 'h'); const g = a.game; H.next(a, 0); H.act(a, 't1', 'p', 'parapluies', 'a', 5000);
  H.judge(a, 't1', true); assert.ok(H.judged(a) && H.foundAt(H.hist(a), 't1') < 0 && H.searching(a).length === 2 && H.score(a, 't1') === 4);
  H.judge(a, 't1', false); assert.strictEqual(H.score(a, 't1'), 0, 'corrigé'); H.judge(a, 't1', true);
  { const e = JSON.parse(JSON.stringify(a)); H.undo(e, 't1'); assert.strictEqual(H.score(e, 't1'), 0, 'réponse effacée, points aussi'); H.next(a, 5500); assert.strictEqual(H.score(a, 't1'), 4); H.back(a, 5600); }
  H.judge(a, 't1', true); assert.ok(!H.judged(a), 'retoucher enlève l’avis'); H.judge(a, 't1', true); H.act(a, 't2', 'p', 'pluie', 'b', 6000); assert.ok(!H.judged(a));
  const b = JSON.parse(JSON.stringify(a)); H.next(b, 7000); assert.ok(b.game.phase === 'judge' && H.props(b).every(x => x.ok), 'il en reste une : écran de validation, avis gardé');
  H.judge(a, 't2', false); const c = JSON.parse(JSON.stringify(a)); H.tick(c, g.end + 2000); assert.strictEqual(c.game.phase, 'judge', 'à la fin du chrono, l’animateur garde la main');
  H.next(a, 7000); assert.ok(g.phase === 'point' && H.score(a, 't1') === 4 && H.score(a, 't2') === 0); H.back(a, 8000); assert.ok(g.phase === 'step' && H.judged(a) && H.score(a, 't1') === 4);
  const d = JSON.parse(JSON.stringify(c)); H.judge(d, 't1', false); H.next(d, 1e6); assert.strictEqual(H.score(d, 't1'), 0, 'changement d’avis à la validation');
}
// bonus décimaux
{
  const a = mk(); H.start(a, 0, 'h'); H.addBonus(a, 't1', .5); H.addBonus(a, 't1', .25); for (let i = 0; i < 3; i++) H.addBonus(a, 't2', .1);
  assert.ok(H.score(a, 't1') === .75 && H.score(a, 't2') === .3 && H.num(.75) === '0,75' && H.num(4) === '4'); H.addBonus(a, 't1', -2); assert.strictEqual(H.score(a, 't1'), 0);
}
// pause et reprise, des jours plus tard
{
  const J = 3 * 864e5, a = mk(); H.start(a, 0, 'h'); H.next(a, 0); H.act(a, 't1', 'p', 'pluie', 'a', 5000); H.addBonus(a, 't2', .5);
  const g0 = JSON.parse(JSON.stringify(a.game)), t = g0.au.t0 + 5000; H.pause(a, t); assert.ok(!a.game && a.paused && !H.due(a, J));
  assert.throws(() => H.draw(a, 2), /pause/); assert.throws(() => H.removeRound(a, 'r1'), /jouée/);
  H.saveRound(a, rd('r3', 'Le feu')); H.removeRound(a, 'r2');
  const b = JSON.parse(JSON.stringify(a)); H.resume(a, J, 'h'); const g = a.game;
  assert.ok(!a.paused && g.phase === 'step' && g.au.t0 > J && g.t1 === g.au.t0 && g.end === g.au.t0 + 20000 + 60000, 'extrait interrompu : il repart du début');
  assert.ok(g.order.join() === 'r1,r3' && H.score(a, 't2') === .5 && H.hist(a).acts[0].t1.x === 'pluie'); H.next(a, J + 1); H.back(a, J + 2); assert.strictEqual(g.phase, 'step');
  b.paused.at = g0.end - 10000; H.resume(b, J, 'h'); assert.ok(!b.game.au && b.game.end === J + 30000, 'au moins 30 s à la reprise');
  H.pause(b, J); H.start(b, J, 'h'); assert.ok(!b.paused && b.game.r === 0);
}
// notes d'équipe : fusion de deux saisies simultanées
{
  const { merge, caret } = require('../listen-hit/notes.js');
  assert.strictEqual(merge('pluie', 'pluie ?', 'pluie'), 'pluie ?'); assert.strictEqual(merge('pluie', 'pluie', 'la pluie'), 'la pluie');
  assert.strictEqual(merge('un deux trois', 'UN deux trois', 'un deux TROIS'), 'UN deux TROIS'); assert.strictEqual(merge('un deux trois', 'un deux TROIS', 'UN deux trois'), 'UN deux TROIS');
  assert.strictEqual(merge('a', 'a\neau', 'a\nfeu'), 'a\nfeu\neau', 'deux ajouts au même endroit : rien de perdu');
  assert.strictEqual(merge('', 'eau', 'eau'), 'eau'); assert.strictEqual(merge('abc', '', 'abcd'), 'd');
  assert.strictEqual(caret('mer', 'la mer', 3), 6); assert.strictEqual(caret('mer', 'mer bleue', 1), 1);
}
// manche tuto : jouée normalement, sans points
{
  const a = mk(); H.saveRound(a, Object.assign({}, a.rounds[0], { lvl: 6 })); H.start(a, 0, 'h'); H.next(a, 0);
  H.act(a, 't1', 'p', 'pluie', 'a', 5000); H.act(a, 't2', 'p', 'averse', 'b', 5000); H.next(a, 5500); H.next(a, 6000);
  assert.ok(H.foundAt(H.hist(a), 't1') === 0 && H.score(a, 't1') === 0); H.next(a, 7000); assert.strictEqual(a.game.phase, 'reveal');
  H.setPts(a, 't1', 4); assert.strictEqual(H.score(a, 't1'), 0); H.next(a, 8000); H.next(a, 8000);
  H.act(a, 't1', 'p', 'couleurs', 'a', 13000); H.act(a, 't2', 'x', '', 'b', 13000); H.next(a, 13500); H.next(a, 14000); assert.strictEqual(H.score(a, 't1'), 4, 'la manche suivante compte');
}
// sauvegarde dans un fichier
{
  const a = mk(), so = { r: 32000, n: 8, b: 'AAAAAAA=' }; let k = 0; const uid = () => 'neuf' + (++k);
  a.rounds[0].ex[1] = { k: 'f', ref: 's-abcdef', start: 0, dur: 5, t: 'Son', a: '' }; a.rounds[0].ex[2] = { k: 'f', ref: 's-perdu', start: 0, dur: 5, t: 'Perdu', a: '' }; a.rounds[1].off = true; H.saveRound(a, Object.assign({}, a.rounds[1], { lvl: '5' })); H.saveRound(a, Object.assign({}, a.rounds[0], { lvl: 9 })); assert.ok(a.rounds[1].lvl === 5 && !('lvl' in a.rounds[0]));
  const f = H.fromFile(JSON.parse(JSON.stringify(H.toFile(a, { 's-abcdef': so }))), uid), x1 = f.rounds[0].ex[1];
  assert.ok(f.nom === a.nom && f.rounds.length === 2 && f.rounds[1].off && f.rounds[1].lvl === 5 && f.rounds[0].id !== 'r1');
  assert.deepStrictEqual(f.sons[x1.ref], so); assert.strictEqual(f.rounds[0].ex[2], null, 'son absent du fichier : à refaire'); assert.deepStrictEqual(f.rounds[0].ex[0], a.rounds[0].ex[0]);
  const b = H.newRoom('ZZZZZ', 'K', 'h', 'B', 0); H.addRounds(b, f.rounds); assert.strictEqual(H.playable(b).length, 0); assert.strictEqual(b.rounds[0].theme, 'La pluie');
  for (const bad of [null, {}, { app: 'autre', rounds: [] }]) assert.throws(() => H.fromFile(bad, uid), /sauvegarde/);
  assert.throws(() => H.addRounds(b, Array(40).fill(f.rounds[0])));
}
// ressemblance
for (const [t, a, ok] of [['La pluie', 'pluies', 1], ['La pluie', 'orage', 1], ['Les jours de la semaine', 'jour semaine', 1], ['Le téléphone', 'telefone', 1], ['Le feu', 'jeu', 0], ['L’espace', 'l’espace', 1], ['La pluie', '', 0]]) assert.strictEqual(H.matches({ theme: t, alt: 'averse, orage' }, a), !!ok, t + ' / ' + a);
// liens YouTube
const V = 'dQw4w9WgXcQ';
for (const u of ['https://youtu.be/' + V + '?si=a&t=43', 'https://www.youtube.com/watch?v=' + V + '&t=43s', 'https://m.youtube.com/watch?app=desktop&v=' + V, 'https://youtube.com/shorts/' + V + '?feature=share', 'https://music.youtube.com/watch?v=' + V]) assert.strictEqual(N.ytId(u), V, u);
assert.strictEqual(N.ytId('https://www.youtube.com/@chaine'), null); assert.strictEqual(N.ytTime('https://youtu.be/x?t=1m3s'), 63); assert.strictEqual(N.ytTime('https://youtu.be/x?si=b&t=43'), 43);
assert.deepStrictEqual(N.ytTitle('Rihanna - Umbrella (Official Video)', 'x'), { a: 'Rihanna', t: 'Umbrella' });
// compression des sons : durée et fidélité
const r = 44100, f = Float32Array.from({ length: r * 3 }, (_, i) => .5 * Math.sin(i * 2 * Math.PI * 440 / r));
const p = N.pack([f, f], r, 1, 1.5), u = N.unpack(p); assert.strictEqual(u.length, 48000); let er = 0, si = 0;
for (let i = 200; i < u.length; i++) { const q = f[Math.round(r + i * r / 32000)] * .92 / .5 * 32767; er += (u[i] - q) ** 2; si += q * q; }
assert.ok(10 * Math.log10(si / er) > 20, 'rapport signal/bruit');
// sons longs : morceaux sous la limite de la base (400 000 caractères)
(async () => {
  const base = {}, room = { pub: async (c, o) => { if (o && JSON.stringify(o).length >= 400000) return false; if (o) base[c] = o; else delete base[c]; return true; }, sub: (c, f) => { setTimeout(() => f(base[c] || null)); return () => {}; } };
  const son = { r: 32000, n: 1280000, b: Array.from({ length: 853334 }, (_, i) => String.fromCharCode(65 + i % 26)).join('') };
  assert.ok(await N.publish(room, 's-long', son)); assert.strictEqual(Object.keys(base).length, 3);
  assert.deepStrictEqual(await N.fetchSon(room, 's-long'), son); N.drop(room, 's-long'); await 0; assert.strictEqual(Object.keys(base).length, 0);
  console.log('Listen Hit : tous les tests passent.');
})();
