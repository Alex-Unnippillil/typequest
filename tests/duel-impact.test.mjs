import test from 'node:test';
import assert from 'node:assert/strict';
import { heroes, heroPlacement } from '../heroes.js';
import { combatMotion, guardPose } from '../combat.js';
import { impactAt } from '../boss-combat.js';
import { incoming, lean, deflect } from '../duel-impact.js';

const shot=(hero,power=0)=>({hero,power,hand:1,endX:720,endY:182});

test('only a primary landing can trigger recoil, never an intercepted bolt or a stale frame',()=>{
  const bolt=shot(heroes[1]);
  for (const extra of [{echo:true},{intercept:{}},{assist:true},{hero:null}]) {
    assert.equal(incoming(null,{...bolt,...extra},20),null);
  }
  assert.equal(incoming(null,bolt,-200),null);
  assert.equal(incoming(null,bolt,214),null);
  const fresh=incoming(null,bolt,26);
  const heavy=incoming(null,shot(heroes[2],2),142);
  assert.equal(incoming(fresh,bolt,-20),fresh);
  assert.equal(incoming(fresh,bolt,102),fresh);
  assert.equal(incoming(heavy,bolt,0),heavy);
  assert.equal(incoming(null,heavy.shot,8200),null);
  assert.equal(incoming(fresh,heavy.shot,175),fresh);
});

test('a hit borrows the defending hero’s existing cels and leaves gestures and scoring untouched',()=>{
  for (const {id} of heroes) {
    const motion=combatMotion();
    for (const power of [0,1,2,3]) {
      const hit=incoming(null,shot(heroes[0],power),0);
      const state=motion.sample(id,120);
      guardPose(id,state,hit);
      assert.equal(state.t,impactAt);
      assert.equal(state.action,'guard');
      assert.equal(state.style,['guard','brace','break','break'][power]);
      assert.ok(Number.isInteger(state.cel));
      assert.equal(motion.sample(id,121).pose,'idle');
    }
    motion.hit(id,140,false,true,false,{energy:.9},{streak:10});
    const cast=motion.sample(id,330);
    guardPose(id,cast,incoming(null,shot(heroes[1],2),35));
    assert.deepEqual(cast,motion.sample(id,330));
    assert.equal(cast.action,'launch');
  }
});

function paint(contact,defender,rich) {
  const commands=[];
  let depth=0;
  const c=new Proxy({save(){depth++;},restore(){assert.ok(--depth>=0);}},{
    get:(obj,k)=>obj[k] ?? ((...args)=>{
      for(const arg of args) if (typeof arg==='number') assert.ok(Number.isFinite(arg));
      commands.push([k,...args]);
    })
  });
  const rig=heroPlacement(1152,400,defender.id);
  const cast=combatMotion().sample(defender.id,200);
  if (lean(c,rig,defender.id,cast,contact)) c.restore();
  deflect(c,contact,defender,rig.height,rich);
  assert.equal(depth,0);
  return commands;
}

test('each offensive school and defensive posture reacts differently, within a bounded paint budget',()=>{
  const poses=new Set(),spells=new Set();
  for (const hero of heroes) {
    const hit=incoming(null,shot(hero,2),90);
    poses.add(JSON.stringify(paint(hit,hero,true).slice(0,3)));
    const full=paint(hit,heroes[0],true);
    spells.add(JSON.stringify(full));
    assert.ok(full.length<160);
    assert.ok(paint(hit,hero,false).length<full.length);
    const opening=paint(incoming(null,shot(hero),-33),hero,true);
    assert.equal(opening[0][1],hit.shot.endX);
    assert.deepEqual(paint(null,hero,true),[]);
  }
  assert.equal(poses.size,3);
  assert.equal(spells.size,3);
});
