// The hero rig and the spell track share this contact frame.
export const strikeMs = 610;
export const furyMs = 1240;
export const impactAt = .72;
export const furyLimit = 3;

// Patterns combine intervals in correct keys with motion between launch
// and contact. The clock stays shared even for stalls and false retreats.
const ease = v => v*v*(3-2*v);
const pulse = (v,n) => v-Math.sin(n*v*2*Math.PI)/(n*2*Math.PI);
const patterns = {
  March:     { gaps:[11],       travel:v=>v },
  Staircase: { gaps:[9,10,11],  travel:v=>pulse(v,4) },
  Orbit:     { gaps:[12,9,8,9], travel:v=>ease(v) },
  Tide:      { gaps:[14,9],     travel:v=>pulse(v,2) },
  Lightning: { gaps:[8,14],     travel:v=>1-(1-v)**2 },
  Gravity:   { gaps:[14,12,10], travel:v=>v*v },
  Cascade:   { gaps:[13,10,8],  travel:v=>v*(.48+.52*v) },
  Feint:     { gaps:[9,14,8],   travel:v=>v+.24*Math.sin(2*Math.PI*v) },
  Volley:    { gaps:[9,9,14],   travel:v=>v*(1.6-.6*v) },
  Echo:      { gaps:[9,13],     travel:v=>v+.09*Math.sin(2*Math.PI*v) },
  Pulse:     { gaps:[8,12,8,14],travel:v=>pulse(v,3) },
  Waltz:     { gaps:[14,9,9],   travel:v=>ease(pulse(v,3)) },
};

export function flight(pattern,t) {
  if (t<=.11) return 0;
  if (t>=impactAt) return 1;
  return patterns[pattern].travel((t-.11)/(impactAt-.11));
}

// Only local, accepted key events advance the duel. No wall-clock hazards:
// a player can pause to read or correct the passage without taking damage.
export class BossCombo {
  constructor(pattern) {
    this.charge = 0;
    this.missed = false;
    this.side = 1;
    this.gaps = patterns[pattern].gaps;
    this.beat = 0;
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
      const gap = this.gaps[this.beat++ % this.gaps.length];
      this.nextAttack = correct + Math.max(5,gap - 2 * phase);
      this.side *= -1;
    }
    return { missChain, bossSpecial, attack, parry: !miss && (attack || recovery), side:this.side };
  }
}
