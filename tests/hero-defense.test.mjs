import test from 'node:test';
import assert from 'node:assert/strict';
import { combatMotion } from '../combat.js';
import { heroes } from '../heroes.js';
import { strikeMs, furyMs, impactAt, furyLimit } from '../boss-combat.js';

const impactDrawing = {
  vanguard:[10,0,8], // Blade guard, low stance, forced onto one knee.
  arcanist:[10,9,4], // Palm ward, staff ward, airborne retreat.
  ranger:[7,8,6],    // Duck, crouch, evasive leap.
};

test('each hero meets all three strikes on the boss contact frame',()=>{
  for (const {id} of heroes) {
    const m=combatMotion();
    let previous=0;
    for (let missChain=1;missChain<=furyLimit;missChain++) {
      const bossSpecial=missChain===furyLimit;
      const start=21000.131+missChain*2500, duration=bossSpecial ? furyMs : strikeMs;
      m.hit(id,start,true,false,false,{}, {missChain,bossSpecial});
      const at=m.sample(id,start+duration*impactAt);
      assert.equal(at.action,'guard');
      assert.equal(at.cel,impactDrawing[id][missChain-1]);
      assert.ok(at.body.dx < previous);
      previous=at.body.dx;
      for(let age=0;age<duration;age+=4) {
        const {body,cel}=m.sample(id,start+age);
        assert.ok(Number.isInteger(cel) && cel>=0 && cel<12);
        assert.ok(Math.abs(body.dx)<.2 && body.lift>=0 && body.lift<.2);
      }
      assert.equal(m.sample(id,start+duration).pose,'idle');
    }
  }
});

test('fast misses escalate even inside one frame and a correction cancels the knockback',()=>{
  for (const {id} of heroes) {
    const m=combatMotion();
    for(let i=1;i<=furyLimit;i++) {
      m.hit(id,i,true,false,false,{}, {missChain:i,bossSpecial:i===furyLimit});
      assert.equal(m.sample(id,i).style,['guard','brace','break'][i-1]);
    }
    const now=furyLimit+furyMs*impactAt;
    const before=m.sample(id,now).body;
    m.hit(id,now,false,false,false,{}, {parry:true});
    const {body,action}=m.sample(id,now);
    assert.equal(action,'return');
    assert.equal(body.dx,before.dx);
    assert.equal(body.lift,before.lift);
    assert.equal(m.sample(id,now+310).pose,'idle');
    assert.equal(m.sample(id,now+furyMs).pose,'idle');
  }
});

test('a perfect parry interrupts the draw and has a different release for each class',()=>{
  const releases=new Set();
  for (const {id} of heroes) {
    const m=combatMotion();
    m.hit(id,0,false,false,false,{}, {space:true});
    m.hit(id,42,false,false,false,{}, {parry:true});
    const at=m.sample(id,42+128);
    assert.equal(at.action,'return');
    releases.add(at.cel);
  }
  assert.equal(releases.size,heroes.length);
});
