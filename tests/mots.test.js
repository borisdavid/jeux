// Tests des règles de « Qui est l’espion ? » : node tests/mots.test.js
const J = require('../mots/jeu.js');
const assert = require('assert');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = J.newRoom('ABCD', 'p0', 'Alice'); for (let i = 1; i < n; i++) J.join(s, 'p' + i, 'Joueur' + i); return s; };
const roles = s => Object.fromEntries(s.players.map(p => [p.id, J.secret(s, p.id).r]));
const speakAll = s => { while (s.round.phase === 'clues') J.clue(s, s.round.order[s.round.turn], 'indice'); };
const voteAll = (s, target) => { for (const id of s.round.alive) J.vote(s, id, id === target ? s.round.alive.find(x => x !== id) : target); };

// composition
assert.deepStrictEqual(J.compo(mk(3)), { n: 3, sosies: 1, fantome: 0, init: 2 });
assert.deepStrictEqual(J.compo(mk(6)), { n: 6, sosies: 1, fantome: 1, init: 4 });
assert.deepStrictEqual(J.compo(mk(8)), { n: 8, sosies: 2, fantome: 1, init: 5 });
{ const s = mk(4); s.settings.sosies = 3; s.settings.fantome = true; const c = J.compo(s); assert.ok(c.sosies + c.fantome <= 1, 'pas trop d’imposteurs'); }
assert.throws(() => J.startRound(mk(2)), /3 joueurs/);
assert.throws(() => J.join(mk(3), 'x', 'alice'), /déjà pris/);

// manche complète : les initiés gagnent
for (let t = 0; t < 30; t++) {
  const s = mk(6); J.startRound(s, rnd);
  const r = roles(s), w = J.words(s);
  assert.notStrictEqual(w.init, w.sosie);
  assert.strictEqual(Object.values(r).filter(x => x === 'fantome').length, 1);
  assert.notStrictEqual(r[s.round.order[0]], 'fantome', 'le Fantôme ne commence pas');
  for (const p of s.players) { const sc = J.secret(s, p.id); assert.strictEqual(sc.w, sc.r === 'init' ? w.init : sc.r === 'sosie' ? w.sosie : null); }
  s.players.forEach(p => J.seen(s, p.id));
  assert.strictEqual(s.round.phase, 'clues');
  let guard = 0;
  while (s.round.phase !== 'end' && guard++ < 20) {
    if (s.round.phase === 'result') J.nextLap(s);
    speakAll(s);
    assert.strictEqual(s.round.phase, 'vote');
    const target = s.round.alive.find(id => r[id] !== 'init');
    voteAll(s, target);
    if (s.round.phase === 'guess') J.guess(s, target, 'mauvais mot');
  }
  assert.strictEqual(s.round.winner, 'init');
  for (const p of s.players) assert.strictEqual(p.score, r[p.id] === 'init' ? 2 : 0);
}

// le Fantôme devine le mot
{ const s = mk(5); J.startRound(s, rnd); const r = roles(s), w = J.words(s);
  J.startClues(s); speakAll(s);
  const f = Object.keys(r).find(id => r[id] === 'fantome'); voteAll(s, f);
  assert.strictEqual(s.round.phase, 'guess');
  assert.throws(() => J.guess(s, 'zz', 'x'), /Seul le Fantôme/);
  J.guess(s, f, '  LE ' + w.init.toUpperCase() + 's ');
  assert.strictEqual(s.round.winner, 'fantome'); assert.strictEqual(J.player(s, f).score, 8); }

// les imposteurs gagnent quand il ne reste qu'un initié
{ const s = mk(4); J.startRound(s, rnd); const r = roles(s); J.startClues(s);
  let guard = 0;
  while (s.round.phase !== 'end' && guard++ < 10) { if (s.round.phase === 'result') J.nextLap(s); speakAll(s); voteAll(s, s.round.alive.find(id => r[id] === 'init')); }
  assert.strictEqual(s.round.winner, 'imp');
  const so = Object.keys(r).find(id => r[id] === 'sosie'); assert.strictEqual(J.player(s, so).score, 5); }

// égalité : revote entre ex æquo puis personne ne sort
{ const s = mk(4); J.startRound(s, rnd); J.startClues(s); speakAll(s);
  const [a, b, c, d] = s.round.alive;
  J.vote(s, a, b); J.vote(s, b, a); J.vote(s, c, a); J.vote(s, d, b);
  assert.deepStrictEqual(s.round.candidates.sort(), [a, b].sort()); assert.strictEqual(s.round.phase, 'vote');
  assert.throws(() => J.vote(s, a, c), /visé/);
  J.vote(s, a, b); J.vote(s, b, a); J.vote(s, c, a); J.vote(s, d, b);
  assert.strictEqual(s.round.phase, 'result'); assert.strictEqual(s.round.last.id, null); assert.strictEqual(s.round.alive.length, 4);
  J.nextLap(s); assert.strictEqual(s.round.lap, 2); assert.strictEqual(s.round.phase, 'clues'); }

// un joueur quitte la partie pendant les indices
{ const s = mk(6); J.startRound(s, rnd); J.startClues(s); const who = s.round.order[3];
  J.clue(s, s.round.order[0], 'a'); J.removePlayer(s, who);
  assert.ok(!s.round.alive.includes(who)); assert.strictEqual(s.round.phase === 'clues' || s.round.phase === 'end', true);
  if (s.round.phase === 'clues') { speakAll(s); assert.strictEqual(s.round.phase, 'vote'); } }

// secrets non lisibles en clair
{ const s = mk(5); J.startRound(s, rnd); const w = J.words(s); assert.ok(!JSON.stringify(s).includes(w.init)); }

assert.strictEqual(J.norm('L’Arc-en-ciel'), J.norm('arc en ciel'));
console.log('OK : règles de « Qui est l’espion ? »');
// choix des catégories
{ const s = mk(4); s.settings.cats = ['Enfance', 'Pays & villes'];
  for (let i = 0; i < 20; i++) { J.startRound(s, rnd); assert.ok(s.settings.cats.includes(s.round.cat)); s.round = null; }
  console.log('OK : catégories'); }
// devinette : articles en double, pluriels, mots finissant par s
assert.strictEqual(J.norm('le Le Parrain'), J.norm('Le Parrain'));
assert.strictEqual(J.norm('Bruno Marss'), J.norm('Bruno Mars'));
// toutes les paires : deux mots distincts, même une fois normalisés
{ const M = require('../mots/mots.js'); for (const p of M.LISTE) assert.notStrictEqual(J.norm(p.a), J.norm(p.b), p.a + ' / ' + p.b); console.log('OK : ' + M.LISTE.length + ' paires'); }
// plusieurs tours d'indices avant le vote
{ const s = mk(4); s.settings.tours = 2; J.startRound(s, rnd); J.startClues(s);
  const first = s.round.order.slice();
  for (const id of first) J.clue(s, id, 'a' + id);
  assert.strictEqual(s.round.phase, 'clues'); assert.strictEqual(s.round.pass, 2); assert.strictEqual(s.round.turn, 0);
  for (const id of first) J.clue(s, id, 'b' + id);
  assert.strictEqual(s.round.phase, 'vote');
  assert.strictEqual(s.round.clues[first[0]], 'a' + first[0] + ' · b' + first[0]);
  voteAll(s, s.round.alive[0]); if (s.round.phase === 'guess') J.guess(s, s.round.last.id, 'x');
  if (s.round.phase === 'result') { J.nextLap(s); assert.strictEqual(s.round.pass, 1); }
  console.log('OK : tours d’indices'); }
// corrections partagées de la liste
{ const M = require('../mots/mots.js'); const p0 = M.LISTE[0], k0 = J.keyOf(p0.a, p0.b, p0.cat), p1 = M.LISTE[1], k1 = J.keyOf(p1.a, p1.b, p1.cat);
  let f = J.fixEdit(null, k0, 'Pomme', 'Poire');
  assert.deepStrictEqual(J.pairs(f, null).find(p => p.key === k0).a, 'Pomme');
  assert.throws(() => J.fixEdit(f, k0, 'Thé', 'the'), /différents/);
  f = J.fixDelete(f, k1); assert.ok(!J.pairs(f, null).some(p => p.key === k1));
  assert.strictEqual(J.pairs(f, null).length, M.LISTE.length - 1);
  f = J.fixRestore(f, k1); assert.strictEqual(J.pairs(f, null).length, M.LISTE.length);
  f = J.fixEdit(f, k0, p0.a, p0.b); assert.ok(!(k0 in f.edit), 'revenir au mot d’origine efface la correction');
  f = J.fixAdd(f, 'Enfance', 'Lego', 'Playmobil', 'id1');
  // une partie sur la seule paire ajoutée
  const all = J.pairs(f, ['Enfance']).filter(p => !p.added); for (const p of all) J.fixDelete(f, p.key);
  const s = mk(4); s.settings.cats = ['Enfance']; J.startRound(s, rnd, f);
  const w = J.words(s); assert.deepStrictEqual([w.init, w.sosie].sort(), ['Lego', 'Playmobil']); assert.strictEqual(w.key, 'x:id1');
  f = J.fixEdit(f, 'x:id1', 'Lego', 'Kapla'); assert.strictEqual(f.add[0].b, 'Kapla');
  f = J.fixDelete(f, 'x:id1'); assert.strictEqual(f.add.length, 0);
  console.log('OK : corrections de la liste'); }
// deux paires identiques dans deux catégories restent indépendantes
{ const M = require('../mots/mots.js'); const twins = M.LISTE.filter(p => p.a === 'Goku' && p.b === 'Vegeta'); assert.strictEqual(twins.length, 2);
  const f = J.fixDelete(null, J.keyOf('Goku', 'Vegeta', 'Dragon Ball')); assert.strictEqual(J.pairs(f, null).filter(p => p.a === 'Goku' && p.b === 'Vegeta').length, 1); console.log('OK : clés par catégorie'); }
// mode un seul téléphone : la table désigne l'éliminé ; le mot de l'éliminé n'est pas dévoilé
{ const s = mk(5); J.startRound(s, rnd); J.startClues(s); speakAll(s);
  const r = roles(s), t = Object.keys(r).find(id => r[id] === 'sosie');
  J.pick(s, null); assert.strictEqual(s.round.phase, 'result'); assert.strictEqual(s.round.alive.length, 5);
  J.nextLap(s); speakAll(s); J.pick(s, t);
  assert.strictEqual(s.round.last.id, t); assert.ok(!('word' in s.round.last)); assert.ok(!('word' in s.round.out[0]));
  console.log('OK : choix direct et mot caché'); }
// changer de mot : vote à la majorité, mêmes rôles, nouvelle paire
{ const s = mk(5); J.startRound(s, rnd); J.startClues(s); J.clue(s, s.round.order[0], 'x');
  const before = roles(s), w0 = J.words(s), [a, b, c, d] = s.round.alive;
  J.skipPropose(s, a); assert.ok(s.round.skip); J.skipVote(s, b, true);
  assert.ok(s.round.skip, '2 oui sur 5 : pas encore');
  J.skipVote(s, c, true);
  assert.ok(!s.round.skip); assert.strictEqual(s.round.phase, 'reveal'); assert.deepStrictEqual(roles(s), before);
  const w1 = J.words(s); assert.notStrictEqual(w1.init + w1.sosie, w0.init + w0.sosie);
  for (const id of s.round.alive) { const x = J.secret(s, id); assert.strictEqual(x.w, x.r === 'init' ? w1.init : x.r === 'sosie' ? w1.sosie : null); }
  assert.deepStrictEqual(s.round.clues, {});
  J.skipPropose(s, a); J.skipVote(s, b, false); J.skipVote(s, c, false); assert.ok(s.round.skip); J.skipVote(s, d, false); assert.ok(!s.round.skip, '3 non : vote annulé');
  // la manche se joue ensuite normalement
  s.round.alive.forEach(id => J.seen(s, id)); speakAll(s); const t = s.round.alive.find(id => before[id] !== 'init'); voteAll(s, t);
  if (s.round.phase === 'guess') { J.guess(s, t, J.words(s).init); assert.strictEqual(s.round.winner, 'fantome'); }
  console.log('OK : changer de mot'); }
// la proposition du Fantôme n'est pas enregistrée dans l'état partagé
{ const s = mk(5); J.startRound(s, rnd); J.startClues(s); speakAll(s);
  const r = roles(s), f = Object.keys(r).find(id => r[id] === 'fantome'); voteAll(s, f);
  J.guess(s, f, 'motsecretdufantome'); assert.ok(!JSON.stringify(s).includes('motsecretdufantome')); console.log('OK : proposition du Fantôme secrète'); }
// historique des votes
{ const s = mk(4); J.startRound(s, rnd); J.startClues(s); speakAll(s);
  const [a, b, c, d] = s.round.alive;
  J.vote(s, a, b); J.vote(s, b, a); J.vote(s, c, a); J.vote(s, d, b);
  assert.strictEqual(s.round.voteLog.length, 1); assert.ok(s.round.voteLog[0].tie);
  J.vote(s, a, b); J.vote(s, b, a); J.vote(s, c, b); J.vote(s, d, b);
  assert.strictEqual(s.round.voteLog.length, 2); assert.strictEqual(s.round.voteLog[1].out, b); assert.ok(s.round.voteLog[1].revote);
  assert.strictEqual(s.round.voteLog[1].votes[c], b); console.log('OK : historique des votes'); }
// nouveau mot à chaque vote, mêmes rôles
{ const s = mk(7); J.setSettings(s, { newword: true }); J.startRound(s, rnd); J.startClues(s); speakAll(s);
  const roles = {}, w1 = J.words(s).init; for (const p of s.players) roles[p.id] = J.secret(s, p.id).r;
  const init = s.round.alive.find(id => roles[id] === 'init');
  voteAll(s, init); assert.strictEqual(s.round.phase, 'result');
  J.nextLap(s, rnd); assert.strictEqual(s.round.phase, 'reveal'); assert.strictEqual(s.round.lap, 2);
  assert.ok(!s.round.alive.includes(init)); assert.notStrictEqual(J.words(s).init, w1);
  for (const id of s.round.alive) { assert.strictEqual(J.secret(s, id).r, roles[id]); if (roles[id] !== 'fantome') assert.ok(J.secret(s, id).w); }
  assert.strictEqual(s.round.history.length, 1); console.log('OK : nouveau mot à chaque vote'); }
// le Fantôme ne commence jamais un tour, même après plusieurs votes
{ for (let k = 0; k < 30; k++) { const s = mk(6); J.setSettings(s, { fantome: true, newword: k % 2 === 1 }); J.startRound(s, Math.random);
  let guard = 0;
  while (s.round.phase !== 'end' && guard++ < 10) {
    for (const id of s.round.alive) if (!s.round.seen[id]) J.seen(s, id);
    if (s.round.phase === 'reveal') J.startClues(s);
    assert.notStrictEqual(J.secret(s, s.round.order[0]).r, 'fantome');
    speakAll(s); const t = s.round.alive.find(id => J.secret(s, id).r === 'init'); voteAll(s, t);
    if (s.round.phase === 'result') J.nextLap(s, Math.random);
  } }
  console.log('OK : le Fantôme ne commence jamais'); }
