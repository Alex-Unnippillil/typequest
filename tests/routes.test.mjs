import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {preferDirect} from '../routes.js';

// Two transport doubles, each with its own room and abort signal.
function room(t,host=false) {
  const controller=new AbortController();
  const joined=[], left=[], messages=[], errors=[], ready=[], paths=[];
  const session={
    id:'signal', signal:controller.signal, host,
    ready:endpoint=>ready.push(endpoint), enter:p=>joined.push(p), leave:p=>left.push(p),
    receive:(message,from)=>messages.push([message,from]),
    fail:reason=>{errors.push(reason);controller.abort()},
  };
  function open(child) {
    const sent=[], dropped=[];
    const accept=()=>child.ready({
      send:(...args)=>sent.push(args),drop:(...args)=>dropped.push(args),
    });
    paths.push({...child,sent,dropped,accept});
  }
  t.after(()=>controller.abort());
  preferDirect(session,'encrypted',open,open,15);
  return {controller,joined,left,messages,errors,ready,paths};
}

test('peer and relay guests share three seats and get only their own targeted controls',async t=>{
  const {joined,left,messages,ready,paths,errors}=room(t,true);
  await Promise.resolve();
  const [peer,relay]=paths;
  assert.equal(peer.id,'signal');
  assert.equal(relay.id,'encrypted');
  relay.accept();
  peer.accept();
  peer.enter('a');
  relay.enter('b');
  relay.enter('c');
  peer.enter('extra');
  assert.deepEqual(joined,['a','b','c']);
  assert.equal(peer.dropped[0][0],'extra');
  relay.receive('wrong path','a');
  peer.receive('ok','a');
  assert.deepEqual(messages,[['ok','a']]);
  assert.equal(ready.length,1);
  const [table]=ready;
  table.send('lobby');
  table.send('private','a');
  assert.deepEqual(peer.sent,[['lobby'],['private','a']]);
  assert.deepEqual(relay.sent,[['lobby']]);
  table.drop('b','removed');
  assert.deepEqual(relay.dropped,[['b','removed']]);
  relay.leave('b');
  peer.enter('d');
  relay.fail('relay offline');
  assert.deepEqual(left,['c']);
  assert.deepEqual(errors,[]);
  assert.deepEqual(joined,['a','b','c','d']);
});

test('an unresponsive direct attempt falls back once and ignores late events',async t=>{
  const {ready,paths,errors,controller}=room(t);
  await delay(30);
  const [peer,relay]=paths;
  assert.ok(peer.signal.aborted);
  peer.accept();
  peer.fail('late');
  relay.accept();
  assert.deepEqual(ready.map(r=>r.via),['relay']);
  assert.deepEqual(errors,[]);
  controller.abort();
  assert.ok(relay.signal.aborted);
});

test('working direct guests and explicit host rejections never open the fallback',async t=>{
  const direct=room(t), rejected=room(t);
  await Promise.resolve();
  direct.paths[0].accept();
  rejected.paths[0].reject('Room full');
  await delay(30);
  assert.equal(direct.paths.length,1);
  assert.equal(direct.ready[0].via,'direct');
  assert.equal(rejected.paths.length,1);
  assert.deepEqual(rejected.errors,['Room full']);
  assert.equal(rejected.ready.length,0);
});
