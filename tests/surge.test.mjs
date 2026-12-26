import test from 'node:test';
import assert from 'node:assert/strict';
import { createSurge, streakTier } from '../surge.js';
import { heroes } from '../heroes.js';

test('streak thresholds reward the exact triggering key and have a ceiling', () => {
  assert.equal(streakTier(0),0);
  [5,10,20,35,50].forEach((streak,tier)=>{
    assert.equal(streakTier(streak-1),tier);
    assert.equal(streakTier(streak),tier+1);
  });
  assert.equal(streakTier(5000),5);
});

test('a missing drawing surface never blocks typing', () => {
  const fx = createSurge({getContext:()=>null},()=>true);
  fx.hit({hero:'arcanist',streak:10,special:true});
  fx.reset();
  fx.refresh();
});

// Track canvas commands so the tests exercise the actual emission and
// frame loop without needing a browser, snapshots or random pixel matches.
function setup(t, trace) {
  let now=1000, motion=true, next=null, serial=0;
  const calls = [];
  const context = new Proxy({}, {
    set(_target,key,value) {
      if (typeof value==='string') trace?.push([key,value]);
      return true;
    },
    get(_target,key) {
      if (key==='createLinearGradient'||key==='createRadialGradient') return () => ({
        addColorStop(stop,color){ trace?.push(['stop',color,stop]); }
      });
      return (...args)=>{
        for (const n of args) if (typeof n==='number') assert.ok(Number.isFinite(n),key);
        trace?.push([key,...args]);
        calls.push(key);
      };
    },
  });
  const canvas = {clientWidth:3840,clientHeight:2160,getContext:()=>context};
  t.mock.method(performance,'now',()=>now);
  globalThis.document = {createElement:()=>({getContext:()=>context}),getElementById:()=>null,addEventListener(){}};
  globalThis.window = {devicePixelRatio:2,addEventListener(){}};
  globalThis.requestAnimationFrame = fn => {
    assert.equal(next,null,'at most one pending paint');
    next=fn;
    return ++serial;
  };
  globalThis.cancelAnimationFrame = () => {next=null;};
  t.after(()=>{
    delete globalThis.document;
    delete globalThis.window;
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  const fx = createSurge(canvas,()=>motion);
  return {
    canvas,fx,active:()=>!!next,disable:()=>{motion=false;},
    frame(dt=16) {
      const paint=next;
      next=null;
      calls.length=0;
      now+=dt;
      paint?.(now);
      return calls.slice();
    },
  };
}

test('each hero opens with a distinct rising stroke and sparks on both edges', t => {
  const trace = [], paths = new Set();
  const {fx,frame} = setup(t,trace);
  for (const hero of ['vanguard','arcanist','ranger']) {
    fx.reset();
    trace.length=0;
    fx.hit({hero,streak:1,x:1800,y:1200});
    frame(85);
    const curves = trace.filter(([key])=>key==='quadraticCurveTo');
    assert.ok(curves.length>0);
    paths.add(JSON.stringify(curves));
    const glints = trace.filter(([key])=>key==='drawImage')
      .map(([,image,x,y,w,h])=>[x+w/2,y+h/2]);
    assert.ok(glints.some(([x])=>x<500));
    assert.ok(glints.some(([x])=>x>3300));
    assert.ok(glints.some(([x])=>x>1500&&x<1850));
    assert.ok(glints.every(([x,y])=>x<500||x>3300||y<1200));
  }
  assert.equal(paths.size,3);
});

test('wrapped lines keep the same stroke count and trail behind the caret',t=>{
  const trace=[];
  const {fx,frame}=setup(t,trace);
  function glints(hero,headroom) {
    fx.reset();
    fx.hit({hero,x:1500,y:1000,overdrive:true,special:true,headroom,intensity:'soft'});
    trace.length=0; // Exclude palette setup on each hero swap.
    frame(160);
    return {
      count:trace.filter(([key])=>key==='fill'||key==='fillRect').length,
      centers:trace.filter(([key])=>key==='drawImage').map(([,image,x,y,w,h])=>[x+w/2,y+h/2]),
    };
  }
  for (const hero of heroes) {
    const open=glints(hero.id,80);
    const tight=glints(hero.id,12);
    assert.ok(tight.centers.length>0);
    assert.equal(tight.count,open.count);
    // Launch is 6 scaled pixels above the letter. The viewport unit caps at 1.6.
    assert.ok(tight.centers.every(([x,y])=>x<=1500 && y>=1000-6*1.6-12 && y<1000));
  }
});

test('miss fragments stay behind the caret and inside the row gap',t=>{
  const trace=[];
  const {fx,frame}=setup(t,trace);
  fx.hit({x:1500,y:1000,miss:true,intensity:'soft',headroom:12});
  trace.length=0;
  frame(180);
  const glints=trace.filter(([key])=>key==='drawImage');
  assert.ok(glints.length>0);
  for (const [,,x,y,w,h] of glints) {
    assert.ok(x+w/2<1500);
    assert.ok(y+h/2>=1000-6*1.6-12 && y+h/2<1000);
  }
});

test('intentional skips do not trap a recovered 60 Hz display at half rate', t=>{
  const {fx,frame}=setup(t);
  fx.hit({streak:35,x:1500,y:1000});
  for (let i=0;i<10;i++) frame(33);
  assert.equal(frame(16.67).length,0);
  for (let i=0;i<22;i++) frame(16.67);
  for (let i=0;i<4;i++) assert.ok(frame(16.67).includes('clearRect'));
});

test('spaces and regular fourth beats get an accent, soft mode clears both margins', t => {
  const trace = [];
  const {fx,frame} = setup(t,trace);
  function stroke(options) {
    fx.reset();
    fx.hit({hero:'ranger',streak:4,...options});
    return frame().filter(key=>key==='fill'||key==='fillRect').length;
  }
  const normal = stroke();
  assert.ok(stroke({space:true})>normal);
  const rhythm = {energy:.7,flow:.9,interval:115};
  const regular = stroke({rhythm:{...rhythm,beat:3}});
  const accent = stroke({rhythm:{...rhythm,beat:4}});
  assert.ok(accent>regular && regular>normal);
  trace.length=0;
  fx.hit({hero:'ranger',streak:5,intensity:'soft',special:true,overdrive:true,ignition:true});
  const soft = frame();
  assert.ok(soft.includes('quadraticCurveTo'));
  assert.ok(soft.filter(key=>key==='fill'||key==='fillRect').length<normal);
  for (const [key,image,x] of trace) {
    if (key==='drawImage') assert.ok(x>500&&x<3300);
  }
});

test('the equipped hero owns stroke, bloom and Overdrive inks even on a mid-chain swap',t=>{
  const trace=[];
  const {fx,frame}=setup(t,trace);
  const magic={color:'#00dfff',accent:'#ffcc00'};
  for(const hero of heroes) {
    trace.length=0;
    fx.hit({hero:hero.id,streak:25,overdrive:true,ignition:true,magic});
    frame(220);
    const inks=new Set(trace.filter(([name])=>['fillStyle','strokeStyle','stop'].includes(name))
      .map(([,color])=>color.slice(0,7)));
    assert.ok(inks.has(hero.color) && inks.has(hero.deep));
    assert.ok(!inks.has(magic.color) && !inks.has(magic.accent));
    for(const other of heroes) if(other!==hero) assert.ok(!inks.has(other.color));
    assert.ok(trace.some(([name,value])=>name==='globalCompositeOperation' && value==='source-over'));
  }
});

test('all archetypes escalate their particles, then a miss breaks the edge effects', t => {
  const {fx,frame,active} = setup(t);
  for (const hero of ['vanguard','arcanist','ranger']) {
    fx.hit({hero,streak:1,x:30,y:200});
    const single = frame();
    assert.ok(single.includes('fill'));
    fx.hit({hero,streak:50,special:true,magic:{color:'#f933e0',accent:'#fffafb'}});
    const peak = frame();
    assert.ok(peak.includes('stroke'));
    assert.ok(peak.length>single.length);
    assert.equal(peak.includes('arc'),hero==='arcanist');
    fx.hit({hero,miss:true});
    const broken = frame();
    assert.ok(broken.includes('fill'));
    assert.ok(!broken.includes('stroke'));
    frame(900);
    assert.equal(active(),false);
  }
});

test('burst input coalesces, stays bounded at 4K and lets the final frame sleep', t => {
  const {fx,frame,canvas,active}=setup(t);
  for (let i=1;i<=500;i++) fx.hit({hero:'ranger',streak:i,special:i%10===0,final:i===500,
    overdrive:i>=300,ignition:i===300});
  const commands=frame();
  assert.ok(canvas.width*canvas.height<=2_002_000);
  // 320 live particles plus two gradients, wakes, two 11-feather fans and six arrows.
  assert.ok(commands.filter(c=>c==='fill'||c==='fillRect').length<=360);
  frame(2000);
  assert.equal(active(),false);
  fx.hit({streak:1});
  assert.equal(active(),true);
  fx.reset();
  assert.equal(active(),false);
});

test('full bursts reuse the edge ramp and submit the particle pool in four ink runs', t=>{
  const trace=[];
  const {fx,frame}=setup(t,trace);
  // With the mage there are no filled blades or feathers in the side lanes.
  // The air field and the pool each use four inks, even when the pool wraps.
  for (let i=0;i<10;i++) fx.hit({hero:'arcanist',streak:50+i,special:true});
  let ramp;
  for(let i=0;i<3;i++) {
    trace.length=0;
    frame();
    assert.equal(trace.filter(([op])=>op==='fillStyle').length,8);
    assert.ok(trace.filter(([op])=>op==='fill'||op==='fillRect').length>250);
    const fades=trace.filter(([op,img])=>op==='drawImage' && img.height===1);
    assert.equal(fades.length,2);
    ramp??=fades[0][1];
    assert.ok(fades.every(([,img])=>img===ramp));
    assert.ok(!trace.some(([op])=>op==='stop'));
  }
});

test('caret and margin blooms form a single texture run after the ink', t=>{
  const {fx,frame}=setup(t);
  for(const hero of heroes) {
    fx.reset();
    fx.hit({hero:hero.id,streak:1,x:1500,y:900});
    const calls=frame(65);
    assert.ok(calls.indexOf('drawImage')>calls.lastIndexOf('fill'));
    assert.ok(calls.indexOf('drawImage')>calls.lastIndexOf('fillRect'));
    assert.ok(calls.filter(c=>c==='drawImage').length>2);
  }
});

test('motion, pause and visibility changes always release the frame loop', t => {
  const {fx,frame,active,disable}=setup(t);
  fx.hit({streak:5});
  fx.refresh();
  assert.equal(active(),false);
  fx.hit({streak:50});
  document.hidden=true;
  frame();
  assert.equal(active(),false);
  document.hidden=false;
  fx.hit({streak:50});
  frame();
  disable();
  assert.ok(frame().includes('clearRect'));
  fx.hit({streak:20});
  assert.equal(active(),false);
});

test('sustained late frames on a large display keep glints local until the burst rests',t=>{
  const trace=[];
  const {canvas,fx,frame}=setup(t,trace);
  canvas.style={};
  document.getElementById=id=>id==='game'?{
    getBoundingClientRect:()=>({left:1320,top:820,width:1200,height:360,right:2520}),
  }:null;
  const hit=()=>fx.hit({hero:'vanguard',x:1600,y:940,streak:20});
  hit();
  const initial=canvas.width;
  for (let i=0;i<9;i++) {
    frame(70);
    hit();
  }
  assert.ok(canvas.width<initial && canvas.width*canvas.height<=651000);
  assert.ok(canvas.style.cssText.includes('left:1248px'));
  trace.length=0;
  frame(16);
  assert.deepEqual(trace.find(([op])=>op==='clearRect'),['clearRect',0,0,1344,516]);
  assert.ok(!trace.some(([op])=>op==='translate'),'local surface already includes its offset');
  assert.ok(trace.some(([op,,x,y])=>op==='drawImage' && x>200 && x<400 && y>100 && y<240));
  fx.refresh();
  assert.equal(canvas.style.cssText,'');
  hit();
  assert.equal(canvas.width,initial);
});

test('soft particles trim the 4K canvas around the quote even on the first key',t=>{
  const trace=[];
  const {canvas,fx,frame}=setup(t,trace);
  canvas.style={};
  const bounds={
    game:{left:1320,top:820,width:1200,height:360,right:2520},
    quote:{left:1380,top:950,width:1080,height:110},
  };
  document.getElementById=id=>bounds[id]?{getBoundingClientRect:()=>bounds[id]}:null;
  fx.hit({hero:'ranger',intensity:'soft',x:1390,y:965,overdrive:true,streak:35});
  trace.length=0;
  frame(32);
  assert.equal(canvas.width,1336);
  assert.equal(canvas.height,330);
  assert.ok(trace.some(([op,,x,y])=>op==='drawImage' && x>80 && x<220 && y>40 && y<190));
  assert.ok(!trace.some(([op])=>op==='translate'||op==='stroke'));
  frame(1000);
  assert.equal(canvas.style.cssText,'');
});

test('native 4K tile follows the next line without scaling or shifting the caret jets', t=>{
  const trace=[];
  const {canvas,fx,frame}=setup(t,trace);
  canvas.style={};
  const bounds={
    game:{left:840,top:980,width:2160,height:660,right:3000},
    quote:{left:940,top:1200,width:1960,height:310},
  };
  document.getElementById=id=>bounds[id]?{getBoundingClientRect:()=>bounds[id]}:null;
  for(const [x,y] of [[2760,1234],[970,1334],[1560,1334]]) {
    fx.hit({hero:'vanguard',intensity:'soft',x,y,streak:32});
    assert.equal(canvas.width,1024);
    assert.equal(canvas.height,424);
    trace.length=0;
    frame(22);
    assert.ok(trace.some(([op,,cx,cy])=>op==='drawImage' && cx>320 && cx<440 && cy>160 && cy<255));
  }
  assert.equal(canvas.style.left,'1148px');
  assert.equal(canvas.style.top,'1092px');
  fx.refresh();
  assert.equal(canvas.style.cssText,'');
});
