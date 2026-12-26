import test from 'node:test';
import assert from 'node:assert/strict';
import { battleState, partyBattle } from '../battle.js';
import { Run } from '../engine.js';
import { Match } from '../matches.js';
import { quotes } from '../quotes.js';

// Use the real seat lookup and passage splitting without opening a transport.
function party(level, mode, size) {
  const players = Array.from({ length: size }, (_, id) => ({ id, score: null, left: false }));
  return Object.assign(Object.create(Match.prototype), { level, mode, players, room: { self: 0 } });
}

test('boss phases start on the first key reaching each third', () => {
  for (const length of [1, 2, 3, 6, 10, 17, 64, 127]) {
    for (let correct = 0; correct <= length; correct++) {
      const state = battleState(length, correct);
      assert.equal(state.phase, Number(correct >= Math.ceil(length / 3)) +
        Number(correct >= Math.ceil(2 * length / 3)));
      assert.equal(state.defeated, correct === length);
    }
  }
  assert.equal(battleState(10, -1).hp, 10);
  assert.equal(battleState(10, 12).hp, 0);
  assert.throws(() => battleState(0, 0), RangeError);
});

test('all passages deal one damage per key, including spaces, and mistakes never heal a boss', () => {
  for (const { text } of quotes) {
    const run = new Run(text);
    const state = () => battleState(text.length, run.correct, run.errors, run.streak);
    let now = 0;
    assert.equal(state().hp, text.length);
    for (let i = 0; i < text.length; i++) {
      if (i === text.length - 1) {
        assert.equal(run.press('~', ++now), 'miss');
        assert.deepEqual(state(), {
          max: text.length, hp: 1, phase: 2, defeated: false, errors: 1, streak: 0,
        });
      }
      run.press(text[i], ++now, true);
      assert.equal(state().hp, text.length - i - 1);
      assert.equal(state().defeated, run.end !== null);
    }
    assert.equal(state().streak, 1);
    assert.equal(state().errors, 1);
  }
});

test('co-op shares assigned HP for each level, party size and seat, without double-counting reports', () => {
  for (const [level, { text }] of quotes.entries()) {
    for (let size = 1; size <= 4; size++) {
      const match = party(level, 'coop', size);
      const max = text.length - (size - 1);
      assert.deepEqual(partyBattle(match, { correct: 0 }), battleState(max, 0));
      for (const [i, player] of match.players.entries()) {
        player.score = { correct: match.lengthFor(i), errors: 4, streak: 2 };
      }
      for (let self = 0; self < size; self++) {
        match.room.self = self;
        const mine = { correct: match.text.length - 1, errors: 1, streak: 3 };
        const before = partyBattle(match, mine);
        assert.deepEqual(before, battleState(max, max - 1, 1, 3));
        assert.deepEqual(partyBattle(match, mine), before);
        assert.equal(partyBattle(match, { correct: match.text.length }).defeated, true);
      }
    }
  }
});

test('a co-op boss can fall on a remote hit and retains damage from a finished player who leaves', () => {
  const match = party(0, 'coop', 3);
  const mine = { correct: match.text.length };
  match.players[1].score = { correct: match.lengthFor(1) };
  match.players[1].left = true;
  assert.equal(partyBattle(match, mine).hp, match.lengthFor(2));
  // Even an excessive counter from one seat cannot pay for another's last key.
  match.players[1].score.correct++;
  match.players[2].score = { correct: match.lengthFor(2) - 1 };
  assert.equal(partyBattle(match, mine).hp, 1);
  match.players[2].score.correct++;
  assert.equal(partyBattle(match, mine).defeated, true);
});

test('the practice boss helper only counts local input for non-cooperative passages', () => {
  for (const [level, { text }] of quotes.entries()) {
    for (let size = 1; size <= 4; size++) {
      const match = party(level, 'versus', size);
      for (const p of match.players) p.score = { correct: text.length };
      match.room.self = size - 1;
      assert.deepEqual(partyBattle(match, { correct: 1, errors: 2, streak: 1 }),
        battleState(text.length, 1, 2, 1));
      assert.equal(partyBattle(match, { correct: text.length }).defeated, true);
    }
  }
});
