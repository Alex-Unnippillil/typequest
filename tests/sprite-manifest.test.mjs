import test from 'node:test';
import assert from 'node:assert/strict';
import { spriteChoices, spriteManifest, spriteDensity } from '../sprite-manifest.js';
import { poses, poseImage, paintPose, warmPoses } from '../poses.js';
import { costumeSet } from '../armaments.js';
import { heroes } from '../heroes.js';

test('density selection rounds up only to registered plates, capped at double scale',()=>{
  const spec={sources:{1:'a',1.5:'b',2:'c',3:'d'}};
  assert.deepEqual(spriteChoices(spec,1),[1]);
  assert.deepEqual(spriteChoices(spec,1.3),[1.5,1]);
  assert.deepEqual(spriteChoices(spec,4),[2,1.5,1]);
  for (const hero of heroes) {
    for (const suffix of ['','-arts','-spirit']) {
      assert.equal(spriteManifest[hero.id+suffix].sources[1],hero.id+suffix+'.webp');
    }
  }
});

test('2x plates retain logical feet and detail coordinates, invalid high-res art falls through',async t=>{
  const loads=[];
  const calls=[];
  const scales=[];
  const named=['vanguard','ranger'];
  for (const id of named) spriteManifest[id].sources[2]=id+'@2x.webp';
  globalThis.devicePixelRatio=2;
  globalThis.Image=class {
    set src(url) {
      const file=url.pathname.split('/').at(-1);
      loads.push(file);
      // Ranger's second export is intentionally invalid.
      const n=file==='vanguard@2x.webp' ? 2 : 1;
      this.naturalWidth=n*1536;
      this.naturalHeight=n*1024;
      this.onload();
    }
  };
  globalThis.document={createElement(){
    const canvas={getContext:()=>ctx};
    const gradient=()=>({addColorStop(){}});
    const ctx=new Proxy({canvas,createLinearGradient:gradient,createRadialGradient:gradient,
      scale(...args){scales.push(args);},
      drawImage(...args){calls.push(args);},
    },{get:(o,k)=>o[k]??(()=>{})});
    return canvas;
  }};
  t.after(()=>{
    for (const id of named) delete spriteManifest[id].sources[2];
    delete globalThis.devicePixelRatio;
    delete globalThis.Image;
    delete globalThis.document;
  });
  for (const id of named) {
    const n=id==='ranger' ? 1 : 2;
    assert.equal(await warmPoses(id),true);
    assert.equal(spriteDensity(poseImage(id)),n);
    const body={frame:6,dx:0,lift:0};
    const [x,y,w,h,pivot,unit]=poses[id][6];
    const dest={drawImage(...args){calls.push(args);}};
    paintPose(dest,id,{x:pivot,y:h,height:unit,body});
    assert.deepEqual(calls.at(-1).slice(1),[x*n,y*n,w*n,h*n,0,0,w,h]);
    const costume=costumeSet(heroes.find(hero=>hero.id===id));
    assert.ok(costume(dest,{x:pivot,y:h,height:unit},body));
    assert.deepEqual(scales.at(-1),[n,n]);
    const [lit,left,top,width,height]=calls.at(-1);
    assert.equal(lit.width,w*n+24);
    assert.equal(lit.height,h*n+24);
    assert.equal(width+2*left,w);
    assert.equal(height+2*top,h);
  }
  assert.deepEqual(loads,['vanguard@2x.webp','ranger@2x.webp','ranger.webp']);
});
