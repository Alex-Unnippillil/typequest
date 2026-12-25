import { drawAssist } from './assist-action.js';
import { drawAssistSpell } from './assist-spell.js';

const duration=1.12;
const contact=.72;

// The input ledger allows two different attacks per run. At speed a second
// can land while the first is behind a rune portrait or a duel cut-in.
// Only the drawing waits. Awards and the three-key check are synchronous.
export function assistStage(container) {
  let current,queued,last,shown,visible;
  function label(link) {
    if (shown===link) return;
    shown=link;
    if (link) {
      container.style.setProperty('--partner',link.ally.color);
      container.dataset.team=link.attack.name;
    } else delete container.dataset.team;
  }
  function reset() {
    current=queued=undefined;
    label();
  }
  function start(link,now) {
    if (current) queued=link;
    else {
      current={link,t:0};
      last=now;
    }
  }
  function advance(now,hidden,cleared) {
    if (!current) return;
    const elapsed=Math.max(0,now-last);
    last=now;
    visible=!hidden || cleared;
    if (!visible) {
      label();
      return;
    }
    const before=current.t;
    current.t+=elapsed/(cleared ? .68 : duration);
    if (current.t>=1) {
      label();
      current=queued && !cleared ? {link:queued,t:0} : undefined;
      queued=undefined;
      return;
    }
    label(cleared ? undefined : current.link);
    if (!cleared && before<contact && current.t>=contact) return current.link;
  }
  function paint(ctx,w,h,full) {
    if (!current || !visible) return;
    const {lead,ally}=current.link;
    drawAssistSpell(ctx,lead,ally,current.t,w,h,full);
    drawAssist(ctx,lead,ally,current.t,w,h,full);
  }
  return {start,advance,paint,reset,get active(){return !!current;}};
}
