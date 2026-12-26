import assert from 'node:assert/strict';
import test from 'node:test';
import { warmStage, stageSheet, setScenePlate } from '../preload.js';
import { paintArena } from '../arena.js';
import { createScenery } from '../scenery.js';

const requests = [];
globalThis.Image = class {
  naturalWidth = 1536;
  naturalHeight = 1024;
  set src(url) {
    this.file = url.pathname.split('/').pop();
    requests.push(this);
  }
  async decode() {}
};
const files = () => requests.map(image => image.file);
const flush = () => new Promise(resolve => setImmediate(resolve));

test('warmup waits for decode, shares pending sheets and only fetches at boundaries', async () => {
  for (const i of [-1, 64, 0.5, null]) assert.equal(await warmStage(i), false);
  assert.equal(requests.length, 0);
  let ready = false;
  const first = warmStage(0).then(ok => ready = ok);
  const same = warmStage(0);
  assert.deepEqual(files(), ['01.webp', 'boss-0.webp', 'land-0.webp']);
  let finish;
  requests[1].decode = () => new Promise(resolve => { finish = resolve; });
  requests.forEach(image => image.onload());
  await flush();
  assert.equal(ready, false);
  finish();
  assert.equal(await first, true);
  assert.equal(await same, true);

  for (let i = 0; i < 64; i++) {
    const next = warmStage(i);
    requests.forEach(image => image.onload?.());
    assert.equal(await next, true);
    for (const kind of ['world', 'land', 'boss']) {
      assert.equal(stageSheet(kind, i).loaded, true);
    }
    if (i === 4) assert.deepEqual(files().slice(3), ['02.webp','03-04.webp','05-06.webp']);
    if (i === 8) assert.deepEqual(files().slice(-3), ['09-10.webp', 'boss-1.webp', 'land-1.webp']);
  }
  assert.deepEqual(files().slice(-6), ['57-58.webp', 'boss-7.webp', 'land-7.webp', '59-60.webp', '61-62.webp', '63-64.webp']);
  assert.equal(requests.length, 49);
  assert.equal(new Set(files()).size, 49);
});

test('fetch and decode errors retry only the failed sheets', async () => {
  requests.length = 0;
  const first = warmStage(24);
  const [world, boss, land] = requests;
  world.onerror();
  boss.decode = async () => { throw new Error('invalid WebP'); };
  boss.onload();
  land.onload();
  assert.equal(await first, false);
  const retry = warmStage(24);
  assert.deepEqual(files().slice(3), ['25-26.webp', 'boss-3.webp']);
  requests.slice(3).forEach(image => image.onload());
  assert.equal(await retry, true);
  assert.equal(stageSheet('land', 24).image, land);
});

function canvas() {
  const draws = [];
  const ctx = new Proxy({
    drawImage(image) { draws.push(image.file); },
    createRadialGradient() { return { addColorStop() {} }; },
  }, { get: (obj, prop) => obj[prop] ?? (() => {}) });
  return {
    draws, getContext: () => ctx, dataset: {}, parentElement: { dataset: {} },
    clientWidth: 400, clientHeight: 300,
  };
}

test('late images cannot overwrite a new level, resize or retry', async () => {
  requests.length = 0;
  const resize = [];
  globalThis.window = { devicePixelRatio: 1, addEventListener: (_, fn) => resize.push(fn) };
  const arena = canvas(), scene = canvas();
  const actor = paintArena(arena);
  const themes = [];
  const scenery = createScenery(scene, {level: i => themes.push(i), reset() {}});
  function enter(i) {
    actor.level(i, {color: '#fff', accent: '#abc'});
    scenery.level(i, {});
  }
  enter(8);
  const stale = requests.splice(0);
  const warmed = warmStage(16);
  enter(16);
  enter(16);
  actor.phase(1, false);
  arena.clientWidth = scene.clientWidth = 200;
  resize.forEach(fn => fn());
  assert.equal(arena.dataset.ready, 'false');
  assert.equal(requests.length, 3);
  requests.forEach(image => image.onload());
  assert.equal(await warmed, true);
  stale.forEach(image => image.file === 'boss-1.webp' ? image.onerror() : image.onload());
  await flush();
  assert.equal(arena.dataset.ready, 'true');
  assert.equal(arena.parentElement.dataset.missing, undefined);
  assert.equal(arena.width, 200);
  assert.deepEqual(themes, [8, 16, 16]);
  assert.deepEqual(scene.draws, ['17-18.webp']);
  assert.ok(arena.draws.includes('boss-2.webp'));
  assert.ok(arena.draws.includes('land-2.webp'));
  assert.ok(arena.draws.every(name => name.endsWith('-2.webp')));
});

test('HD failure loads only the requested legacy sheet and a retry restores HD',async()=>{
  requests.length = 0;
  const scene = canvas(), themes = [];
  const scenery = createScenery(scene,{level:i=>themes.push(i),reset(){}});
  scenery.level(54,{});
  requests[0].onerror();
  await flush();
  assert.deepEqual(files(),['55-56.webp','world-7.webp']);
  await requests[1].onload();
  assert.equal(scene.dataset.scene,'fallback');
  scenery.level(54,{});
  await requests[2].onload();
  assert.equal(scene.dataset.scene,'hd');
  assert.deepEqual(scene.draws,['world-7.webp','55-56.webp']);
  assert.deepEqual(themes,[54]);
});

function desktop(t) {
  const previous=globalThis.window;
  let resize;
  globalThis.window={devicePixelRatio:1,addEventListener:(_,fn)=>{resize=fn;}};
  t.after(()=>{globalThis.window=previous;setScenePlate(null);});
  requests.length=0;
  const scene=canvas(), themes=[];
  scene.clientWidth=3840;
  scene.clientHeight=790;
  const scenery=createScenery(scene,{level:i=>themes.push(i),reset(){}});
  return {scene,themes,enter:i=>scenery.level(i,{}),resize:()=>resize()};
}

async function dense(image,single=false) {
  image.naturalWidth=single ? 4344 : 3548;
  image.naturalHeight=single ? 1448 : 1774;
  await image.onload();
}

test('a warmed destination is shared with travel and both levels in the dense sheet',async t=>{
  const {scene,enter}=desktop(t);
  enter(0);
  await dense(requests[0],true);
  assert.equal(scene.dataset.sourceWidth,'4344');
  const ready=warmStage(38);
  const route=stageSheet('world',38,true);
  assert.equal(route.key,'scenes/39-40');
  assert.equal(route.image.fetchPriority,'low');
  enter(38);
  assert.equal(route.image.fetchPriority,'high');
  await dense(route.image);
  for (const image of requests) image.onload?.();
  assert.equal(await ready,true);
  enter(39);
  assert.equal(scene.dataset.scene,'hd');
  assert.equal(scene.dataset.density,'2');
  assert.equal(scene.dataset.sourceWidth,'3548');
  assert.deepEqual(scene.draws,['01-2x.webp','39-40-2x.webp','39-40-2x.webp']);
  assert.deepEqual(files(),['01-2x.webp','39-40-2x.webp','boss-4.webp','land-4.webp']);
});

test('invalid dense sizes, failed decodes and missing exports fall through without looping',async t=>{
  const {scene,enter,resize,themes}=desktop(t);
  enter(26);
  await requests[0].onload(); // Valid image, incorrect dimensions.
  await requests[1].onload();
  assert.equal(scene.dataset.density,'1');
  resize();
  assert.deepEqual(files(),['27-28-2x.webp','27-28.webp']);
  enter(26);
  assert.equal(scene.dataset.scene,'hd'); // Keep the base painting on screen while retrying.
  await dense(requests[2]);
  assert.equal(scene.dataset.density,'2');
  assert.deepEqual(themes,[26]); // Resolution changes must not restart the battle.

  enter(41);
  requests[3].decode=async()=>{throw new Error('decode failed');};
  await dense(requests[3]);
  requests[4].onerror();
  await flush();
  await requests[5].onload();
  assert.equal(scene.dataset.scene,'fallback');
  assert.deepEqual(files().slice(3),['41-42-2x.webp','41-42.webp','world-6.webp']);
  enter(41);
  requests[6].onerror();
  await requests[7].onload();
  assert.equal(scene.dataset.scene,'hd');
  assert.equal(scene.dataset.density,'1');
  assert.deepEqual(themes,[26,41]);
});

test('DPR changes preserve the current plate and ignore a late dense image after navigation',async t=>{
  const {scene,resize,enter}=desktop(t);
  scene.clientWidth=1920;
  scene.clientHeight=594;
  enter(1);
  await requests[0].onload();
  window.devicePixelRatio=2;
  resize();
  assert.equal(scene.dataset.scene,'hd');
  assert.equal(scene.dataset.density,'1');
  assert.equal(scene.draws.at(-1),'02.webp');
  enter(20);
  await dense(requests[2]);
  await dense(requests[1],true);
  assert.deepEqual(files(),['02.webp','02-2x.webp','21-22-2x.webp']);
  assert.equal(scene.draws.at(-1),'21-22-2x.webp');
  assert.equal(scene.dataset.density,'2');
});

test('Save Data demotes the active painting and subsequent prefetch without allowing a late upgrade',async t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  const connection={saveData:false,addEventListener(name,handler){this[name]=handler;}};
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{connection,deviceMemory:8}});
  t.after(()=>{
    if (previous) Object.defineProperty(globalThis,'navigator',previous);
    else delete globalThis.navigator;
  });
  const {scene,enter}=desktop(t);
  enter(8);
  connection.saveData=true;
  connection.change();
  await requests[1].onload();
  await dense(requests[0]);
  const warmed=stageSheet('world',10,true);
  await warmed.image.onload();
  assert.equal(scene.dataset.density,'1');
  assert.deepEqual(files(),['09-10-2x.webp','09-10.webp','11-12.webp']);
  assert.deepEqual(scene.draws,['09-10.webp']);
});

test('a warm 2× failure promotes its base image immediately and retries only on explicit re-entry',async t=>{
  const {scene,enter,resize}=desktop(t);
  enter(48);
  await dense(requests[0]);
  const route=stageSheet('world',50,true);
  route.image.onerror();
  await route.image.onload();
  assert.ok(await route.ready);
  enter(50);
  resize();
  assert.equal(scene.dataset.density,'1');
  assert.deepEqual(files(),['49-50-2x.webp','51-52-2x.webp','51-52.webp']);
  enter(51);
  assert.equal(scene.dataset.scene,'hd');
  assert.equal(scene.dataset.density,'1');
  await dense(requests[3]);
  assert.equal(scene.dataset.density,'2');
});
