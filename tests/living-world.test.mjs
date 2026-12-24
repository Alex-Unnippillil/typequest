import test from 'node:test';
import assert from 'node:assert/strict';
import { quotes } from '../quotes.js';
import { createVista } from '../living-world.js';

function scene(t) {
  globalThis.window = {devicePixelRatio:2};
  t.after(() => { delete globalThis.window; });
  const draws = [];
  let depth = 0;
  const ctx = new Proxy({
    createLinearGradient: () => ({addColorStop(){}}),
    save() { depth++; },
    restore() { assert.ok(depth>0); depth--; },
  }, {
    get(target, name) {
      return target[name] ?? ((...args) => {
        for (const n of args) if (typeof n==='number') assert.ok(Number.isFinite(n),name);
        draws.push([name,...args]);
      });
    }
  });
  const layer = { style:{},setAttribute(){},getContext:()=>ctx };
  const plate = { style:{},ownerDocument:{createElement:()=>layer},after(element){assert.equal(element,layer);} };
  const vista = createVista(plate);
  const paint = (time,gust=0,phase=0) => {
    draws.length = 0;
    vista.paint(time,gust,phase,{});
    assert.equal(depth,0);
    return draws.slice();
  };
  return {plate,layer,draws,vista,paint};
}

test('all panoramas animate within the display budget and reset to a static painting', t=>{
  const {plate,layer,draws,vista,paint} = scene(t);
  for (const [w,h] of [[360,240],[3840,970]]) {
    for (let i=0;i<quotes.length;i++) {
      const width = i<8 ? 1086 : 768;
      const sw = Math.min(width*.68,width/3*w/h);
      const sh = sw*h/w;
      vista.configure(i,w,h,width*.31,0,sw,sh,width,width/3);
      vista.reset();
      const first = paint(0);
      assert.ok(first.some(call=>call[0]==='drawImage'));
      assert.ok(layer.width*layer.height<855000);
      assert.notDeepEqual(paint(.041,2.1,1),first);
      assert.notDeepEqual(paint(.095,-1.5,2),first);
      assert.doesNotMatch(plate.style.transform,/NaN|Infinity/);
      vista.reset();
      assert.equal(plate.style.transform,'');
      assert.deepEqual(draws.at(-1),['clearRect',0,0,w,h]);
    }
  }
});

test('the world clock samples at most once per frame and responds to both wind directions', t=>{
  const {vista,paint,plate} = scene(t);
  vista.configure(0,900,300,270,0,480,160,768,256);
  function camera(gust) {
    vista.reset();
    paint(0);
    assert.deepEqual(paint(.003,gust),[]);
    paint(.04,gust);
    return plate.style.transform;
  }
  assert.notEqual(camera(1.5),camera(-1.5));
  assert.notEqual(camera(1.5),camera(0));
  assert.equal(createVista({}),undefined);
});
