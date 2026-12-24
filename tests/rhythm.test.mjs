import test from 'node:test';
import assert from 'node:assert/strict';
import { Rhythm, flowAt } from '../rhythm.js';
import {Run, reward} from '../engine.js';

function play(intervals) {
  const r = new Rhythm();
  let t=0;
  r.hit(t);
  for(const i of intervals) r.hit(t+=i);
  return r;
}

test('steady players reach Flow at very different speeds',()=>{
  const slow = play(Array(10).fill(660));
  const fast = play([111,105,103,129,106,104,115,117,125,112]);
  assert.equal(slow.beat,fast.beat);
  assert.ok(slow.beat>=flowAt && slow.flow>.9);
  assert.ok(fast.energy>slow.energy && fast.flow>.9);
  assert.ok(fast.interval>100 && fast.interval<130);
});

test('an irregular burst breaks the beat without discarding the best',()=>{
  const r=play([100,110,110,108,100,100,100,101,520]);
  assert.equal(r.best,9);
  assert.equal(r.beat,1);
  assert.ok(r.flow<.4);
  const before=r.last;
  r.hit(before+510); r.hit(before+1030);
  assert.equal(r.beat,3);
  const stored=r.hit(before+1550);
  const miss=r.hit(before+1660,true);
  assert.equal(miss.beat,0);
  assert.equal(stored.beat,4);
  assert.ok(miss.energy<stored.energy);
  assert.equal(r.hit(before+1700).beat,1);
  assert.equal(r.best,9);
});

test('long rests and suspended tabs clear activity, paused menus preserve tempo',()=>{
  const r=play([140,150,160]);
  r.resume(20000);
  assert.equal(r.hit(20600).beat,5);
  assert.equal(r.expire(20800),false);
  assert.equal(r.expire(26000),true);
  assert.equal(r.energy,0);
  assert.equal(r.hit(26500).beat,1);
  assert.equal(r.hit(120000).beat,1);
  assert.equal(r.best,5);
});

test('bursts remain bounded and have no effect on WPM, accuracy or XP',()=>{
  const r = new Rhythm();
  const run = new Run('abcde '.repeat(60));
  for(let i=0;i<run.text.length;i++){
    run.press(run.text[i],i*100);
    const hit = r.hit(i%20 ? i*100 : i*100+99);
    for (const v of [hit.flow,hit.energy]) assert.ok(v>=0 && v<=1);
    assert.ok(hit.interval>=70 && hit.interval<=800);
  }
  const score=run.metrics(40000);
  assert.equal(score.accuracy,100);
  assert.equal(score.wpm,120);
  assert.equal(reward(score),570);
});
