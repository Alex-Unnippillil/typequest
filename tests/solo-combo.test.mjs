import test from 'node:test';
import assert from 'node:assert/strict';
import { Run } from '../engine.js';
import { SoloCombo, finisherNames } from '../solo-combo.js';
import { BattleScore, tiers, streakTier } from '../score.js';
import { heroes, chargeFor } from '../heroes.js';
import { RuneChain } from '../runes.js';
import { quotes } from '../quotes.js';
import { partners, callPartner } from '../team.js';

function session(text='a'.repeat(161)) {
  const run=new Run(text);
  const combo=new SoloCombo();
  let now=0;
  function press({special=false,key=text[run.correct],gap=100,hero='vanguard'}={}) {
    now+=gap;
    const result=run.press(key,now);
    return combo.hit(run,{now,result,special,hero});
  }
  function undo() {
    const action=run.backspace();
    if (action) combo.rewind(run);
    return action;
  }
  function type(n,options) {
    let hit;
    while (n--) hit=press(options);
    return hit;
  }
  return {run,combo,press,type,undo};
}

test('all 64 passages release exactly one solo finisher per hero without changing any battle points',()=>{
  for (const [index,{text}] of quotes.entries()) for (const {id:hero} of heroes) {
    const run=new Run(text), combo=new SoloCombo(), runes=new RuneChain(index,text);
    const score=new BattleScore(), baseline=new BattleScore();
    const releases=[], milestones=[];
    for (const key of text) {
      const now=run.correct*75;
      const result=run.press(key,now);
      const captured=runes.update(run);
      const special=chargeFor(hero,run,result).special || captured;
      const options={result,special,overdrive:runes.overdrive};
      baseline.apply(run,options);
      const hit=combo.hit(run,{now,result,special,hero});
      score.apply(run,options);
      assert.equal(hit.tier,streakTier(run.streak));
      if (hit.promoted) milestones.push(run.correct);
      if (hit.finisher) releases.push([run.correct,hit.finisher]);
      assert.equal(combo.hit(run,{now,result,special,hero}),undefined);
      assert.ok(hit.quality>=0 && hit.quality<=1);
    }
    assert.deepEqual(releases,[[text.indexOf(' ',49)+1 || text.length,finisherNames[hero]]]);
    assert.deepEqual(milestones,tiers.slice(1).map(([n])=>n));
    assert.deepEqual(score,baseline);
    assert.equal(combo.spent,true);
  }
});

test('key 35 primes the next special and undo restores its exact charge without replaying the tier',()=>{
  const {combo,type,press,undo}=session();
  type(34);
  const step=press({special:true});
  assert.equal(step.promoted,true);
  assert.equal(step.empowered,false);
  assert.equal(combo.primed,true);
  undo();
  assert.equal(combo.primed,false);
  assert.equal(combo.furthest,35);
  assert.equal(press().promoted,false);
  assert.equal(combo.primed,true);
  type(4);
  assert.equal(press({special:true}).empowered,true);
  assert.equal(combo.primed,false);
  undo();
  assert.equal(combo.primed,true);
  assert.equal(press({special:true}).empowered,true);
  assert.equal(press({special:true}).empowered,false);
});

test('a miss and undo cannot resurrect a broken charge, an armed technique or an erased accuracy cost',()=>{
  const {combo,type,press,undo,run}=session();
  type(50);
  assert.ok(combo.armed && combo.primed);
  undo();
  assert.ok(!combo.armed && combo.primed);
  assert.equal(press().promoted,false);
  assert.ok(combo.armed);
  press({key:'#'});
  assert.ok(!combo.armed && !combo.primed);
  assert.equal(undo(),'clear');
  assert.equal(undo(),'undo');
  assert.equal(run.errors,1);
  assert.equal(run.streak,0);
  assert.ok(!combo.armed && !combo.primed);
  assert.equal(press({special:true}).empowered,false);
  type(50);
  assert.ok(combo.armed);
});

test('arm at exactly 98%, release for the equipped hero, and never refund a spent finisher',()=>{
  const {combo,type,press,undo,run}=session('a'.repeat(95)+' a '+'a'.repeat(52));
  type(2,{key:'#'});
  assert.equal(type(96).finisher,false); // 96/98 is still below the threshold.
  assert.equal(combo.armed,false);
  press();
  assert.equal(press({hero:'arcanist'}).finisher,'Astral Collapse');
  assert.equal(run.metrics(10000).accuracy,98);
  assert.ok(combo.spent && !combo.armed);
  for (let i=0;i<98;i++) undo();
  assert.equal(combo.furthest,98);
  assert.ok(combo.spent && !combo.armed);
  while (run.end===null) assert.equal(press({hero:'ranger'}).finisher,false);
});

test('the five-second window follows 100–160 WPM, excludes menus and charges for corrections',()=>{
  const text="Letters, letters! That's all. ".repeat(6);
  const {combo,type,press,undo,run}=session(text);
  const steady=type(50,{gap:120});
  assert.equal(steady.rollingWpm,100);
  combo.resume(60000);
  assert.equal(press({gap:60120}).rollingWpm,100);
  const fast=type(70,{gap:75});
  assert.equal(fast.rollingWpm,160);
  assert.equal(fast.quality,1);
  assert.ok(fast.quality>steady.quality);
  undo();
  const repaired=press({gap:300});
  assert.ok(repaired.rollingWpm<160);
  const missed=press({key:'#',gap:75});
  assert.ok(missed.quality<repaired.quality);
  assert.equal(press({gap:5100}).rollingWpm,0);
  assert.equal(run.erased,1);
  assert.equal(run.errors,1);
});

test('all six orders can combine a final-key assist, special, stage art and solo finisher',()=>{
  for (const lead of heroes) for (const choice of partners(lead)) {
    const {run,combo}=session('a'.repeat(49)+'.');
    const score=new BattleScore();
    let hit,award;
    for (const key of run.text) {
      if (run.correct===47) assert.ok(callPartner(run,score,choice));
      const now=run.correct*75;
      const result=run.press(key,now);
      const special=run.end!==null;
      hit=combo.hit(run,{now,result,special,hero:lead.id});
      award=score.apply(run,{result,special,stageArt:special,overdrive:special});
    }
    assert.equal(hit.finisher,finisherNames[lead.id]);
    assert.ok(hit.empowered);
    assert.equal(award.gain,50+500+500+1000+250);
    assert.equal(award.link.attack,choice.attack);
    assert.equal(score.links.length,1);
    assert.equal(run.backspace(),undefined);
  }
});
