import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { webcrypto } from 'node:crypto';
import { createGameServer } from '../server.mjs';
import { Match } from '../matches.js';
import { quotes } from '../quotes.js';
import { loadProfile, record } from '../profile.js';

globalThis.crypto ??= webcrypto;
async function until(check) {
  for (let i = 0; i < 300; i++) {
    if (check()) return;
    await wait(10);
  }
  throw new Error('Timed out waiting for match state');
}

async function open(t, options = {}) {
  const server = createGameServer('127.0.0.1');
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  globalThis.location = new URL('http://127.0.0.1:' + server.address().port + '/');
  const starts = [], finishes = [], problems = [], peers = [];
  const ui = {
    lobby(){}, progress(){},
    error(message){ problems.push(message); },
    start(i, clock){ starts.push({i, clock}); },
    finish(me, roster){ finishes.push([me.correct, roster.map(p => p.score?.correct)]); },
  };
  const host = new Match({ countdown: 0, ...options, ui });
  t.after(() => {
    host.close();
    for (const p of peers) p.close();
    server.close();
    server.closeAllConnections();
    delete globalThis.location;
  });
  await until(() => host.state === 'lobby');
  const id = new URLSearchParams(new URL(host.invite).hash.slice(1)).get('room');
  async function join(name) {
    const guest = new Match({ id, ui, name });
    peers.push(guest);
    await until(() => ['lobby','closed'].includes(guest.state));
    return guest;
  }
  return { host, join, starts, finishes, problems };
}

function score(correct, elapsed = 6500) {
  return { correct, elapsed, accuracy: 97, wpm: 85, longest: correct, streak: correct };
}
const allIn = (members, state) => until(() => members.every(p => p.state === state));

for (const mode of ['versus','coop']) {
  test(mode + ' shares a four-player clock, roster, results and rematch without ready clicks', async t => {
    const { host, join, starts, finishes, problems } = await open(t, { mode });
    const members = [host, await join('A'), await join('B'), await join('C')];
    await until(() => members.every(m => m.players.length === 4));
    assert.deepEqual(members.map(m => m.index), [0,1,2,3]);
    assert.equal(members[1].start(), false);
    assert.equal(host.configure({ maxPlayers: 2 }), false);
    for (let round = 1; round <= 2; round++) {
      assert.ok(host.start());
      await allIn(members, 'playing');
      assert.equal(host.round, round);
      assert.equal(host.start(), false);
      const clocks = starts.slice(-4).map(s => s.clock);
      assert.ok(Math.max(...clocks) - Math.min(...clocks) < 500);
      assert.ok(members.every(m => m.mode === mode));
      if (mode === 'coop') assert.equal(members.map(m => m.text).join(' '), quotes[0].text);
      else assert.ok(members.every(m => m.text === quotes[0].text));

      members[1].update({ ...score(2), rawKeys: 'xx' });
      await until(() => members.every(m => m.players[1].score?.correct === 2));
      assert.ok(!('rawKeys' in host.players[1].score));
      for (const m of members.slice(0,3)) m.update(score(m.text.length));
      await until(() => members[3].players[0].score?.correct === host.text.length);
      assert.equal(finishes.length, (round-1)*4);
      members[3].update(score(members[3].text.length));
      await allIn(members, 'done');
      assert.equal(finishes.length, round*4);
      const lengths = members.map(m => m.text.length);
      for (const [, scores] of finishes.slice(-4)) assert.deepEqual(scores, lengths);
    }
    assert.deepEqual(problems, []);
  });
}

test('single-seat play, late arrival, lobby changes, duplicate names and removal', async t => {
  const { host, join, problems } = await open(t, { maxPlayers: 1, name: 'Alex' });
  const invite = host.invite;
  assert.equal((await join('early')).state, 'closed');
  assert.match(problems.pop(), /full/);
  assert.ok(host.start());
  assert.equal(host.text, quotes[0].text);
  assert.equal((await join('late')).state, 'closed');
  assert.match(problems.pop(), /progress/);
  host.update(score(host.text.length));
  assert.equal(host.state, 'done');
  assert.ok(host.reset(1));
  assert.ok(host.configure({ maxPlayers: 3, mode: 'coop', countdown: 5 }));
  const first = await join('Alex');
  const second = await join('<b>');
  await until(() => first.players.length === 3);
  assert.deepEqual(first.players.map(p => p.name), ['Alex', 'Alex 2', 'b']);
  assert.equal(first.mode, 'coop');
  assert.equal(first.level, 1);
  assert.equal(second.countdown, 5);
  assert.equal(second.configure({ maxPlayers: 4 }), false);
  assert.ok(first.configure({ name: 'Jane' }));
  await until(() => second.players[1].name === 'Jane');
  assert.ok(host.kick(first.room.self));
  await until(() => first.state === 'closed' && second.index === 1);
  assert.match(problems.pop(), /removed/);
  assert.equal(host.invite, invite);
  assert.equal(host.configure({ level: -1 }), false);
  assert.equal(host.configure({ countdown: -1 }), false);
  assert.equal(host.configure({ maxPlayers: 5 }), false);
  assert.ok(host.start());
  await allIn([host, second], 'playing');
  second.update(score(1));
  assert.equal(second.players[1].score, null);
  host.reset();
  await allIn([host, second], 'lobby');
});

test('versus retains DNF seats, team play returns to lobby when work is unfinished', async t => {
  const { host, join, problems } = await open(t);
  const a = await join();
  const b = await join();
  host.start();
  await allIn([host,a,b], 'playing');
  a.close();
  await until(() => b.players[1].left);
  host.update(score(host.text.length));
  b.update(score(b.text.length));
  await allIn([host,b], 'done');
  assert.ok(host.reset());
  assert.ok(host.configure({mode: 'coop'}));
  assert.ok(host.start());
  await allIn([host,b], 'playing');
  assert.equal(b.index, 1);
  b.close();
  await until(() => host.state === 'lobby');
  assert.equal(host.players.length, 1);
  assert.equal(host.text, quotes[0].text);
  const c = await join();
  host.close();
  await until(() => c.state === 'closed');
  assert.match(problems.pop(), /closed/);
});

test('untrusted progress cannot change another player, move backwards or overwrite a result', async t => {
  const { host, join } = await open(t);
  const guest = await join();
  host.start();
  await allIn([host,guest], 'playing');
  guest.send('score', { id: 'host', score: score(3) });
  await until(() => host.players[1].score?.correct === 3);
  guest.send('score', { score: score(2) });
  guest.send('score', { round: 0, score: score(6) });
  guest.send('score', { score: score(guest.text.length + 1) });
  guest.send('score', { score: { ...score(6), elapsed: -1 } });
  guest.send('score', { score: { ...score(6), wpm: 'oops' } });
  guest.send('score', { score: { ...score(6), accuracy: 110 } });
  guest.send('score', { score: score(4) });
  await until(() => host.players[1].score?.correct === 4);
  assert.equal(host.players[0].score, null);
  guest.update(score(guest.text.length));
  guest.send('score', { score: score(guest.text.length, 8000) });
  await until(() => host.players[1].score?.correct === guest.text.length);
  host.update(score(host.text.length));
  await allIn([host,guest], 'done');
  assert.equal(host.players[1].score.elapsed, 6500);
});

test('a split passage cannot replace a full run, and a replay preserves each best', () => {
  const profile = loadProfile();
  const result = { correct:68, accuracy:100, longest:68, wpm:105 };
  record(profile, result, 0, 40, 'solo');
  record(profile, {...result,wpm:145},0,40,'coop');
  assert.equal(profile.best[0].wpm,105);
  const improved = record(profile,{...result,wpm:130,accuracy:92,longest:22},0,40,'versus',true);
  assert.equal(improved.personalBest,true);
  assert.deepEqual(profile.best[0],{wpm:130,stars:3,streak:68});
  assert.equal(profile.unlocked,1);
  assert.equal(profile.wins,1);
  assert.equal(profile.team,1);
  assert.equal(profile.plays,3);
});
