import test from 'node:test';
import assert from 'node:assert/strict';
import { baseKeys,shiftedKeys,keyMove } from '../key-motion.js';
import { moveName } from '../key-names.js';
import { heroes } from '../heroes.js';
import { quotes } from '../quotes.js';
import { combatMotion } from '../combat.js';

const printable=Array.from({length:95},(_,i)=>String.fromCharCode(i+32));

test('all 64 passages and both keyboard banks have named attacks for every hero',()=>{
  assert.deepEqual([...baseKeys+shiftedKeys].sort(),printable);
  const names=new Set();
  for (const {id} of heroes) {
    for (const quote of quotes) {
      for (const ch of quote.text) assert.ok(keyMove(id,ch),id+' needs '+ch);
    }
    for (const ch of printable) {
      const move=keyMove(id,ch,1);
      assert.equal(move.char,ch);
      assert.ok(moveName(move)?.trim());
      assert.equal(moveName(keyMove(id,ch,2)),moveName(move));
      names.add(moveName(move));
      assert.equal(move.hand,-keyMove(id,ch,2).hand);
      assert.equal(move,keyMove(id,ch,3));
      assert.equal(move.base,baseKeys[move.index]);
    }
    for (const key of ['','Enter','Backspace','ArrowLeft','Escape','Shift','F2']) assert.equal(keyMove(id,key),undefined);
  }
  assert.equal(names.size,285);
});

for (const {id} of heroes) {
  test(id+' has 95 distinct body sequences, grounded landings and finite weapon paths',()=>{
    const sequences=new Set();
    for (const ch of printable) {
      const technique=keyMove(id,ch);
      const {track,arc,target,flight,angle,tempo,turn}=technique;
      assert.ok([arc,target,flight,angle,tempo,turn].every(Number.isFinite));
      assert.ok(flight>=350 && flight<=465 && arc>0 && arc<1 && Math.abs(target)<.11);
      const motion=combatMotion();
      motion.hit(id,0,false,false,false,{interval:250},{technique,streak:1});
      assert.equal(motion.contacts[0].technique,technique);
      const observed=[];
      for (let ms=0;ms<300;ms++) {
        const {cel,body}=motion.sample(id,ms);
        assert.ok(Math.abs(body.dx)<.25 && Math.abs(body.lift)<.22);
        if (cel!==undefined && cel!==observed.at(-1)) observed.push(cel);
      }
      assert.deepEqual(observed,track.map(step=>step[1]),ch);
      assert.ok(observed.every(n=>Number.isInteger(n) && n>=0 && n<12));
      sequences.add(observed.join(','));
      assert.equal(motion.sample(id,310).pose,'idle');
    }
    assert.equal(sequences.size,95);
  });
  test(id+' rapid contacts share the current special and undo never recasts',()=>{
    const motion=combatMotion();
    motion.hit(id,0,false,true,false,{}, {technique:keyMove(id,'Z'),streak:10});
    for (let i=1;i<=4;i++) {
      const technique=keyMove(id,'book'[i-1],i);
      motion.hit(id,45*i,false,false,false,{}, {technique,streak:10+i});
      assert.equal(motion.sample(id,45*i).pose,'special');
      assert.equal(motion.contacts[i%4].technique,technique);
    }
    assert.equal(motion.contacts.length,4);
    const before=motion.sample(id,200);
    motion.recall(200);
    assert.deepEqual(motion.sample(id,200),before);
    assert.equal(motion.contacts.filter(c=>c.recall).length,1);
    motion.hit(id,250,true,false,false,{}, {technique:keyMove(id,'!'),missChain:1});
    assert.equal(motion.sample(id,255).pose,'hurt');
    motion.reset();
    assert.equal(motion.sample(id,256).pose,'idle');
    assert.ok(motion.contacts.every(c=>c.start===-Infinity));
  });
}
