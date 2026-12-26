import test from 'node:test';
import assert from 'node:assert/strict';
import {closeSync,existsSync,openSync,readSync} from 'node:fs';
import {panorama,surface,sceneDensity,sceneSource} from '../panorama.js';
import {sceneKey} from '../preload.js';

test('every landscape has a source and crops without touching the neighboring strip',()=>{
  for (let index=0;index<64;index++) {
    assert.ok(existsSync(new URL('../assets/'+sceneKey(index)+'.webp',import.meta.url)));
    const single=index<2;
    const image=single ? {naturalWidth:2172,naturalHeight:724} : {naturalWidth:1774,naturalHeight:887};
    for(const [w,h] of [[375,360],[1440,464],[2560,529],[3840,1090]]) {
      const {sx,sy,sw,sh}=panorama(index,image,w,h);
      assert.ok(sx>=0 && sx+sw<=image.naturalWidth);
      assert.ok(sy>=0 && sy+sh<=image.naturalHeight);
      if(!single) assert.ok(index%2 ? sy>=449 : sy+sh<=437);
      assert.ok(Math.abs(sw*h/sh/w-1)<.006);
    }
  }
});

test('the plate includes room for motion and uses the physical screen resolution within its memory budget',()=>{
  for(const [w,h,dpr] of [[375,250,3],[1920,424,2],[3840,1125,1],[8192,2600,2]]) {
    const size=surface(w,h,dpr);
    assert.ok(size.pixelsX>=Math.min(3840,w*dpr));
    assert.ok(size.pixelsX*size.pixelsY<6010000);
    assert.ok(size.padX>=w*.02 && size.padY>=h*.02);
  }
});

test('all 33 shipped 2× panoramas double both source dimensions',()=>{
  // Only read the VP8 keyframe header, even for multi-megabyte WebPs.
  const header=Buffer.alloc(30);
  function dimensions(file) {
    const fd=openSync(new URL('../assets/'+file+'.webp',import.meta.url),'r');
    try {
      assert.equal(readSync(fd,header,0,header.length,0),header.length,file);
      assert.equal(header.toString('ascii',8,16),'WEBPVP8 ',file);
      return [header.readUInt16LE(26)&0x3fff,header.readUInt16LE(28)&0x3fff];
    } finally { closeSync(fd); }
  }
  const files=new Set();
  for (let i=0;i<64;i++) {
    const file=sceneKey(i,2);
    if(files.has(file)) continue;
    files.add(file);
    const [width,height]=dimensions(sceneKey(i));
    assert.deepEqual(dimensions(file),[width*2,height*2],file);
  }
  assert.equal(files.size,33);
});

test('both sheet densities have identical framing, seam clearance and animated landmark coordinates',()=>{
  for (let i=0;i<64;i++) {
    const base=sceneSource(i);
    const double={naturalWidth:base.naturalWidth*2,naturalHeight:base.naturalHeight*2};
    const file=sceneKey(i,2);
    assert.equal(file,sceneKey(i)+'-2x');
    for (const [w,h,focus] of [[390,220,.1],[1920,594,.5],[3840,790,.89]]) {
      const crop=panorama(i,base,w,h,false,focus);
      const dense=panorama(i,double,w,h,false,focus);
      for (const key of Object.keys(crop)) assert.equal(dense[key],2*crop[key],file+' / '+key);
      assert.ok(dense.sx+dense.sw<=double.naturalWidth);
      assert.ok(dense.sy+dense.sh<=double.naturalHeight);
    }
  }
});

test('landscape selection follows physical crop demand, Save Data and available memory',()=>{
  const desktop=surface(3840,790,1), hidpi=surface(1920,594,2);
  for (const i of [0,1,2,63]) {
    for (const plate of [desktop,hidpi]) {
      assert.equal(sceneDensity(i,plate,{deviceMemory:8}),2);
      assert.equal(sceneDensity(i,plate,{deviceMemory:4}),1);
      assert.equal(sceneDensity(i,plate,{connection:{saveData:true}}),1);
    }
    assert.equal(sceneDensity(i,surface(390,220,3)),1);
    assert.equal(sceneDensity(i,surface(1366,370,1)),1);
  }
  // On an ordinary desktop the standalone painting already covers the
  // plate, while the shorter strip from the paired sheet needs more detail.
  const normal=surface(1920,594,1);
  assert.equal(sceneDensity(0,normal),1);
  assert.equal(sceneDensity(2,normal),2);
});
