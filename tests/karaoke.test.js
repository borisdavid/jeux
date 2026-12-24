// Tests de « Au Micro ! » (file d'attente du karaoké) : node tests/karaoke.test.js
const K = require('../karaoke/jeu.js');
const assert = require('assert');
let n = 0; const id = () => 's' + (++n);
const titles = s => s.queue.map(i => s.songs[i].title);

// liens YouTube
for (const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ?si=abc', 'https://m.youtube.com/watch?feature=share&v=dQw4w9WgXcQ&t=3',
  'https://www.youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 'https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=x', 'dQw4w9WgXcQ', ' https://www.youtube.com/live/dQw4w9WgXcQ?feature=s '])
  assert.strictEqual(K.ytId(u), 'dQw4w9WgXcQ', u);
assert.strictEqual(K.ytId('https://vimeo.com/123'), '');
assert.strictEqual(K.ytId(''), '');

// création, saisie
const s = K.newRoom('ABCDE', 'h', 'Boris', 'Karaoké de Noël', 0);
assert.strictEqual(s.name, 'Karaoké de Noël');
assert.throws(() => K.setPerson(s, 'x', '  '), /prénom/);
K.setPerson(s, 'a', 'Alice', 1); K.setPerson(s, 'b', 'Bob', 1);
assert.throws(() => K.addSong(s, { title: '', singer: 'Bob' }, 'b', 1, id()), /titre/);
assert.throws(() => K.addSong(s, { title: 'X', singer: ' ' }, 'b', 1, id()), /qui chante/);
assert.throws(() => K.addSong(s, { title: 'X', singer: 'Bob', yt: 'https://vimeo.com/1' }, 'b', 1, id()), /lien/);

n = 0;
// tour par tour : chacun son tour, dans l'ordre d'arrivée
K.addSong(s, { title: 'A1', singer: 'Alice', yt: 'https://youtu.be/aaaaaaaaaaa' }, 'a', 2, id());
K.addSong(s, { title: 'A2', singer: 'Alice' }, 'a', 3, id());
K.addSong(s, { title: 'A3', singer: 'alice' }, 'a', 4, id());
K.addSong(s, { title: 'B1', singer: 'Bob', with: 'Alice' }, 'b', 5, id());
K.addSong(s, { title: 'B2', singer: 'Bob' }, 'b', 6, id());
K.addSong(s, { title: 'C1', singer: 'Chloé et Boris' }, 'h', 7, id()); // ajoutée par Boris pour Chloé
assert.deepStrictEqual(titles(s), ['A1', 'B1', 'C1', 'A2', 'B2', 'A3']);
assert.strictEqual(s.songs.s1.yt, 'aaaaaaaaaaa');
assert.ok(K.duplicate(s, ' a1 !', '') && !K.duplicate(s, 'Z', ''));

// la soirée avance : Alice a chanté, un nouveau venu passe avant son 2e tour
K.next(s, 100, 'h');
assert.strictEqual(s.now.id, 's1'); assert.strictEqual(s.songs.s1.st, 'now');
K.next(s, 200, 'h');
assert.deepStrictEqual(s.done, ['s1']); assert.strictEqual(s.songs.s4.st, 'now');
K.addSong(s, { title: 'D1', singer: 'David' }, 'h', 210, id());
assert.deepStrictEqual(titles(s), ['C1', 'D1', 'A2', 'B2', 'A3']);
// sans tour par tour : à la fin
K.setSettings(s, { fair: false }, 'h');
K.addSong(s, { title: 'D2', singer: 'David' }, 'h', 220, id());
assert.deepStrictEqual(titles(s).slice(-1), ['D2']);
K.reorderFair(s, 'h');
assert.deepStrictEqual(titles(s), ['C1', 'D1', 'A2', 'B2', 'D2', 'A3']);
K.setSettings(s, { fair: true }, 'h');
assert.throws(() => K.setSettings(s, { fair: false }, 'a'), /organisateur/);

// droits : par défaut tout le monde pilote (et peut corriger un lien) ; en mode fermé, chacun ses chansons
K.setSettings(s, { open: false }, 'h');
assert.throws(() => K.editSong(s, 's2', { title: 'Pirate' }, 'b'), /ajoutée/);
assert.throws(() => K.next(s, 300, 'b'), /organisateur/);
K.editSong(s, 's2', { yt: 'https://youtu.be/bbbbbbbbbbb' }, 'a');
assert.strictEqual(s.songs.s2.yt, 'bbbbbbbbbbb'); assert.strictEqual(s.songs.s2.title, 'A2');
K.editSong(s, 's2', { yt: '' }, 'a'); assert.strictEqual(s.songs.s2.yt, '');
K.setSettings(s, { open: true }, 'h');

// je chante aussi
K.joinSong(s, 's6', 'Bob'); assert.strictEqual(s.songs.s6.with, 'Bob');
assert.throws(() => K.joinSong(s, 's6', 'bob'), /déjà/);
K.joinSong(s, 's6', 'Alice'); assert.strictEqual(s.songs.s6.with, 'Bob, Alice');
K.leaveSong(s, 's6', 'bob'); assert.strictEqual(s.songs.s6.with, 'Alice');

// télécommande
K.move(s, 's3', 0, 'b'); assert.strictEqual(s.queue[0], 's3');
K.pause(s, true, 'b'); assert.ok(s.now.paused);
K.restart(s, 1000, 'b'); assert.ok(!s.now.paused && s.now.seq === 1 && s.now.at === 1000 - K.INTRO);
K.skipIntro(s, 1000, 'b'); assert.strictEqual(s.now.at, 1000 - K.INTRO);
const cur = s.now.id, nx = s.queue[0];
K.postpone(s, 2000, 'b');
assert.strictEqual(s.now.id, nx); assert.strictEqual(s.queue[0], cur);
K.playNow(s, 's8', 2100, 'b');
assert.strictEqual(s.now.id, 's8'); assert.strictEqual(s.queue[0], nx);
assert.throws(() => K.removeSong(s, 's8', 'h'), /en ce moment/);
K.stop(s, 'b'); assert.strictEqual(s.now, null); assert.strictEqual(s.queue[0], 's8');
// deux écrans qui finissent la même vidéo : un seul saut
K.next(s, 3000, 'tv', null); const first = s.now.id;
assert.ok(K.next(s, 3100, 'tv', first)); assert.ok(!K.next(s, 3100, 'tv', first));
// bis
K.requeue(s, 's1', 'a'); assert.ok(s.queue.includes('s1') && !s.done.includes('s1'));
K.removeSong(s, 's1', 'a'); assert.ok(!s.songs.s1 && !s.queue.includes('s1'));
// fin de la file
while (s.queue.length) K.next(s, 4000, 'h');
K.next(s, 5000, 'h'); assert.strictEqual(s.now, null);
assert.strictEqual(new Set(s.done).size, s.done.length);
// organisateur
K.setHost(s, 'a', 'h'); assert.ok(K.isHost(s, 'a'));
assert.throws(() => K.setHost(s, 'h', 'h'), /organisateur/);

assert.strictEqual(K.searchQuery('Toxic', 'Britney Spears'), 'Toxic Britney Spears karaoké');
console.log('karaoke : ok');

// mode points
{
  const s = K.newRoom('ABCDE', 'h', 'Boris', 'Test', 0);
  K.setPerson(s, 'a', 'Alice', 1);
  K.addSong(s, { title: 'X', singer: 'Alice & Boris' }, 'a', 1, 'x');
  K.addSong(s, { title: 'Y', singer: 'Boris' }, 'h', 2, 'y');
  assert.ok(!K.scoresFor(s, s.songs.x, 'Alice'));
  assert.throws(() => K.setSettings(s, { points: true }, 'a'), /organisateur/);
  K.setSettings(s, { points: true }, 'h');
  assert.ok(K.scoresFor(s, s.songs.x, 'alice') && K.scoresFor(s, s.songs.x, 'Boris') && !K.scoresFor(s, s.songs.x, 'Chloé'));
  K.setSettings(s, { all: true }, 'h'); assert.ok(K.scoresFor(s, s.songs.x, 'Chloé'));
  assert.ok(!K.addScore(s, 'x', 'a', { pts: 9000, sec: 2 })); // trop court
  assert.ok(K.addScore(s, 'x', 'a', { pts: 6000, j: 80, t: 50, p: 100, sec: 60 }));
  assert.ok(!K.addScore(s, 'x', 'a', { pts: 5000, sec: 60 })); // on garde la meilleure
  K.addScore(s, 'x', 'h', { pts: 99999, sec: 60 }); assert.strictEqual(s.scores.x.h.pts, 10000);
  K.addScore(s, 'y', 'h', { pts: 3000, sec: 60 });
  assert.deepStrictEqual(K.songScores(s, 'x').map(r => r.id), ['h', 'a']);
  const b = K.board(s);
  assert.deepStrictEqual(b.map(r => [r.name, r.best, r.total, r.n]), [['Boris', 10000, 13000, 2], ['Alice', 6000, 6000, 1]]);
  assert.throws(() => K.addScore(s, 'zz', 'a', { pts: 1, sec: 9 }), /introuvable/);
}

// notation de la voix (micro.js) avec des sons de synthèse
{
  const M = require('../karaoke/micro.js');
  const sr = 48000, N = 2048;
  let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const tone = (f, ph) => { const b = new Float32Array(N); for (let i = 0; i < N; i++) { const t = (ph + i) / sr; b[i] = 0.3 * (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(4 * Math.PI * f * t) + 0.3 * Math.sin(6 * Math.PI * f * t)) + rnd() * 0.03; } return b; };
  const quiet = () => Float32Array.from({ length: N }, () => rnd() * 0.03);
  for (const f of [98, 220, 440, 880]) assert.ok(Math.abs(M.detectPitch(tone(f, 0), sr).f - f) < f * 0.01, 'hauteur ' + f);
  assert.strictEqual(M.noteName(M.midiOf(440)), 'La'); assert.strictEqual(M.noteName(M.midiOf(261.63)), 'Do');
  const notes = [0, 2, 4, 5, 7, 9, 11, 12].map(x => 220 * 2 ** (x / 12));
  const run = gen => { const sc = M.Scorer(); for (let k = 0; k < 600; k++) sc.push(M.detectPitch(k % 40 < 34 ? gen(k) : quiet(), sr)); return sc.result(); };
  const good = run(k => tone(notes[Math.floor(k / 17) % 8], k * 2400));
  const short = run(k => tone(notes[Math.floor(k / 4) % 8], k * 2400));
  const off = run(k => tone(notes[Math.floor(k / 17) % 8] * 2 ** (0.4 / 12), k * 2400));
  const slide = run(k => tone(220 * 2 ** ((k % 100) / 50), k * 2400));
  assert.ok(good.pts > 9000 && good.j > 90 && good.t > 90, JSON.stringify(good));
  assert.ok(short.t < 20 && short.pts < good.pts, JSON.stringify(short));
  assert.ok(off.j < 20 && off.pts < good.pts, JSON.stringify(off));
  assert.ok(slide.pts < 3000, JSON.stringify(slide));
  assert.strictEqual(run(() => quiet()).pts, 0);
}
console.log('karaoke (points) : ok');
