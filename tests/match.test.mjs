import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { webcrypto } from 'node:crypto';
import { createGameServer } from '../server.mjs';
import { Match } from '../matches.js';
import { quotes } from '../quotes.js';
import { runeTargets } from '../runes.js';
import { loadProfile, record } from '../profile.js';

globalThis.crypto ??= webcrypto;
let clock;
function mockClock(t) {
  t.mock.timers.enable({apis:['setTimeout']});
  clock=t.mock.timers;
  t.after(()=>{ clock=undefined; });
}

async function until(check) {
  for (let i = 0; i < 300; i++) {
    // Node 24 can defer local fetch work to a zero-delay timeout. Flush
    // just the current instant, keeping every match deadline under test.
    clock?.tick(0);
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
    finish(me, roster){ finishes.push([me?.correct ?? null, roster.map(p => p.score?.correct)]); },
  };
  const host = new Match({ countdown: 0, ...options, ui });
  t.after(async () => {
    host.close();
    for (const p of peers) p.close();
    const closed = once(server,'close');
    server.close();
    server.closeAllConnections();
    // Let aborted stream readers release watchdogs before the next test
    // installs a fresh mock clock with a new set of timeout IDs.
    await closed;
    await wait(0);
    delete globalThis.location;
  });
  await until(() => host.state === 'lobby');
  const id = new URLSearchParams(new URL(host.invite).hash.slice(1)).get('room');
  async function join(name, hero) {
    const guest = new Match({ id, ui, name, hero });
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
  mockClock(t);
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
  mockClock(t);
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
  mockClock(t);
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
  mockClock(t);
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

test('hero selection follows the seat through renames and rematches, never accepting arbitrary IDs', async t => {
  const {host, join} = await open(t,{hero:'arcanist'});
  const a = await join('Rae','ranger'), b = await join('Cam','unknown');
  const party = [host,a,b];
  await until(() => party.every(m => m.players.length === 3));
  const lineup = m => m.players.map(p => p.hero);
  for (const m of party) assert.deepEqual(lineup(m), ['arcanist','ranger','vanguard']);
  assert.equal(host.configure({hero:'unknown'}),false);
  assert.equal(a.configure({hero:null}),false);
  a.send('rename',{hero:'<script>',name:'Rejected'});
  assert.ok(host.configure({hero:'ranger'}));
  assert.ok(a.configure({hero:'vanguard'}));
  assert.ok(b.configure({name:'Ellie',hero:'arcanist'}));
  await until(() => party.every(m => lineup(m).join() === 'ranger,vanguard,arcanist'));
  for (const m of party) {
    assert.equal(m.players[1].name,'Rae');
    assert.equal(m.players[2].name,'Ellie');
    assert.equal(m.hero,m.players[m.index].hero);
  }
  a.configure({name:'Rowan'});
  await until(() => party.every(m => m.players[1].name === 'Rowan'));
  host.start();
  await allIn(party,'playing');
  assert.equal(a.configure({hero:'arcanist'}),false);
  for (const m of party) m.update(score(m.text.length));
  await allIn(party,'done');
  assert.ok(host.start());
  await allIn(party,'playing');
  for (const m of party) assert.deepEqual(lineup(m), ['ranger','vanguard','arcanist']);
});

test('a mismatched protocol is rejected on admission without reserving a seat', async t => {
  const {host,join,problems} = await open(t);
  assert.equal(host.lineup().version,6);
  const send = Match.prototype.send;
  const old = t.mock.method(Match.prototype,'send',function(action,fields,to) {
    return send.call(this,action,action === 'join' ? {...fields,version:5} : fields,to);
  });
  const outdated = await join('Older page');
  assert.equal(outdated.state,'closed');
  assert.match(problems.pop(),/versions differ/);
  assert.equal(host.pending.size,0);
  assert.equal(host.players.length,1);
  old.mock.restore();
  const current = await join('Refreshed');
  assert.equal(current.state,'lobby');
  current.receive({...host.lineup(),action:'sync',round:1,version:5},'host');
  assert.equal(current.state,'closed');
  assert.match(problems.pop(),/Incompatible/);
});

test('derived duel metrics and cumulative combat cues cannot regress or be replaced by advertised values', async t => {
  const {host,join} = await open(t);
  const a = await join(), b = await join();
  host.start();
  await allIn([host,a,b],'playing');
  const id = a.room.self;
  host.score(id,score(a.text.length,0));
  assert.equal(host.players[1].score,null);
  const first = {...score(18,3000),errors:2,specials:2,overdrives:1,charged:true,erased:2,streak:3,
    wpm:9999,accuracy:100,rawKeys:'private'};
  a.update(first);
  await until(() => b.players[1].score);
  const expected = {correct:18,elapsed:3000,wpm:72,accuracy:90,errors:2,longest:18,streak:3,
    specials:2,overdrives:1,charged:true,erased:2};
  for (const m of [host,a,b]) assert.deepEqual(m.players[1].score,expected);
  for (const change of [
    {errors:1}, {errors:-1}, {erased:1}, {elapsed:2000}, {longest:10}, {specials:1},
    {overdrives:0}, {specials:100}, {overdrives:Infinity}, {charged:'yes'}, {correct:18,elapsed:3200,streak:18},
  ]) {
    host.score(id,{...first,correct:19,...change});
    assert.deepEqual(host.players[1].score,expected);
  }
  a.update({...score(17,3100),errors:2,erased:3,charged:false});
  await until(() => b.players[1].score.correct === 17);
  assert.equal(b.players[1].score.charged,false);
  a.update({...score(a.text.length,12_000),errors:2,erased:3});
  host.update(score(host.text.length));
  b.update(score(b.text.length));
  await allIn([host,a,b],'done');
  for (const m of [host,a,b]) {
    assert.equal(m.players[1].score.specials,2);
    assert.equal(m.players[1].score.overdrives,1);
    assert.equal(m.players[1].score.charged,false);
    assert.deepEqual(m.players,host.players);
  }
});

test('first versus finisher starts one shared grace clock, even with an unfinished host and an idle guest', async t => {
  mockClock(t);
  const {host,join,finishes} = await open(t);
  const a = await join(), b = await join();
  const party = [host,a,b];
  host.start();
  await allIn(party,'playing');
  host.update(score(4));
  assert.ok(party.every(m => m.finishBy === null));
  a.update(score(a.text.length));
  await until(() => party.every(m => m.finishBy !== null));
  for (const m of party) {
    assert.ok(Math.abs((m.finishBy-m.started)-(host.finishBy-host.started)) < 1);
  }
  t.mock.timers.tick(29_999);
  assert.equal(host.state,'playing');
  t.mock.timers.tick(1);
  await allIn(party,'done');
  assert.equal(finishes.filter(([correct]) => correct === null).length,2);
  assert.equal(finishes.length,3);
  assert.equal(host.mine,null);
  assert.equal(b.mine,null);
  assert.equal(a.mine.correct,a.text.length);
  for (const m of party) {
    assert.equal(m.finishBy,null);
    assert.equal(m.players[0].score.correct,4);
    assert.equal(m.players[2].score,null);
    assert.deepEqual(m.players,host.players);
  }
  const old = host.snapshot;
  assert.ok(host.start());
  await allIn(party,'playing');
  for (const m of [a,b]) m.receive({action:'done',round:1,...old},'host');
  assert.ok(party.every(m => m.round === 2 && !m.finishBy && m.players.every(p => !p.score)));
  host.update(score(host.text.length,150_000));
  await until(() => party.every(m => m.finishBy !== null));
  // Keep LAN streams active across the 45s idle watchdog. Additional
  // finishes must not reset the first finisher's deadline.
  t.mock.timers.tick(30_000);
  a.update(score(a.text.length,180_000));
  await until(() => b.players[1].score);
  t.mock.timers.tick(30_000);
  b.update(score(6));
  await until(() => a.players[2].score);
  t.mock.timers.tick(29_999);
  assert.equal(host.state,'playing');
  t.mock.timers.tick(1);
  await allIn(party,'done');
  assert.equal(finishes.length,6);
});

test('final score and result retries recover dropped frames and finish exactly once', async t => {
  const {host,join,finishes} = await open(t);
  const guest = await join();
  host.start();
  await allIn([host,guest],'playing');
  const hostSend = host.room.send, guestSend = guest.room.send;
  let droppedScore = false, droppedResult = false;
  t.mock.method(guest.room,'send',(packet,to) => {
    if (!droppedScore && packet.action === 'score') {
      droppedScore = true;
      return true;
    }
    return guestSend(packet,to);
  });
  t.mock.method(host.room,'send',(packet,to) => {
    if (packet.action === 'score') return true; // All relayed progress lost.
    if (!droppedResult && packet.action === 'done') {
      droppedResult = true;
      return true;
    }
    return hostSend(packet,to);
  });
  guest.update(score(guest.text.length));
  assert.ok(droppedScore);
  host.update(score(host.text.length,8800));
  await until(() => host.state === 'done');
  assert.ok(droppedResult);
  assert.equal(guest.players[0].score,null);
  await allIn([host,guest],'done');
  assert.deepEqual(guest.players,host.players);
  guest.receive({action:'done',round:1,...host.snapshot},'host');
  await until(() => host.unconfirmed.size === 0);
  assert.equal(finishes.length,2);
  host.start();
  await allIn([host,guest],'playing');
  assert.ok([host,guest].every(m => m.state === 'playing' && m.round === 2 && !m.finishBy));
  assert.equal(finishes.length,2);
});

test('departures during countdown cancel the start and reject premature finishes', async t => {
  const {host,join} = await open(t,{countdown:5});
  const a = await join(), b = await join();
  host.start();
  await allIn([host,a,b],'playing');
  host.score(a.room.self,score(a.text.length));
  assert.equal(host.players[1].score,null);
  b.close();
  await allIn([host,a],'lobby');
  assert.deepEqual(a.players,host.players);
  assert.equal(host.started,null);
  assert.equal(a.started,null);
  assert.equal(host.round,2);
  assert.ok(host.configure({countdown:0}));
  host.start();
  await allIn([host,a],'playing');
  assert.equal(host.started <= performance.now(),true);
  assert.equal(a.players.length,2);
});

test('clock sync repairs a dropped lobby configuration before the passage opens', async t => {
  const {host,join} = await open(t);
  const guest = await join('Guest','ranger');
  const send = host.room.send;
  t.mock.method(host.room,'send',(packet,to) => packet.action === 'lobby' || send(packet,to));
  host.configure({hero:'arcanist',mode:'coop',level:5});
  assert.equal(guest.mode,'versus');
  host.start();
  await allIn([host,guest],'playing');
  assert.equal(guest.mode,'coop');
  assert.equal(guest.players[0].hero,'arcanist');
  assert.equal(host.text+' '+guest.text,quotes[5].text);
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

test('room wins persist over rematches and renames, and exclude draws, departures and practice', async t => {
  const {host,join}=await open(t);
  const guest=await join('Rival','arcanist');
  const length=host.text.length;
  const wins=m=>m.players.map(p=>p.wins);
  const play=async errors=>{
    assert.ok(host.start());
    await allIn([host,guest],'playing');
    host.update({...score(length,10000),errors,charge:7});
    guest.update(score(length,10000));
    await allIn([host,guest],'done');
    assert.deepEqual(wins(host),wins(guest));
    assert.equal(guest.players[0].score.charge,7);
  };
  await play(2);
  assert.deepEqual(wins(host),[0,1]);
  guest.receive({action:'done',round:1,...host.snapshot},'host');
  assert.deepEqual(wins(guest),[0,1]);
  assert.ok(host.reset());
  await allIn([host,guest],'lobby');
  guest.configure({name:'Nova',hero:'ranger'});
  await until(()=>host.players[1].name==='Nova');
  await play(0);
  assert.deepEqual(wins(host),[0,1]);
  assert.ok(host.start());
  await allIn([host,guest],'playing');
  guest.close();
  await until(()=>host.players[1].left);
  host.update(score(length));
  assert.equal(host.players[0].wins,0);
  assert.ok(host.start());
  host.update(score(length));
  assert.deepEqual(wins(host),[0]);
});

test('Rune Clash is a host-only Versus setting and never changes practice, co-op or classic scores', async t => {
  const {host,join} = await open(t);
  assert.equal(host.clash,false);
  assert.equal(host.configure({clash:1}),false);
  assert.ok(host.configure({clash:true}));
  host.start();
  host.update({...score(host.text.length),runes:[1,2,3]});
  assert.equal(host.state,'done');
  assert.equal(host.mine.runes,undefined);
  host.reset();
  const guest = await join('Rival'), third = await join('Traveler');
  await until(() => guest.players.length === 3);
  assert.equal(guest.configure({clash:false}),false);
  assert.ok(guest.configure({name:'Kai'}));
  await until(() => third.players[1].name === 'Kai');
  assert.ok([host,guest,third].every(m => m.clash && m.title === 'Rune Clash'));
  third.close();
  await until(() => guest.players.length === 2);
  assert.ok(guest.clash);
  for (const mode of ['coop','versus']) {
    assert.ok(host.configure({mode}));
    assert.equal(host.clash,false);
    assert.ok(host.start());
    await allIn([host,guest],'playing');
    for (const m of [host,guest]) {
      assert.equal(m.clash,false);
      m.update({...score(m.text.length),runes:[1,2,3]});
    }
    await allIn([host,guest],'done');
    assert.ok([host,guest].every(m => m.players.every(p => !('runes' in p.score))));
    assert.ok(host.reset());
    await allIn([host,guest],'lobby');
  }
});

test('Rune Clash validates each distinct word, coalesced edits, persistent misses and the final lock', async t => {
  const {host,join} = await open(t,{clash:true,level:25});
  const guest = await join();
  host.start();
  await allIn([host,guest],'playing');
  assert.equal(host.configure({clash:false}),false);
  const [a,b,c] = runeTargets(host.level,host.text).map(t => t.end);
  const remote = host.players[1];
  function submit(correct,elapsed,runes,erased=0,errors=0) {
    host.score(remote.id,{...score(correct,elapsed),runes,erased,errors});
  }
  function reject(...args) {
    const last = remote.score;
    submit(...args);
    assert.equal(remote.score,last);
  }
  reject(a-1,1100,[1000]);
  submit(a-1,1100,[]);
  assert.deepEqual(remote.score.runes,[]);
  for (const bad of [undefined,null,[],[0],[1099],[1100.5],[1102],['1100'],[1100,1101]]) {
    reject(a,1100.6,bad);
  }
  const runes = [1101];
  submit(a,1100.6,runes);
  runes[0] = 1;
  assert.deepEqual(remote.score.runes,[1101]);
  reject(a+1,1200,[1150]);
  submit(a+1,1200,[1101]);
  reject(a,1300,[1300],1); // The erased key came after the word.
  reject(a,1300,[1199],2); // The replacement time predates the edit.
  submit(a,1300,[1300],2);
  assert.deepEqual(remote.score.runes,[1300]);
  reject(c,1500,[1300,1450,1420],2);
  reject(c,1500,[1300,0,0],2,1);
  submit(b,1500,[1300,0],2,1);
  submit(b-1,1600,[1300],3,1);
  submit(b-2,1700,[1300],4,1);
  assert.deepEqual(remote.score.runes,[1300]);
  reject(c,2000,[1300,1800,1900],4,1);
  submit(c,2000,[1300,0,1900],4,1);
  assert.deepEqual(remote.score.runes,[1300,0,1900]);
  submit(host.text.length,6500,[1300,0,1900],4,1);
  assert.equal(remote.score.correct,host.text.length);
  reject(host.text.length,6800,[1300,0,6700],100,1);
  host.update({...score(host.text.length),runes:[1100,1600,2100]});
  await allIn([host,guest],'done');
  assert.deepEqual(guest.players,host.players);
});

test('Rune Clash survives lost lobby, progress and result packets, resolves ties and resets on each start', async t => {
  mockClock(t);
  const {host,join,finishes} = await open(t);
  const guest = await join();
  const party = [host,guest];
  const send = host.room.send;
  let dropped = false;
  t.mock.method(host.room,'send',(packet,to) => {
    if (packet.action === 'lobby' || packet.action === 'score') return true;
    if (packet.action === 'done' && !dropped) {
      dropped = true;
      return true;
    }
    return send(packet,to);
  });
  host.configure({clash:true,continuous:true});
  assert.equal(guest.clash,false);
  host.start();
  await allIn(party,'playing');
  assert.ok(guest.clash);
  host.update({...score(host.text.length),runes:[1000,2000,3000]});
  guest.update({...score(guest.text.length),runes:[1000,2100,3100]});
  await until(() => dropped);
  assert.equal(guest.players[0].score,null);
  t.mock.timers.tick(1000);
  await allIn(party,'done');
  const replay = {action:'done',round:1,...host.snapshot};
  guest.receive(replay,'host');
  assert.deepEqual(guest.players,host.players);
  assert.deepEqual(guest.players.map(p => p.wins),[1,0]);
  assert.equal(finishes.length,2);
  t.mock.timers.tick(2400);
  await allIn(party,'playing');
  guest.receive(replay,'host');
  assert.ok(party.every(m => m.level === 1 && m.clash && m.players.every(p => !p.score)));
  const end = runeTargets(1,host.text)[0].end;
  host.update({...score(end,1200),runes:[1200]});
  assert.deepEqual(host.players[0].score.runes,[1200]);
  for (const m of party) m.update({...score(m.text.length),runes:[1200,2400,3600]});
  await allIn(party,'done');
  assert.deepEqual(guest.players,host.players);
  assert.deepEqual(guest.players.map(p => p.wins),[1,0]);
  assert.ok(host.start());
  await allIn(party,'playing');
  assert.ok(party.every(m => m.round === 3 && m.clash && m.players.every(p => !p.score)));
});

test('Rune Clash rejects rewritten finishes and releases a late guest’s rune at the cutoff', async t => {
  const {host,join} = await open(t,{clash:true});
  const guest = await join(), rival = await join();
  const party = [host,guest,rival];
  host.start();
  await allIn(party,'playing');
  const length = host.text.length;
  const first = runeTargets(0,host.text)[0].end;
  guest.update({...score(first,1000),runes:[900]});
  await until(() => host.players[1].score);
  // The finishers tie on speed, errors and both other runes. The first
  // rune must pass from the unfinished guest to the host to break the tie.
  host.update({...score(length),runes:[1200,2400,3600]});
  rival.update({...score(length),runes:[1400,2400,3600]});
  await until(() => guest.players[0].score && guest.players[2].score && rival.finalConfirmed);
  const results = host.players.map(({id,score,left}) => ({id,score,left}));
  rival.receive({round:1,action:'done',expired:true,
    results:[results[0],results[1],{...results[2],score:null}]},'host');
  assert.equal(rival.state,'playing');
  for (const runes of [[1,2],[1,2,3],[1200,2400,6600]]) {
    const altered = {...results[0],score:{...results[0].score,runes}};
    guest.receive({round:1,action:'done',expired:true,results:[altered,...results.slice(1)]},'host');
    assert.equal(guest.state,'playing');
    assert.deepEqual(guest.players[0].score.runes,[1200,2400,3600]);
  }
  const send = guest.room.send;
  t.mock.method(guest.room,'send',(packet,to) => packet.action === 'score' || send(packet,to));
  guest.update({...score(length),runes:[900,1900,2900]});
  assert.ok(guest.mine);
  guest.receive({action:'score',round:1,id:guest.room.self,score:{...guest.mine,runes:[1,2,3]}},'host');
  assert.equal(guest.finalConfirmed,false);
  host.settle(true);
  await allIn(party,'done');
  assert.equal(guest.mine,null);
  assert.deepEqual(guest.players,host.players);
  assert.deepEqual(rival.players,host.players);
  assert.deepEqual(guest.players.map(p => p.wins),[1,0,0]);
});

test('only hosts can set first-to-two or first-to-three, and practice and co-op stay single rounds', async t => {
  const {host,join} = await open(t,{format:3,continuous:true});
  assert.equal(host.continuous,false);
  assert.equal(host.series,null);
  assert.ok(host.start());
  host.update(score(host.text.length));
  assert.equal(host.series,null);
  assert.equal(host.players[0].roundWins,0);
  assert.equal(host.advancing,false);
  host.reset();
  const guest = await join();
  assert.equal(guest.format,3);
  for (const format of [0,2,4,7,-1,null,'5',true]) assert.equal(host.configure({format}),false);
  assert.equal(guest.configure({format:5}),false);
  assert.equal(host.configure({continuous:true}),false);
  assert.ok(host.configure({mode:'coop'}));
  await until(() => guest.mode === 'coop');
  assert.equal(guest.format,1);
  assert.equal(host.configure({format:3}),false);
  assert.ok(host.configure({mode:'versus',continuous:true}));
  assert.ok(host.configure({clash:true,format:5}));
  await until(() => guest.format === 5);
  assert.ok(guest.clash && !guest.continuous);
});

for (const {format,clash,seats,sequence} of [
  {format:3,clash:false,seats:2,sequence:[1,null,0,1]},
  {format:5,clash:true,seats:2,sequence:[0,1,0,1,0]},
  {format:3,clash:true,seats:4,sequence:[0,1,2,3,3]},
  {format:5,clash:false,seats:3,sequence:[2,2,2]},
]) {
  test((clash?'Rune Clash':'Versus')+' best of '+format+' settles once with '+seats+' players and keeps the invite', async t => {
    mockClock(t);
    const startLevel = quotes.length-1;
    const {host,join,finishes,problems} = await open(t,{format,clash,level:startLevel});
    const party = [host];
    while (party.length < seats) party.push(await join('Guest'));
    const target = Math.ceil(format/2);
    const invite = host.invite;
    const wins = Array(seats).fill(0);
    const history = [];
    const send = host.room.send;
    // Roster sync has to restore the ongoing series even if a lobby frame is lost.
    t.mock.method(host.room,'send',(packet,to) => packet.action === 'lobby' || send(packet,to));
    assert.ok(host.start());
    let level = startLevel;
    for (const [i,winner] of sequence.entries()) {
      await allIn(party,'playing');
      const round = i+1;
      for (const [seat,m] of party.entries()) {
        assert.deepEqual(m.series,{round,target,champion:null,startLevel,history});
        assert.deepEqual(m.players.map(p=>p.roundWins),wins);
        assert.equal(m.level,level);
        assert.equal(m.nextLevel,null);
        // The clash winner prevails on checkpoint times alone.
        const ahead = winner === seat || winner === null;
        const finish = score(m.text.length,clash || ahead ? 8000 : 9500);
        if (clash) finish.runes = ahead ? [1000,2000,3000] : [1100,2200,3300];
        m.update(finish);
      }
      await allIn(party,'done');
      const replay = {action:'done',round:host.round,...host.snapshot};
      if (winner !== null) wins[winner]++;
      const champion = wins.indexOf(target);
      history.push({round,level,players:structuredClone(host.players)});
      const next = champion < 0 ? (winner === null ? level : (level + 1) % quotes.length) : null;
      for (const m of party) {
        if (!m.host) m.receive(replay,'host');
        assert.deepEqual(m.players,host.players);
        assert.deepEqual(m.players.map(p=>p.roundWins),wins);
        assert.deepEqual(m.players.map(p=>p.wins),wins);
        assert.deepEqual(m.series,{round,target,champion:party[champion]?.room.self ?? null,startLevel,history});
        for (const [j,p] of m.series.history.at(-1).players.entries()) {
          assert.notEqual(p,m.players[j]);
          assert.notEqual(p.score,m.players[j].score);
          if (clash) assert.notEqual(p.score.runes,m.players[j].score.runes);
        }
        assert.equal(m.nextLevel,next);
        assert.equal(m.advancing,champion < 0);
      }
      assert.equal(finishes.length,round*seats);
      t.mock.timers.tick(5199);
      assert.equal(host.state,'done');
      t.mock.timers.tick(1);
      if (next !== null) {
        await allIn(party,'playing');
        level = next;
        party[1].receive(replay,'host');
        assert.equal(party[1].players[0].score,null);
      }
    }
    t.mock.timers.tick(6000);
    assert.ok(party.every(m=>m.state === 'done' && m.series.champion));
    assert.ok(host.reset(host.series.startLevel));
    assert.ok(host.start());
    await allIn(party,'playing');
    for (const m of party) {
      assert.deepEqual(m.series,{round:1,target,champion:null,startLevel,history:[]});
      assert.deepEqual(m.players.map(p=>p.wins),wins);
      assert.ok(m.players.every(p=>p.roundWins === 0));
    }
    assert.equal(host.invite,invite);
    assert.deepEqual(problems,[]);
  });
}

test('a manual reset or departure drops the series and pending rollover, retaining earned room wins', async t => {
  mockClock(t);
  const {host,join,problems} = await open(t,{format:3});
  const a = await join('A'), b = await join('B');
  const party = [host,a,b];
  const finish = async () => {
    assert.ok(host.start());
    await allIn(party,'playing');
    for (const m of party) m.update(score(m.text.length,m.host ? 6000 : 9000));
    await allIn(party,'done');
  };
  await finish();
  assert.equal((await join('Late')).state,'closed');
  assert.match(problems.pop(),/progress/);
  assert.ok(host.reset());
  await allIn(party,'lobby');
  t.mock.timers.tick(5200);
  assert.ok(party.every(m=>m.state==='lobby' && !m.series && m.players[0].roundWins===0));
  await finish();
  b.close();
  await allIn([host,a],'lobby');
  t.mock.timers.tick(5200);
  for (const m of [host,a]) {
    assert.equal(m.format,3);
    assert.equal(m.advancing,false);
    assert.equal(m.nextLevel,null);
    assert.equal(m.series,null);
    assert.equal(m.players[0].wins,2);
    assert.equal(m.players[0].roundWins,0);
  }
  host.start();
  await allIn([host,a],'playing');
  host.update(score(host.text.length));
  a.close();
  await until(() => host.state==='lobby');
  assert.equal(host.series,null);
  assert.equal(host.players[0].wins,2);
});

test('a timeout awards one round, dropped results recover once, and championship survives departure', async t => {
  mockClock(t);
  const {host,join,finishes} = await open(t,{format:3});
  const guest = await join();
  const party = [host,guest];
  const send = host.room.send;
  let dropped = false;
  t.mock.method(host.room,'send',(packet,to) => {
    if (!dropped && packet.action === 'done') { dropped = true; return true; }
    return send(packet,to);
  });
  host.start();
  await allIn(party,'playing');
  host.update(score(host.text.length));
  await until(() => guest.finishBy);
  t.mock.timers.tick(30_000);
  assert.equal(host.state,'done');
  assert.equal(guest.state,'playing');
  t.mock.timers.tick(1000);
  await allIn(party,'done');
  assert.deepEqual(guest.players,host.players);
  assert.equal(guest.players[0].roundWins,1);
  t.mock.timers.tick(4200);
  await allIn(party,'playing');
  host.update(score(host.text.length));
  guest.update(score(guest.text.length,9000));
  await allIn(party,'done');
  assert.equal(finishes.length,4);
  assert.equal(guest.series.champion,'host');
  assert.deepEqual(guest.series.history,host.series.history);
  assert.equal(host.series.history.length,2);
  assert.equal(host.series.history[0].players[1].score,null);
  guest.close();
  await until(() => host.players[1].left);
  assert.equal(host.series.history[1].players[1].left,false);
  assert.equal(host.series.champion,'host');
  assert.equal(host.players[0].roundWins,2);
  assert.equal(host.state,'done');
});

test('advancing sync restores lost map receipts once, including a draw, level wrap and unfinished seat', async t => {
  mockClock(t);
  const {host,join,finishes,problems} = await open(t,{format:3,clash:true,level:63});
  const guest = await join('Rival','ranger');
  const party = [host,guest];
  const send = host.room.send;
  t.mock.method(host.room,'send',(packet,to) => {
    // Lose every copy of the first three result messages and one lobby
    // frame. Include a foreign field to verify the same score filter.
    if (packet.action === 'done' && packet.round <= 3) return true;
    if (packet.action === 'lobby' && packet.round === 3) return true;
    if (packet.action === 'sync' && packet.round > 1) {
      assert.equal(packet.previousScores.length,2);
      assert.equal(packet.history,undefined);
      packet = structuredClone(packet);
      packet.previousScores[0].extra = 'untrusted';
    }
    return send(packet,to);
  });
  assert.ok(host.start());
  const history = [];
  for (const [i,level] of [63,63,0,1].entries()) {
    await until(() => party.every(m => m.state === 'playing' && m.series.round === i+1));
    for (const m of party) {
      assert.equal(m.level,level);
      assert.deepEqual(m.series.history,history);
    }
    const finish = {...score(host.text.length,10000),runes:[900,2600,5200],points:7280,specials:5,
      overdrives:1,erased:2,charge:4,charged:true};
    host.update(finish);
    if (i===2) {
      guest.update({...score(2,700),errors:1,runes:[]});
      await until(() => host.players[1].score?.correct === 2);
      host.settle(true);
    } else {
      guest.update({...finish,elapsed:[10000,8000,0,12000][i]});
    }
    await until(() => host.state === 'done');
    history.push({round:i+1,level,players:structuredClone(host.players)});
    if (i<3) t.mock.timers.tick(5200);
  }
  await allIn(party,'done');
  assert.deepEqual(guest.series,host.series);
  assert.deepEqual(guest.series.history,history);
  assert.equal(guest.series.champion,'host');
  assert.equal(finishes.length,5); // Four host callbacks, one guest. No late replays.
  assert.deepEqual(problems,[]);
});

test('sync rejects impossible series tallies before changing the roster', async t => {
  const {host,join} = await open(t,{format:3});
  const guest = await join();
  const sync = {...host.lineup(),action:'sync',round:host.round + 1,advancing:true,seriesRound:2};
  for (const [seriesRound,roundWins,wins] of [[0,0,0],[1,0,0],[3,0,0],[2,2,2],[2,1,0],[2,-1,1],[2,0.5,1]]) {
    const players = [{...sync.players[0],roundWins,wins},sync.players[1]];
    guest.receive({...sync,players,seriesRound},'host');
    assert.equal(guest.state,'lobby');
    assert.equal(guest.series,null);
    assert.equal(guest.players[0].roundWins,0);
  }
  const players = sync.players.map(p=>({...p,wins:1,roundWins:1}));
  guest.receive({...sync,players},'host');
  assert.equal(guest.state,'lobby');
});
