import test from 'node:test';
import assert from 'node:assert/strict';
import { standings, precisionHP, guard, health } from '../versus.js';
import { quotes } from '../quotes.js';

const seat=(elapsed,errors=0,correct=100,extra={})=>({score:{correct,errors,elapsed,...extra}});
const duel=(...seats)=>standings(seats,100);
test('clean 90 WPM beats 100 with one mistake in 100 keys, 120 can win on speed',()=>{
  const clean=seat(13333);
  const race=duel(clean,seat(12000,1));
  assert.equal(race.winners[0].index,0);
  assert.equal(race.seats[0].hp,965);
  assert.equal(race.seats[1].hp,962);
  assert.equal(duel(clean,seat(10000,1)).winners[0].index,1);
  assert.equal(duel(clean,seat(9000,5)).winners[0].index,0);
});
test('each attack drains the other guard, each mistake hits the attacker, undo returns guard only',()=>{
  const a=seat(1000,0,20), b=seat(1100,2,30);
  const snapshot=duel(a,b);
  assert.equal(snapshot.seats[0].hp,1000-105);
  assert.equal(snapshot.seats[1].hp,precisionHP(100,2)+guard-70);
  assert.deepEqual(duel(a,b),snapshot);
  const undo=duel(a,seat(1400,2,20,{erased:10}));
  assert.equal(undo.seats[0].hp,930);
  assert.equal(undo.seats[1].hp,snapshot.seats[1].hp);
  assert.equal(duel(a,b,b,b).seats[0].hp,snapshot.seats[0].hp);
});
test('unrounded precision, millisecond timing and hero neutrality decide ties together',()=>{
  const a=seat(10000.1,0,100,{accuracy:1,wpm:1,points:0});
  const b=seat(10000.4,0,100,{accuracy:99,wpm:200,points:10000});
  assert.deepEqual(duel(a,b,seat(10001),seat(9000,8)).seats.map(x=>x.rank),[1,1,3,4]);
  assert.equal(duel(a,b).winners.length,2);
  const tie=duel(seat(10000,1),seat(11218));
  assert.equal(tie.seats[0].hp,tie.seats[1].hp);
  assert.equal(tie.winners[0].errors,0);
});
test('only completed passages qualify and losing a connection after finishing keeps the finish',()=>{
  const result=duel({left:true},seat(1000,0,99),{left:true,...seat(25000,5)});
  assert.deepEqual(result.seats.map(x=>x.rank),[null,null,1]);
  assert.equal(result.fastest,25000);
  assert.equal(duel({left:true},seat(300,2,2)).winners.length,0);
});
test('all passage lengths scale fairly and reject a speed advantage with very poor accuracy',()=>{
  for (const {text:{length}} of quotes) {
    const fast=seat(3000,Math.ceil(length*.15),length);
    const clean=seat(25000,0,length);
    const {order}=standings([fast,clean],length);
    assert.equal(order[0].player,clean);
    assert.equal(order[0].core,health);
    assert.equal(order[1].guard,guard);
    assert.equal(standings([clean,fast],length).winners[0].player,clean);
    let last=health;
    for(let errors=1;errors<=length;errors++) {
      const hp=precisionHP(length,errors);
      assert.ok(hp>=0 && hp<=last);
      last=hp;
    }
  }
});
