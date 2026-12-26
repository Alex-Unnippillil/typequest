import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spriteChoices, spriteManifest, spriteDensity } from '../sprite-manifest.js';
import { poses, poseImage, paintPose, warmPoses } from '../poses.js';
import { costumeSet } from '../armaments.js';
import { heroes } from '../heroes.js';
import { spiritCel, spiritSprite } from '../summon.js';

test('density selection rounds up only to registered plates, capped at double scale',()=>{
  const spec={sources:{1:'a',1.5:'b',2:'c',3:'d'}};
  assert.deepEqual(spriteChoices(spec,1),[1]);
  assert.deepEqual(spriteChoices(spec,1.3),[1.5,1]);
  assert.deepEqual(spriteChoices(spec,4),[2,1.5,1]);
  assert.deepEqual(spriteChoices(spec,1,3840,{deviceMemory:8}),[2,1.5,1]);
  assert.deepEqual(spriteChoices(spec,2,3840,{deviceMemory:4}),[1]);
  assert.deepEqual(spriteChoices(spec,2,3840,{connection:{saveData:true}}),[1]);
  assert.deepEqual(spriteChoices(spec,3,390,{deviceMemory:8}),[1]);
  assert.deepEqual(spriteChoices(spec,3,480,{deviceMemory:8}),[2,1.5,1]);
  for (const hero of heroes) {
    for (const suffix of ['','-arts','-spirit']) {
      const id=hero.id+suffix;
      assert.equal(spriteManifest[id].sources[1],id+'.webp');
      assert.equal(spriteManifest[id].sources[2],id+'-2x.webp');
    }
  }
  assert.deepEqual(spriteChoices(spriteManifest.stride,2),[2,1]);
  assert.deepEqual(spriteChoices(spriteManifest.grimoire,2),[1]);
});

test('all ten shipped dense plates have the registered WebP alpha and pixel dimensions',()=>{
  let count=0;
  for (const {width,height,sources} of Object.values(spriteManifest)) {
    const file=sources[2];
    if (!file) continue;
    assert.match(file,/^[a-z-]+-2x\.webp$/);
    const image=readFileSync(new URL('../assets/'+file,import.meta.url));
    assert.equal(image.toString('ascii',8,16),'WEBPVP8X',file);
    assert.ok(image[20]&16,file);
    assert.equal(1+image.readUIntLE(24,3),width*2,file);
    assert.equal(1+image.readUIntLE(27,3),height*2,file);
    count++;
  }
  assert.equal(count,10);
});

test('2x plates retain logical feet and detail coordinates, invalid high-res art falls through',async t=>{
  const loads=[];
  const calls=[];
  const scales=[];
  const named=['vanguard','ranger'];
  globalThis.devicePixelRatio=2;
  globalThis.Image=class {
    async decode() {
      if (this.file==='ranger-arts-2x.webp') throw Error('Corrupt WebP');
    }
    set src(url) {
      const file=this.file=url.pathname.split('/').at(-1);
      loads.push(file);
      if (file==='vanguard-arts-2x.webp') return this.onerror();
      // Ranger's second export is intentionally invalid.
      const n=file.endsWith('-2x.webp') && file!=='ranger-2x.webp' ? 2 : 1;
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
    delete globalThis.devicePixelRatio;
    delete globalThis.Image;
    delete globalThis.document;
  });
  assert.equal(await warmPoses('constructor'),false);
  for (const id of named) {
    const n=id==='ranger' ? 1 : 2;
    const first=warmPoses(id);
    assert.equal(warmPoses(id),first);
    assert.equal(await first,true);
    assert.equal(spriteDensity(poseImage(id)),n);
    assert.equal(poseImage(id) instanceof Image,n===2,'only 1x plates need a canvas matte');
    const body={frame:6,dx:0,lift:0};
    const [x,y,w,h,pivot,unit]=poses[id][6];
    const dest={drawImage(...args){calls.push(args);}};
    paintPose(dest,id,{x:pivot,y:h,height:unit,body});
    assert.deepEqual(calls.at(-1).slice(1),[x*n,y*n,w*n,h*n,0,0,w,h]);
    const costume=costumeSet(heroes.find(hero=>hero.id===id));
    assert.equal(costumeSet(heroes.find(hero=>hero.id===id),costume),costume);
    assert.ok(costume(dest,{x:pivot,y:h,height:unit},body));
    assert.deepEqual(scales.at(-1),[n,n]);
    const [lit,left,top,width,height]=calls.at(-1);
    assert.equal(lit.width,(w+24)*n);
    assert.equal(lit.height,(h+24)*n);
    assert.equal(left,-12);
    assert.equal(top,-12);
    assert.equal(width+2*left,w);
    assert.equal(height+2*top,h);
  }
  assert.deepEqual(loads,['vanguard-2x.webp','ranger-2x.webp','ranger.webp']);
  for (const id of named) {
    const arts=id+'-arts';
    assert.equal(await warmPoses(arts),true);
    assert.equal(await warmPoses(arts),true);
    assert.equal(spriteDensity(poseImage(arts)),1);
    assert.deepEqual(loads.slice(-2),[arts+'-2x.webp',arts+'.webp']);
  }
  assert.equal(loads.length,7);
});

test('a screen change retains the last good actor and discards late replies',async t=>{
  const requests=[];
  globalThis.Image=class {
    set src(url) {
      this.file=url.pathname.split('/').at(-1);
      const n=this.file.endsWith('-2x.webp') ? 2 : 1;
      this.naturalWidth=1536*n;
      this.naturalHeight=1024*n;
      requests.push(this);
    }
  };
  globalThis.document={createElement:()=>({getContext:()=>null})};
  t.after(()=>{
    delete globalThis.innerWidth;
    delete globalThis.Image;
    delete globalThis.document;
  });
  const id='arcanist';
  const first=warmPoses(id);
  await requests[0].onload();
  assert.equal(await first,true);
  globalThis.innerWidth=3840;
  const late=warmPoses(id);
  assert.equal(poseImage(id),requests[0]);
  globalThis.innerWidth=1366;
  assert.equal(await warmPoses(id),true);
  await requests[1].onload();
  assert.equal(await late,false);
  assert.equal(poseImage(id),requests[0]);
  globalThis.innerWidth=3840;
  const retry=warmPoses(id);
  await requests[2].onload();
  assert.equal(await retry,true);
  assert.equal(poseImage(id),requests[2]);
  assert.equal(spriteDensity(poseImage(id)),2);
  assert.deepEqual(requests.map(r=>r.file),['arcanist.webp','arcanist-2x.webp','arcanist-2x.webp']);
});

test('roster previews stay light, equipped spirits retain all eight odd-size source cells',async t=>{
  const loads=[];
  globalThis.devicePixelRatio=2;
  globalThis.Image=class {
    set src(url) {
      const file=url.pathname.split('/').at(-1);
      loads.push(file);
      const n=file.endsWith('-2x.webp') ? 2 : 1;
      this.naturalWidth=1774*n;
      this.naturalHeight=887*n;
      this.onload();
    }
  };
  globalThis.document={createElement:()=>({getContext:()=>null})};
  t.after(()=>{
    delete globalThis.devicePixelRatio;
    delete globalThis.Image;
    delete globalThis.document;
  });
  const hero=heroes[0], name=hero.id+'-spirit';
  assert.equal(await warmPoses(name,{preview:true}),true);
  assert.equal(spriteDensity(poseImage(name)),1);
  const ready=warmPoses(name);
  assert.equal(await ready,true);
  assert.equal(warmPoses(name,{preview:true}),ready);
  assert.equal(spriteDensity(poseImage(name)),2);
  const calls=[];
  const c={save(){},restore(){},drawImage(...args){calls.push(args);}};
  for (let i=0;i<8;i++) {
    const seconds=(i+.5)/13;
    const {x,y,w,h}=spiritCel(hero.id,seconds);
    spiritSprite(c,hero,seconds,80,110,120,1);
    assert.deepEqual(calls.at(-1),[poseImage(name),2*x,2*y,2*w,2*h,20,50,120,120]);
  }
  assert.deepEqual(loads,[name+'.webp',name+'-2x.webp']);
});
