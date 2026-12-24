import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { webcrypto } from 'node:crypto';
import { createGameServer } from '../server.mjs';
import { Match } from '../matches.js';
import { passage } from '../engine.js';
import { quotes } from '../quotes.js';
import { loadProfile, record } from '../profile.js';

globalThis.crypto ??= webcrypto;
async function until(test) {
  for (let i = 0; i < 160; i++) {
    if (test()) return;
    await wait(20);
  }
  throw new Error('Timed out waiting for match state');
}

for (const mode of ['versus','coop']) {
  test(mode + ' coordinates both players and discards old rounds', async t => {
    const server = createGameServer('127.0.0.1');
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    globalThis.location = new URL('http://127.0.0.1:' + server.address().port + '/');
    const starts = [], finishes = [], problems = [];
    const ui = {
      lobby(){}, progress(){}, waiting(){},
      error(message){ problems.push(message); },
      start(i, clock){ starts.push({i, clock}); },
      finish(me, other){ finishes.push([me.correct, other.correct]); },
    };
    const host = new Match({ mode, level:0, ui });
    let guest;
    t.after(() => {
      host.close(); guest?.close();
      server.close();
      server.closeAllConnections();
      delete globalThis.location;
    });
    await until(() => host.state === 'waiting');
    const id = new URLSearchParams(new URL(host.invite).hash.slice(1)).get('room');
    guest = new Match({ id, ui });
    await until(() => guest.state === 'lobby');
    assert.equal(guest.mode,mode);
    for (let i = 0; i < 2; i++) {
      host.ready();
      await until(() => guest.remoteReady);
      assert.equal(host.state,'lobby');
      guest.ready();
      await until(() => starts.length === (i+1)*2);
      assert.ok(Math.abs(starts.at(-1).clock - starts.at(-2).clock) < 500);
      const [a,b] = [true,false].map(isHost => passage(quotes[i].text,mode,isHost).length);
      const progress = { wpm:85, accuracy:98, elapsed:6500 };
      host.update({...progress, correct:6});
      await until(() => guest.other?.correct === 6);
      host.send('progress', {...progress, correct:a+1});
      host.send('progress', {...progress, correct:a, round:i});
      host.update({...progress,correct:a});
      await until(() => guest.theirs);
      assert.equal(finishes.length,2*i);
      guest.update({...progress,correct:b});
      await until(() => finishes.length === (i+1)*2);
      assert.deepEqual(finishes.slice(-2), [[b,a],[a,b]]);
      if (i === 0) {
        host.offer(1);
        await until(() => guest.round === 2);
        assert.equal(guest.level,1);
        assert.equal(guest.remoteReady,false);
      }
    }
    assert.deepEqual(problems, []);
  });
}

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
