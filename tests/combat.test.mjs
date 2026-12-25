import test from 'node:test';
import assert from 'node:assert/strict';
import {combatMotion, battleClock, contactAt} from '../combat.js';
import {heroes} from '../heroes.js';
import {Rhythm} from '../rhythm.js';

test('115 WPM alternates guards at contact and never queues a late attack',()=>{
  const step=12000/115;
  for (const {id} of heroes) {
    const m=combatMotion(), rhythm=new Rhythm();
    for(let i=0;i<99;i++){
      const t=step*i;
      m.hit(id,t,false,false,false,rhythm.hit(t));
      const impact=m.contacts[i%4];
      assert.equal(impact.start,t);
      assert.equal(impact.reverse,Boolean(i%2));
      assert.equal(m.sample(id,t+78).body.frame,6);
    }
    assert.equal(m.contacts.length,4);
    assert.equal(m.sample(id,step*98+200).pose,'idle');
  }
});

test('combat samples retain the pivot across interrupts and land within bounds',()=>{
  for (const {id} of heroes) {
    for(const step of [0,1,24,48,81,153,208,280]) {
      const m=combatMotion(), rhythm=new Rhythm();
      for(let i=0;i<120;i++) {
        const t=step*i, miss=i%14>7;
        const before=m.sample(id,t).body;
        m.hit(id,t,miss,!miss&&i%7===0,false,rhythm.hit(t,miss));
        const {dx,lift}=m.sample(id,t).body;
        assert.ok(Math.abs(dx-before.dx)<1e-6 && Math.abs(lift-before.lift)<1e-6);
        assert.ok(Math.abs(dx)<.21 && lift>=0 && lift<=.2);
      }
    }
  }
});

test('double casts share one leap but release separate attacks and the finisher',()=>{
  const m=combatMotion();
  m.hit('arcanist',0,false,true,false);
  const jump=m.sample('arcanist',143);
  m.hit('arcanist',143,false,true,true);
  assert.deepEqual(m.sample('arcanist',143),jump);
  assert.equal(m.contacts[1].start,143);
  assert.equal(m.sample('arcanist',500).pose,'victory');
  m.reset();
  assert.equal(m.sample('arcanist',510).pose,'idle');
  assert.ok(m.contacts.every(c=>c.start===-Infinity));
});

test('stage time never regresses when a key lands inside the current display refresh',()=>{
  const clock=battleClock(13000);
  assert.equal(clock(12990),0);
  assert.equal(clock(13375),.375);
  assert.equal(clock(13363),.375);
  assert.equal(clock(13750),.75);
  assert.equal(clock(19000),6);
});

test('bolt contact carries the same elapsed time across missed frames and refresh rates',()=>{
  const shot={start:1.25,duration:.375};
  const lifetime=.5;
  assert.equal(contactAt(shot,1.624,lifetime),null);
  assert.deepEqual(contactAt(shot,1.625,lifetime),{start:1.625,age:0});
  assert.deepEqual(contactAt(shot,1.75,lifetime),{start:1.625,age:.25});
  for(const rate of [24,30,60,90,120,144,240]) {
    const clock=battleClock(5000);
    for(let i=0;i<=3*rate;i++){
      const now=clock(5000+1000*i/rate);
      const contact=contactAt(shot,now,lifetime);
      if (contact) {
        assert.ok(contact.age>=0 && contact.age<1);
        assert.equal(contact.start+contact.age*lifetime,now);
      } else assert.ok(now<1.625 || now>=2.125);
    }
  }
  assert.equal(contactAt(shot,9,lifetime),null);
});

test('first keystroke interrupts the arrival wake at the sampled foot position',()=>{
  for (const {id} of heroes) {
    const m=combatMotion();
    m.entrance(100);
    const entry=m.sample(id,231);
    assert.equal(entry.pose,'leap');
    assert.ok(entry.arrival>0 && entry.arrival<1);
    m.hit(id,231,false,false,false,{},{});
    const hit=m.sample(id,231);
    assert.equal(hit.arrival,undefined);
    assert.equal(hit.pose,'attack');
    assert.equal(hit.body.dx,entry.body.dx);
    assert.equal(hit.body.lift,entry.body.lift);
    m.entrance(1000);
    assert.equal(m.sample(id,1435).pose,'land');
    assert.equal(m.sample(id,1550).pose,'idle');
    assert.equal(m.sample(id,1550).arrival,undefined);
  }
});
