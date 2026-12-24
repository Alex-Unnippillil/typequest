import test from 'node:test';
import assert from 'node:assert/strict';
import {combatMotion} from '../combat.js';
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
