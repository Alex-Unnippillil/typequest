import test from 'node:test';
import assert from 'node:assert/strict';
import { createSurge, streakTier } from '../surge.js';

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
function setup(t) {
  let now=1000, motion=true, next=null, serial=0;
  const calls = [];
  const context = new Proxy({}, {
    get(_target,key) {
      if (key==='createLinearGradient'||key==='createRadialGradient') return () => ({addColorStop(){}});
      return (...args)=>{
        for (const n of args) if (typeof n==='number') assert.ok(Number.isFinite(n),key);
        calls.push(key);
      };
    },
  });
  const canvas = {clientWidth:3840,clientHeight:2160,getContext:()=>context};
  t.mock.method(performance,'now',()=>now);
  globalThis.document = {createElement:()=>canvas,getElementById:()=>null,addEventListener(){}};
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
  for (let i=1;i<=500;i++) fx.hit({hero:'ranger',streak:i,special:i%10===0,final:i===500});
  const commands=frame();
  assert.ok(canvas.width*canvas.height<=2_002_000);
  // 320 live particles plus two gradients, wakes and two 11-feather fans.
  assert.ok(commands.filter(c=>c==='fill'||c==='fillRect').length<=360);
  frame(2000);
  assert.equal(active(),false);
  fx.hit({streak:1});
  assert.equal(active(),true);
  fx.reset();
  assert.equal(active(),false);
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
