// Tests du blind test « Air Connu ! » : node tests/air.test.js
const A = require('../air/jeu.js');
const C = require('../air/chansons.js');
const assert = require('assert');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = A.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) A.join(s, 'p' + i, 'Joueur' + i); return s; };
const info = { u: 'https://x/a.mp3', img: 'https://x/a.jpg' };

// banque : 16 catégories, champs remplis, pas de doublon dans une catégorie
assert.ok(C.ids().length >= 450 && C.CATS.length === 16);
for (const c of C.CATS) {
  const seen = new Set();
  for (const id of C.ids([c.k])) { const x = C.get(id); assert.ok(x.t && x.a && (c.solo ? !x.y || x.y > 1900 : x.y > 1900 && x.y < 2030), id); if (c.solo) assert.ok(/^[\w-]{11}$/.test(x.yt || ''), 'yt ' + id); const k = A.norm(x.t); assert.ok(!seen.has(k), 'doublon ' + id); seen.add(k); }
}

// correction tolérante
const J = (t, a, x, extra) => A.judge(Object.assign({ t, a }, extra || {}), x);
assert.deepStrictEqual(J('Hey Jude', 'The Beatles', 'hey jude des beatles'), { t: true, a: true });
assert.deepStrictEqual(J('Hey Jude', 'The Beatles', 'Beatles'), { t: false, a: true });
assert.deepStrictEqual(J('Bohemian Rhapsody', 'Queen', 'bohemian rapsody'), { t: true, a: false });
assert.deepStrictEqual(J('Que je t\'aime', 'Johnny Hallyday', 'hallyday'), { t: false, a: true });
assert.deepStrictEqual(J('Comme d\'habitude', 'Claude François', 'comme dhabitude de claude francois'), { t: true, a: true });
assert.deepStrictEqual(J('Libérée, délivrée', 'La Reine des neiges', 'let it go', { ta: ['Let It Go'] }), { t: true, a: false });
assert.deepStrictEqual(J('Mamma Mia', 'ABBA', 'dancing queen'), { t: false, a: false });
assert.deepStrictEqual(J('Uptown Funk', 'Mark Ronson', 'bruno mars', { aa: ['Bruno Mars'] }), { t: false, a: true });
assert.deepStrictEqual(J('Get Lucky', 'Daft Punk & Pharrell Williams', 'pharrell williams'), { t: false, a: true });
assert.deepStrictEqual(J('Si', 'Zaz', 'sia'), { t: false, a: false });

// partie en mode buzzer
{
  const s = mk(3); A.start(s, C, 1000, rnd);
  const g = s.game;
  assert.strictEqual(g.total, 15); assert.strictEqual(g.list.length, 21); assert.strictEqual(g.phase, 'load');
  assert.strictEqual(new Set(g.list.map(x => x.k)).size, 21);
  // extrait introuvable : remplacé par une chanson de réserve
  const first = g.list[0].k; A.dropTrack(s, 0, 2000); assert.notStrictEqual(g.list[0].k, first); assert.strictEqual(g.list.length, 20);
  A.setTrack(s, 0, info, 3000);
  assert.strictEqual(g.phase, 'play'); assert.strictEqual(g.t0, 3000 + A.PREP);
  const song = A.current(s);
  assert.throws(() => A.buzz(s, 'p1', 3100), /Pas encore/);
  const t = g.t0 + 5000;
  A.buzz(s, 'p1', t);
  assert.strictEqual(g.play, false); assert.strictEqual(g.pos, 5000);
  assert.throws(() => A.buzz(s, 'p2', t + 10), /plus rapide/);
  // p1 trouve l'artiste seulement : la musique reprend
  A.guess(s, 'p1', song.a, t + 2000);
  assert.strictEqual(A.found(g, 'a'), 'p1'); assert.strictEqual(g.play, true); assert.ok(!g.out.includes('p1'));
  assert.strictEqual(g.end, g.t0 + (g.dur * 1000 - 5000));
  // p2 se trompe : il ne peut plus buzzer
  A.buzz(s, 'p2', g.t0 + 100); A.guess(s, 'p2', 'zzzz', g.t0 + 500);
  assert.ok(g.out.includes('p2')); assert.throws(() => A.buzz(s, 'p2', g.t0 + 600), /déjà tenté/);
  // p0 laisse filer le temps
  A.buzz(s, 'p0', g.t0 + 700); assert.ok(A.due(s, g.buzz.until + 400)); A.tick(s, g.buzz.until + 400);
  assert.ok(g.out.includes('p0'));
  // p1 trouve le titre : réponse
  A.buzz(s, 'p1', g.t0 + 100); A.guess(s, 'p1', song.t, g.t0 + 900);
  assert.strictEqual(g.phase, 'reveal');
  assert.strictEqual(s.players.find(p => p.id === 'p1').score, 2);
  // correction par l'hôte : la réponse de p2 (avant celle de p1) était le bon titre → le point du titre passe à p2
  A.fix(s, 1, 't', true);
  assert.strictEqual(s.players.find(p => p.id === 'p2').score, 1); assert.strictEqual(s.players.find(p => p.id === 'p1').score, 1);
  assert.strictEqual(s.players.find(p => p.id === 'p2').ok, 1);
  A.fix(s, 1, 't', false); assert.strictEqual(s.players.find(p => p.id === 'p1').score, 2); assert.strictEqual(s.players.find(p => p.id === 'p2').ok, 0);
  // chanson suivante → load → … → fin
  A.next(s, 100000); assert.strictEqual(g.phase, 'load'); assert.strictEqual(g.i, 1);
  let tt = 100000;
  while (g.phase !== 'end') {
    if (g.phase === 'load') A.setTrack(s, g.i, info, tt);
    tt += 60000; assert.ok(A.tick(s, tt)); // fin d'extrait → réponse
    if (g.phase === 'reveal') { tt += A.AUTO_MS + 10; A.tick(s, tt); }
  }
  assert.strictEqual(g.total, 15); assert.strictEqual(s.used.length, 15);
  // rejouer : pas les mêmes chansons
  const before = new Set(s.used); A.start(s, C, tt, rnd);
  assert.ok(s.game.list.every(x => !before.has(x.k)));
}

// tout le monde écrit : 3/2/1 selon l'ordre
{
  const s = mk(4); A.setSettings(s, { mode: 'ecrit', n: 10 }); A.start(s, C, 0, rnd); A.setTrack(s, 0, info, 0);
  const g = s.game, song = A.current(s), t = g.t0 + 1000;
  A.guess(s, 'p2', song.t, t);
  A.guess(s, 'p0', 'n’importe quoi', t + 100);
  A.guess(s, 'p0', song.t + ' ' + song.a, t + 200);
  A.guess(s, 'p1', song.t, t + 300);
  A.guess(s, 'p3', song.t, t + 400);
  assert.ok(A.complete(g, 'p0') && !A.complete(g, 'p1'));
  assert.throws(() => A.guess(s, 'p1', '', t + 500), /Écris/);
  A.guess(s, 'p1', song.a, t + 600); A.guess(s, 'p2', song.a, t + 700);
  assert.strictEqual(g.phase, 'play');
  A.guess(s, 'p3', song.a, t + 800);
  assert.strictEqual(g.phase, 'reveal'); // tout le monde a tout trouvé
  const sc = id => s.players.find(p => p.id === id).score;
  assert.deepStrictEqual(['p0', 'p1', 'p2', 'p3'].map(sc), [2 + 3, 1 + 2, 3 + 1, 1 + 1]);
}

// playlist Deezer
{
  const s = mk(2);
  assert.throws(() => A.setPlaylist(s, { id: 1, nom: 'x', tr: [{ dz: 1, t: 'a', a: 'b' }] }), /pas assez/);
  A.setPlaylist(s, { id: 9, nom: 'Ma playlist', tr: Array.from({ length: 30 }, (_, i) => ({ dz: 100 + i, t: 'Titre ' + i, a: 'Artiste ' + i })) });
  A.setSettings(s, { n: 10 }); A.start(s, C, 0, rnd);
  assert.ok(s.game.list.every(x => x.dz >= 100)); assert.strictEqual(s.game.list.length, 16);
}
{ const s = mk(1); A.setSettings(s, { son: 'tous' }); assert.strictEqual(s.settings.son, 'tous'); A.start(s, C, 0, rnd); assert.strictEqual(s.game.son, 'tous'); A.setSettings(s, { son: 'radio' }); assert.strictEqual(s.settings.son, 'tous'); }
// playlist YouTube
{
  const s = mk(2);
  const tr = Array.from({ length: 20 }, (_, i) => ({ yt: 'abcdefghij' + String.fromCharCode(65 + i), t: 'Titre ' + i, a: 'Artiste ' + i })).concat([{ yt: 'mauvais', t: 'x', a: 'y' }]);
  A.setPlaylist(s, { id: 'PLx', nom: 'Playlist YouTube', yt: true, tr });
  assert.strictEqual(s.settings.pl.yt, true); assert.strictEqual(s.settings.pl.tr.length, 20); assert.ok(!s.settings.pl.tr[0].dz);
  A.setSettings(s, { n: 10 }); A.start(s, C, 0, rnd);
  assert.ok(s.game.list.every(x => /^abcdefghij/.test(x.yt) && x.k === 'yt' + x.yt));
  A.setTrack(s, 0, { u: 'yt:' + s.game.list[0].yt }, 1000); assert.strictEqual(s.game.phase, 'play');
}
// Dokkan : catégorie à part, il faut le personnage ET le type
{
  assert.ok(!C.ids().some(id => id.startsWith('dok.')), 'dok hors de « Tout mélanger »');
  const ids = C.ids(['dok']); assert.ok(ids.length > 300);
  const x = C.get(ids.find(id => /Bardock/.test(C.get(id).t)));
  assert.strictEqual(x.b, 1); assert.ok(x.yt);
  assert.deepStrictEqual(A.judge(x, 'bardock'), { t: false, a: false });
  assert.deepStrictEqual(A.judge(x, x.a), { t: false, a: false });
  assert.deepStrictEqual(A.judge(x, 'bardock str'), { t: false, a: false }, 'sans la transformation : refusé');
  assert.deepStrictEqual(A.judge(x, 'super saiyan bardock str'), { t: true, a: true });
  assert.deepStrictEqual(A.judge(x, 'ssj bardock pui'), { t: true, a: true });
  const duo = C.get(ids.find(id => /^Gohan & Piccolo/.test(C.get(id).t)));
  assert.deepStrictEqual(A.judge(duo, 'gohan ' + duo.a), { t: false, a: false }, 'un seul des deux');
  assert.deepStrictEqual(A.judge(duo, 'piccolo et gohan ' + duo.a), { t: true, a: true });
  const s3 = C.get(ids.find(id => /^Super Saiyan 3 Goku - /.test(C.get(id).t)));
  assert.deepStrictEqual(A.judge(s3, 'ssj3 goku ' + s3.a), { t: true, a: true });
  assert.deepStrictEqual(A.judge(s3, 'super saiyan goku ' + s3.a), { t: false, a: false });
  const s = mk(2); A.setSettings(s, { cats: ['dok'], n: 10 }); A.start(s, C, 0, rnd);
  assert.ok(s.game.list.every(y => y.yt && y.b === 1));
}
// artistes invités : un point de plus chacun
{
  const id = C.ids(['i10']).find(i => C.get(i).t === 'Get Lucky'), x = C.get(id);
  assert.deepStrictEqual(x.ft, ['Pharrell Williams', 'Nile Rodgers']);
  assert.deepStrictEqual(A.judge(x, 'get lucky daft punk pharrell'), { t: true, a: true, f0: true, f1: false });
  const s = mk(2); s.settings.cats = ['i10']; A.start(s, C, 0, rnd);
  s.game.list[0] = Object.assign({}, x, { k: id }); s.game.list[0].c = 'i10';
  A.setTrack(s, 0, { u: 'x' }, 0); const T0 = s.game.t0; A.buzz(s, s.players[0].id, T0 + 1000);
  A.guess(s, s.players[0].id, 'get lucky pharrell williams', T0 + 1500);
  assert.strictEqual(s.game.phase, 'play');
  A.buzz(s, s.players[1].id, T0 + 3000); A.guess(s, s.players[1].id, 'daft punk et nile rodgers', T0 + 3500);
  assert.strictEqual(s.game.phase, 'reveal', 'tout trouvé → réponse');
  assert.strictEqual(s.game.gain[s.players[0].id], 2); assert.strictEqual(s.game.gain[s.players[1].id], 2);
  A.fix(s, 1, 'f1', false); assert.strictEqual(s.game.gain[s.players[1].id], 1);
}
// l'hôte corrige une réponse fausse du site : essais rejugés, correction gardée pour les parties suivantes
{
  const s = mk(2); s.settings.cats = ['i80']; A.start(s, C, 0, rnd);
  const g = s.game, k = g.list[0].k, [p1, p2] = s.players.map(p => p.id);
  A.setTrack(s, 0, { u: 'x', src: 'https://www.youtube.com/watch?v=abc', nom: 'Toto - Africa (Official Video)' }, 0);
  assert.strictEqual(g.src, 'https://www.youtube.com/watch?v=abc'); assert.strictEqual(g.srcn, 'Toto - Africa (Official Video)');
  A.buzz(s, p1, g.t0 + 1000); A.guess(s, p1, 'africa toto', g.t0 + 1500);
  if (g.phase === 'play') A.skip(s, g.t0 + 2000);
  assert.strictEqual(g.phase, 'reveal');
  assert.throws(() => A.amend(s, { t: '', a: 'x' }, 5000), /titre/);
  A.amend(s, { t: 'Africa', a: 'Toto', ft: '' }, 5000);
  assert.strictEqual(A.current(s).t, 'Africa'); assert.strictEqual(g.gain[p1], 2); assert.strictEqual(s.players[0].score, 2);
  A.amend(s, { t: 'Rosanna', a: 'Toto', ft: 'David Paich' }, 5000);
  assert.strictEqual(g.gain[p1], 1); assert.strictEqual(s.players[0].score, 1); assert.deepStrictEqual(A.current(s).ft, ['David Paich']);
  assert.deepStrictEqual(s.fixes[k], { t: 'Rosanna', a: 'Toto', ft: ['David Paich'] });
  A.toLobby(s); s.settings.n = 40; A.start(s, C, 0, rnd);
  const again = s.game.list.find(x => x.k === k);
  if (again) { assert.strictEqual(again.t, 'Rosanna'); assert.deepStrictEqual(again.ft, ['David Paich']); }
  void p2;
}
console.log('air : tous les tests passent');
