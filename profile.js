import { reward, stars } from './engine.js';
import { runeXP } from './runes.js';

const key = 'typequest-v1';
const fresh = () => ({
  level: 0, unlocked: 0, xp: 0, plays: 0, wins: 0, team: 0,
  best: {}, arcade: {}, teams: {}, history: [], sound: true, exact: false, motion: true, pacer: true,
  autoNext: true, cutscenes: true, shake:true, dimFlashes:false, hero: null, particles: true,
  focus: false, contrast: false, frameMeter: false, textSize: 'normal', intensity: 'full', bestFlow: 0,
});

export function loadProfile() {
  try {
    const data = { ...fresh(), ...JSON.parse(localStorage.getItem(key)) };
    if (!['normal','large','xl'].includes(data.textSize)) data.textSize = 'normal';
    if (!['soft','full','lite'].includes(data.intensity)) data.intensity = 'full';
    if (!data.teams || typeof data.teams!=='object' || Array.isArray(data.teams)) data.teams={};
    return data;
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

// One rotation for everyone, independent of timezone. A stride of 17 visits
// every passage in the 64-level catalog before the sequence repeats.
export function dailyQuest(total, time = Date.now()) {
  const day = Math.floor(time / 86400000);
  return { day, level: (day * 17 + 7) % total };
}

export function resumeCampaign(data, total) {
  // A previously completed final level can now lead into new content.
  const previous = data.unlocked;
  if (previous < total - 1 && data.best[previous]) {
    data.unlocked++;
    if (data.level === previous) data.level++;
  }
}

export function record(data, result, level, total, mode, won, dailyDay, earned = 0, battle = null) {
  const bonus = mode === 'daily' && Number.isInteger(dailyDay) &&
    (data.daily?.day ?? -1) < dailyDay ? 100 : 0;
  if (bonus) data.daily = {
    day: dailyDay,
    streak: data.daily?.day === dailyDay - 1 ? data.daily.streak + 1 : 1,
  };
  const xp = reward(result) + bonus + earned * runeXP;
  const rating = stars(result.accuracy);
  data.xp += xp;
  data.plays++;
  if (mode!=='coop' && mode!=='versus') {
    for (const {attack} of battle?.links ?? []) {
      const count=data.teams[attack.id];
      data.teams[attack.id]=(Number.isSafeInteger(count) && count>0 ? count : 0)+1;
    }
  }
  if (mode === 'coop') data.team++;
  if (won && mode === 'versus') data.wins++;
  // Co-op sections earn XP but never overwrite full-passage records.
  const previous = data.best[level];
  const best = data.arcade[level];
  const improved = mode !== 'coop' && !!battle && battle.total > (best?.points || 0);
  const collected = mode !== 'coop' && !!battle?.art && !best?.art;
  const personalBest = mode !== 'coop' && !!previous && result.wpm > previous.wpm;
  if (mode !== 'coop') {
    if (battle) {
      data.arcade[level] = {
        points: Math.max(battle.total, best?.points || 0),
        art: collected || !!best?.art,
      };
    }
    data.best[level] = {
      stars: Math.max(rating, previous?.stars ?? 0),
      runes: Math.max(earned, previous?.runes ?? 0),
      wpm: Math.max(result.wpm, previous?.wpm ?? 0),
      streak: Math.max(result.longest, previous?.streak ?? 0),
    };
    if (level === data.unlocked) {
      data.unlocked = Math.min(total - 1, level + 1);
    }
    if (mode === 'solo') data.level = Math.min(data.unlocked, level + 1);
  }
  data.history = [{ wpm: result.wpm, accuracy: result.accuracy, level, mode, points: battle?.total }, ...data.history].slice(0, 20);
  const saved = saveProfile(data);
  return { xp, bonus, rating, personalBest, saved, improved, collected };
}
