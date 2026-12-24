import test from 'node:test';
import assert from 'node:assert/strict';
import { loadProfile, record, dailyQuest, resumeCampaign } from '../profile.js';
import { quotes } from '../quotes.js';
import { worldName } from '../scenery.js';

const total = quotes.length;
const result = { correct:70, accuracy:100, longest:70, wpm:110 };
test('a full daily rotation visits each distinct destination once', () => {
  const visited = new Set();
  for (let day=20000; day < 20000+total; day++) {
    const a = dailyQuest(total, day * 86400000);
    assert.deepEqual(a, dailyQuest(total, (day+1) * 86400000 - 1));
    visited.add(worldName(a.level));
  }
  assert.equal(visited.size, total);
});
test('daily bonus is paid once, carries across midnight and skips no levels', () => {
  const p = loadProfile();
  const daily = day => record(p, result, dailyQuest(total,day*86400000).level, total, 'daily', false, day);
  assert.equal(daily(20000).bonus, 100);
  assert.equal(daily(20000).bonus, 0);
  assert.equal(p.daily.streak, 1);
  daily(20001);
  assert.equal(p.daily.streak, 2);
  daily(20003);
  assert.equal(p.daily.streak, 1);
  assert.equal(p.level, 0);
  assert.equal(p.unlocked, 0);
  record(p,result,63,total,'challenge');
  assert.equal(p.level,0);
  assert.equal(p.unlocked,0);
});
test('campaign extensions unlock for players who already finished the last level', () => {
  const p = loadProfile();
  p.level = p.unlocked = 39;
  resumeCampaign(p,total);
  assert.equal(p.unlocked,39);
  record(p,result,39,40,'solo');
  resumeCampaign(p,total);
  assert.equal(p.unlocked,40);
  assert.equal(p.level,40);
});

test('older profiles keep their campaign and receive readable effect defaults', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{
    if (original) Object.defineProperty(globalThis,'localStorage',original);
    else delete globalThis.localStorage;
  });
  const saved = {hero:'ranger', level:32, particles:false, xp:2800};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,
    value:{getItem:()=>JSON.stringify(saved)}});
  const profile = loadProfile();
  assert.equal(profile.xp,2800);
  assert.equal(profile.level,32);
  assert.equal(profile.hero,'ranger');
  assert.equal(profile.particles,false);
  assert.equal(profile.focus,false);
  assert.equal(profile.contrast,false);
  assert.equal(profile.textSize,'normal');
  assert.equal(profile.intensity,'full');
  assert.equal(profile.bestFlow,0);
  Object.assign(saved,{textSize:'xxl',intensity:'unlimited'});
  assert.equal(loadProfile().textSize,'normal');
  assert.equal(loadProfile().intensity,'full');
  Object.assign(saved,{textSize:'xl',intensity:'soft',bestFlow:54});
  assert.equal(loadProfile().textSize,'xl');
  assert.equal(loadProfile().intensity,'soft');
  assert.equal(loadProfile().bestFlow,54);
});
