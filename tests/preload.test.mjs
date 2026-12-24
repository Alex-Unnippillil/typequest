import assert from 'node:assert/strict';
import test from 'node:test';
import { warmStage, stageSheet } from '../preload.js';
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
