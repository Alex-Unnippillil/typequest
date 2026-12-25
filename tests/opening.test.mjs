import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openingFrame, openingLength } from '../opening.js';
import { readFile } from 'node:fs/promises';

test('opening reaches all book drawings and the platform in order at common refresh rates',()=>{
  for (const hz of [24,30,60,90,120,144,165,240]) {
    const frames=new Set(), poses=new Set();
    let previous=openingFrame(0);
    for(let i=0;i*1000/hz<=openingLength;i++) {
      const ms=i*1000/hz, frame=openingFrame(ms);
      frames.add(frame.frame);
      poses.add(frame.pose);
      for (const key of ['wipe','release','burst','arrival','landing']) {
        assert.ok(frame[key]>=previous[key] && frame[key]<=1,key+' at '+ms);
      }
      if(frame.pose==='land') assert.equal(frame.arrival,1);
      previous=frame;
    }
    assert.deepEqual([...frames],Array.from({length:12},(_,i)=>i));
    assert.deepEqual([...poses],['run','leap','land','idle']);
    assert.equal(previous.wipe,1);
  }
});

test('late frames sample the destination directly with no residual cover',()=>{
  assert.equal(openingFrame(0).wipe,0);
  assert.equal(openingFrame(1450).frame,11);
  assert.equal(openingFrame(2640).pose,'leap');
  assert.equal(openingFrame(2710).pose,'land');
  assert.equal(openingFrame(2910).pose,'idle');
  const end=openingFrame(openingLength);
  assert.deepEqual(openingFrame(9000),end);
  assert.equal(end.wipe,1);
  assert.equal(end.story,0);
  assert.equal(end.landing,1);
});

test('the book uses a transparent 4 by 3 atlas compatible with the sprite decoder',async()=>{
  const image=await readFile(new URL('../assets/grimoire.webp',import.meta.url));
  assert.equal(image.toString('ascii',8,16),'WEBPVP8X');
  assert.ok(image[20]&16);
  assert.equal(image.readUIntLE(24,3)+1,1536);
  assert.equal(image.readUIntLE(27,3)+1,1024);
});
