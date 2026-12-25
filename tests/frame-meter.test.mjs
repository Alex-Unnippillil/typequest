import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameMeter } from '../frame-meter.js';

test('combat meter counts distinct paints and resets across idle and hidden time', t=>{
  globalThis.window={innerWidth:1920,innerHeight:1080,devicePixelRatio:2};
  t.after(()=>delete globalThis.window);
  const el={hidden:true, b:{}, span:{}, small:{}, querySelector(k){return this[k];}};
  const meter=createFrameMeter(el);
  meter.paint(0);
  meter.paint(1200);
  assert.ok(el.hidden);
  meter.enable(true);
  for(let i=0;i<=60;i++) {
    meter.paint(i*1000/60);
    meter.paint(i*1000/60);
  }
  assert.equal(el.hidden,false);
  assert.equal(el.b.textContent,'60.0 FPS');
  assert.equal(el.span.textContent,'P95 16.7 ms');
  assert.equal(el.small.textContent,'3840 × 2160');
  meter.paint(1016,true);
  assert.ok(el.hidden);
  meter.paint(2000);
  meter.pause();
  for(let i=0;i<=90;i++) meter.paint(30000+i*10);
  assert.ok(el.hidden);
  for(let i=1;i<=5;i++) meter.paint(30900+i*20);
  assert.equal(el.b.textContent,'95.0 FPS');
  assert.equal(el.span.textContent,'P95 20.0 ms');
  meter.enable(false);
  assert.ok(el.hidden);
});
