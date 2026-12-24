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
