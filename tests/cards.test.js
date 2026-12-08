const C = require('../table-poker/cards.js');
const assert = require('assert');
const t = (cards, name) => { const n = C.name(C.best(cards.split(' '))); assert.equal(n, name, cards + ' -> ' + n); };
t('As Ks Qs Js Ts 2d 3c', 'Quinte flush royale');
t('5h 4h 3h 2h Ah Kd Kc', 'Quinte flush hauteur cinq');
t('9c 9d 9h 9s 2d 3c 4h', 'Carré de neuf');
t('Kc Kd Kh 7s 7d 2c 3h', 'Full aux rois par les sept');
t('2h 7h 9h Jh Kh As Ad', 'Couleur hauteur roi');
t('Ah 2d 3c 4s 5h Kd Qc', 'Quinte hauteur cinq');
t('Tc Jd Qh Ks Ah 2c 2d', 'Quinte hauteur as');
t('7c 7d 7h Ks 2d 3c 9h', 'Brelan de sept');
t('Qc Qd 4h 4s 9d 2c 3h', 'Double paire dames et quatre');
t('Jc Jd 4h 8s 9d 2c 3h', 'Paire de valets');
t('Ac Jd 4h 8s 9d 2c 3h', 'Hauteur as');
// comparaisons
const b = s => C.best(s.split(' '));
assert.ok(C.cmp(b('Ah Ad Kc 7s 2d 3c 9h'), b('Ah Ad Qc 7s 2d 3c 9h')) > 0); // kicker
assert.ok(C.cmp(b('2h 3d 4c 5s 6d Kc 9h'), b('Ah 2d 3c 4s 5d Kc 9h')) > 0); // 6-high > wheel
assert.equal(C.cmp(b('Ah Kd 2c 3s 7d 8c 9h'), b('As Kc 2d 3h 7c 8d 9s')), 0); // split
// mélange
const d = C.shuffle(C.deck()); assert.equal(new Set(d).size, 52);
console.log('CARDS OK');
