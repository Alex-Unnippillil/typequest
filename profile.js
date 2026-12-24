import { reward, stars } from './engine.js';

const key = 'typequest-v1';
const fresh = () => ({
  level: 0, unlocked: 0, xp: 0, plays: 0, wins: 0, team: 0,
  best: {}, history: [], sound: true, exact: false, motion: true, pacer: true,
});

export function loadProfile() {
  try {
    return { ...fresh(), ...JSON.parse(localStorage.getItem(key)) };
  } catch {
    return fresh();
  }
}

export function saveProfile(data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function record(data, result, level, total, mode, won) {
  const xp = reward(result);
  const rating = stars(result.accuracy);
  data.xp += xp;
  data.plays++;
  if (mode === 'coop') data.team++;
  if (won && mode === 'versus') data.wins++;
  // Short co-op halves earn XP but never overwrite full-passage records.
  const previous = data.best[level];
  const personalBest = mode !== 'coop' && !!previous && result.wpm > previous.wpm;
  if (mode !== 'coop') {
    data.best[level] = {
      stars: Math.max(rating, previous?.stars ?? 0),
      wpm: Math.max(result.wpm, previous?.wpm ?? 0),
      streak: Math.max(result.longest, previous?.streak ?? 0),
    };
    if (level === data.unlocked) {
      data.unlocked = Math.min(total - 1, level + 1);
    }
    if (mode === 'solo') data.level = Math.min(data.unlocked, level + 1);
  }
  data.history = [{ wpm: result.wpm, accuracy: result.accuracy, level, mode }, ...data.history].slice(0, 20);
  const saved = saveProfile(data);
  return { xp, rating, personalBest, saved };
}
