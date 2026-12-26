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
  const ward=press(3500,false,true);
  assert.ok(ward.attack && ward.parry);
  assert.equal(ward.take,undefined);
  assert.ok(press(35360,false,true).take);
});

test('a triple during a challenge interrupts the windup and casts Fury without another banner',()=>{
  const {fight,press}=battle();
  const early=press(0,false,true).take;
  press(100);press(200,true);
  assert.equal(early.keys,0);
  press(300,true);
  const fury=press(400,true);
  assert.equal(early.cancelled,true);
  assert.ok(fury.attack && fury.bossSpecial);
  assert.equal(fury.take,undefined);
  assert.equal(fury.inExchange,undefined);
  assert.equal(fight.active,null);
  assert.equal(press(550).parry,true);
});

test('Fury banners are 35 seconds apart even through cancellation, ward breaks and repeated misses',()=>{
  const {fight,press}=battle();
  const triple=now=>{
    press(now-2,true);
    press(now-1,true);
    const special=press(now,true);
    assert.ok(special.attack && special.bossSpecial && !special.inExchange);
    return special.take;
  };
  const first=triple(500);
  assert.ok(first.fury);
  press(550);press(650);press(750);
  assert.equal(first.reversed,true);
  fight.reset();
  assert.ok(first.cancelled);
  assert.equal(press(1200,false,true).take,undefined);
  for (const t of [1800,3200,18000,35490]) assert.equal(triple(t),undefined);
  assert.equal(fight.active,null);
  assert.equal(press(35499,false,true).take,undefined);
  const next=press(35500,false,true).take;
  assert.equal(next.start,35500);
  assert.equal(triple(35510),undefined);
  assert.equal(triple(70499),undefined);
  assert.ok(triple(70502).fury);
});

test('a suppressed cue never queues itself, and players have independent cooldowns',()=>{
  const local=battle(), guest=battle();
  const first=local.press(0,false,true).take;
  assert.equal(first.start,0);
  assert.ok(guest.press(50,false,true).take);
  local.press(34997,true);
  local.press(34998,true);
  assert.equal(local.press(34999,true).take,undefined);
  assert.equal(local.press(35000).take,undefined);
  assert.equal(local.fight.active,null);
  local.press(35001,true);
  local.press(35002,true);
  assert.ok(local.press(35003,true).take.fury);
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
