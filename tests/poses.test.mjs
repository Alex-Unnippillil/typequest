import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {heroes} from '../heroes.js';
import {poses,strides,samplePose,paintPose,warmPoses} from '../poses.js';

test('all 54 poses have isolated source rectangles and correctly sized transparent sheets',()=>{
  for (const [name,frames] of Object.entries({...poses,stride:Object.values(strides).flat()})) {
    const image=readFileSync(new URL('../assets/'+name+'.webp',import.meta.url));
    assert.equal(image.toString('ascii',8,16),'WEBPVP8X');
    assert.ok(image[20] & 16);
    assert.equal(1+image.readUIntLE(24,3),1536);
    assert.equal(1+image.readUIntLE(27,3),1024);
    assert.equal(frames.length,name==='stride'?18:12);
    frames.forEach(([x,y,w,h,pivot],i)=>{
      assert.ok(x>=0 && y>=0 && w>100 && h>200 && x+w<=1536 && y+h<=1024);
      if (pivot!==undefined) assert.ok(pivot>0 && pivot<w);
      for(const [u,v,a,b] of frames.slice(0,i)){
        assert.ok(x+w<=u || u+a<=x || y+h<=v || v+b<=y);
      }
    });
  }
});

test('hero movement samples the same pose at the same time at different render rates',()=>{
  for(const {id} of heroes) {
    const seen = new Set();
    for(const action of ['idle','attack','special','hurt','land','slash','run','victory']) {
      const samples = rate => Array.from({length:rate+1},(_,i)=>samplePose(id,action,i/rate,i/rate));
      const standard = samples(60);
      assert.deepEqual(samples(240).filter((_,i)=>i%4===0),standard);
      for(const {frame,dx,lift} of standard) {
        assert.ok(Number.isFinite(dx) && Number.isFinite(lift));
        assert.ok(Math.abs(dx)<.21 && lift>=0 && lift<.2);
        if (action!=='run') seen.add(frame);
      }
    }
    assert.equal(seen.size,12);
  }
});

test('a missing sheet uses the vector rig without duplicate requests',async t=>{
  let loads = 0;
  globalThis.Image=class { set src(url) { loads++; this.onerror(); } };
  t.after(()=>delete globalThis.Image);
  const c = { drawImage(){assert.fail('unloaded sheet');} };
  const state = {x:50,y:60,height:80,pose:'attack',t:.5};
  assert.equal(paintPose(c,'ranger',state),false);
  const first=warmPoses('ranger');
  assert.equal(first,warmPoses('ranger'));
  assert.equal(await first,false);
  assert.equal(loads,1);
  assert.equal(paintPose(c,'ranger',state),false);
});
