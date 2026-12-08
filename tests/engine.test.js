const E = require('../engine.js');
const assert = require('assert');
function room(n, stacks){ const s=E.newRoom('X','a',{stack:1000,sb:5,bb:10}); 'abcdef'.slice(0,n).split('').forEach((id,i)=>{E.addPlayer(s,id,id.toUpperCase()); if(stacks) s.players[i].stack=stacks[i];}); return s; }
const total = s => s.players.reduce((a,p)=>a+p.stack,0) + (s.hand?E.pot(s):0);

// 1. 3 joueurs, tout le monde se couche sauf BB
let s = room(3); E.startHand(s);
assert.equal(s.hand.dealer,'a'); assert.equal(s.hand.sb,'b'); assert.equal(s.hand.bb,'c'); assert.equal(s.hand.toAct,'a');
E.act(s,'a','fold'); E.act(s,'b','fold');
assert.equal(s.hand,null); assert.equal(E.player(s,'c').stack,1005); assert.equal(total(s),3000);

// 2. Heads-up: dealer SB agit en premier préflop, BB premier postflop
s = room(2); E.startHand(s);
assert.equal(s.hand.sb, s.hand.dealer); assert.equal(s.hand.toAct, s.hand.dealer);
const d=s.hand.dealer, o=s.hand.bb;
E.act(s,d,'call'); assert.equal(s.hand.toAct,o); E.act(s,o,'check');
assert.equal(s.hand.street,'flop'); assert.equal(s.hand.toAct,o);
E.act(s,o,'raise',20); E.act(s,d,'raise',60); E.act(s,o,'call');
assert.equal(s.hand.street,'turn'); assert.equal(E.pot(s),140);
E.act(s,o,'check'); E.act(s,d,'check'); E.act(s,o,'check'); E.act(s,d,'check');
assert.equal(s.hand.street,'showdown'); E.award(s,[[d]]);
assert.equal(E.player(s,d).stack,1070); assert.equal(total(s),2000);

// 3. Option de la BB + relance min
s = room(4); E.startHand(s); // dealer a, sb b, bb c, utg d
E.act(s,'d','call'); E.act(s,'a','call'); E.act(s,'b','call');
assert.equal(s.hand.toAct,'c'); assert.equal(s.hand.street,'preflop');
assert.throws(()=>E.act(s,'c','raise',15)); E.act(s,'c','raise',30);
assert.equal(s.hand.toAct,'d'); E.act(s,'d','call'); E.act(s,'a','fold'); E.act(s,'b','call');
assert.equal(s.hand.street,'flop'); assert.equal(s.hand.toAct,'b'); assert.equal(E.pot(s),100);

// 4. Side pots
s = room(3,[100,300,1000]); E.startHand(s); // a dealer, b sb, c bb, a first
E.act(s,'a','allin'); E.act(s,'b','allin'); E.act(s,'c','call');
assert.equal(s.hand.street,'showdown');
const pots=s.hand.pots; assert.deepEqual(pots.map(p=>p.amount),[300,400]);
assert.deepEqual(pots[0].elig,['a','b','c']); assert.deepEqual(pots[1].elig,['b','c']);
E.award(s,[['a'],['c']]);
assert.equal(E.player(s,'a').stack,300); assert.equal(E.player(s,'b').stack,0); assert.equal(E.player(s,'c').stack,1100);
// main suivante : b exclu (0 jeton), bouton passe
E.startHand(s); assert.deepEqual(s.hand.order,['a','c']); assert.equal(s.hand.dealer,'c');

// 5. Uncalled bet returned
s = room(3,[1000,200,1000]); E.startHand(s);
E.act(s,'a','raise',500); E.act(s,'b','allin'); E.act(s,'c','fold');
// a 500, b 200, c 10 folded -> pots: 
assert.equal(s.hand.street,'showdown');
console.log(JSON.stringify(s.hand.pots));
E.award(s,[['b']]);
assert.equal(E.player(s,'a').stack,800); assert.equal(E.player(s,'b').stack,410); assert.equal(total(s),2200);

// 6. Split with odd chip
s = room(3); E.startHand(s);
E.act(s,'a','call'); E.act(s,'b','call'); E.act(s,'c','check');
for(const st of ['flop','turn','river']) { E.act(s,'b','check'); E.act(s,'c','check'); E.act(s,'a','check'); }
E.act; assert.equal(s.hand.street,'showdown'); E.award(s,[['a','b']]);
assert.equal(total(s),3000); console.log(s.players.map(p=>p.stack));

// 7. BB all-in short blind
s = room(3,[1000,1000,4]); E.startHand(s);
E.act(s,'a','call'); E.act(s,'b','call');
console.log(s.hand && s.hand.street, s.hand && s.hand.toAct);
console.log('OK', s.log.slice(0,4));
