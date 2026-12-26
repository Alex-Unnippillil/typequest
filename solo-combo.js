import { streakTier, tiers } from './score.js';
import { finisherNames } from './finisher-art.js';
export { finisherNames };

const windowMs=5000;
const primeAt=35, armAt=50;

// Use the exact fraction for eligibility, irrespective of the rounded HUD.
function eligible(run) {
  return run.streak>=armAt && run.correct*100 >= 98*(run.correct+run.errors);
}

// One local passage. The typing transaction owns every transition, even
// with animation disabled. Neither progression nor the duel uses this data.
export class SoloCombo {
  primed=false;
  armed=false;
  spent=false;
  furthest=0;
  #steps=[];
  #paused=0;

  resume(ms) {
    this.#paused+=ms;
  }

  rewind(run) {
    // Timestamps stay on the original clock. Removing a key also removes
    // its contribution to pace, without refunding time spent correcting it.
    this.#steps.length=run.correct;
    this.primed=run.streak>=primeAt && this.#steps.at(-1).primed;
    this.armed=!this.spent && eligible(run);
  }

  hit(run,{now,result,special,hero}) {
    const miss=result==='miss';
    if (!result || run.correct!==this.#steps.length+(miss ? 0 : 1)) return;
    const tier=streakTier(run.streak);
    const promoted=run.correct>this.furthest && run.streak===tiers[tier][0];
    this.furthest=Math.max(this.furthest,run.correct);
    // A charge and a captured rune on the same key are a single special.
    // A special on key 35 itself cannot spend the *next* special.
    const empowered=!!special && !miss && this.primed;
    if (miss || empowered) this.primed=false;
    if (!miss && run.streak===primeAt) this.primed=true;
    this.armed=!this.spent && eligible(run);
    let finisher=false;
    if (this.armed && (result==='space' || run.end!==null)) {
      finisher=finisherNames[hero];
      this.armed=false;
      this.spent=true;
    }

    // Keep one checkpoint per accepted passage position. Store the window
    // cursor too, so both forward scanning and Backspace stay inexpensive.
    const at=now-this.#paused;
    let first=this.#steps.at(-1)?.first ?? 0;
    while (first<this.#steps.length && at-this.#steps[first].at>windowMs) first++;
    if (!miss) this.#steps.push({at,first,primed:this.primed});
    // N accepted stamps give N-1 intervals. Ease in over the first half
    // second to avoid spurious peaks from adjacent events in one paint.
    const intervals=run.correct-first-1;
    const rollingWpm=intervals>0 ? Math.round(12000*intervals/Math.max(500,at-this.#steps[first].at)) : 0;
    const accuracy=run.correct/(run.correct+run.errors);
    // Borrow the duel's precision curve. Speed contributes at most 25%.
    const quality=.75*accuracy**6+.25*Math.min(1,rollingWpm/160);
    return {tier,quality,rollingWpm,empowered,finisher,promoted};
  }
}
