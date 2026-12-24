// Damage is derived from typing progress so re-rendering or receiving the
// same score twice cannot deal extra damage. A mistake only costs the combo.
export function battleState(length, correct, errors = 0, streak = 0) {
  if (!Number.isInteger(length) || length < 1) throw new RangeError('Invalid passage length');
  const damage = boundedHits(correct, length);
  const hp = length - damage;
  const phase = Math.min(2, Math.floor(damage * 3 / length));
  return { max: length, hp, phase, defeated: hp === 0, streak, errors };
}

function boundedHits(value, length) {
  return Number.isInteger(value) ? Math.max(0, Math.min(value, length)) : 0;
}

export function partyBattle(match, metrics) {
  const { index, mode, players } = match;
  if (mode !== 'coop') {
    return battleState(match.lengthFor(index), metrics.correct, metrics.errors, metrics.streak);
  }

  // Separators between assigned sections are never typed. Count only the
  // keys assigned to each seat, including any completed seat that has left.
  let length = 0, correct = 0;
  for (let i = 0; i < players.length; i++) {
    const size = match.lengthFor(i);
    const score = i === index ? metrics : players[i].score;
    length += size;
    correct += boundedHits(score?.correct, size);
  }
  // The party shares HP. Combo and mistake feedback belong to the local run.
  return battleState(length, correct, metrics.errors, metrics.streak);
}
