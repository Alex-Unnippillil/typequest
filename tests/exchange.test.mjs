import test from 'node:test';
import assert from 'node:assert/strict';
import { Exchange, exchangeSpan, revealEnd, spellAge } from '../exchange.js';
import { BossCombo, impactAt } from '../boss-combat.js';

function battle(count=60) {
  const fight=new Exchange(), combo=new BossCombo('March');
  let correct=0;
  return {fight,press(now,miss=false,phaseUp=false) {
    if (!miss) correct++;
    const duel=combo.press(miss,correct,0,phaseUp);
    fight.key(duel,now,{correct,remaining:count-correct,phaseUp,interval:175});
    return duel;
  }};
}

test('a read of the fourth key can be turned by the next three passage keys',()=>{
  const {press}=battle();
  for (let k=1;k<4;k++) assert.equal(press(k*90).take,undefined);
  const {take}=press(360);
  assert.ok(take && !take.fury);
  press(450);press(540);
  assert.equal(take.keys,2);
  assert.equal(press(630).reversal,true);
  assert.equal(take.reversed,true);
  assert.equal(press(710).reversal,undefined);
  assert.ok(press(3500,false,true).take);
});

test('a miss interrupts a counter, a triple supersedes the old windup and restarts cleanly',()=>{
  const {fight,press}=battle();
  const early=press(0,false,true).take;
  press(100);press(200,true);
  assert.equal(early.keys,0);
  press(300,true);
  const fury=press(400,true).take;
  assert.equal(early.cancelled,true);
  assert.ok(fury.fury);
  press(550);press(650);press(750);
  assert.equal(fury.reversed,true);
  fight.reset();
  assert.ok(fury.cancelled);
  assert.equal(fight.active,null);
});

test('late keys cannot retroactively reflect the attack or produce stale effects',()=>{
  const {fight,press}=battle();
  const {take}=press(0,false,true);
  press(300);press(450);
  press(take.span*impactAt);
  assert.equal(take.reversed,false);
  press(take.span);
  assert.equal(fight.active,null);
  const short=battle(5);
  for (let k=1;k<=4;k++) assert.equal(short.press(k).take,undefined);
  short.press(9,true);short.press(11,true);
  assert.equal(short.press(13,true).take.target,1);
});

test('the windup keeps a bounded pace and lands on the shared contact frame',()=>{
  assert.equal(exchangeSpan(80),2280);
  assert.equal(exchangeSpan(800),3520);
  assert.equal(spellAge(revealEnd),0);
  assert.equal(spellAge(impactAt),impactAt);
  for (let i=0;i<100;i++) assert.ok(spellAge(i/100)<=spellAge((i+1)/100));
});
