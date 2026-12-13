// Tests du quiz « Ça Buzze ! » : node tests/quiz.test.js
const Q = require('../quiz/jeu.js');
const B = require('../quiz/questions.js');
const assert = require('assert');
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = n => { const s = Q.newRoom('ABCD', 'p0', 'Alice', 0); for (let i = 1; i < n; i++) Q.join(s, 'p' + i, 'Joueur' + i); return s; };
const disp = (s, origIdx) => s.game.list[s.game.i].o.indexOf(origIdx); // position affichée d'une réponse

// banque de questions : 4 réponses distinctes, pas de doublon
const seen = new Set();
for (const id of B.ids()) { const q = B.get(id); assert.strictEqual(q.a.length, 4, id); assert.strictEqual(new Set(q.a).size, 4, id); assert.ok(!seen.has(q.q), 'doublon ' + q.q); seen.add(q.q); }
for (const id of B.estIds()) assert.ok(isFinite(B.get(id).n), id);
assert.ok(B.ids().length >= 1000 && B.CATS.length >= 12);
for (const l of [1, 2, 3]) assert.ok(B.ids(null, l).length >= 240, 'niveau ' + l);

// joueurs
assert.throws(() => Q.join(mk(2), 'x', 'alice'), /déjà pris/);
{ const s = mk(3); Q.removePlayer(s, 'p0'); assert.strictEqual(s.hostId, 'p1'); }

// partie classique : 15 questions dont 3 estimations, jamais en premier
{
  const s = mk(3); Q.start(s, B, 1000, rnd);
  const g = s.game;
  assert.strictEqual(g.list.length, 15);
  assert.strictEqual(g.list.filter(x => x.id.startsWith('est.')).length, 3);
  assert.ok(!g.list[0].id.startsWith('est.'));
  assert.strictEqual(new Set(g.list.map(x => x.id)).size, 15);
  // trop tôt
  assert.throws(() => Q.answer(s, B, 'p0', 0, 1000), /Pas encore/);
  const t0 = g.t0;
  Q.answer(s, B, 'p0', 0, t0);                 // juste, instantané → 1000
  Q.answer(s, B, 'p1', 0, t0 + 10000);         // juste, à mi-temps → 750
  assert.strictEqual(g.phase, 'question');
  assert.ok(!Q.tick(s, B, t0 + 11000));
  Q.answer(s, B, 'p2', 2, t0 + 12000);         // faux → reveal automatique (tout le monde a répondu)
  assert.strictEqual(g.phase, 'reveal');
  assert.deepStrictEqual(s.players.map(p => p.score), [1000, 750, 0]);
  assert.throws(() => Q.answer(s, B, 'p2', 0, t0 + 12500), /Trop tard/);
  // enchaînement automatique
  assert.ok(!Q.tick(s, B, t0 + 12000 + 1000));
  assert.ok(Q.tick(s, B, t0 + 12000 + Q.AUTO_MS));
  assert.strictEqual(g.i, 1); assert.strictEqual(g.phase, 'question');
  // fin du temps sans réponse
  assert.ok(Q.tick(s, B, g.end + 400));
  assert.strictEqual(g.phase, 'reveal');
  Q.pause(s); assert.ok(!Q.tick(s, B, g.end + 100000));
  // jusqu'à la fin, en répondant aux estimations
  let now = g.end + 100000;
  Q.next(s, now);
  while (g.phase !== 'end') {
    const q = Q.current(s, B);
    if (q.t === 'est') {
      now = g.t0;
      Q.answer(s, B, 'p0', q.n, now);          // exact → 1000 + 200
      Q.answer(s, B, 'p1', q.n * 2 + 10, now);  // loin → 3e
      Q.answer(s, B, 'p2', q.n * 1.1 + 1, now); // proche → 2e
      assert.deepStrictEqual(g.gain, { p0: 1200, p2: 700, p1: 400 });
      assert.deepStrictEqual(g.rank, ['p0', 'p2', 'p1']);
    } else { now = g.end + 400; Q.tick(s, B, now); }
    assert.strictEqual(g.phase, 'reveal');
    now += 100; Q.next(s, now);
  }
  assert.strictEqual(Q.ranking(s)[0].id, 'p0');
  // nouvelle partie : pas les mêmes questions, scores remis à zéro
  const before = new Set(g.list.map(x => x.id));
  Q.start(s, B, now, rnd);
  assert.ok(s.game.list.every(x => !before.has(x.id)));
  assert.ok(s.players.every(p => p.score === 0));
}

// mode buzzer
{
  const s = mk(3); Q.setSettings(s, { mode: 'buzzer', n: 5, cats: ['geo'] }); Q.start(s, B, 0, rnd);
  const g = s.game;
  assert.ok(g.list.every(x => x.id.startsWith('geo.')));
  assert.throws(() => Q.answer(s, B, 'p0', 0, g.t0), /Buzze/);
  Q.buzz(s, 'p1', g.t0 + 2000);
  assert.throws(() => Q.buzz(s, 'p2', g.t0 + 2100), /plus rapide/);
  Q.buzzAnswer(s, B, 'p1', 2, g.t0 + 3000);   // faux : -300, éliminé de la question, le chrono repart
  assert.strictEqual(g.gain.p1, -300);
  assert.ok(g.out.includes('p1') && !g.buzz);
  assert.throws(() => Q.buzz(s, 'p1', g.t0 + 3500), /déjà tenté/);
  Q.buzz(s, 'p2', g.t0 + 4000);
  assert.ok(Q.tick(s, B, g.buzz.until + 400)); // p2 ne répond pas : -300
  assert.strictEqual(g.gain.p2, -300);
  assert.strictEqual(g.phase, 'question');
  Q.buzz(s, 'p0', g.t0 + 15000);
  Q.buzzAnswer(s, B, 'p0', 0, g.t0 + 16000);
  assert.strictEqual(g.phase, 'reveal');
  assert.deepStrictEqual(s.players.map(p => p.score), [1000, -300, -300]);
  // question suivante : tout le monde se trompe → correction
  Q.next(s, g.t0 + 20000);
  for (const id of ['p0', 'p1', 'p2']) { Q.buzz(s, id, g.t0 + 100); Q.buzzAnswer(s, B, id, 1, g.t0 + 200); }
  assert.strictEqual(g.phase, 'reveal');
}

// les estimations ne sortent pas en mode buzzer ; réglages invalides ignorés
{ const s = mk(2); Q.setSettings(s, { mode: 'buzzer', n: 7, dur: 3 }); assert.strictEqual(s.settings.n, 15); Q.start(s, B, 0, rnd); assert.ok(s.game.list.every(x => !x.id.startsWith('est.'))); }

// niveaux : progressif = faciles, puis moyennes, puis difficiles
{
  const s = mk(2); Q.setSettings(s, { n: 15, est: false }); Q.start(s, B, 0, rnd);
  const lv = s.game.list.map(x => B.get(x.id).lvl);
  assert.deepStrictEqual(lv, [1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3]);
  Q.setSettings(s, { niv: 3 }); Q.start(s, B, 0, rnd);
  assert.ok(s.game.list.every(x => B.get(x.id).lvl === 3));
}

// réponse libre
{
  assert.ok(Q.matches('Léonard de Vinci', 'de vinci') && Q.matches('Le mercure', 'Mercur') && Q.matches('1 440', '1440') && Q.matches('Brasília', 'brasilia'));
  assert.ok(!Q.matches('Canberra', 'Sydney') && !Q.matches('1 440', '1400') && !Q.matches('Mars', 'Mari'));
  const s = mk(3); Q.setSettings(s, { mode: 'libre', n: 10, est: false, niv: 0 }); Q.start(s, B, 0, rnd);
  const g = s.game;
  assert.ok(g.list.every(x => B.get(x.id).libre));
  const q = Q.current(s, B);
  Q.answer(s, B, 'p0', q.a[0].toUpperCase(), g.t0);     // juste
  Q.answer(s, B, 'p1', 'zzzz', g.t0 + 1000);            // faux
  Q.answer(s, B, 'p2', q.a[1], g.t0 + 2000);            // mauvaise proposition
  assert.strictEqual(g.phase, 'reveal');
  assert.deepStrictEqual(s.players.map(p => p.score), [1000, 0, 0]);
  Q.setOk(s, 'p1', true);                               // l'hôte accepte
  assert.strictEqual(s.players[1].score, 980);
  Q.setOk(s, 'p0', false);                              // et en refuse une
  assert.strictEqual(s.players[0].score, 0);
  assert.ok(!g.gain.p0);
}

// sans chrono : on attend toutes les réponses (ou l'hôte), la rapidité compte sur 30 s
{
  const s = mk(2); Q.setSettings(s, { dur: 0, est: false }); assert.strictEqual(s.settings.dur, 0);
  Q.start(s, B, 0, rnd); const g = s.game;
  assert.strictEqual(g.end, 0);
  assert.ok(!Q.tick(s, B, g.t0 + 3600000));
  Q.answer(s, B, 'p0', 0, g.t0 + 600000);        // très tard mais accepté → 500
  assert.strictEqual(g.phase, 'question');
  Q.answer(s, B, 'p1', 0, g.t0 + 15000);         // 15 s → 750
  assert.strictEqual(g.phase, 'reveal');
  assert.deepStrictEqual(g.gain, { p0: 500, p1: 750 });
  Q.next(s, 700000); assert.strictEqual(g.end, 0);
  Q.skip(s, B, 710000); assert.strictEqual(g.phase, 'reveal');
}
// sans chrono, mode buzzer : une erreur ne relance pas de chrono
{
  const s = mk(2); Q.setSettings(s, { mode: 'buzzer', dur: 0 }); Q.start(s, B, 0, rnd); const g = s.game;
  Q.buzz(s, 'p0', g.t0 + 100000);
  assert.ok(Q.tick(s, B, g.buzz.until + 400));   // trop lent
  assert.strictEqual(g.end, 0); assert.strictEqual(g.phase, 'question');
  assert.ok(!Q.tick(s, B, g.t0 + 9e6));
  Q.buzz(s, 'p1', g.t0 + 9e6); Q.buzzAnswer(s, B, 'p1', 0, g.t0 + 9e6 + 1000);
  assert.strictEqual(g.phase, 'reveal');
}

console.log('quiz : tous les tests passent');
