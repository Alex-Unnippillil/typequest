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
  }
  press(key, now, exact = false) {
    if (this.end !== null || key.length !== 1 || (this.start !== null && now < this.start)) return;
    this.start ??= now;
    const target = this.text[this.correct];
    if (key !== target && (exact || key.toLowerCase() !== target.toLowerCase())) {
      this.misses.add(this.correct);
      this.errors++;
      this.streak = 0;
      return 'miss';
    }
    this.correct++;
    this.longest = Math.max(this.longest, ++this.streak);
    if (this.correct === this.text.length) this.end = now;
    return key === ' ' ? 'space' : 'key';
  }
  metrics(now) {
    const {correct, errors, streak, longest} = this;
    const elapsed = this.start === null ? 0 : Math.max(0, (this.end ?? now) - this.start);
    return {
      correct, errors, streak, longest, elapsed,
      wpm: elapsed >= 500 ? Math.round(correct * 12000 / elapsed) : 0,
      accuracy: errors ? Math.floor(100 * correct / (correct + errors)) : 100,
    };
  }
}

// Each player gets a contiguous, readable excerpt, split near the midpoint.
export function passage(text, mode, host) {
  if (mode !== 'coop') return text;
  const middle = text.length / 2;
  const splits = Array.from(text.matchAll(/ /g), match => match.index);
  const split = splits.reduce((a,b) => Math.abs(b - middle) < Math.abs(a - middle) ? b : a);
  return host ? text.slice(0, split) : text.slice(split + 1);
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
