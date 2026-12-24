import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { webcrypto } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { createGameServer } from '../server.mjs';
import { openRoom } from '../rooms.js';

globalThis.crypto ??= webcrypto;

async function launch(t) {
  const server = createGameServer('192.168.1.12');
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  const base = 'http://127.0.0.1:' + port + '/';
  globalThis.location = new URL(base + '?debug=1#old');
  t.after(() => {
    delete globalThis.location;
    server.close();
    server.closeAllConnections();
  });
  return base;
}

function client(t, id) {
  const statuses = [];
  const messages = [];
  const room = openRoom({
    id,
    onStatus(status) {
      statuses.push(status);
      if (status === 'connected') room.send({ command: 'hello' });
    },
    onMessage(message) { messages.push(message); },
  });
  t.after(() => room.close());
  return { room, statuses, messages };
}

async function until(predicate) {
  for (let i = 0; i < 300; i++) {
    if (predicate()) return;
    await delay(10);
  }
  assert.fail('Timed out waiting for room event');
}

test('LAN room admits one guest, keeps message order and closes with either player', async t => {
  const base = await launch(t);
  const host = client(t);
  assert.equal(host.room.send({ premature: true }), false);
  await until(() => host.statuses.includes('waiting'));
  assert.match(host.room.id, /^[0-9a-f]{32}$/);
  assert.equal(host.room.inviteBase, base.replace('127.0.0.1', '192.168.1.12'));

  const guest = client(t, host.room.id);
  await until(() => guest.messages.length && host.messages.length);
  assert.deepEqual(host.statuses, ['waiting', 'connected']);
  assert.deepEqual(guest.statuses, ['connected']);
  assert.deepEqual(guest.messages[0], { command: 'hello' });

  const intruder = client(t, host.room.id);
  await until(() => intruder.statuses.includes('error'));
  const burst = Array.from({ length: 25 }, (_, score) => ({ score, label: 'Émilie' }));
  for (const item of burst) assert.ok(guest.room.send(item));
  await until(() => host.messages.length === burst.length + 1);
  assert.deepEqual(host.messages.slice(1), burst);
  assert.equal(intruder.messages.length, 0);

  guest.room.close();
  await until(() => host.statuses.includes('disconnected'));
  assert.equal(host.room.send({ stale: true }), false);
  const late = client(t, host.room.id);
  await until(() => late.statuses.includes('error'));
  const retry = client(t);
  await until(() => retry.statuses.includes('waiting'));
  assert.notEqual(retry.room.id, host.room.id);
  const friend = client(t, retry.room.id);
  await until(() => friend.statuses.includes('connected'));
  retry.room.close();
  await until(() => friend.statuses.includes('disconnected'));
});

test('server only serves public assets and rejects invalid room writes', async t => {
  const base = await launch(t);
  const script = await fetch(base + 'rooms.js', { method: 'HEAD' });
  assert.equal(script.headers.get('X-TypeQuest-Rooms'), '1');
  assert.match(script.headers.get('content-type'), /javascript/);
  for (const path of ['.git/config', 'server.mjs', 'package.json', 'tests/rooms.test.mjs']) {
    assert.equal((await fetch(base + path)).status, 404);
  }
  const send = (body, headers) => fetch(base + '_room/send', {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body,
  });
  assert.equal((await send('{}')).status, 400);
  assert.equal((await send('{}', { origin: 'https://example.org' })).status, 403);
  assert.equal((await send('a'.repeat(20_000))).status, 413);
  const host = client(t);
  await until(() => host.statuses.includes('waiting'));
  const forged = { id: host.room.id, token: '0'.repeat(32), message: { score: 1 } };
  assert.equal((await send(JSON.stringify(forged))).status, 403);
});
