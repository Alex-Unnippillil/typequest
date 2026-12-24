import assert from 'node:assert/strict';
import test from 'node:test';
import {boostEdges} from '../detail-worker.js';

test('the optional enlargement pass preserves gradients, borders, colour difference and alpha',()=>{
  const w=36,h=14;
  const pixels=new Uint8ClampedArray(w*h*4);
  for(let i=0;i<w*h;i++) {
    const x=i%w,y=Math.floor(i/w);
    const value=44+x+3*y+(x>=18 ? 80 : 0);
    pixels.set([value,value+18,value-14,255],i*4);
  }
  const original=pixels.slice();
  boostEdges(pixels,w,h,1);
  assert.deepEqual(pixels,original);
  boostEdges(pixels,w,h,3);
  for(let i=0;i<w*h;i++) {
    const x=i%w,y=Math.floor(i/w);
    const d=pixels[4*i]-original[4*i];
    assert.equal(pixels[4*i+3],255);
    assert.equal(pixels[4*i+1]-pixels[4*i],18);
    assert.equal(pixels[4*i]-pixels[4*i+2],14);
    if(y===0 || y===h-1 || x<17 || x>18) assert.equal(d,0);
    else assert.equal(d,x===17 ? -21 : 21);
  }
});
