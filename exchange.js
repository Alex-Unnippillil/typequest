import { impactAt } from './boss-combat.js';

export const returnKeys = 3;
export const revealEnd = .38;
const cutsceneCooldownMs = 35_000;

// A fast typist still gets a legible opening. Slower hands have up to
// 2.5 seconds to turn the spell. Only existing passage keys are counted.
export function exchangeSpan(interval) {
  return Math.round(Math.min(3520, Math.max(2280, 1160+interval*4)));
}

// One local clock for all automatic boss banners. Cancelling a spell,
// undoing a key or starting another passage never refunds the cooldown.
export class Exchange {
  active = null;
  nextCutsceneAt = -Infinity;

  reset() {
    if (this.active) this.active.cancelled = true;
    this.active = null;
  }

  key(duel,now,{correct,remaining,phaseUp,interval,party}) {
    // Fury still interrupts a windup and strikes normally during cooldown.
    if (this.active && (duel.bossSpecial || now>=this.active.start+this.active.span)) this.reset();
    const clean = duel.attack && !duel.missChain && (correct===4 || phaseUp);
    if (now>=this.nextCutsceneAt && (duel.bossSpecial || (clean && remaining>=returnKeys))) {
      this.nextCutsceneAt = now + cutsceneCooldownMs;
      const span = exchangeSpan(interval);
      this.active = { start:now, span, party, target:Math.min(returnKeys,remaining),
        keys:0, reversed:false, cancelled:false, fury:duel.bossSpecial };
      duel.take = this.active;
      return;
    }
    const take = this.active;
    if (!take) return;
    // The regular hero attack still fires. Keep its opponent's main pose
    // readable through a high-speed streak or multiple counterattacks.
    duel.inExchange = true;
    if (take.reversed || now>=take.start+take.span*impactAt) return;
    take.keys = duel.missChain ? 0 : take.keys + 1;
    if (take.keys===take.target) {
      take.reversed = true;
      duel.reversal = duel.parry = true;
    }
  }
}

// Let the boss and player sample the original impact beat. The opening
// consumes part of the travel window, never part of the input loop.
export function spellAge(t) {
  if (t>=impactAt) return t;
  return Math.max(0,(t-revealEnd)/(impactAt-revealEnd)*impactAt);
}
