import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, splitPassage, stars, reward, passage, timeString } from '../engine.js';
import { quotes } from '../quotes.js';

test('a mistake costs accuracy and the streak, but never advances or erases the quote', () => {
  const run = new Run('A b.');
  assert.equal(run.press('a', 1000), 'key');
  assert.equal(run.press('c', 1200), 'miss');
  assert.equal(run.correct, 1);
  assert.equal(run.streak, 0);
  assert.equal(run.press(' ', 1500), 'space');
  run.press('b', 1700);
  run.press('.', 2000);
  assert.equal(run.press('.', 2500), undefined);
  assert.deepEqual(run.metrics(10000), {
    correct: 4, errors: 1, streak: 3, longest: 3, elapsed: 1000, wpm: 48, accuracy: 80,
  });
  assert.deepEqual([...run.misses], [1]);
});

test('a scheduled match rejects early input and supports strict capitals', () => {
  const run = new Run('A', 3000);
  assert.equal(run.press('A', 2999), undefined);
  assert.equal(run.press('a', 3000, true), 'miss');
  assert.equal(run.press('A', 4010, true), 'key');
  assert.equal(run.metrics(9000).elapsed, 1010);
  assert.equal(timeString(65200), '1:05');
});

test('each quote has a playable keyboard mapping, reference and two complementary co-op halves', () => {
  assert.equal(new Set(quotes.map(q => q.text)).size, quotes.length);
  for (const q of quotes) {
    assert.match(q.text, /^[ -~]+$/);
    assert.ok(q.author && q.year && q.fact && q.source && q.url.startsWith('https://'));
    assert.equal([true,false].map(host => passage(q.text, 'coop', host)).join(' '), q.text);
    const run = new Run(q.text);
    [...q.text].forEach((c,i) => run.press(c, 100 * i, true));
    const result = run.metrics(99999);
    assert.ok(run.end);
    assert.equal(result.accuracy, 100);
    assert.equal(stars(result.accuracy), 3);
    assert.ok(reward(result) > q.text.length);
  }
});

test('all lobby sizes reconstruct every quote in the original order', () => {
  for (const {text} of quotes) {
    for (let size = 1; size <= 4; size++) {
      const parts = Array.from({ length: size }, (_, i) => splitPassage(text, 'coop', i, size));
      assert.ok(parts.every(part => part && part.trim() === part));
      assert.equal(parts.join(' '), text);
      assert.equal(splitPassage(text, 'versus', size - 1, size), text);
    }
  }
});

test('Backspace clears a blocked key first, retains accuracy costs, and never unlocks a finish',()=>{
  const run = new Run('A b.');
  assert.equal(run.backspace(),undefined);
  assert.equal(run.start,null);
  run.press('A',250);
  run.press('x',300);
  assert.equal(run.backspace(),'clear');
  assert.equal(run.wrong,false);
  assert.equal(run.correct,1);
  assert.equal(run.streak,0);
  assert.equal(run.backspace(),'undo');
  assert.equal(run.correct,0);
  assert.equal(run.longest,0);
  assert.equal(run.backspace(),undefined);
  for(const [i,key] of [...run.text].entries()) run.press(key,400+i*100);
  assert.equal(run.backspace(),undefined);
  assert.deepEqual(run.metrics(1000),{
    correct:4,errors:1,streak:3,longest:3,erased:1,elapsed:450,wpm:0,accuracy:80,
  });
  assert.deepEqual([...run.misses],[1]);
});

test('multiple deletions restore the earlier longest streak and keep the running clock',()=>{
  const run = new Run('abcdefghij');
  for(const [i,key] of [...'abc#defgh'].entries()) run.press(key,i*100);
  assert.equal(run.longest,5);
  for(let i=0;i<3;i++) assert.equal(run.backspace(),'undo');
  assert.deepEqual(run.metrics(1200),{correct:5,errors:1,streak:2,longest:3,erased:3,
    elapsed:1200,wpm:50,accuracy:83});
});
