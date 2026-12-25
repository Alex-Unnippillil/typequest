// One technique for each pair, whichever hero leads. Only the accepted
// passage keys count. Choosing an ally never advances the passage clock.
import { heroes } from './heroes.js';

export const attacks = [
  {id:'eclipse',name:'Eclipse Blade',pair:['vanguard','arcanist']},
  {id:'ember',name:'Ember Volley',pair:['vanguard','ranger']},
  {id:'moonbow',name:'Moonbow',pair:['arcanist','ranger']},
];
export const chargeKeys = 5;
export const linkKeys = 3;
export const teamBonus = 250;

export function partners(lead) {
  return heroes.filter(hero=>hero!==lead).map(ally=>({
    lead,ally,attack:attacks.find(a=>a.pair.includes(ally.id) && a.pair.includes(lead.id)),
  }));
}

export function charged(run,score) {
  const prev=score.links.at(-1)?.end ?? 0;
  return !score.partner && score.links.length<2 && run.end===null && !run.wrong &&
    run.text.length-run.correct>=linkKeys && run.correct-prev>=chargeKeys &&
    run.streak>=chargeKeys && !run.misses.has(run.correct-chargeKeys);
}

export function used(score,attack) {
  return score.links.some(link=>link.attack.id===attack.id);
}

export function callPartner(run,score,choice) {
  if (!choice || !charged(run,score) || used(score,choice.attack)) return false;
  score.partner={...choice,start:run.correct,end:run.correct+linkKeys};
  return true;
}

// Checkpoints copy the ledger shallowly. Never mutate a pending link or
// append to the existing array, so Backspace can roll a strike back exactly.
export function resolvePartner(run,score) {
  const call=score.partner;
  if (!call) return;
  if (run.misses.has(run.correct-1) || run.correct>call.end) {
    score.partner=null;
  } else if (run.correct===call.end) {
    score.links=[...score.links,call];
    score.partner=null;
    return call;
  }
}
