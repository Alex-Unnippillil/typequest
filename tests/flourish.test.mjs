import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { heroes } from '../heroes.js';
import { combatMotion } from '../combat.js';
import { actionCels } from '../flourish.js';

test('all 36 new cels, foot pivots and tips stay within the transparent action sheets',()=>{
  for(const {id} of heroes){
    const sheet=readFileSync(new URL('../assets/'+id+'-arts.webp',import.meta.url));
    assert.equal(sheet.toString('ascii',8,16),'WEBPVP8X');
    assert.ok(sheet[20]&16);
    assert.equal(sheet.readUIntLE(24,3)+1,1536);
    assert.equal(sheet.readUIntLE(27,3)+1,1024);
    assert.equal(actionCels[id].length,12);
    for(const [i,cell] of actionCels[id].entries()){
      const [l,t,r,b,x,u,v]=cell;
      assert.ok(l>=0 && t>=0 && r<=1536 && b<=1024);
      assert.ok(x>=l && x<r && u>=l && u<r && v>=t && v<b);
      for(const [a,d,e,f] of actionCels[id].slice(0,i)) assert.ok(a>=r||e<=l||d>=b||f<=t);
    }
  }
});

test('each action set reaches all its drawings, lands and can be interrupted without a jump',()=>{
  for (const {id} of heroes) {
    const m=combatMotion(), used=new Set(), moves=new Set();
    const press=(now,miss=false,special=false,event={})=>m.hit(id,now,miss,special,false,{energy:.88},event);
    press(0,false,true);
    press(480,false,true);
    for(let t=480;t<990;t+=4) {
      const {body,cel,action}=m.sample(id,t);
      if(action) {used.add(cel);moves.add(action);}
      assert.ok(body.lift>=0 && body.lift<.2 && Math.abs(body.dx)<.2);
    }
    assert.equal(m.sample(id,995).pose,'idle');
    press(1000,false,true,{stageArt:true});
    assert.equal(m.sample(id,1150).action,'finale');
    const impact=m.sample(id,1200).body;
    press(1200,true);
    const guard=m.sample(id,1200);
    assert.equal(guard.action,'guard');
    assert.equal(impact.lift,guard.body.lift);
    assert.equal(impact.dx,guard.body.dx);
    press(1300);
    assert.equal(m.sample(id,1350).action,'return');
    press(1590,false,false,{space:true});
    assert.equal(m.sample(id,1610).action,'draw');
    m.reset();
    assert.equal(m.sample(id,1610).cel,undefined);
    press(2000,false,true);
    for(let t=2000;t<=2400;t+=5) {
      const {cel,action}=m.sample(id,t);
      used.add(cel); moves.add(action);
    }
    assert.equal(used.size,12);
    assert.deepEqual([...moves],['vault','launch']);
  }
});
