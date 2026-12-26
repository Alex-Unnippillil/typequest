import { sceneKey } from '../preload.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createInterlude } from '../interlude.js';
import { cutAt, duration, cues, revealAt } from '../journey.js';
import { loadProfile } from '../profile.js';
import { Run } from '../engine.js';

// Supply deterministic frame timestamps, including missed frames, without
// adding a real-time delay to every test.
function theater(t, paint = () => {}) {
  const elements = {};
  const root = { hidden:true, querySelector: selector => elements[selector] ??= { querySelector:() => ({}) } };
  const start = performance.now();
  t.mock.method(performance,'now',() => start);
  let next;
  globalThis.requestAnimationFrame = cb => { next=cb; return 1; };
  globalThis.cancelAnimationFrame = () => { next=null; };
  t.after(() => {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  const player = createInterlude(root,paint);
  const log = [];
  const scene = {prepare:() => log.push('load'), enter:() => log.push('entrance')};
  return { root, log, player, scene, elements, render:ms => next?.(start+ms) };
}

test('a seamless handoff creates exactly one fresh, untimed passage', t => {
  const {root,player,scene,render,log} = theater(t);
  let run;
  const prepare = () => { scene.prepare(); run = new Run('Test'); };
  player.play({...scene,prepare},true);
  render(240);
  render(cutAt-1);
  assert.equal(run,undefined);
  render(cutAt);
  render(cutAt+200);
  render(duration);
  assert.deepEqual(log,['load','entrance']);
  assert.equal(run.start,null);
  assert.equal(root.hidden,true);
  assert.equal(player.active,null);
  assert.equal(run.press('T',9000),'key');
  assert.equal(run.start,9000);
});

for (const ms of [0,cutAt-10,cutAt+200]) {
  test('skip at '+ms+' ms loads once and cancels the pending reveal', t => {
    const {player,scene,render,log} = theater(t);
    player.play(scene,true);
    render(ms);
    player.skip();
    player.skip();
    render(duration);
    assert.deepEqual(log,['load']);
    assert.equal(player.active,null);
  });
}

test('a hidden tab resumes after the whole journey without losing the next passage', t => {
  const {player,scene,render,log} = theater(t);
  player.play(scene,true);
  render(duration+30000);
  assert.deepEqual(log,['load','entrance']);
  assert.equal(player.active,null);
});

test('manual next bypasses the victory banner and cancellation drops stale callbacks', t => {
  const frames = [];
  const {player,scene,render,log} = theater(t,(_canvas,ms) => frames.push(ms));
  player.play(scene,true,true);
  render(15);
  assert.ok(frames[0]>800);
  player.cancel();
  render(duration);
  assert.deepEqual(log,[]);
});

test('reduced motion and renderer failure both leave solo play immediately available', t => {
  t.mock.method(console,'warn',()=>{});
  const {player,scene,render,log} = theater(t,() => { throw new Error('No canvas'); });
  player.play(scene,false);
  assert.equal(player.active,null);
  player.play(scene,true);
  render(50);
  assert.equal(player.active,null);
  assert.deepEqual(log,['load','load']);
});

test('only the room can start the next round, including on a local skip', t => {
  const {player,scene,render,log,elements,root} = theater(t);
  for (const motion of [true,false]) {
    player.play({...scene,party:true},motion);
    render(cutAt+40);
    player.skip();
    render(duration);
    assert.equal(elements['.waiting'].hidden,false);
    assert.equal(root.hidden,false);
    player.cancel();
    assert.equal(root.hidden,true);
  }
  assert.deepEqual(log,[]);
});

test('saved preferences from earlier versions inherit the new defaults', t => {
  globalThis.localStorage = {getItem:() => '{"sound":false,"level":18}'};
  t.after(()=>delete globalThis.localStorage);
  const p = loadProfile();
  assert.deepEqual([p.autoNext,p.cutscenes,p.sound,p.level],[true,true,false,18]);
});

test('travel uses the destination panoramas and sound cues stay inside the shot',()=>{
  for(let i=0;i<64;i++) {
    const image = readFileSync(new URL('../assets/'+sceneKey(i)+'.webp',import.meta.url));
    assert.equal(image.toString('ascii',8,16),'WEBPVP8 ');
    assert.equal(image.readUInt16LE(26),i<2 ? 2172 : 1774);
    assert.equal(image.readUInt16LE(28),i<2 ? 724 : 887);
  }
  for (const [ms] of cues) assert.ok(ms>0 && ms<duration);
});

test('the next leap starts behind the exit wipe and never restarts at the end', t=>{
  const {player,scene,render,log}=theater(t);
  const origin=performance.now();
  player.play({...scene,enter:at=>log.push(at-origin)},true);
  render(revealAt-1);
  assert.deepEqual(log,['load']);
  render(revealAt+107);
  assert.deepEqual(log,['load',revealAt]);
  render(duration-1);
  render(duration);
  assert.deepEqual(log,['load',revealAt]);
});

test('terminal victory is skippable, opens the receipt once and cannot advance a stage',t=>{
  const {player,render,log,scene}=theater(t);
  const end={...scene,receipt:()=>log.push('results')};
  player.play(end,true);
  render(700);
  assert.deepEqual(log,[]);
  render(960);
  player.skip();
  assert.equal(player.active,null);
  assert.deepEqual(log,['results']);
  player.play(end,true);
  player.skip();
  render(2000);
  player.play(end,true);
  player.cancel();
  render(1000);
  assert.deepEqual(log,['results','results']);
});

test('last-key follow-through is transparent, skippable and cannot duplicate a receipt',t=>{
  const {player,scene,render,log}=theater(t,()=>log.push('paint'));
  const finish={...scene,followThrough:880,receipt:()=>log.push('results')};
  player.play(finish,false);
  render(430);
  assert.deepEqual(log,[]);
  player.skip();
  render(881);
  assert.deepEqual(log,['results']);
  player.play(finish,false);
  render(880);
  player.skip();
  assert.deepEqual(log,['results','results']);
  player.play({...scene,followThrough:650},true);
  render(180);
  player.skip();
  render(4000);
  assert.deepEqual(log,['results','results','load']);
});
