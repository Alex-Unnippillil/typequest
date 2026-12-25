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
  assert.deepEqual(profile.best[0],{wpm:130,stars:3,streak:68,runes:0});
  assert.equal(profile.unlocked,1);
  assert.equal(profile.wins,1);
  assert.equal(profile.team,1);
  assert.equal(profile.plays,3);
});

test('continuous co-op counts every finish, hides rollover sync and stops on the final level', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const { host, join, starts, finishes, problems } = await open(t, {mode:'coop', level:quotes.length-2});
  const members = [host, await join('A'), await join('B'), await join('C')];
  assert.equal(host.continuous, false);
  assert.equal(host.configure({continuous: 1}), false);
  assert.equal(members[1].configure({continuous: true}), false);
  assert.ok(host.configure({continuous: true}));
  await until(() => members.every(m => m.continuous));
  assert.ok(host.start());
  await allIn(members, 'playing');

  const events = members.map(m => {
    const log = [];
    const ui = m.ui;
    m.ui = {...ui};
    for (const method of ['finish','lobby','start']) {
      m.ui[method] = (...args) => {
        log.push([method,m.state,m.advancing]);
        ui[method](...args);
      };
    }
    return log;
  });
  for (const m of members.slice(0,3)) m.update(score(m.text.length));
  await until(() => host.players[2].score);
  assert.equal(finishes.length, 0);
  members[3].update(score(members[3].text.length));
  await allIn(members, 'done');
  assert.equal(finishes.length, 4);
  t.mock.timers.tick(3399);
  assert.equal(host.state, 'done');
  t.mock.timers.tick(1);
  await allIn(members, 'playing');
  for (const log of events) assert.deepEqual(log, [
    ['finish','done',true], ['lobby','lobby',true], ['lobby','sync',true], ['start','playing',false],
  ]);
  assert.ok(members.every(m => m.level === quotes.length-1 && m.round === 2 && !m.mine &&
    m.players.every(p => p.score === null)));
  assert.equal(members.map(m => m.text).join(' '),quotes.at(-1).text);
  for (const m of members) m.update(score(m.text.length));
  await allIn(members, 'done');
  assert.ok(members.every(m => !m.advancing));
  t.mock.timers.tick(25_000);
  assert.equal(finishes.length, 8);
  assert.equal(starts.length, 8);
  assert.deepEqual(problems, []);
});

test('solo room advances once, manual reset or close cancels pending starts', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const {host, starts} = await open(t,{continuous:true});
  host.start();
  host.update(score(host.text.length));
  assert.equal(host.advancing,true);
  t.mock.timers.tick(3400);
  assert.equal(host.level,1);
  assert.equal(host.advancing,false);
  host.update(score(host.text.length));
  assert.ok(host.reset(7));
  t.mock.timers.tick(3400);
  assert.equal(host.state,'lobby');
  assert.equal(host.advancing,false);
  assert.equal(host.level,7);
  host.start();
  host.update(score(host.text.length));
  host.close();
  t.mock.timers.tick(3400);
  assert.equal(host.advancing,false);
  assert.equal(host.state,'closed');
  assert.equal(starts.length,3);
});

test('a departing player or a stalled clock sync returns the party to the visible lobby', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const {host, join, starts, problems} = await open(t,{continuous:true});
  const a = await join('A'), b = await join('B');
  const members = [host,a,b];
  host.start();
  await allIn(members,'playing');
  for (const m of members) m.update(score(m.text.length));
  await allIn(members,'done');
  b.close();
  await allIn([host,a],'lobby');
  t.mock.timers.tick(3400);
  assert.ok([host,a].every(m => m.players.length === 2 && !m.advancing && m.state === 'lobby'));
  assert.equal(starts.length,3);
  host.start();
  await allIn([host,a],'playing');
  for (const m of [host,a]) m.update(score(m.text.length));
  await allIn([host,a],'done');
  t.mock.method(host,'pong',() => {});
  t.mock.timers.tick(3400);
  await allIn([host,a],'sync');
  assert.ok(host.advancing && a.advancing);
  t.mock.timers.tick(10_000);
  await allIn([host,a],'lobby');
  assert.ok(!host.advancing && !a.advancing);
  assert.ok(host.configure({continuous:false}));
  await until(() => a.continuous === false);
  assert.equal(starts.length,5);
  assert.deepEqual(problems,[]);
});

test('a failed transport during automatic rollover closes without a phantom start', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const {host, starts, problems} = await open(t,{continuous:true});
  host.start();
  host.update(score(host.text.length));
  t.mock.method(host.room,'send',() => { throw new Error('channel closed'); });
  t.mock.timers.tick(3400);
  assert.equal(host.state,'closed');
  assert.equal(host.advancing,false);
  assert.equal(starts.length,1);
  assert.deepEqual(problems,['Connection lost.']);
});

test('aggregate points are optional, bounded and shared only on completion', async t=>{
  const {host,join}=await open(t);
  const a=await join('Rae'), b=await join('Lou');
  host.start();
  await allIn([host,a,b],'playing');
  a.update({...score(1),points:10});
  await until(()=>host.players[1].score);
  assert.equal(host.players[1].score.points,undefined);
  a.update({...score(a.text.length),points:5320});
  b.update({...score(b.text.length),points:1e18});
  host.update(score(host.text.length));
  await allIn([host,a,b],'done');
  for(const client of [host,a,b]) {
    assert.equal(client.players[1].score.points,5320);
    assert.equal(client.players[2].score.points,undefined);
    assert.equal(client.players[0].score.points,undefined);
  }
});

for (const mode of ['coop','versus']) {
  test(mode+' relays deletions, rejects stale updates and locks completed seats',async t=>{
    const {host,join}=await open(t,{mode});
    const a=await join('Kai'), b=await join('Cam');
    await until(()=>b.players.length===3);
    host.start();
    const party=[host,a,b];
    await allIn(party,'playing');
    a.update(score(5,1200));
    await until(()=>party.every(m=>m.players[1].score?.correct===5));
    a.update({...score(3,1350),erased:2});
    await until(()=>party.every(m=>m.players[1].score?.correct===3));
    // No deletion count, an old count or an impossible jump cannot roll
    // progress backwards, even with a newer clock.
    for (const extra of [{},{erased:1},{erased:3},{erased:-1}]) {
      host.score(a.players[1].id,{...score(1,1400),...extra});
      assert.equal(host.players[1].score.correct,3);
    }
    a.update({...score(a.text.length),erased:2});
    await until(()=>party.every(m=>m.players[1].score?.correct===a.text.length));
    host.score(a.players[1].id,{...score(a.text.length-1,7000),erased:3});
    assert.equal(host.players[1].score.correct,a.text.length);
    host.update(score(host.text.length));
    b.update(score(b.text.length));
    await allIn(party,'done');
  });
}
