import test from 'node:test';
import assert from 'node:assert/strict';
import { approach, guardianAnchor, GuardianTimeline, defeatSpan } from '../guardian-stage.js';
import { guardianScores, sampleMotion } from '../guardian-motion.js';
import { guardianNames } from '../boss-guardians.js';
import { createGuardianFX } from '../guardian-fx.js';

const states=['idle','attack','fury','damage','defeat'];
test('every guardian has five distinct time-based performances, independent of costume colour',()=>{
  assert.equal(new Set(guardianNames).size,64);
  assert.equal(new Set(guardianScores.map(s=>s.name)).size,64);
  for (const state of states) {
    const curves=new Set();
    for (const i of guardianScores.keys()) {
      const performance=[];
      for(let j=0;j<=40;j++) {
        const pose=sampleMotion(i,state,j/40);
        assert.ok(Object.values(pose).every(Number.isFinite));
        assert.ok(pose.alpha>=0 && pose.alpha<=1);
        performance.push(pose);
      }
      if (state==='idle') assert.deepEqual(performance[0],performance.at(-1));
      if (state==='defeat') assert.equal(performance.at(-1).alpha,0);
      curves.add(JSON.stringify(performance));
    }
    assert.equal(curves.size,64,state);
  }
});

test('a hit lands once, a windup survives bursts, a reversal staggers the guardian and defeat has priority',()=>{
  const track=new GuardianTimeline();
  track.reset(0);
  const pose=(time,cast)=>{track.sample(time,cast);return track.state;};
  assert.equal(pose(0),'idle');
  track.hit(.4);
  assert.equal(pose(.45),'damage');
  track.hit(.465);
  assert.equal(track.damage,.4);
  assert.equal(pose(.85),'idle');
  const cast={start:1,duration:2,bossSpecial:true,take:{}};
  for(let i=0;i<12;i++) {
    track.hit(1+i*.1);
    assert.equal(pose(1+i*.1,cast),'fury');
  }
  cast.take.reversed=true;
  assert.equal(pose(2.75,cast),'damage');
  assert.equal(pose(3.3,cast),'idle');
  assert.equal(pose(4,{start:4,duration:.6}),'attack');
  track.defeat(4.1);
  track.hit(4.2,true);
  assert.equal(pose(4.22,cast),'defeat');
  assert.equal(pose(4.1+defeatSpan+.05),'defeat');
  assert.equal(track.t,1);
  track.reset(48);
  assert.equal(pose(0),'idle');
  cast.take.cancelled=true;
  assert.equal(pose(1.25,cast),'idle');
});

test('guardian stays inside the battle layer and above the passage on narrow and ultrawide displays',()=>{
  for (const [w,h] of [[320,220],[390,220],[568,144],[700,304],[768,295],[1366,400],[3840,945],[5120,675]]) {
    const {x,y,size}=guardianAnchor(w,h);
    assert.ok(x-size*.5>w/2);
    assert.ok(x+size*.5<w*.8);
    assert.ok(y-size*.5>=0 && y+size*.5<h*.7);
  }
});

test('no stale particle work after changing stage or resuming a background tab',()=>{
  const effects=createGuardianFX();
  for(let i=0;i<150;i++) effects.hit(i/100,{magic:{index:i%64},streak:i});
  assert.equal(effects.active,true);
  effects.reset();
  assert.equal(effects.active,false);
  effects.hit(1,{magic:{index:0},final:true});
  effects.paint({save(){},restore(){}},5,1000,350,650,160,145);
  assert.equal(effects.active,false);
});

test('guardian charge follows each feint, peaks on the strike pose and returns to its anchor',()=>{
  for (const score of guardianScores) {
    const charge=approach(score,.25,true);
    const contact=approach(score,.62,true);
    assert.ok(charge.x>0 && charge.scale<1);
    assert.equal(Math.sign(charge.y),Math.sign(score.feint[1]));
    assert.ok(contact.x<approach(score,.62,false).x && contact.scale>1);
    assert.equal(Math.sign(contact.y),Math.sign(score.contact[1]));
    for (const t of [0,1]) {
      const pose=approach(score,t,true);
      assert.ok(pose.x===0 && pose.y===0 && pose.scale===1);
    }
    for (let k=0;k<100;k++) {
      const pose=approach(score,k/100,true);
      assert.ok(pose.x>=contact.x && Math.abs(pose.y)<.1 && pose.scale<=contact.scale);
    }
  }
});
