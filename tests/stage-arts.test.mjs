import test from 'node:test';
import assert from 'node:assert/strict';
import { StageArt, stageArts } from '../stage-arts.js';
import { drawStageCast } from '../stage-cast.js';
import { Run, splitPassage } from '../engine.js';
import { quotes } from '../quotes.js';
import { heroes, chargeFor } from '../heroes.js';
import { RuneChain } from '../runes.js';
import { Rhythm } from '../rhythm.js';

function trial(index,{hero='vanguard',errors=[],section,interval=106}={}) {
  const text=section ?? quotes[index].text;
  const run=new Run(text);
  const art=new StageArt(index,text,!!section);
  const runes=new RuneChain(index,text,!!section);
  const rhythm=new Rhythm();
  const activations=[];
  let now=0;
  function key(k) {
    now+=typeof interval==='function' ? interval(run.correct) : interval;
    const result=run.press(k,now);
    const {beat}=rhythm.hit(now,result==='miss');
    const captured=result!=='miss' && runes.update(run);
    const {special}=chargeFor(hero,run,result);
    const event={result,beat,captured,special,overdrive:runes.overdrive};
    if (art.update(run,event)) {
      assert.notEqual(result,'miss');
      activations.push(run.correct);
    }
    // A repeated render or a second observer of the same hit cannot
    // advance progress or pay for the same challenge twice.
    assert.equal(art.update(run,event),false);
  }
  for (const k of text) {
    if (errors.includes(run.correct)) { key('#'); key('#'); }
    key(k);
  }
  assert.equal(art.earned,activations.length===1);
  return activations;
}

test('all 64 challenges have distinct labels and work for each hero before the finisher',()=>{
  assert.equal(stageArts.length,quotes.length);
  for(const [key,max] of [['name',20],['goal',50]]) {
    assert.equal(new Set(stageArts.map(a=>a[key])).size,quotes.length);
    for(const a of stageArts) {
      assert.ok(a[key].length>0 && a[key].length<=max);
      assert.doesNotMatch(a[key],/[<>&]/);
    }
  }
  for(const [i,{text}] of quotes.entries()) for (const {id} of heroes) {
    const hits=trial(i,{hero:id});
    assert.equal(hits.length,1,i+' '+id);
    assert.ok(hits[0]<text.length);
  }
});

test('co-op never depends on a phrase in another seat',()=>{
  for (const [i,{text}] of quotes.entries()) for (const players of [2,3,4]) {
    for(let seat=0;seat<players;seat++) {
      const section=splitPassage(text,'coop',seat,players);
      const count=Math.floor(section.length*.6);
      assert.deepEqual(trial(i,{section}),[count]);
      assert.equal(new StageArt(i,section,true).goal,'Reach a '+count+'-key streak');
    }
  }
});

test('phrase challenges require each occurrence, including spaces and punctuation',()=>{
  const first=quotes[3].text.indexOf('never');
  assert.deepEqual(trial(3,{errors:[first+2]}),[]);
  const space=quotes[1].text.indexOf(' li');
  assert.deepEqual(trial(1,{errors:[space]}),[]);
  const quote=quotes[59].text.indexOf('"');
  assert.deepEqual(trial(59,{errors:[quote]}),[]);
  assert.deepEqual(trial(59,{errors:[quote-1]}),[33]);
  const comma=quotes[37].text.indexOf('1898')+4;
  assert.deepEqual(trial(37,{errors:[comma]}),[]);
});

test('Flow, rune and Overdrive goals track distinct ways to recover a run',()=>{
  assert.deepEqual(trial(4,{interval:620}),[8]);
  assert.deepEqual(trial(4,{interval:i=>i%2 ? 95:510}),[]);
  assert.deepEqual(trial(2,{errors:[9]}),[30]); // wait for the next rune
  assert.deepEqual(trial(7,{errors:[62]}),[68]); // recover after activation
  assert.deepEqual(trial(7,{errors:[61]}),[]); // missed the last rune
  assert.deepEqual(trial(0,{errors:[15]}),[31]);
  assert.deepEqual(trial(6,{errors:[0]}),[22]); // the first word was repaired
  assert.deepEqual(trial(6,{errors:[1]}),[22]); // clean words include the following space
});

test('stage seals and their trails leave the canvas balanced on every device',()=>{
  let stack=0,seen=0;
  const finite = (...args)=>{
    for(const x of args) if (typeof x==='number') assert.ok(Number.isFinite(x));
  };
  const canvas=new Proxy({
    save(){stack++;},
    restore(){assert.ok(--stack>=0);},
    createLinearGradient(...args){finite(...args);return {addColorStop:finite};},
  },{get:(o,key)=>o[key] ?? finite});
  const spell={color:'#cc66ff',accent:'#ffca70',draw(){seen++;}};
  for(const [w,h] of [[320,220],[3840,720]]) {
    for(let index=0;index<stageArts.length;index++) {
      const data={index,x:w*.3,y:h*.45,endX:w*.69,endY:h*.44,hero:heroes[index%3],magic:spell,phase:1};
      const before=seen;
      for(const t of [0,.12,.34,.57,.83,.91,1]) {
        drawStageCast(canvas,data,t,w,h);
        assert.equal(stack,0);
      }
      assert.ok(seen>before);
    }
  }
});
