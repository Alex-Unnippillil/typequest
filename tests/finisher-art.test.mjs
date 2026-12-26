import test from 'node:test';
import assert from 'node:assert/strict';
import {heroes} from '../heroes.js';
import {drawFinisher,finisherNames} from '../finisher-art.js';

// Track canvas commands, including alpha and stack depth. The host and guest
// can skip different frames and draw opposite projections of the same shot.
function render(id,t,w,h,rich) {
  const calls=[], stack=[];
  const ctx={
    globalAlpha:.9,
    save(){ stack.push(this.globalAlpha); },
    restore(){ this.globalAlpha=stack.pop(); },
    createLinearGradient(){ return {addColorStop(){}}; },
    createRadialGradient(){ return {addColorStop(){}}; },
  };
  for (const key of ['moveTo','lineTo','translate','rotate','scale','beginPath','closePath',
    'arc','quadraticCurveTo','bezierCurveTo','fillRect','stroke','fill']) {
    ctx[key]=(...args)=>{
      const call=[ctx.globalAlpha,...args];
      assert.ok(call.every(Number.isFinite),id+' '+key+' at '+t);
      assert.ok(ctx.globalAlpha>=0 && ctx.globalAlpha<=1);
      calls.push([key,...call]);
    };
  }
  drawFinisher(ctx,id,t,w,h,rich);
  assert.equal(stack.length,0);
  assert.equal(ctx.globalAlpha,.9);
  return calls;
}

test('all three hero finishers have distinct windups and a shared contact time',()=>{
  const ids=heroes.map(h=>h.id);
  assert.deepEqual(Object.keys(finisherNames).sort(),ids.slice().sort());
  assert.equal(new Set(Object.values(finisherNames)).size,ids.length);
  const poses=new Set();
  for (const id of ids) {
    const cast=render(id,.31,1366,377,true);
    poses.add(JSON.stringify(cast));
    const contact=render(id,.62,1366,377,true);
    assert.ok(contact.some(([key,,x,y])=>key==='translate' && x===.82*1366 && y===.46*377));
    assert.deepEqual(render(id,.31,1366,377,true),cast);
    assert.ok(render(id,.62,1366,377,false).length<contact.length);
  }
  assert.equal(poses.size,3);
});

test('finisher commands stay bounded and restore the canvas on compact and wide screens',()=>{
  for (const {id} of heroes) {
    for (const [w,h] of [[390,220],[915,140],[3840,790]]) {
      for (const rich of [true,false]) {
        for (const t of [0,.05,.4,.53,.62,.67,.89,.99,1]) {
          const calls=render(id,t,w,h,rich);
          if (t===0 || t===1) assert.equal(calls.length,0);
          else assert.ok(calls.length>0 && calls.length<1600, [id,t,calls.length].join(' '));
        }
      }
    }
  }
});
