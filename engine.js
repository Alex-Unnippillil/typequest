// A clock supplied by the caller keeps each run independent of animation frames.
export class Run {
  constructor(text, start = null) {
    this.text = text;
    this.start = start;
    this.end = null;
    this.correct = 0;
    this.errors = 0;
    this.streak = 0;
    this.longest = 0;
    this.misses = new Set();
    this.wrong = false;
    this.erased = 0;
    this.peaks = [];
  }
  press(key, now, exact = false) {
    if (this.end !== null || key.length !== 1 || (this.start !== null && now < this.start)) return;
    this.start ??= now;
    const target = this.text[this.correct];
    if (key !== target && (exact || key.toLowerCase() !== target.toLowerCase())) {
      this.wrong = true;
      this.misses.add(this.correct);
      this.errors++;
      this.streak = 0;
      return 'miss';
    }
    this.wrong = false;
    this.peaks.push(this.longest);
    // Replaying past a recorded mistake cannot turn it into a clean streak.
    if (this.misses.has(this.correct)) this.streak = 0;
    this.correct++;
    this.longest = Math.max(this.longest, ++this.streak);
    if (this.correct === this.text.length) this.end = now;
    return key === ' ' ? 'space' : 'key';
  }
  // Mistakes block the caret. Dismiss that feedback first, without
  // forgiving the accuracy penalty or moving over an accepted character.
  backspace() {
    if (this.end !== null) return;
    if (this.wrong) {
      this.wrong = false;
      return 'clear';
    }
    if (!this.correct) return;
    this.correct--;
    this.erased++;
    this.longest = this.peaks.pop();
    this.streak = Math.max(0,this.streak-1);
    return 'undo';
  }
  metrics(now) {
    const {correct, errors, streak, longest} = this;
    const elapsed = this.start === null ? 0 : Math.max(0, (this.end ?? now) - this.start);
    return {
      correct, errors, streak, longest, elapsed,
      ...(this.erased ? { erased:this.erased } : {}),
      wpm: elapsed >= 500 ? Math.round(correct * 12000 / elapsed) : 0,
      accuracy: errors ? Math.floor(100 * correct / (correct + errors)) : 100,
    };
  }
}

// Split on whitespace, keeping the remaining players at least one word each.
// Boundaries are chosen against the remaining length to avoid accumulated drift.
export function splitPassage(text, mode, index, count) {
  if (mode !== 'coop' || count === 1) return text;
  if (!Number.isInteger(count) || count < 1 || count > 4 ||
      !Number.isInteger(index) || index < 0 || index >= count) {
    throw new RangeError('Invalid seat or party size');
  }
  const words = text.split(' ');
  if (words.length < count) throw new RangeError('Passage needs more words');
  for (let seat = 0; seat < count - 1; seat++) {
    const seats = count - seat;
    const target = (words.join(' ').length + 1) / seats - 1;
    const limit = words.length - (seats - 1);
    let end = 1, length = words[0].length;
    while (end < limit) {
      const next = length + 1 + words[end].length;
      if (Math.abs(next - target) > Math.abs(length - target)) break;
      length = next;
      end++;
    }
    const part = words.splice(0, end).join(' ');
    if (index === seat) return part;
  }
  return words.join(' ');
}

export function passage(text, mode, host) {
  return splitPassage(text, mode, host ? 0 : 1, 2);
}

export function stars(accuracy) {
  return 1 + Number(accuracy >= 95) + Number(accuracy === 100);
}

export function reward(result) {
  return result.correct + (stars(result.accuracy) - 1) * 15 + Math.floor(result.longest / 10) * 5;
}

export function timeString(ms) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
