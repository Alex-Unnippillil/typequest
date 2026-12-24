// The beat follows this player's recent cadence, independently of the
// speed and accuracy used for scoring. No key identities or timing log.
export const flowAt = 8;
const clamp = value => Math.min(1,Math.max(0,value));

export class Rhythm {
  constructor() {
    this.best = 0;
    this.reset();
  }

  reset() {
    this.last = null;
    this.interval = 220;
    this.energy = 0;
    this.flow = 0;
    this.beat = 0;
  }

  // Exclude solo menu time just as the typing clock does.
  resume(pauseLength) {
    if (this.last!==null) this.last += pauseLength;
  }

  expire(now) {
    if (this.last===null || now-this.last<=Math.max(1150,this.interval*2.8)) return false;
    this.reset();
    return true;
  }

  hit(now,miss = false) {
    this.expire(now);
    if (miss) {
      this.beat = 0;
      this.flow = 0;
      this.energy *= .36;
    } else if (!this.beat) {
      this.beat = 1;
      this.energy = Math.max(.24,this.energy);
    } else {
      const gap = Math.max(70,Math.min(800,now-this.last));
      // Lock on with the second tap. A new tempo can settle within two
      // taps, even after switching between punctuation and a fast word.
      const deviation = this.beat===1 ? 0 : Math.abs(gap-this.interval);
      const tolerance = Math.max(56,this.interval*.46);
      const steady = deviation <= tolerance;
      const weight = this.beat===1 || !steady ? 1 : .22;
      this.interval += weight*(gap-this.interval);
      this.beat = steady ? this.beat+1 : 1;
      this.flow = steady ? clamp(this.flow*.86+.285-.11*deviation/tolerance) : this.flow*.31;
      const pace = clamp((360-this.interval)/264);
      this.energy += .4*(.18 + .47*pace + .35*this.flow - this.energy);
    }
    this.last = now;
    this.best = Math.max(this.best,this.beat);
    return {interval:this.interval,energy:this.energy,flow:this.flow,beat:this.beat};
  }
}
