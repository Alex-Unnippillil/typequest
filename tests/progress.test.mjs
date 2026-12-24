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
