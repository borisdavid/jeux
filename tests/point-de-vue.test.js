// Tests de « Point de Vue » (chasse aux photos) : node tests/point-de-vue.test.js
const C = require('../point-de-vue/jeu.js');
const assert = require('assert');
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const mk = (n, set) => {
  const s = C.newRoom('ABCD', 'h', 'Orga', 0);
  if (set) C.setSettings(s, set);
  for (let i = 1; i <= n; i++) C.join(s, 'p' + i, 'Joueur' + i, 0);
  ['a', 'b', 'c', 'd'].forEach((id, k) => C.addPhoto(s, { id, hint: 'indice ' + id, lat: 45.76 + k * 0.01, lng: 4.83 }));
  return s;
};

// géographie
assert.ok(Math.abs(C.dist(45.764, 4.8357, 45.764, 4.8370) - 101) <= 2);
assert.strictEqual(C.dist(1, 1, 1, 1), 0);
assert.strictEqual(C.heat(10).t, 'Brûlant !');
assert.strictEqual(C.heat(5000).t, 'Glacial');
assert.strictEqual(C.fmtDist(1530), '1,5 km');
assert.deepStrictEqual(C.parseCoords('45.764043, 4.835659'), { lat: 45.764043, lng: 4.835659 });
assert.deepStrictEqual(C.parseCoords('https://www.google.com/maps/@45.7640,4.8357,3a,75y,90t/data=!3m6'), { lat: 45.764, lng: 4.8357 });
assert.deepStrictEqual(C.parseCoords('https://maps.google.com/?q=48.858370,2.294481'), { lat: 48.85837, lng: 2.294481 });
assert.deepStrictEqual(C.parseCoords('https://www.openstreetmap.org/?mlat=43.6&mlon=1.44#map=16'), { lat: 43.6, lng: 1.44 });
assert.deepStrictEqual(C.parseCoords('45,7640 4,8357'), { lat: 45.764, lng: 4.8357 });
assert.strictEqual(C.parseCoords('rue de la paix'), null);
assert.strictEqual(C.parseCoords('https://maps.app.goo.gl/AbCd'), null);

// équipes : répartition automatique, l'organisateur ne joue pas par défaut
{
  const s = mk(4);
  assert.deepStrictEqual(C.teams(s).map(t => t.members.length), [2, 2]);
  assert.strictEqual(C.teamOf(s, 'h'), null);
  C.setSettings(s, { nt: 3 });
  assert.strictEqual(C.teams(s).length, 3);
  assert.strictEqual(C.teams(s).reduce((a, t) => a + t.members.length, 0), 4);
  C.setHostPlays(s, true);
  assert.ok(C.teamOf(s, 'h'));
  C.setSettings(s, { equipes: 'solo' });
  assert.deepStrictEqual(C.teams(s).map(t => t.id), ['h', 'p1', 'p2', 'p3', 'p4']);
  assert.throws(() => C.join(s, 'x', 'joueur1'), /déjà pris/);
}

// ordre décalé : chaque équipe commence à un endroit différent, même lot
{
  const o = [0, 1, 2, 3].map(k => C.makeOrder(['a', 'b', 'c', 'd'], k, 4, 'decale', rnd));
  assert.deepStrictEqual(o.map(x => x[0]), ['a', 'b', 'c', 'd']);
  o.forEach(x => assert.deepStrictEqual(x.slice().sort(), ['a', 'b', 'c', 'd']));
  assert.deepStrictEqual(C.makeOrder(['a', 'b', 'c', 'd'], 1, 2, 'decale', rnd), ['c', 'd', 'a', 'b']);
  assert.deepStrictEqual(C.makeOrder(['a', 'b'], 1, 2, 'meme', rnd), ['a', 'b']);
}

// chaîne : valider débloque la suivante ; points, premier, indice
{
  const s = mk(4, { format: 'chaine', ordre: 'decale', dur: 30, pen: 3 });
  assert.throws(() => C.start(C.newRoom('X', 'h', 'O', 0), 0), /au moins une photo/);
  C.start(s, 1000, rnd);
  assert.strictEqual(s.game.end, 1000 + 30 * 60000);
  const [t0, t1] = ['t0', 't1'];
  assert.deepStrictEqual(s.game.order.t0, ['a', 'b', 'c', 'd']);
  assert.deepStrictEqual(s.game.order.t1, ['c', 'd', 'a', 'b']);
  const m0 = C.teams(s)[0].members[0], m1 = C.teams(s)[1].members[0];
  assert.deepStrictEqual(C.visible(s, t0), ['a']);
  assert.throws(() => C.submit(s, m0, { i: 'x1', p: 'b' }, 2000), /pas encore débloquée/);
  C.submit(s, m0, { i: 'x1', p: 'a', lat: 45.76, lng: 4.8301, acc: 10 }, 2000);
  assert.strictEqual(C.status(s, t0, 'a'), 'wait');
  assert.ok(s.game.subs[0].d < 20);
  assert.throws(() => C.submit(s, m0, { i: 'x2', p: 'a' }, 2100), /attend déjà/);
  // personne de l'équipe ne peut valider, l'orga oui ; un autre joueur non (valid = orga)
  assert.strictEqual(C.canValidate(s, m0, s.game.subs[0]), false);
  assert.strictEqual(C.canValidate(s, m1, s.game.subs[0]), false);
  assert.strictEqual(C.canValidate(s, 'h', s.game.subs[0]), true);
  assert.throws(() => C.judge(s, m1, 'x1', true, '', 3000), /pas à toi/);
  C.judge(s, 'h', 'x1', false, 'Pas le même angle', 3000);
  assert.strictEqual(C.status(s, t0, 'a'), 'no');
  C.useHint(s, m0, 'a');
  C.submit(s, m0, { i: 'x2', p: 'a' }, 4000);
  C.judge(s, 'h', 'x2', true, '', 5000);
  assert.strictEqual(C.status(s, t0, 'a'), 'ok');
  assert.deepStrictEqual(C.visible(s, t0), ['a', 'b']);
  assert.strictEqual(C.current(s, t0), 'b');
  // l'équipe 1 reprend « a » plus tard (dans son ordre c, d, a)
  C.submit(s, m1, { i: 'y1', p: 'c' }, 4500); C.judge(s, 'h', 'y1', true, '', 4600);
  // points : a = 10 + 5 (premier) − 3 (indice) ; c = 10 + 5
  assert.strictEqual(C.score(s, t0).pts, 12);
  assert.strictEqual(C.score(s, t1).pts, 15);
  assert.strictEqual(C.ranking(s)[0].id, t1);
  // validation par les autres équipes
  s.settings.valid = 'tous';
  C.submit(s, m0, { i: 'x3', p: 'b' }, 6000);
  assert.strictEqual(C.canValidate(s, m1, s.game.subs.find(x => x.i === 'x3')), true);
  C.judge(s, m1, 'x3', true, '', 6100);
  // annuler un envoi
  C.submit(s, m0, { i: 'x4', p: 'c' }, 6200);
  C.cancel(s, m1, 'x4'); assert.strictEqual(C.status(s, t0, 'c'), 'wait');
  C.cancel(s, m0, 'x4'); assert.strictEqual(C.status(s, t0, 'c'), '');
  // tout finir : l'équipe 0 a fini, la chasse continue ; quand les deux ont fini, c'est la fin
  ['c', 'd'].forEach((p, k) => { C.submit(s, m0, { i: 'z' + p, p }, 7000 + k); C.judge(s, 'h', 'z' + p, true, '', 7100 + k); });
  assert.ok(C.done(s, t0)); assert.strictEqual(s.game.phase, 'play');
  assert.strictEqual(C.current(s, t0), null);
  ['d', 'a', 'b'].forEach((p, k) => { C.submit(s, m1, { i: 'w' + p, p }, 8000 + k); C.judge(s, 'h', 'w' + p, true, '', 8100 + k); });
  assert.strictEqual(s.game.phase, 'end'); assert.strictEqual(s.game.why, 'all');
  assert.ok(s.game.log.some(e => e.k === 'done' && e.r === 1 && e.tm === t0));
  assert.throws(() => C.submit(s, m0, { i: 'q', p: 'a' }, 9000), /terminée/);
}

// toutes d'un coup + validation GPS automatique + chrono
{
  const s = mk(2, { format: 'libre', auto: true, dur: 20, equipes: 'solo' });
  C.start(s, 0, rnd);
  assert.deepStrictEqual(C.visible(s, 'p1').slice().sort(), ['a', 'b', 'c', 'd']);
  C.submit(s, 'p1', { i: 's1', p: 'b', lat: 45.7701, lng: 4.83, acc: 15 }, 100);
  assert.strictEqual(C.status(s, 'p1', 'b'), 'ok');
  assert.strictEqual(s.game.subs[0].vby, 'gps');
  C.submit(s, 'p1', { i: 's2', p: 'c', lat: 45.70, lng: 4.83, acc: 15 }, 200);
  assert.strictEqual(C.status(s, 'p1', 'c'), 'wait');
  assert.ok(!C.due(s, 20 * 60000 - 1)); assert.ok(C.tick(s, 20 * 60000));
  assert.strictEqual(s.game.phase, 'end');
  // une photo envoyée avant la fin peut encore être jugée
  C.judge(s, 'h', 's2', true, '', 20 * 60000 + 5000);
  assert.strictEqual(C.score(s, 'p1').n, 2);
  // un joueur qui part garde sa place au classement
  C.removePlayer(s, 'p1');
  assert.ok(C.ranking(s).some(t => t.id === 'p1' && t.name === 'Joueur1'));
  C.toLobby(s); assert.strictEqual(s.game, null);
}

// une seule photo ; l'organisateur qui joue est remplacé par les autres pour valider son équipe
{
  const s = mk(1, { format: 'une', equipes: 'solo' });
  C.setHostPlays(s, true);
  C.start(s, 0, rnd);
  assert.deepStrictEqual(s.game.ids, ['a']);
  C.submit(s, 'h', { i: 'k1', p: 'a' }, 10);
  const sub = s.game.subs[0];
  assert.strictEqual(C.canValidate(s, 'h', sub), false);
  assert.strictEqual(C.canValidate(s, 'p1', sub), true);
  assert.strictEqual(C.toJudge(s, 'p1').length, 1);
  // un joueur arrive en cours de chasse : il a son ordre
  C.join(s, 'n', 'Nouveau', 20);
  assert.deepStrictEqual(s.game.order.n, ['a']);
  // seul joueur : l'équipe se valide elle-même
  const s2 = mk(0, { format: 'une', equipes: 'solo' }); C.setHostPlays(s2, true); C.start(s2, 0, rnd);
  C.submit(s2, 'h', { i: 'k', p: 'a' }, 5); assert.strictEqual(C.canValidate(s2, 'h', s2.game.subs[0]), true);
}

// photos : édition, ordre, suppression
{
  const s = mk(0);
  C.editPhoto(s, 'a', { hint: '  près  de la fontaine ', lat: null, lng: null });
  assert.strictEqual(C.photo(s, 'a').hint, 'près de la fontaine');
  assert.strictEqual(C.photo(s, 'a').lat, null);
  C.movePhoto(s, 'b', -1); assert.deepStrictEqual(s.photos.map(p => p.id), ['b', 'a', 'c', 'd']);
  C.removePhoto(s, 'c'); assert.strictEqual(s.photos.length, 3);
  assert.throws(() => C.start(s, 0), /Personne ne joue/);
}
console.log('point-de-vue : ok');

// Panoramax : lecture de la réponse, 360° écartées, photos réparties
{
  const f = (id, lng, lat, extra) => Object.assign({ type: 'Feature', id, geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { datetime: '2024-05-01T10:00:00Z', 'view:azimuth': 90 }, assets: { sd: { href: 'https://x/' + id + '/sd.jpg' }, thumb: { href: 'https://x/' + id + '/thumb.jpg' } } }, extra || {});
  const js = { type: 'FeatureCollection', features: [
    f('a', 4.830, 45.760), f('b', 4.8301, 45.7601), f('c', 4.835, 45.762),
    f('pano', 4.832, 45.761, { properties: { 'pers:interior_orientation': { field_of_view: 360 } } }),
    f('wide', 4.833, 45.761, { properties: { 'pers:interior_orientation': { sensor_array_dimensions: [8000, 4000] } } }),
    f('noimg', 4.834, 45.761, { assets: {} }), f('far', 4.9, 45.8)
  ] };
  const L = C.pmxParse(js);
  assert.deepStrictEqual(L.map(p => p.id), ['a', 'b', 'c', 'far']);
  assert.strictEqual(L[0].u, 'https://x/a/sd.jpg'); assert.strictEqual(L[0].lat, 45.76); assert.strictEqual(L[0].az, 90);
  assert.deepStrictEqual(C.pmxParse(null), []);
  const pk = C.spread(L, 2, 45.761, 4.832, 600, rnd);
  assert.strictEqual(pk.length, 2);
  assert.ok(!pk.some(p => p.id === 'far'));
  assert.ok(!(pk.some(p => p.id === 'a') && pk.some(p => p.id === 'b')), 'trop proches');
  assert.strictEqual(C.spread(L, 5, 45.761, 4.832, 600, rnd).length, 2); // a et b sont à 13 m : une seule des deux
  assert.deepStrictEqual(C.spread(L, 3, 45.761, 4.832, 600, rnd, [{ id: 'c', lat: 45.762, lng: 4.835 }]).map(p => p.id).includes('c'), false);
  const bb = C.bbox(45.76, 4.83, 1000);
  assert.ok(bb[0] < 4.83 && bb[2] > 4.83 && bb[1] < 45.76 && bb[3] > 45.76 && Math.abs(bb[3] - 45.76 - 0.00898) < 0.0001);
  assert.ok(/bbox=.*&limit=400$/.test(C.pmxUrl(45.76, 4.83, 600)));
  const s = mk(0); C.addPhoto(s, { id: 'z', src: 'pmx', pmx: 'abc', lat: 45.7, lng: 4.8 });
  assert.strictEqual(C.photo(s, 'z').src, 'pmx'); assert.strictEqual(C.photo(s, 'z').pmx, 'abc');
}
console.log('point-de-vue panoramax : ok');
