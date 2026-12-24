import test from 'node:test';
import assert from 'node:assert/strict';
import { trackingShot, duration } from '../journey.js';
import { procession } from '../procession.js';

test('camera push keeps the landing and unbroken seal in frame, including when the keyboard is open',()=>{
  for (const [w,h] of [[320,620],[390,410],[667,375],[1366,768],[3440,1440]]) {
    for(let stage=0;stage<64;stage++) {
      let last=0;
      for(const ms of [900,1340,1625,1850,1910,2100,2200,2409,2410,2470,duration]) {
        const {x,floor,lift,size,zoom,top,target,cy} = trackingShot(w,h,ms,stage);
        assert.ok(x>=last && x<=w*.5 && lift>=0);
        last=x;
        assert.ok(zoom>=1 && zoom<1.15);
        const at = floor-size*.43;
        assert.ok(at+(floor-at)*zoom<h-top);
        assert.ok(at+(floor-size-lift-at)*zoom>top);
        if (ms>=1910) {
          assert.ok((target+size*.323-w*.5)*zoom < w*.5);
          assert.ok(cy>top && cy<floor);
          assert.equal(lift,0);
        }
      }
    }
  }
});

test('the camera brakes without snapping or sliding after the hero plants',()=>{
  const at = ms=>trackingShot(1440,900,ms,3);
  const before = at(1910).x-at(1909).x;
  const after = at(1911).x-at(1910).x;
  assert.ok(Math.abs(before-after)<.005);
  assert.equal(at(2200).x,at(duration).x);
  assert.ok(at(2410).zoom>at(1910).zoom);
  assert.ok(at(2470).zoom<at(2410).zoom);
});

test('every chapter moves its scenery independently of the travelling camera',()=>{
  const traces = new Set();
  function draw(stage,time) {
    const trace = [];
    let depth=0;
    const canvas = {
      save(){depth++}, restore(){depth--},
      createRadialGradient:()=>({addColorStop(){}}),
    };
    for (const name of ['translate','scale','rotate','beginPath','moveTo','lineTo','quadraticCurveTo',
      'arc','fill','stroke','fillRect']) canvas[name]=(...args)=>{
        assert.ok(args.every(Number.isFinite));
        trace.push(name,...args);
      };
    procession(canvas,960,420,205,stage,time,1.0725);
    assert.equal(depth,0);
    // Exclude camera placement. Compare shape, not initial screen position.
    return JSON.stringify(trace.slice(6));
  }
  for(let chapter=0;chapter<8;chapter++) {
    const stage = 8*chapter;
    const first = draw(stage,.74);
    assert.equal(first,draw(stage,.74));
    assert.notEqual(first,draw(stage,.82));
    traces.add(first);
  }
  assert.equal(traces.size,8);
});
