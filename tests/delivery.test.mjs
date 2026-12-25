import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Delivery} from '../delivery.js';

test('an early done waits for a missing last score, duplicate delivery is harmless',()=>{
  const sender=new Delivery(), guest=new Delivery(), applied=[];
  const receive=m=>applied.push(m);
  const last={action:'score',round:1,id:'host',score:{correct:42}};
  const done={action:'done',round:1};
  sender.offer(last,true,10);
  sender.offer(done,true,10);
  assert.equal(guest.accept(2,done,receive),true);
  assert.equal(guest.accept(9000,done,receive),false);
  assert.deepEqual(applied,[]);
  sender.acknowledge(99);
  sender.flush(1500,(n,msg)=>guest.accept(n,msg,receive));
  assert.deepEqual(applied,[last,done]);
  assert.ok(guest.accept(1,last,receive));
  assert.equal(applied.length,2);
  sender.acknowledge(guest.delivered);
  sender.flush(5000,()=>assert.fail('Acknowledged frames were sent again'));
});

test('offline progress is coalesced per player and round without losing the finish',()=>{
  const stream=new Delivery(), results=[];
  for(let i=1;i<=180;i++)for(const id of ['p1','p2']){
    assert.equal(stream.offer({action:'score',round:1,id,correct:i},false,0),0);
  }
  stream.offer({action:'done',round:1},false,0);
  stream.offer({action:'lobby',round:2},false,0);
  stream.offer({action:'score',round:2,id:'p1',correct:1},false,0);
  stream.flush(1,(n,m)=>results.push([n,m.correct??m.action]),true);
  assert.deepEqual(results,[[1,180],[2,180],[3,'done'],[4,'lobby'],[5,1]]);
});

test('a stalled recipient has a bounded window and a bounded backlog',()=>{
  const stream=new Delivery();
  for(let i=1;i<=32;i++)assert.equal(stream.offer({action:'start'},true,1),i);
  for(let i=0;i<64;i++)assert.equal(stream.offer({action:'reset'},true,1),0);
  assert.equal(stream.offer({action:'done'},true,1),-1);
  stream.acknowledge(1);
  const sent=[];
  stream.flush(100,(n)=>sent.push(n));
  assert.deepEqual(sent,[33]);
});
