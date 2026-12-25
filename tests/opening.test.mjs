import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openingFrame, openingLength } from '../opening.js';
import { drawFolio } from '../folio.js';
import { readFile } from 'node:fs/promises';

test('the cover and rising page reach the reveal in order at common refresh rates',()=>{
  for (const hz of [24,30,60,90,120,144,165,240]) {
    const boards=new Set(), poses=new Set();
    let previous=openingFrame(0);
    for(let i=0;i*1000/hz<=openingLength;i++) {
      const ms=i*1000/hz, frame=openingFrame(ms);
      if(frame.hinge>0 && frame.hinge<1) boards.add(frame.hinge);
      assert.ok(frame.leaf<=frame.hinge);
      if(frame.release>0) assert.equal(frame.leaf,1);
      poses.add(frame.pose);
      for (const key of ['hinge','leaf','wipe','release','burst','arrival','landing']) {
        assert.ok(frame[key]>=previous[key] && frame[key]<=1,key+' at '+ms);
      }
      if(frame.pose==='land') assert.equal(frame.arrival,1);
      previous=frame;
    }
    assert.ok(boards.size>=Math.floor(hz*.55)-1);
    assert.deepEqual([...poses],['run','leap','land','idle']);
    assert.equal(previous.wipe,1);
  }
});

test('late frames sample the destination directly with no residual cover',()=>{
  assert.equal(openingFrame(0).wipe,0);
  assert.equal(openingFrame(545).hinge,.5);
  assert.equal(openingFrame(1450).leaf,1);
  assert.equal(openingFrame(2640).pose,'leap');
  assert.equal(openingFrame(2710).pose,'land');
  assert.equal(openingFrame(2910).pose,'idle');
  const end=openingFrame(openingLength);
  assert.deepEqual(openingFrame(9000),end);
  assert.equal(end.wipe,1);
  assert.equal(end.story,0);
  assert.equal(end.landing,1);
});

test('the full map fits two facing pages at the decoded sheet size',async()=>{
  const image=await readFile(new URL('../assets/grimoire.webp',import.meta.url));
  assert.equal(image.toString('ascii',8,16),'WEBPVP8 ');
  assert.equal(image.readUInt16LE(26)&0x3fff,1536);
  assert.equal(image.readUInt16LE(28)&0x3fff,1024);
});

test('both halves of the painted route meet, in order and upright, at the open spine',()=>{
  // Record the horizontal transform actually sent to canvas. This catches a
  // second reflection that would put the left page on top of the right.
  let scale=1, x=0;
  const stack=[], halves=[];
  const noop=()=>{};
  const pen={
    globalAlpha:1, beginPath:noop, moveTo:noop, lineTo:noop, closePath:noop,
    stroke:noop, fill:noop, fillRect:noop, strokeRect:noop,
    createLinearGradient(){return {addColorStop:noop}},
    save(){stack.push([scale,x])},
    restore(){[scale,x]=stack.pop()},
    translate(tx){x+=scale*tx},
    transform(a,b,c,d,tx){x+=scale*tx;scale*=a},
    drawImage(plate,sx,sy,sw,sh,dx,dy,dw,dh){
      halves.push([sx,sx+sw,x+scale*dx,x+scale*(dx+dw),dy,dh]);
    },
  };
  drawFolio(pen,{deep:'#00b996'},{},null,openingFrame(1000));
  assert.deepEqual(halves.sort((a,b)=>a[0]-b[0]),
    [[0,768,-166,0,6,219],[768,1536,0,166,6,219]]);
  assert.equal(stack.length,0);
});
