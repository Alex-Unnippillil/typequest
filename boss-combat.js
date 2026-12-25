// The hero rig and the spell track share this contact frame.
export const strikeMs = 610;
export const furyMs = 1240;
export const impactAt = .72;
export const furyLimit = 3;

// Only local, accepted key events advance the duel. No wall-clock hazards:
// a player can pause to read or correct the passage without taking damage.
export class BossCombo {
  constructor(level) {
    this.charge = 0;
    this.missed = false;
    this.side = 1;
    this.interval = 11 + level % 4;
    this.nextAttack = 4;
  }

  press(miss, correct, phase, phaseUp = false, defeated = false) {
    const recovery = !miss && this.missed;
    this.missed = miss;
    const missChain = miss ? this.charge + 1 : 0;
    const bossSpecial = missChain === furyLimit;
    this.charge = bossSpecial ? 0 : missChain;
    const attack = !defeated && (miss || phaseUp || correct >= this.nextAttack);
    if (attack) {
      this.nextAttack = correct + this.interval - 2 * phase;
      this.side *= -1;
    }
    return { missChain, bossSpecial, attack, parry: !miss && (attack || recovery), side:this.side };
  }
}
