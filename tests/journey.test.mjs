import test from 'node:test';
import assert from 'node:assert/strict';
import { cutAt, drawJourney, trackingShot, duration } from '../journey.js';
import { procession } from '../procession.js';
import { storyAt } from '../chronicle.js';
import { quotes } from '../quotes.js';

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

test('every destination has its own short caption separate from the source quote',()=>{
  const captions=quotes.map((_,index)=>storyAt(index));
  assert.equal(new Set(captions).size,quotes.length);
  for (const line of captions) {
    assert.ok(line.length>10 && line.length<=36);
    assert.ok(line.split(' ').length<=8);
  }
  assert.equal(storyAt(-1),'');
  assert.equal(storyAt(quotes.length),'');
});

test('the travel caption survives the cut while points stay on the victory banner',t=>{
  globalThis.devicePixelRatio=1;
  globalThis.Path2D=class {};
  t.after(()=>{ delete globalThis.devicePixelRatio; delete globalThis.document; delete globalThis.Path2D; });
  const labels=[];
  let depth=0;
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({
    save(){ depth++; }, restore(){ depth--; },
    createLinearGradient:gradient, createRadialGradient:gradient,
    fillText(text){labels.push(text);},
    measureText(text){return {width:text.length*8};},
  },{get:(o,key)=>o[key] ?? (()=>{})});
  const canvas=ctx.canvas={clientWidth:320,clientHeight:395,getContext:()=>ctx};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  const scene={index:8,chapter:'The open road',author:quotes[8].author,
    magic:{color:'#aabbcc',accent:'#ddeeff',draw(){}},hero:'ranger',image:null,
    points:11375,verdict:'VICTORY!',stats:'50 WPM',rating:2};
  for (const ms of [590,1130,1220,1600,2140,2430]) {
    labels.length=0;
    drawJourney(canvas,ms,scene);
    assert.equal(depth,0);
    assert.equal(labels.filter(line=>line===storyAt(8)).length,1);
    assert.equal(labels.includes('11,375 PTS'),ms<cutAt);
    assert.equal(labels.includes(scene.author),ms>=860);
  }
});
