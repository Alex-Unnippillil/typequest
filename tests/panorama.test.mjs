import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {panorama,surface} from '../panorama.js';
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
