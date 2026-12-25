import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { generateSecretKey, finalizeEvent, verifyEvent } from '../vendor/nostr.min.js';
import { eligible, loadScores, publishScore, retryScores, sharedBest, watchScores } from '../leaderboard.js';
import { Run } from '../engine.js';
import { quotes } from '../quotes.js';

// In-memory browser APIs only. No test may connect to a public relay.
globalThis.crypto ??= webcrypto;
const sockets = [], sent = [], storage = new Map(), replicas = new Map();
let respond;
class MockSocket {
  constructor(url) {
    this.url = url;
    this.index = sockets.push(this) - 1;
    this.readyState = 0;
    queueMicrotask(() => { this.readyState = 1; this.onopen(); });
  }
  send(raw) {
    const frame = JSON.parse(raw);
    if (frame[0] === 'CLOSE') return;
    sent.push(frame);
    respond(this, frame);
  }
  close() { this.readyState = 3; }
  emit(...frame) { this.onmessage({data: JSON.stringify(frame)}); }
}
function accept(ws, [type, event, filter]) {
  if (!replicas.has(ws.url)) replicas.set(ws.url,new Map());
  const replica = replicas.get(ws.url);
  if (type === 'EVENT') {
    replica.set(event.pubkey,event);
    ws.emit('OK', event.id, true, '');
  } else {
    for (const [id,copy] of replica) {
      if (!filter.authors || filter.authors.includes(id)) ws.emit('EVENT',event,copy);
    }
    ws.emit('EOSE',event);
  }
}
beforeEach(() => {
  globalThis.WebSocket = MockSocket;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)},
  });
  sockets.length = sent.length = 0;
  storage.clear();
  replicas.clear();
  respond = accept;
});

function run(level, delay = 120, errors = 0) {
  const text = quotes[level].text, r = new Run(text, 0);
  for (let n = 0; n < errors; n++) r.press('!', 0);
  Array.from(text).forEach((c, i) => r.press(c, delay * (i + 1)));
  return r.metrics(r.end);
}

test('requires a consistent, complete Run and enforces both inclusive limits', async () => {
  const ok = run(0, 40, 7);
  assert.equal(ok.wpm, 300);
  assert.equal(ok.accuracy, 90);
  assert.equal(eligible(0, ok), true);
  for (const bad of [run(0, 39), run(0, 120, 8), null, { ...ok, elapsed: NaN },
    { ...ok, wpm: 200 }, { ...ok, errors: -1 }, { ...ok, accuracy: 100 },
    { ...ok, correct: ok.correct - 1 }]) assert.equal(eligible(0, bad), false);
  assert.equal(eligible(-1, ok), false);
  assert.equal(eligible(quotes.length, ok), false);
  await assert.rejects(publishScore('Racer', 0, run(0, 5)), /90%/);
  await assert.rejects(publishScore(' <> ', 0, ok), /nickname/);
  assert.equal(storage.size, 0);
  assert.equal(sent.length, 0);
});

test('reading an empty board creates no identity, closes all sockets and sends no scores', async () => {
  assert.deepEqual(await loadScores(), []);
  assert.equal(storage.size, 0);
  assert.ok(new Set(sockets.map(ws => ws.url)).size >= 3);
  assert.ok(sockets.every(ws => ws.readyState === 3));
  for (const [type, , filter] of sent) {
    assert.equal(type, 'REQ');
    assert.deepEqual(filter.kinds, [39127]);
    assert.match(filter['#d'][0], /typequest/);
  }
});

test('only explicitly submitted bests are signed and sent, never the secret or profile', async () => {
  const first = run(0, 100, 2);
  const mine = await publishScore('  Zoë   <19> ', 0, first);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].name, 'Zoë 19');
  assert.equal(mine[0].mine, true);
  const event = sent[0][1];
  assert.ok(sent.filter(([type])=>type==='EVENT').every(([,copy])=>copy.id===event.id));
  assert.ok(sent.some(([type,,filter])=>type==='REQ' && filter.authors?.includes(event.pubkey)));
  assert.ok(verifyEvent(event));
  assert.equal(event.pubkey, mine[0].id);
  assert.deepEqual(JSON.parse(event.content), { name: 'Zoë 19', best: [[0, first.elapsed, 2]] });
  assert.deepEqual(Object.keys(event).sort(), ['content','created_at','id','kind','pubkey','sig','tags']);
  const count = sent.length;
  assert.deepEqual(await publishScore('New', 0, run(0, 120)), mine);
  assert.deepEqual(await publishScore('Zoë', 0, first), mine);
  assert.ok(sent.slice(count).every(([type,copy])=>type==='REQ'||copy.id===event.id));
  const better = await publishScore('Zoë', 0, run(0, 100, 0));
  assert.equal(better[0].accuracy, 100);
  assert.equal(better[0].id, mine[0].id);
  assert.ok(sent.findLast(([type])=>type==='EVENT')[1].created_at > event.created_at);
  await Promise.all([publishScore('Zoë', 1, run(1)), publishScore('Zoë', 2, run(2))]);
  const saved = await loadScores();
  assert.deepEqual(saved.map(s => s.level), [0, 1, 2]);
  assert.ok(saved.every(s => s.mine && s.id === mine[0].id));
});

test('merges replicas by latest valid signature and discards tampering and invalid score fields', async () => {
  const key = generateSecretKey(), now = Math.floor(Date.now() / 1000);
  const signed = (name, best, changes = {}) => finalizeEvent({
    kind: 39127, tags: [['d', 'io.github.alex-unnippillil.typequest/scores/v1']],
    created_at: now, content: JSON.stringify({ name, best }), ...changes,
  }, key);
  const current = signed('Rider', [[0, 12000, 0], [1, 9800, 1]], {created_at: now - 5});
  const stale = signed('Old', [[0, 4400, 0]], {created_at: now - 10});
  const invalid = [
    { ...current, content: JSON.stringify({name:'Fake',best:[[0,3000,0]]}), created_at: now },
    signed('<img>', [[0, 4200, 0]]), signed('Fast', [[0, 500, 0]]),
    signed('Low', [[1, 10000, 99]]), signed('Repeated', [[0, 4900, 0],[0,5000,0]]),
    signed('Fake', [[0, 8200, 0]], {tags:[['d','other-game']]}),
    signed('Future', [[0, 5900, 0]], {created_at: now + 600}),
    signed('Unknown', [[quotes.length, 9000, 0]]),
    { ...current, created_at: now, sig: '0'.repeat(128) },
  ];
  respond = (ws, [, sub]) => {
    if (ws.index === 0) return ws.onerror();
    ws.emit('EVENT', sub, ws.index === 1 ? stale : current);
    ws.emit('EVENT', sub, stale);
    for (const event of invalid) ws.emit('EVENT', sub, event);
    ws.emit('EOSE', sub);
  };
  const result = await loadScores();
  assert.equal(result.length, 2);
  assert.ok(result.every(s => !s.mine && s.id === current.pubkey && s.name === 'Rider'));
  assert.equal(result[0].wpm, quotes[0].text.length);
  assert.equal(result[1].accuracy, Math.floor(100 * quotes[1].text.length / (quotes[1].text.length + 1)));
});

test('requires at least one explicit matching acknowledgement and allows retry after failure', async () => {
  respond = (ws, [, event]) => {
    ws.emit('OK', 'wrong-event', true);
    ws.emit('OK', event.id, false, 'denied');
  };
  await assert.rejects(publishScore('Bee', 0, run(0)), /No relay/);
  const id = sent[0][1].pubkey;
  respond = (ws, frame) => {
    if (frame[0]==='EVENT' && ws.index!==0) return ws.emit('OK',frame[1].id,false);
    accept(ws,frame);
  };
  sockets.length = 0;
  assert.equal((await publishScore('Bee', 0, run(0)))[0].id, id);
  respond = ws => ws.onerror();
  await assert.rejects(loadScores(), /offline/);
});

test('read access works with storage blocked and no secret is transmitted on failed saves', async () => {
  localStorage.setItem = () => { throw new Error('quota'); };
  await assert.rejects(publishScore('Bee', 0, run(0)), /storage/);
  assert.equal(sent.length, 0);
  localStorage.getItem = () => { throw new Error('blocked'); };
  assert.deepEqual(await loadScores(), []);
});

test('a write-only relay cannot make a local score public, and retry survives a reload', async () => {
  respond=(ws,[type,arg])=>type==='EVENT' ? ws.emit('OK',arg.id,true) : ws.emit('EOSE',arg);
  await assert.rejects(publishScore('Sky',0,run(0)),/Saved for retry/);
  const original=sent[0][1];
  assert.equal(sharedBest().pending,true);
  assert.deepEqual(await loadScores(),[]);
  respond=accept;
  const reloaded=await import('../leaderboard.js?reloaded');
  const [mine]=await reloaded.retryScores();
  assert.equal(reloaded.sharedBest().pending,false);
  assert.equal(replicas.get(sockets[0].url).get(mine.id).id,original.id);
  storage.clear();
  const [remote]=await loadScores();
  assert.deepEqual(remote,{...mine,mine:false});
  assert.equal(sharedBest(),null);
  await assert.rejects(retryScores(),/No shared/);
});

test('another browser sees only signed, replicated scores even after one source goes away', async () => {
  const a=await publishScore('Quill',1,run(1));
  storage.clear();
  const b=await publishScore('Sky',0,run(0));
  const first=[...replicas.keys()][0];
  respond=(ws,frame)=>ws.url===first ? ws.onerror() : accept(ws,frame);
  const remote=await loadScores();
  assert.deepEqual(remote,[{...a[0],mine:false},b[0]]);
  replicas.clear();
  assert.deepEqual(await loadScores(),[]);
  await retryScores();
  assert.deepEqual(await loadScores(),b);
});

test('live subscriptions accept updates after EOSE, deduplicate and close on dismissal',async t=>{
  const source=new EventTarget();
  globalThis.window=globalThis.document=source;
  const updates=[];
  const stop=watchScores((rows,state)=>updates.push({rows,state}));
  t.after(()=>{stop(); delete globalThis.window; delete globalThis.document});
  await new Promise(setImmediate);
  const sources=sockets.slice();
  const [me]=await publishScore('Sky',0,run(0));
  const event=replicas.get(sources[0].url).get(me.id);
  for(const socket of sources)socket.emit('EVENT','scores',event);
  await new Promise(resolve=>setTimeout(resolve,90));
  assert.ok(updates.at(-1).state.live>=2);
  assert.deepEqual(updates.at(-1).rows,[{...me,mine:false}]);
  sources[0].onclose();
  stop();
  assert.ok(sockets.every(s=>s.readyState===3));
});
