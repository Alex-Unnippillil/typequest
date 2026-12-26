import test from 'node:test';
import assert from 'node:assert/strict';
import {standings,checkpoints,leadDeadline,clashPace,guard,paceHP} from '../versus.js';
import {quotes} from '../quotes.js';
import {Run} from '../engine.js';
import {RuneChain} from '../runes.js';

const seat=(elapsed,runes,correct=100,errors=0)=>({score:{correct,errors,elapsed,runes}});
const end=players=>standings(players,100,true,true);

test('each passage has three unique checkpoints, worth 60 guard with a clean sweep',()=>{
  for (const [level,{text}] of quotes.entries()) {
    const chain=new RuneChain(level,text), run=new Run(text,0);
    let runes=[];
    for(const c of text) {
      const t=(run.correct+1)*120;
      run.press(c,t);
      chain.update(run);
      runes=checkpoints(runes,chain.results,t);
    }
    assert.equal(runes.length,3);
    assert.ok(runes[0]<runes[1] && runes[1]<runes[2]);
    const first=seat(text.length*120,runes,text.length);
    const later=seat(text.length*120+1,runes.map(t=>t+1),text.length);
    assert.deepEqual(standings([first,later],text.length,true,true).seats.map(r=>r.hp),[1000,940]);
  }
});

test('timestamp snapshots retract on undo and never rewrite transmitted captures',()=>{
  const one=checkpoints([], [true],.3);
  const two=checkpoints(one,[true,true],1400.3);
  const undo=checkpoints(two,[true],1700);
  const missed=checkpoints(undo,[true,false],1800);
  assert.deepEqual(one,[1]);
  assert.deepEqual(two,[1,1400]);
  assert.deepEqual(missed,[1,0]);
  assert.deepEqual(checkpoints(undo,[true,true],1799.7),[1,1800]);
  const opponent=seat(1500,[500,1450],70);
  for (const [runes,marks] of [[two,['held','held','open']],[undo,['held','lost','open']],[missed,['held','miss','open']]]) {
    assert.deepEqual(standings([seat(2000,runes,70),opponent],100,true).seats[0].marks,marks);
  }
});

test('ties split no points, late packets can beat earlier arrivals and timeouts free claims',()=>{
  const a=seat(12000,[1000,3500,4000]), b=seat(12000,[990,3500,4100]);
  const tie=end([a,b]);
  assert.deepEqual(tie.owners,[[1],[0,1],[0]]);
  assert.deepEqual(tie.winners.map(r=>r.hp),[980,980]);
  assert.deepEqual(end([b,a]).owners,[[0],[0,1],[1]]);
  const partial=seat(1000,[400],25);
  assert.equal(standings([a,b,partial],100,true).victor.player,a);
  assert.equal(standings([a,b,{...partial,left:true}],100,true).victor,null);
  assert.equal(end([a,b,partial]).victor,null);
  assert.equal(end([a,b,{...partial,left:true}]).victor,null);
  assert.equal(standings([a,b],100).seats[1].guard,guard);
});

test('speed matters, but chasing a rune with repeated mistakes is costly',()=>{
  const clean=seat(12000,[1700,4000,8000]);
  const fast=mistakes=>seat(9000,[900,3200,5200],100,mistakes);
  assert.equal(end([clean,fast(1)]).victor.index,1);
  assert.equal(end([clean,fast(5)]).victor.index,0);
  assert.equal(end([clean,fast(5),fast(6),fast(7)]).seats[0].hp,650+paceHP(9000,12000,clashPace));
});

test('the chase cutoff predicts the last winning millisecond for both modes, including tiebreaks',()=>{
  for (const clash of [false,true]) for (const errors of [0,1,2,7,30]) {
    const other=seat(11000,[1100,3500,5500],100,errors);
    const finish=t=>standings([other,seat(t,[1200,3400,5200])],100,clash,true).victor?.index===1;
    const board=standings([other,seat(10500,[1200,3400,5200],92)],100,clash);
    const last=leadDeadline(board,board.seats[1],41000);
    if (last>=11000) assert.equal(finish(last),true);
    if (last<41000) assert.equal(finish(Math.max(11000,last+1)),false);
  }
});
