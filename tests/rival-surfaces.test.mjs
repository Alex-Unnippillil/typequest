import test from 'node:test';
import assert from 'node:assert/strict';
import { createRival } from '../rival.js';
import { warmPoses } from '../poses.js';

function arena(t) {
  const layers=[], images=[], idle=new Map(), resizes=[];
  let allocated=0, ticket=0;
  const gradient=()=>({addColorStop(){}});
  function canvas() {
    allocated++;
    const layer={clientWidth:500,clientHeight:390,parentElement:{clientWidth:1200},
      dataset:{},setAttribute(){},getContext:()=>ctx};
    const ctx=new Proxy({canvas:layer,createLinearGradient:gradient,createRadialGradient:gradient,
      drawImage(source){layer.last=source;},
    },{get:(target,key)=>target[key] ?? (()=>{})});
    return layer;
  }
  globalThis.document={createElement:canvas,getElementById:()=>({before:(...nodes)=>layers.push(...nodes)})};
  globalThis.window={
    devicePixelRatio:2,addEventListener:(_,callback)=>resizes.push(callback),
    requestIdleCallback(callback){idle.set(ticket,callback);return ticket++;},
    cancelIdleCallback(handle){idle.delete(handle);},
  };
  globalThis.devicePixelRatio=2;
  globalThis.ResizeObserver=class {constructor(callback){resizes.push(callback);} observe(){}};
  globalThis.Path2D=class {};
  globalThis.Image=class {
    set src(url) {
      this.file=url.pathname.split('/').at(-1);
      this.naturalWidth=3072;
      this.naturalHeight=2048;
      images.push(this);
    }
  };
  t.after(()=>{
    for (const name of ['document','window','devicePixelRatio','ResizeObserver','Path2D','Image']) delete globalThis[name];
  });
  const rival=createRival(()=>true,()=>false);
  return {
    rival,layers,idle,images,get allocated(){return allocated;},
    resize(){for (const callback of resizes) callback();},
    async decode(id) {
      await Promise.all(images.map(image=>image.onload()));
      await Promise.all([warmPoses(id),warmPoses(id+'-arts')]);
    },
    step(ms) {
      assert.equal(idle.size,1);
      const [[key,callback]]=idle;
      idle.delete(key);
      callback({timeRemaining:()=>ms});
    },
  };
}

test('leaving Versus discards private cels and buffers but preserves same-turn round handoffs',async t=>{
  const scene=arena(t), {rival,layers,idle,images}=scene;
  rival.equip('vanguard');
  await scene.decode('vanguard');
  const actor=layers[1];
  assert.equal(actor.dataset.arts,'ready');
  // Busy entrance followed by a small but usable idle slot at 240 Hz.
  const before=scene.allocated;
  for(let i=0;i<32;i++) scene.step(1);
  assert.equal(scene.allocated,before);
  scene.step(1.6);
  assert.equal(scene.allocated,before+2,'one lit cel and its temporary mask');
  rival.paint(null,0,1200,390);
  const cached=actor.last;
  assert.ok(cached);
  rival.equip(null);
  rival.equip('vanguard');
  await Promise.resolve();
  rival.paint(null,0,1200,390);
  assert.equal(actor.last,cached);
  rival.equip(null);
  await Promise.resolve();
  assert.equal(idle.size,0);
  scene.resize();
  for(const layer of layers) assert.deepEqual([layer.hidden,layer.width,layer.height],[true,1,1]);
  assert.equal(actor.dataset.arts,undefined);
  rival.equip('vanguard');
  await Promise.resolve();
  rival.paint(null,0,1200,390);
  assert.notEqual(actor.last,cached);
  assert.equal(images.length,3,'base, actions and platform reused');
  for(const layer of layers) assert.deepEqual([layer.hidden,layer.width,layer.height],[false,1000,780]);
  for(let i=0;i<33;i++) scene.step(1);
  assert.equal(idle.size,0,'busy displays eventually fall back to on-demand lighting');
});

test('late sprite and pedestal decodes cannot revive a released rival',async t=>{
  const scene=arena(t), {rival,layers,idle}=scene;
  rival.equip('arcanist');
  rival.equip(null);
  await Promise.resolve();
  await scene.decode('arcanist');
  scene.resize();
  assert.equal(idle.size,0);
  for(const layer of layers) assert.deepEqual([layer.width,layer.height],[1,1]);
  assert.equal(layers[1].dataset.art,undefined);
  assert.equal(layers[1].dataset.arts,undefined);
});
