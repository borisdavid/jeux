// Tests de « À qui la slide ? » : node tests/slide.test.js
const C = require('../slide/jeu.js'), assert = require('assert');
const eq = assert.strictEqual, T = 1e6;
const no = (f, re) => assert.throws(f, e => e.user && re.test(e.message));
const s = C.newRoom('ABCDE', 'k', 'h', 'Boris', T);
const c = p => C.LABELS.map((_, i) => i === 4 ? { t: '', img: 'photo' + p } : { t: p + i, img: null });
[['1', 'Ana'], ['2', 'Béa'], ['3', 'Cyr']].forEach(([i, n]) => C.saveSlide(s, { id: 's' + i, name: n, c: c(i) }));
C.saveSlide(s, { id: 's4', fake: true, name: '', c: c('4') });
C.saveSlide(s, { id: 's5', name: '', c: [] });
eq(s.guests.length, 3); eq(C.playable(s).length, 4, 'la slide vide est ignorée');
no(() => C.saveSlide(s, { id: 's6', name: 'BEA', c: [] }), /déjà une slide/);
C.addGuest(s, 'ana'); eq(s.guests.length, 3, 'même prénom, même invité');
const G = n => C.byName(s, n).id;
C.sit(s, 'a', G('Ana')); C.sit(s, 'b', G('Bea')); C.sitNew(s, 'd', 'Dan'); C.sit(s, 'h', G('Cyr'));
no(() => C.sitNew(s, 'z', 'Dan'), /déjà dans la partie/);
s.settings.mix = 0; C.start(s, T);
const V = (id, w, t) => C.vote(s, id, C.stage(s), w === 'x' ? w : G(w), t || T);
// slide d'Ana : Béa trouve tout de suite, Dan au 2e essai, Cyr à la photo ; Ana fait semblant
V('b', 'Cyr'); V('b', 'Ana'); V('d', 'x'); V('h', 'Bea'); V('a', 'Ana');
no(() => V('d', 'Dan'), /pas ta slide/);
eq(C.foundAt(s, 0, G('Bea')), -1, 'secret pendant le vote'); eq(C.progress(s).n, 4);
no(() => V('d', 'Ana', T + 31000), /Trop tard/);
C.next(s, T); eq(C.foundAt(s, 0, G('Bea')), 0); eq(V('b', 'Cyr'), false, 'a déjà trouvé');
eq(C.progress(s).of, 3); eq(C.progress(s).found, 1);
no(() => V('d', 'x'), /Déjà tenté/); V('d', 'Ana'); eq(C.score(s, G('Bea')), 0, 'classement figé avant la révélation');
no(() => C.vote(s, 'h', '0.step.0', G('Ana'), T), /Trop tard/);
C.next(s, T); V('h', 'Ana'); C.next(s, T); eq(s.game.phase, 'reveal');
assert.deepStrictEqual(['Ana', 'Bea', 'Cyr', 'Dan'].map(n => C.score(s, G(n))), [0, 3, 1, 2]);
assert.deepStrictEqual(C.report(s).by, [['Béa'], ['Dan'], ['Cyr']]);
C.next(s, T); eq(s.game.phase, 'board'); eq(C.ranking(s)[0].name, 'Béa');
C.back(s, T); C.back(s, T); eq(C.stage(s), '0.step.2'); C.next(s, T); C.next(s, T); eq(C.score(s, G('Cyr')), 1, 'retour en arrière sans perte');
C.next(s, T); eq(s.game.r, 1); no(() => V('d', 'Ana'), /déjà passée/);
eq(C.canBack(s), true); C.back(s, T); eq(C.stage(s), '0.board.2'); C.next(s, T);
for (let i = 0; i < 10; i++) C.next(s, T); // slides 2 et 3
eq(s.game.r, 3); V('a', 'x'); C.next(s, T); C.next(s, T); C.next(s, T); eq(C.score(s, G('Ana')), 3, 'slide factice trouvée');
C.next(s, T); C.next(s, T); eq(s.game.phase, 'end'); eq(C.next(s, T), false);
const rk = C.ranking(s); assert.deepStrictEqual(rk.map(x => x.rk), [1, 1, 3, 4]);
// changement de téléphone, départ
C.sit(s, 'a2', G('Ana')); eq(C.player(s, 'a'), null); C.sit(s, 'q', G('Cyr')); assert.ok(C.player(s, 'h') && !C.player(s, 'h').g, 'l’animateur reste animateur');
C.stop(s); C.delGuest(s, G('Ana')); eq(C.playable(s).length, 3);
// fichier
const f = JSON.parse(JSON.stringify(C.toFile(s, { photo4: 'data:image/jpeg;base64,AAAA' }))), r = C.fromFile(f);
eq(r.slides.length, 5); eq(Object.keys(r.photos).length, 1); assert.ok(r.slides.some(x => x.fake && r.photos[x.c[4].img]));
eq(Object.keys(C.fromFile({ app: 'slide', slides: [{ c: [{ img: 'javascript:1' }] }] }).photos).length, 0);
no(() => C.fromFile({ app: 'autre' }), /ne vient pas/);
// sans chrono
const u = C.newRoom('A', 'k', 'h', '', T); u.settings.secs = 0; C.saveSlide(u, { id: 's', name: 'Zoé', c: c('9') }); C.start(u, T); assert.ok(C.open(u, T * 9));
console.log('slide : tout est bon');
