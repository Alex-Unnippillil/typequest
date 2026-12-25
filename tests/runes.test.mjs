import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, splitPassage, reward } from '../engine.js';
import { loadProfile, record } from '../profile.js';
import { quotes } from '../quotes.js';
import { RuneChain, runeTargets } from '../runes.js';

function play(index, text, errors = [], coop = false) {
  const run = new Run(text);
  const chain = new RuneChain(index,text,coop);
  let count = 0;
  for (let i=0; i<text.length; i++) {
    if (errors.includes(i)) {
      run.press('#',i*100);
      assert.equal(chain.update(run),undefined);
    }
    run.press(text[i],i*100);
    if (chain.update(run)) count++;
    assert.equal(chain.update(run),undefined);
    assert.equal(chain.overdrive,count===chain.targets.length);
    assert.equal(chain.earned,count);
  }
  return chain;
}

test('three separate rune words leave a playable Overdrive window on all 64 stages',()=>{
  assert.equal(quotes.length,64);
  for (const [i,{text}] of quotes.entries()) {
    const {targets,bonus} = play(i,text);
    assert.equal(bonus,15);
    assert.equal(targets.length,3);
    assert.ok(text.length-targets[2].end>=8);
    for (const [j,{start,end,word}] of targets.entries()) {
      assert.ok(start > (targets[j-1]?.end ?? -1));
      assert.equal(word,text.slice(start,end));
      assert.match(word,/^[a-z]+(?:[-'][a-z]+)*$/i);
      assert.equal(play(i,text,[start,end-1]).earned,2);
    }
  }
});

test('multiple identical words are independent, with punctuation outside the targets',()=>{
  const {text} = quotes[25];
  const targets = runeTargets(25,text);
  assert.deepEqual(targets.map(t=>t.word),['people','people','people']);
  assert.equal(play(25,text,targets.map(t=>t.end)).earned,3);
  assert.equal(play(25,text,[targets[1].start]).overdrive,false);
  assert.equal(play(25,text,targets.map(t=>t.start)).bonus,0);
});

test('every co-op seat can charge an independent Overdrive',()=>{
  for (const [i,{text}] of quotes.entries()) {
    for (const n of [2,3,4]) for (let j=0;j<n;j++) {
      const local = splitPassage(text,'coop',j,n);
      const chain = play(i,local,[],true);
      assert.equal(chain.targets.length,1);
      assert.equal(chain.bonus,5);
    }
  }
});

test('bonus XP banks only on completion, best rune count survives replay and co-op',()=>{
  const p = loadProfile();
  const score = { correct:69, accuracy:100, longest:69, wpm:90 };
  const base = reward(score);
  assert.equal(record(p,score,0,64,'solo',false,null,3).xp,base+15);
  assert.equal(record(p,score,0,64,'solo',false,null,2).xp,base+10);
  assert.equal(p.best[0].runes,3);
  record(p,score,1,64,'coop',false,null,1);
  assert.equal(p.best[1],undefined);
  assert.equal(p.xp,3*base+30);
});

test('undoing the activation key disarms Overdrive and correctly re-awards each rune once',()=>{
  for(const [index,{text}] of quotes.entries()) {
    const run=new Run(text);
    const chain=new RuneChain(index,text);
    for(const {end} of chain.targets) {
      while (run.correct<end) {
        run.press(text[run.correct],run.correct);
        chain.update(run);
      }
      const bonus=chain.bonus;
      run.backspace();
      chain.rewind(run.correct);
      assert.equal(chain.bonus,bonus-5);
      assert.equal(chain.overdrive,false);
      run.press(text[run.correct],end);
      assert.equal(chain.update(run),true);
      assert.equal(chain.bonus,bonus);
    }
    assert.equal(chain.overdrive,true);
    run.backspace();
    chain.rewind(run.correct);
    run.press('#',text.length);
    run.backspace();
    run.press(text[run.correct],text.length+1);
    assert.equal(chain.update(run),false);
    assert.equal(chain.overdrive,false);
    assert.equal(chain.bonus,10);
    chain.rewind(0);
    assert.equal(chain.bonus,0);
    assert.equal(chain.next,0);
  }
});
