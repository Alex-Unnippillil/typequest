import test from 'node:test';
import assert from 'node:assert/strict';
import { BattleScore, tiers, streakTier, streakProgress } from '../score.js';
import { loadProfile, record } from '../profile.js';
import { Run } from '../engine.js';
import { chargeFor, heroes } from '../heroes.js';
import { RuneChain } from '../runes.js';
import { quotes } from '../quotes.js';

test('every clean key advances the next diamond until the multiplier caps',()=>{
  assert.equal(streakProgress(0),0);
  for (let n=1;n<=50;n++) assert.ok(streakProgress(n)>streakProgress(n-1));
  for (const [i,[start]] of tiers.entries()) assert.equal(streakProgress(start),i/5);
  assert.equal(streakProgress(1000),1);
});

test('tiers apply on the exact hit and a miss only resets the current rate',()=>{
  const score=new BattleScore();
  const run=new Run('a'.repeat(80));
  let expected=0;
  const table=new Map([[1,10],[5,15],[10,20],[20,30],[35,40],[50,50]]);
  let value;
  for(let i=1;i<=72;i++) {
    if (table.has(i)) value=table.get(i);
    const hit=score.apply(run,{result:run.press('a',i)});
    assert.equal(hit.gain,value);
    assert.equal(score.total,expected+=value);
    assert.equal(hit.promoted,i>1 && table.has(i));
  }
  for(let i=0;i<3;i++) score.apply(run,{result:run.press('#',73+i),special:true,overdrive:true,stageArt:true});
  assert.equal(score.total,expected);
  assert.equal(score.multiplier,1);
  assert.equal(score.peak,5);
  assert.equal(score.apply(run,{result:run.press('a',80)}).gain,10);
  assert.equal(tiers[streakTier(300)][1],5);
});
test('special, stage and Overdrive stack once and twin keys follow the current multiplier',()=>{
  const score=new BattleScore();
  const run=new Run('a'.repeat(16));
  for(let i=0;i<9;i++) score.apply(run,{result:run.press('a',i)});
  const flags={special:true,stageArt:true,overdrive:true,result:run.press('a',10)};
  const proc=score.apply(run,flags);
  assert.equal(proc.gain,20+200+500+1000);
  assert.equal(score.apply(run,flags),undefined);
  assert.equal(score.apply(run,{...flags,result:run.press('a',11)}).gain,40+200);
  score.apply(run,{result:run.press('#',12)});
  assert.equal(score.apply(run,{result:run.press('a',13),overdrive:true}).gain,20);
  assert.equal(score.casts,2);
  assert.equal(score.ignition,1000);
  assert.equal(score.art,500);
  assert.equal(score.twin,30);
});
test('every perfect passage can ignite once with every hero and score through the finisher',()=>{
  for (const [level,{text}] of quotes.entries()) for (const {id} of heroes) {
    const run=new Run(text), score=new BattleScore(), runes=new RuneChain(level,text);
    let final;
    for (const key of text) {
      const result=run.press(key,run.correct*100);
      const special=chargeFor(id,run,result).special;
      const captured=runes.update(run);
      final=score.apply(run,{result,special:special || captured,overdrive:runes.overdrive});
    }
    assert.ok(final.cast>0);
    assert.equal(score.ignition,1000);
    assert.ok(score.twin>0 && score.specials>0);
    assert.equal(score.total,score.typing+score.specials+score.twin+1000);
    assert.equal(run.metrics(20000).accuracy,100);
  }
});
test('full-passage score, speed and stage collection keep independent bests',()=>{
  const profile=loadProfile();
  const result={wpm:110,accuracy:100,longest:70,correct:70};
  const finish=(total,art,mode='solo',wpm=110)=>record(profile,{...result,wpm},0,64,mode,false,null,3,{total,art});
  assert.ok(finish(5000,0).improved);
  assert.ok(finish(4500,500,'solo',125).collected);
  assert.ok(!finish(2000,500).collected);
  assert.ok(!finish(9000,500,'coop').improved);
  assert.deepEqual(profile.arcade[0],{points:5000,art:true});
  assert.equal(profile.history[0].points,9000);
  assert.equal(profile.best[0].wpm,125);
  assert.equal(finish(5600,0).xp,finish(1000,0).xp);
  assert.deepEqual(profile.arcade[0],{points:5600,art:true});
});
