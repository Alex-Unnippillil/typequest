import test from 'node:test';
import assert from 'node:assert/strict';
import { heroes } from '../heroes.js';
import { clashTrack, interception } from '../clash-effects.js';

function shot(hero=heroes[0],lift=120) {
  return {hero,x:272,y:143,endX:780,endY:170,lift,power:0};
}

function point({x,y,endX,endY,lift},t) {
  return [x+(endX-x)*t,y+(endY-y-lift*(1-t))*t];
}

test('a delayed volley bends the existing shot into a single shared impact',()=>{
  for (const early of ['left','right']) for (const hero of heroes) {
    const track=clashTrack();
    const left=shot(hero),right=shot(heroes[1],-100);
    const first=early==='left' ? left : right;
    track.fire(early,first,1000,400);
    track.fire(early==='left' ? 'right' : 'left',first===left ? right : left,1090,408);
    const start=interception(first,1090,1000,400);
    const expected=point(first,90/400);
    point(start,start.t).forEach((value,i)=>assert.ok(Math.abs(value-expected[i])<1e-6));
    const at=left.intercept.at;
    assert.equal(at,right.intercept.at);
    for (const [w,h] of [[1000,400],[390,220],[915,140]]) {
      const a=interception(left,at,w,h), b=interception(right,at,w,h);
      assert.equal(a.t,1);
      assert.equal(b.t,1);
      assert.ok(Math.abs(a.endX+b.endX-w)<1e-6);
      assert.ok(Math.abs(a.endY-b.endY)<1e-6);
      assert.ok(a.endY>h*.3 && a.endY<h*.45);
      assert.notEqual(a.hero.color,b.hero.color);
    }
  }
});

test('only recent, opposite casts pair, leaving finishers and fast repeats intact',()=>{
  const track=clashTrack();
  const launch=(side,now,power=0)=>{
    const bolt={...shot(),power};
    track.fire(side,bolt,now,400);
    return bolt;
  };
  const first=launch('left',0);
  launch('right',150);
  const next=launch('right',200);
  const final=launch('left',210,3);
  assert.equal(track.active,false);
  assert.ok(launch('left',220).intercept);
  assert.ok(next.intercept);
  assert.equal(first.intercept,undefined);
  assert.equal(final.intercept,undefined);
  for (let i=0;i<25;i++) assert.equal(launch(i%2?'left':'right',230+i*19).intercept,undefined);
  track.paint(null,3000,1200,400);
  assert.equal(track.active,false);
  launch('left',3100);
  track.reset();
  assert.equal(launch('right',3120).intercept,undefined);
});

test('the winning jewel travels from center to the requested fighter and expires',()=>{
  for (const side of ['left','right']) for(const rich of [true,false]) {
    const track=clashTrack();
    const paint=now=>{
      let x=0,scale=1,depth=0,light;
      const c=new Proxy({
        save(){depth++;},restore(){depth--;},
        translate(dx){x+=dx*scale;},
        scale(s){scale*=s;},
        arc(){light??=x;},
        createLinearGradient(){return {addColorStop(){}};}
      },{get:(obj,name)=>obj[name]??(()=>{})});
      track.paint(c,now,1200,400,rich);
      assert.equal(depth,0);
      return light;
    };
    track.fire('left',shot(),1000,400);
    track.fire('right',shot(),1020,400);
    track.capture(side,heroes[1].id,2,1050);
    assert.equal(paint(1150),600);
    const sign=side==='left' ? -1 : 1;
    const travel=(paint(1450)-600)*sign;
    const landed=(paint(1800)-600)*sign;
    assert.ok(travel>0 && landed>travel && landed>295);
    assert.equal(paint(2500),undefined);
    assert.equal(track.active,false);
    track.capture(side,heroes[1].id,0,3000);
    track.reset();
    assert.equal(paint(3100),undefined);
  }
});

test('a joint capture splits into two pulses but an updated winner replaces the first flight',()=>{
  const track=clashTrack();
  const pulses=()=>{
    let depth=0,count=0;
    const c=new Proxy({
      save(){if (!depth++) count++;},restore(){depth--;}
    },{get:(obj,name)=>obj[name]??(()=>{})});
    track.paint(c,500,1200,400,false);
    return count;
  };
  track.capture('left','ranger',1,0);
  track.capture('right','vanguard',1,0);
  assert.equal(pulses(),2);
  track.capture('left','ranger',1,50);
  assert.equal(pulses(),1);
});
