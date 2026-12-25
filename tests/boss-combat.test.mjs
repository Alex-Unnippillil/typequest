import test from 'node:test';
import assert from 'node:assert/strict';
import {BossCombo, furyMs, strikeMs, impactAt, flight} from '../boss-combat.js';
import {bossTrack} from '../boss-effects.js';
import {encounters} from '../encounters.js';
import {Run} from '../engine.js';
import {heroes, heroPlacement} from '../heroes.js';
import {quotes} from '../quotes.js';

test('Fury counts real input at one caret and restarts after each triple',()=>{
  const run=new Run('a b'), combo=new BossCombo('March');
  const log=[];
  for (const [i,key] of [...'##a##','Backspace','Shift',...' #######b'].entries()) {
    const result=run.press(key,i*80);
    if (!result) continue;
    const d=combo.press(result==='miss',run.correct,0,false,run.end!==null);
    log.push(d.missChain);
    assert.equal(d.bossSpecial,d.missChain===3);
    assert.equal(d.parry,result!=='miss');
  }
  assert.deepEqual(log,[1,2,0,1,2,0,1,2,3,1,2,3,1,0]);
  assert.equal(run.errors,11);
  assert.equal(run.correct,3);
  assert.equal(run.misses.size,3);
});

test('every stage attacks during perfect play and at each broken ward, never after defeat',()=>{
  for (const [level,{text}] of quotes.entries()) {
    const combo=new BossCombo(encounters[level].style.pattern);
    let prev=0, last=0;
    for (let i=1; i<=text.length; i++) {
      const phase=Math.min(2,Math.floor(i*3/text.length));
      const d=combo.press(false,i,phase,phase>prev,i===text.length);
      if (phase>prev || i===4) assert.ok(d.attack);
      if (i===text.length) assert.equal(d.attack,false);
      if (d.attack) {
        assert.ok(d.parry);
        assert.ok(i-last<=14);
        last=i;
      }
      assert.equal(d.missChain,0);
      assert.equal(d.bossSpecial,false);
      prev=phase;
    }
    assert.ok(last>0);
  }
});

test('all 64 opponents have named, independent strike and special choreography',()=>{
  assert.equal(encounters.length,64);
  const styles=encounters.map(e=>e.style);
  for (const field of ['name','lore']) {
    const values=styles.map(s=>s[field]);
    assert.equal(new Set(values).size,64);
    for (const v of values) {
      assert.ok(v.trim());
      assert.doesNotMatch(v,/[<>&]/);
    }
  }
  assert.equal(new Set(styles.flatMap(s=>[s.strike,s.special])).size,128);
});

test('all attack rhythms meet the same contact beat, including the false retreat',()=>{
  const names = new Set(encounters.map(e=>e.style.pattern));
  assert.equal(names.size,12);
  for (const name of names) {
    assert.equal(flight(name,0),0);
    for (let k=0;k<100;k++) {
      const u=flight(name,impactAt*k/100);
      assert.ok(u>=0 && u<1,name);
    }
    assert.equal(flight(name,impactAt),1);
    assert.equal(flight(name,1),1);
  }
  assert.ok(flight('Feint',.38)>flight('Feint',.45));
  assert.ok(flight('Gravity',.4)<flight('Lightning',.4));
});

// Simulate paint with the real toolkit. Check miss bursts in the time
// between frames, when the player can also launch several attacks.
test('the boss track preserves a special under rapid input, then clears on restart or suspension',()=>{
  const track=bossTrack(), combo=new BossCombo('March');
  const hero=heroes[0], rig=heroPlacement(1000,400,hero.id);
  const draws=[];
  const magic={...encounters[0],style:{pattern:'March',
    strike:()=>draws.push('strike'), special:()=>draws.push('special')
  }};
  const noop=()=>{};
  const gradient={addColorStop:noop};
  const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},
    {get:(o,k)=>o[k]??noop});
  const frame=time=>{
    draws.length=0;
    track.paint(ctx,time,1000,400,rig,true);
    return [...draws];
  };
  const press=(time,miss)=>track.hit(time,combo.press(miss,0,0),magic,0,hero);
  press(0,true);
  assert.deepEqual(frame(strikeMs*impactAt/1000),['strike']);
  press(1,true);
  press(1.01,true);
  press(1.02,false);
  assert.deepEqual(frame(1.05),['special']);
  for (let i=0;i<100;i++) press(1.06+i*.003,true);
  const hits=frame(1.01+furyMs*impactAt/1000);
  assert.ok(hits.includes('special') && hits.length<=2);
  assert.deepEqual(frame(20),[]);
  assert.equal(track.active,false);
  press(21,true);
  track.reset();
  assert.equal(track.active,false);
  assert.deepEqual(frame(21.1),[]);
});
