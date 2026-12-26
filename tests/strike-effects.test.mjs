import test from 'node:test';
import assert from 'node:assert/strict';
import {heroes} from '../heroes.js';
import {drawComboSpell} from '../combo-spell.js';
import {createStrikeParticles} from '../strike-particles.js';

function canvas() {
  const calls=[], stack=[];
  const c={calls,stack,globalAlpha:.32,
    save(){stack.push(this.globalAlpha);},
    restore(){assert.ok(stack.length); this.globalAlpha=stack.pop();},
    createRadialGradient(){return {addColorStop(){}};},
  };
  for (const key of ['moveTo','lineTo','translate','rotate','scale','beginPath','closePath',
    'arc','quadraticCurveTo','bezierCurveTo','fillRect','stroke','fill']) {
    c[key]=(...args)=>{
      assert.ok(args.every(Number.isFinite));
      assert.ok(c.globalAlpha>=0 && c.globalAlpha<=1);
      calls.push([key,...args]);
    };
  }
  return c;
}

function trace(hero,t,w,h,full) {
  const c=canvas();
  drawComboSpell(c,hero,t,w,h,full);
  assert.equal(c.stack.length,0);
  assert.equal(c.globalAlpha,.32);
  assert.ok(c.calls.length<900);
  return c.calls;
}

test('three compact solo signatures stay distinct and land exactly at .66 in every layout',()=>{
  for (const [w,h] of [[320,210],[568,140],[1366,480],[3840,1092]]) {
    for (const full of [false,true]) {
      for (const t of [.22,.32,.54,.66,.71,.89]) {
        const shapes=new Set();
        for (const hero of heroes) {
          const calls=trace(hero,t,w,h,full);
          assert.ok(calls.length);
          assert.deepEqual(calls,trace(hero,t,w,h,full));
          shapes.add(JSON.stringify(calls));
          if (t<.66) continue;
          const [,x,y]=calls[0], [,angle]=calls[1], [,r]=calls[2], [,distance]=calls[3];
          assert.ok(Math.abs(x+r*distance*Math.cos(angle)-.8*w)<.001);
          assert.ok(Math.abs(y+r*distance*Math.sin(angle)-(w<=700 ? .488 : .44)*h)<.001);
        }
        assert.equal(shapes.size,3);
      }
    }
  }
  for (const hero of heroes) {
    for (const t of [-1,0,1,1.1]) assert.deepEqual(trace(hero,t,1440,490,true),[]);
    assert.ok(trace(hero,.5,1440,490,false).length<trace(hero,.5,1440,490,true).length);
  }
});

function paint(pool,time,full=true) {
  const c=canvas();
  pool.paint(c,time,full);
  assert.equal(c.stack.length,0);
  assert.equal(c.globalAlpha,.32);
  return c.calls;
}
const shot={hero:heroes[0],x:320,y:240,vx:1240,vy:80,now:1,kind:'key',full:true};
test('launch and impact sparks track class, velocity, pace, accuracy, combo and detail',()=>{
  const shapes=new Set();
  function sample(config) {
    const field=createStrikeParticles();
    field.emit({...shot,...config});
    const calls=paint(field,1.08);
    shapes.add(JSON.stringify(calls));
    return calls;
  }
  const base=sample({});
  sample({hero:heroes[1]});
  sample({hero:heroes[2]});
  sample({vx:-1720});
  sample({vy:-620});
  sample({combo:{rollingWpm:130}});
  sample({combo:{quality:.95}});
  sample({combo:{tier:4}});
  sample({kind:'impact'});
  sample({kind:'word'});
  assert.ok(sample({kind:'special'}).length>base.length);
  assert.ok(sample({full:false}).length<base.length);
  assert.equal(shapes.size,12);
});

test('strike pool caps simultaneous effects, drops detail in place and follows timestamps',()=>{
  const pool=createStrikeParticles();
  for (let i=0;i<500;i++) pool.emit({...shot,hero:heroes[i%3],kind:'finisher'});
  const full=paint(pool,1.1);
  assert.equal(full.filter(([key])=>key==='moveTo').length,128);
  assert.ok(full.filter(([key])=>key==='fill').length<=5);
  assert.ok(paint(pool,1.1,false).length<full.length);
  assert.deepEqual(paint(pool,1.1),full);
  assert.deepEqual(paint(pool,2),[]);
  pool.reset();
  assert.deepEqual(paint(pool,1.1),[]);
  const samples=[];
  for (const hz of [30,60,120,144,240]) {
    pool.reset();
    pool.emit(shot);
    for (let i=0;i<hz*.12;i++) paint(pool,1+i/hz);
    samples.push(paint(pool,1.125));
  }
  for (const calls of samples) assert.deepEqual(calls,samples[0]);
});
