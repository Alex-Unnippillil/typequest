import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { Match } from '../matches.js';

globalThis.crypto ??= webcrypto;

// Preserve the browser encryption, queueing, admission and match code. Only the
// external broadcast service is replaced, so the test suite runs offline.
function installRouter(t) {
  const previous = globalThis.WebSocket;
  const sockets = new Set();
  const frames = [];
  globalThis.location = new URL('https://example.github.io/typequest/');
  globalThis.WebSocket = class TestSocket {
    static OPEN = 1;
    readyState = 0;
    bufferedAmount = 0;
    constructor(url) {
      this.url = url;
      sockets.add(this);
      queueMicrotask(() => {
        if (this.readyState) return;
        this.readyState = 1;
        this.onopen();
      });
    }
    send(bytes) {
      const data = bytes.slice().buffer;
      frames.push(data);
      for (const peer of sockets) {
        if (peer.url === this.url && peer.readyState === 1) peer.onmessage({ data });
      }
    }
    close() {
      this.readyState = 3;
      sockets.delete(this);
      this.onclose();
    }
  };
  t.after(() => {
    for (const socket of sockets) socket.close();
    globalThis.WebSocket = previous;
    delete globalThis.location;
  });
  return { sockets, frames };
}

async function until(check) {
  for (let i = 0; i < 200; i++) {
    if (check()) return;
    await delay(10);
  }
  throw new Error('Timed out waiting for relay');
}

test('encrypted broadcast routes four players, a rejected visitor and a replacement guest', async t => {
  const { sockets, frames } = installRouter(t);
  const errors = [], matches = [];
  const ui = { lobby(){}, start(){}, finish(){}, progress(){}, error: reason => errors.push(reason) };
  const connect = (name, id) => {
    const client = new Match({ name, id, ui, countdown: 0 });
    matches.push(client);
    return client;
  };
  t.after(() => matches.forEach(m => m.close()));

  const host = connect('CloudHost');
  await until(() => host.state === 'lobby');
  const guests = [1,2,3].map(i => connect('CloudGuest' + i, host.room.id));
  await until(() => guests.every(g => g.players.length === 4));
  const late = connect('Too many', host.room.id);
  await until(() => late.state === 'closed');
  assert.match(errors.pop(), /full/);
  assert.ok(host.kick(guests[1].room.self));
  await until(() => guests[1].state === 'closed');
  assert.match(errors.pop(), /removed/);

  guests[1] = connect('CloudGuest4', host.room.id);
  await until(() => guests.every(g => g.players.some(p => p.name === 'CloudGuest4')));
  assert.ok(host.start());
  await until(() => guests.every(g => g.state === 'playing'));
  for (const match of [host, ...guests]) {
    for (let i = 1; i <= match.text.length; i++) {
      // Pass the same advertised WPM on every seat. The elapsed clock must
      // produce the actual per-seat ranking even through relay coalescing.
      match.update({ correct: i, accuracy: 100, wpm: 100, elapsed: i * 12000 / (100 + match.index) });
    }
  }
  await until(() => guests.every(g => g.state === 'done'));
  assert.ok(frames.length > 0);
  assert.ok(frames.every(f => f instanceof ArrayBuffer && !Buffer.from(f).includes('CloudGuest')));
  for (const socket of sockets) assert.ok(!socket.url.includes(host.room.id));
  for (const match of [host, ...guests]) {
    assert.deepEqual(match.players.map(p => p.score.wpm), [100,101,102,103]);
  }
  assert.deepEqual(errors, []);
  host.close();
  await until(() => matches.every(m => m.state === 'closed') && sockets.size === 0);
  assert.equal(errors.length, 3);
});

test('a guest can lose its socket, finish offline and recover on the same seat', async t=>{
  const {sockets}=installRouter(t);
  const errors=[], reconnects=[];
  const ui={lobby(){},start(){},finish(){},progress(){},network:v=>reconnects.push(v),error:e=>errors.push(e)};
  const host=new Match({name:'Pilot',mode:'coop',countdown:0,ui});
  await until(()=>host.state==='lobby');
  const guest=new Match({id:host.room.id,name:'Scout',ui});
  t.after(()=>{guest.close();host.close()});
  await until(()=>guest.state==='lobby');
  const seat=guest.room.self, invite=host.invite;
  host.start();
  await until(()=>guest.state==='playing');
  [...sockets][1].close();
  assert.equal(guest.reconnecting,true);
  for(const p of [host,guest])p.update({correct:p.text.length,accuracy:100,wpm:85,elapsed:9000});
  await until(()=>guest.state==='done');
  assert.equal(host.state,'done');
  assert.equal(guest.room.self,seat);
  assert.equal(host.invite,invite);
  assert.equal(host.players.length,2);
  assert.deepEqual(reconnects,[true,false]);
  [...sockets][0].close();
  host.reset(2);
  await until(()=>guest.state==='lobby' && guest.level===2);
  assert.deepEqual(reconnects,[true,false,true,false]);
  assert.deepEqual(errors,[]);
});
