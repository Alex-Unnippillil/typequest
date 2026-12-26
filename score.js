import { chargeKeys, resolvePartner, teamBonus } from './team.js';

// Score the hit that reached a tier at its new rate. The same thresholds
// drive the streak diamonds, the particle pool and the points display.
export const tiers = [
  [0,1], [5,1.5], [10,2], [20,3], [35,4], [50,5],
];
export const points = {key:10, special:100, overdrive:1000, art:500};

export function streakTier(streak) {
  for (let i=tiers.length-1;i>0;i--) if (streak>=tiers[i][0]) return i;
  return 0;
}

// Five equal links, even though each successive goal takes a different
// number of keys. Derive the fill from the current run, including rewinds.
export function streakProgress(streak) {
  const tier=streakTier(streak);
  const next=tiers[tier+1];
  if (!next) return 1;
  const start=tiers[tier][0];
  return (tier+(Math.max(start,streak)-start)/(next[0]-start))/(tiers.length-1);
}

// One ledger per local passage. Input, not rendering or network messages,
// owns awards. A simultaneous rune and charge are one special attack.
export class BattleScore {
  total = 0;
  multiplier = 1;
  peak = 1;
  keys = 0;
  typing = 0;
  casts = 0;
  specials = 0;
  ignition = 0;
  twin = 0;
  art = 0;
  links = [];
  partner = null;

  // A pending call is shared by its three shallow checkpoints. Switching
  // away cancels that specific call, even after switching straight back.
  // This private history is deliberately outside the rewindable ledger.
  #cancelled = new WeakSet();

  equip(hero) {
    if (this.partner && this.partner.lead!==hero) {
      this.#cancelled.add(this.partner);
      this.partner=null;
    }
  }

  rewind(snapshot,run,hero) {
    Object.assign(this,snapshot);
    this.multiplier=tiers[streakTier(run.streak)][1];
    this.equip(hero);
    const pending=this.partner;
    if (pending && (this.#cancelled.has(pending) ||
        run.streak<chargeKeys+run.correct-pending.start)) this.partner=null;
  }

  apply(run,{result,special,overdrive,stageArt}) {
    if (!result) return;
    if (result==='miss') {
      this.partner=null;
      this.multiplier = 1;
      return;
    }
    if (run.correct<=this.keys) return;
    this.keys=run.correct;
    const rate = tiers[streakTier(run.streak)][1];
    const promoted = rate>this.multiplier;
    this.multiplier=rate;
    this.peak=Math.max(rate,this.peak);
    const key = points.key*rate;
    const cast = special ? points.special*rate : 0;
    const ignition = overdrive && !this.ignition ? points.overdrive : 0;
    const art = stageArt && !this.art ? points.art : 0;
    // The activation key earns the ignition bonus. The twin projectile
    // applies to subsequent keystrokes, even after a broken streak.
    const twin = this.ignition ? key : 0;
    this.typing+=key;
    this.twin+=twin;
    if (cast) this.casts++;
    this.specials+=cast;
    this.ignition+=ignition;
    this.art+=art;
    const link=resolvePartner(run,this);
    const gain=key+twin+cast+ignition+art+(link ? teamBonus : 0);
    this.total+=gain;
    return {gain,cast,art,ignition,promoted,link};
  }
}
