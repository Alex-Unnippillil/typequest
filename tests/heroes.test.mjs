import test from 'node:test';
import assert from 'node:assert/strict';
import { chargeFor, heroes, heroFor, heroPlacement } from '../heroes.js';
import { quotes } from '../quotes.js';
import { Run } from '../engine.js';

function play(id, text, input) {
  const run = new Run(text);
  const casts = [];
  let state;
  for (let i=0;i<input.length;i++) {
    const result = run.press(input[i],i*100);
    state = chargeFor(id,run,result);
    if (state.special) casts.push(run.correct);
  }
  return {...state,casts};
}

test('class meters answer different typing patterns without changing accuracy',()=>{
  const text = 'a b c d e f g h i j k l m n o p';
  const input = 'a b c d e f g h i j k l';
  assert.deepEqual(play('vanguard',text,input).casts,[10,20]);
  assert.deepEqual(play('arcanist',text,input).casts,[12]);
  assert.deepEqual(play('ranger',text,input).casts,[6,12,18]);
  const mistake = input.slice(0,9)+'#'+input.slice(9);
  assert.deepEqual(play('vanguard',text,mistake).casts,[19]);
  assert.deepEqual(play('arcanist',text,mistake).casts,[12]);
  assert.deepEqual(play('ranger',text,mistake).casts,[6,16,22]);
});

test('a miss cannot retrigger an already earned cast or clean a repaired word',()=>{
  const text = 'one two three four five six seven eight';
  assert.deepEqual(play('arcanist',text,'one two thre###').casts,[12]);
  assert.deepEqual(play('ranger',text,'one two t#hree four five six ').casts,[28]);
  assert.equal(play('ranger',text,'one two t#').count,0);
  assert.equal(play('vanguard',text,'one two t#').count,0);
  assert.equal(play('arcanist',text,'one two t#').count,9);
});

test('all 192 hero and boss pairings support multiple casts and a finishing move',()=>{
  assert.equal(heroFor('unknown'), heroes[0]);
  for (const hero of heroes) for (const {text} of quotes) {
    const {casts} = play(hero.id,text,text);
    assert.equal(casts.at(-1),text.length);
    assert.ok(casts.length >= 3);
    assert.equal(casts.length,new Set(casts).size);
  }
});

test('projectiles start inside the arena for each hero across aspect ratios',()=>{
  for (const {id} of heroes) for (const [w,h] of [[320,220],[390,220],[768,291],[1366,396],[3840,790]]) {
    const {originX,originY,x,y,height} = heroPlacement(w,h,id);
    assert.ok(originX > x && originX < .42*w);
    assert.ok(originY > 0 && originY < .7*h);
    assert.ok(y-height > 0);
  }
});
