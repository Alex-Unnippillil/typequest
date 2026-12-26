import { samplePose } from './poses.js';
import { strikeMs, furyMs, impactAt, furyLimit } from './boss-combat.js';

const clamp = x => Math.min(1,Math.max(0,x));
const smooth = t => clamp(t)**2*(3-2*clamp(t));
const resting = () => ({pose:'idle', start:0, duration:0});
export const comboDuration=880;
const linkClock={duration:1120};

// [beat %, drawing, horizontal step, lift] with distances in hundredths
// of standing height. Hold the drawing between beats while the pivot
// travels. Each response is cut to the actual poses on its own art sheet.
const rest = [100];
const impact = 100*impactAt;
const footwork = {
  vanguard: {
    // Phoenix Requiem. One high crosscut, then a second descending stroke.
    combo:[[0,8],[8,9,-5],[16,1,-6],[24,2,3],[31,3,12,4],[39,4,11,11],[46,5,9,18],[56,6,17,9],[65,7,19],[78,8,13],[89,0,5],[96,11]],
    // Brace low, lift the sword into the other hero's path and cut through.
    link: [[0,8],[12,9,-4],[24,1,-6],[40,2,1],[50,3,7,3],[63,10,9],[74,0,7],[85,8,3],[96,11]],
    // Set the back foot, drive through the cut and skid on the landing.
    launch: [[0,0],[12,1,-5],[22,2,6],[30,3,16],[51,10,18],[71,8,7],[90,11]],
    vault: [[0,0],[13,1,-4],[22,4,-2,10],[34,5,3,16],[47,6,13,8],[57,7,18],[77,8,12],[86,9,4],[95,11]],
    finale: [[0,0],[9,1,-5],[16,2,2,4],[22,3,6,11],[29,4,5,16],[42,5,8,18],[51,6,17,8],[58,7,19],[81,8,10],[94,11]],
    // A cut from the floor into high guard, then a low diving thrust.
    rise: [[0,0],[18,1,-3],[34,2,8],[54,3,13],[76,10,5],[95,11]],
    drive: [[0,9],[16,5,-3,4],[31,6,9,6],[53,7,16],[79,0,9],[95,8]],
    // Catch the strike on the flat, brace on one knee, then skid on steel.
    guard: [[0,11],[9,10,1],[41,10,-2],[impact-9,10,2],[impact,10,-4],[83,8,-5],[95,11]],
    brace: [[0,10],[13,8,-4],[36,8,-2],[impact-9,10,1],[impact,0,-8],[81,0,-9],[90,8,-4],[97,11]],
    break: [[0,10],[8,8,-4],[31,0,-3],[53,9,-2],[impact-8,10,3],[impact,8,-10,2],[78,7,-14],[86,0,-12],[93,8,-5],[98,11]],
    return: [[0,8],[12,9,-3],[26,2,6],[40,3,15],[60,10,17],[81,8,6],[95,11]],
    draw: [[0,0],[18,1,-4],[36,10,9],[54,2,13],[72,3,9],[91,11]]
  },
  arcanist: {
    // Astral Collapse. Raise and compress a field between the palm and staff.
    combo:[[0,0],[8,1,-3],[15,2,-4,6],[22,3,-1,15],[31,6,7,18],[43,4,4,15],[56,2,1,11],[65,7,12],[77,8,8],[88,9,2],[95,11]],
    // Feed the joint spell with a levitating two-handed staff sweep.
    link: [[0,9],[11,10,-3,3],[22,2,-4,7],[36,3,-2,11],[51,4,2,13],[65,6,5,9],[77,7,6,4],[90,9,1],[98,11]],
    // Hold the staff aloft, float through the apex and lower it slowly.
    launch: [[0,0],[11,1,-3,2],[23,2,-2,7],[38,3,3,13],[60,10,8,12],[72,9,9,8],[94,11]],
    vault: [[0,0],[9,1,-2],[19,4,0,10],[36,5,2,18],[45,6,9,17],[61,7,12,10],[75,8,8],[83,9,5,2],[94,11]],
    finale: [[0,0],[8,2,-3,5],[15,3,-1,12],[23,4,2,18],[39,5,3,18],[48,6,12,15],[66,7,13,3],[74,8,10],[86,10,4,3],[96,11]],
    // Raise the staff in an arc, then cast with a two-handed sweep.
    rise: [[0,0],[16,1,-1],[32,2,1,6],[51,3,3,11],[72,4,1,7],[93,11]],
    drive: [[0,10],[16,5,-3,6],[30,6,4,8],[54,7,11,3],[73,8,6],[94,9]],
    // Palm ward, staff ward and a suspended retreat. Reverse by lifting
    // the crystal overhead and driving it forward on the descent.
    guard: [[0,2],[12,10,-2,3],[41,10,-3,6],[impact-8,2,1,4],[impact,10,-5,7],[84,2,-4,5],[96,11]],
    brace: [[0,10],[17,9,-5,6],[40,10,-3,8],[impact-8,10,1,6],[impact,9,-9,10],[87,2,-5,5],[96,11]],
    break: [[0,10],[12,4,-4,8],[29,3,-3,12],[50,2,-2,9],[impact-6,10,2,6],[impact,4,-10,15],[77,4,-13,17],[85,9,-10,12],[92,8,-4],[98,11]],
    return: [[0,10],[16,4,-3,7],[31,3,1,13],[48,6,10,10],[70,7,12],[84,8,6],[97,11]],
    draw: [[0,1],[17,9,-2,3],[39,3,2,10],[61,2,7,8],[80,10,4,3],[96,11]]
  },
  ranger: {
    // Jade Tempest. Draw low, leap, loose and catch the recoil with a roll.
    combo:[[0,8],[8,0,-4],[15,1,-3],[22,2,1],[30,4,5,6],[37,6,-4,14],[47,5,-9,15],[56,6,-13,9],[65,7,-15],[78,8,-10],[89,9,-5],[96,11]],
    // Drop to one knee, aim up at the guest and kick back on release.
    link: [[0,9],[11,8,-3],[20,0,-4],[35,1,-2],[46,2,1],[57,3,2,2],[68,10,-7],[83,9,-5],[96,11]],
    // Loose on the rise, nock in mid-air and brake in a three-point crouch.
    launch: [[0,0],[11,1,-2],[19,2,4],[27,3,6],[41,10,-4],[53,2,1],[68,9,-7],[91,11]],
    vault: [[0,0],[8,1,-2],[16,4,4,9],[27,5,5,15],[40,6,-4,12],[56,7,-12],[69,8,-10],[83,9,-4],[94,11]],
    finale: [[0,0],[7,1,-2],[14,2,3],[21,3,6,5],[30,4,4,15],[40,5,-2,18],[49,6,-11,12],[63,7,-15],[76,8,-11],[86,10,-3],[97,11]],
    // Elevate from a kneeling draw, then loose again while backstepping.
    rise: [[0,0],[14,1,-2],[31,2,1],[48,3,6],[78,10,-2],[96,11]],
    drive: [[0,9],[16,4,3,6],[33,5,0,10],[51,6,-6,7],[73,7,-11],[94,8]],
    // Slip below the attack, bound clear on a heavy blow, and nock
    // during the landing to loose a low arrow out of the crouch.
    guard: [[0,9],[14,8,-3],[40,8,-4],[impact-10,9,-3],[impact,7,-10],[83,8,-7],[93,9,-1],[98,11]],
    brace: [[0,10],[16,9,-4],[41,8,-6],[impact-10,9,-5,2],[impact,8,-13],[83,7,-10],[94,10,-3],[99,11]],
    break: [[0,9],[11,8,-5],[31,9,-2],[49,10,-1],[impact-10,8,-3],[impact,6,-14,14],[81,7,-17],[88,8,-13],[95,9,-5],[99,11]],
    return: [[0,7],[12,0,-4],[28,1,-1],[44,2,9],[56,9,5],[79,10,1],[95,11]],
    draw: [[0,0],[16,1,-3],[38,2,2],[54,3,5],[66,9,-4],[90,11]]
  }
};

// Main actor choreography paired with the guest in assist-action.js.
// Release at 40%, settle through contact at 72%. Different launch arcs
// and recovery poses matter even with every particle disabled.
const pairTracks={
  vanguard:{
    arcanist:[[0,8],[10,9,-4],[21,1,-6],[31,2,3],[39,3,12,2],[53,10,14],[68,0,8],[81,8,4],[94,11]],
    ranger:[[0,0],[10,1,-5],[20,4,-3,4],[26,5,1,8],[33,6,10,4],[39,7,16],[55,0,15],[67,8,11],[78,9,6],[89,10,4],[97,11]],
  },
  arcanist:{
    vanguard:[[0,9],[9,10,-2,3],[18,2,-4,6],[28,3,-1,12],[39,6,6,14],[51,7,9,4],[64,8,7],[74,10,3,2],[88,2,1,3],[97,11]],
    ranger:[[0,0],[10,1,-4],[21,2,-3,8],[31,3,0,14],[42,4,2,17],[54,6,6,13],[68,9,4,7],[81,10,2,3],[92,11]],
  },
  ranger:{
    vanguard:[[0,8],[10,0,-5],[20,1,-3],[30,2,2],[39,4,6,8],[49,6,-4,10],[62,7,-11],[74,8,-9],[83,9,-4],[96,11]],
    arcanist:[[0,9],[9,10,-3],[18,0,-4],[24,1,-2],[31,2,3],[39,3,5],[48,10,-8],[58,9,-6],[72,8,-3],[86,0,-2],[96,11]],
  },
};

// Zero velocity at a reversal, continuous velocity through intermediate
// drawings. The harmonic mean keeps every segment between its two keys.
function slope(a,b,d) {
  return ((b[d] ?? 0)-(a[d] ?? 0))/(b[0]-a[0]);
}
function tangent(prev,next) {
  return prev*next>0 ? 2*prev*next/(prev+next) : 0;
}
function track(steps,i,u,d) {
  const a=steps[i], b=steps[i+1] ?? rest;
  const speed=slope(a,b,d);
  const enter=i ? tangent(slope(steps[i-1],a,d),speed) : 0;
  const exit=steps[i+1] ? tangent(speed,slope(b,steps[i+2] ?? rest,d)) : 0;
  const v=1-u;
  return .01*((a[d] ?? 0)+(b[0]-a[0])*(speed*u*u*(3-2*u)+u*v*(enter*v-exit*u)));
}

function gesture(id,move,body,t,steps=move.track ?? footwork[id][move.style]) {
  let i=0;
  // Avoid slipping one cel when subtracting fractional rAF timestamps.
  while (i+1<steps.length && steps[i+1][0]<=100*t+1e-7) i++;
  const [beat,cel]=steps[i];
  const [end]=steps[i+1] ?? rest;
  const u=clamp((100*t-beat)/(end-beat));
  body.dx=track(steps,i,u,2);
  body.lift=track(steps,i,u,3);
  body.celAge=Math.max(0,t-beat*.01)*(move.duration ?? 0);
  return cel;
}

// A duel hit borrows guard cels only on an idle frame. It never calls
// combat.hit(), so it cannot consume a cast, parry, or the next keystroke.
export function guardPose(id,state,contact) {
  if (state.pose!=='idle' || state.arrival!=null) return;
  const {shot,heavy,wind,t}=contact;
  state.style=heavy ? 'break' : shot.power || shot.hot ? 'brace' : 'guard';
  state.t=wind*impactAt+t*(1-impactAt);
  state.action='guard';
  state.cel=gesture(id,state,state.body,state.t);
}

// Sample on the existing battle clock. There is only one active gesture.
// Contacts have short, independent lifetimes so fast hands can light the
// weapon repeatedly even while the body is still committed to a jump.
export function combatMotion() {
  let casts = 0;
  let move = resting(), last = -Infinity, reverse = false, cursor = 0;
  const contacts = Array.from({length:4},()=>({start:-Infinity}));

  function reset() {
    move = resting();
    casts = 0;
    last = -Infinity;
    reverse = false;
    for (const contact of contacts) contact.start = -Infinity;
  }

  function sample(id,now,assist,exposure=0) {
    const age = Math.max(0,now-move.start);
    const done = age>=move.duration;
    const win = done && move.final && age<move.duration+1100;
    const loss = done && move.defeat && age<move.duration+1100;
    const pose = done ? (win ? 'victory' : loss ? 'defeat' : 'idle') : move.pose;
    const t = done ? now%3200/3200 : age/move.duration;
    const stride = now/(id==='arcanist' ? 3020 : id==='vanguard' ? 2640 : 2320);
    // The stage owns the visible link clock. A queued second assist or
    // a paused cut-in must not advance the lead independently of its ally.
    if (assist?.link.lead.id===id && (done || (move.action!=='combo' && move.pose!=='hurt'))) {
      const p=clamp(assist.t-exposure/linkClock.duration);
      const body=samplePose(id,'special',p,stride);
      const track=pairTracks[id][assist.link.ally.id];
      const cel=gesture(id,linkClock,body,p,track);
      if (move.link===assist.link && p<.065) {
        const carry=1-smooth(p/.065);
        body.dx+=(move.x-body.dx)*carry;
        body.lift+=(move.y-body.lift)*carry;
      }
      return {body,pose:'special',t:p,stride,action:'link',cel,style:'link',assist};
    }
    if (pose==='entrance') {
      const air = clamp(t/.69);
      const stance = air<1 ? 'leap' : t<.95 ? 'land' : 'idle';
      const body = samplePose(id,stance,clamp((t-.69)/.26),stride);
      body.dx -= .5*(1-air)**2;
      body.lift += .68*air*(1-air);
      return {body,pose:stance,t,stride,arrival:air};
    }
    const body = samplePose(id,pose,t,stride,move.reverse);
    if (loss) {
      const fold=smooth((age-move.duration)/180);
      body.dx=-.075*fold;
      return {body,pose,t:fold,stride,action:'defeat',style:'defeat',cel:id==='vanguard' ? 8 : id==='arcanist' ? 0 : 7};
    }
    const action = !done && move.action;
    const cel = action ? gesture(id,move,body,t) : undefined;
    if (!done) {
      // Carry the previous pivot through the opening frames. An interrupt
      // cannot teleport the weight-bearing foot or abruptly ground a jump.
      const carry = 1-smooth(age/Math.min(move.duration*.4,68));
      body.dx += (move.x-body.dx)*carry;
      body.lift += (move.y-body.lift)*carry;
      if (pose==='attack' && !action) {
        const settle = smooth((t-.50)/.25)-smooth((t-.75)/.25);
        body.dx -= settle*(id==='ranger' ? .032 : .014);
      }
    } else if (pose==='idle' && move.duration) {
      body.lift *= smooth((age-move.duration)/180);
    }
    if (action) return {body,pose,t,stride,action,cel,style:move.style,tier:move.tier,empowered:move.empowered};
    return {body,pose,t,stride};
  }

  function begin(now,pose,duration,x=0,y=0,final=false) {
    move = {pose,start:now,duration,x,y,final,reverse};
  }

  function hit(id,now,miss,special,final,rhythm={},event) {
    const gap = now-last;
    const recover = event?.parry || move.pose==='hurt' && gap<Math.max(720,move.duration);
    const heavy = miss && (event?.bossSpecial || event?.missChain===furyLimit);
    const brace = miss && event?.missChain===2;
    const combo=event?.combo;
    const finisher=!!combo?.finisher;
    if (event && !miss && (final || event.phaseUp || finisher || event.link)) special = true;
    const energy = clamp(rhythm.energy ?? 0);
    const flow = clamp(rhythm.flow ?? 0);
    const interval = Math.max(70,Math.min(800,rhythm.interval ?? gap));
    reverse = !miss && !special && gap<275 && !reverse;
    last = now;
    const contact = contacts[cursor];
    cursor = (cursor+1)%contacts.length;
    // Distinct weapon contacts still fire during an earlier special.
    const technique=event?.technique;
    const variant = technique?.variant ?? Math.max(0,(event?.streak ?? 1)-1)%3;
    Object.assign(contact,{start:now,technique,recall:false,miss,special,reverse,energy,flow,variant,hot:!!event?.overdrive,
      duration:miss ? 210 : special ? 335 : 169+flow*24});
    // Protect the finisher through contact. Other casts can still be
    // broken by a miss. Weapon contacts above never wait on the body.
    if (!finisher && move.action==='combo' && now-move.start<move.duration*.89) {
      move.final ||= final;
      return;
    }
    if (!miss && !finisher && !event?.link && !combo?.empowered &&
        move.pose==='special' && now-move.start<move.duration*.8) {
      move.final ||= final;
      return;
    }
    if (!special && !final && !miss && !recover && (!technique || !move.track) && (move.action==='draw' || move.action==='return') &&
      now-move.start < move.duration*.72) return;
    if (!heavy && !brace && !event?.parry && !special && !final &&
      move.pose===(miss ? 'hurt' : 'attack') && now-move.start<65) return;
    const {body} = sample(id,now);
    let action;
    if (event) {
      if (miss) action='guard';
      else if (finisher) action='combo';
      else if (event.link) action='link';
      else if (special) {
        casts++;
        action = final || event.stageArt ? 'finale' :
          combo?.empowered || event.overdrive || casts%2===0 ? 'vault' : 'launch';
      } else if (recover) action='return';
      else if (technique) action=technique.style;
      else if (event.space || event.overdrive && event.streak%4===0) action='draw';
      else if (variant) action=variant===1 ? 'rise' : 'drive';
    }
    const duration = action==='combo' ? comboDuration : action==='link' ? 780 : action==='finale' ? 566 : action==='vault' ? 504-energy*34 :
      heavy ? (event.take?.span ?? furyMs) : miss ? strikeMs : special ? 457-energy*56 :
      action==='draw' || action==='return' ? 258-energy*24 :
      142+Math.min(91,(interval-70)*.56);
    const keyed=technique && !miss && !special && !recover && !event.link;
    const tempo=keyed ? technique.tempo*(1-.008*(combo?.tier ?? 0)) : 1;
    begin(now,miss ? 'hurt' : special ? 'special' : 'attack',
      duration*tempo,body.dx,body.lift,final);
    move.tier=combo?.tier ?? 0;
    move.empowered=!!combo?.empowered;
    move.defeat=miss && !!event?.defeat;
    if (action==='link' && event.link.ally) {
      move.track=pairTracks[id][event.link.ally.id];
      move.link=event.link;
    } else if (keyed) move.track=technique.track;
    move.action=action;
    move.style=heavy ? 'break' : brace ? 'brace' : action;
  }

  // Undo withdraws the trail and any cancelled featured sequence.
  // It never queues a strike or extends the timing of a regular attack.
  function recall(now) {
    if (move.link || move.action==='combo') move=resting();
    Object.assign(contacts[cursor],{start:now,recall:true,technique:null,miss:false,special:false,
      reverse:true,energy:0,flow:0,variant:2,hot:false,duration:190});
    cursor=(cursor+1)%contacts.length;
  }

  return {reset,hit,sample,contacts,recall, entrance(now) {
    reset();
    begin(now,'entrance',535);
  }};
}

// rAF timestamps can be older than a key pressed in the same refresh.
// Stage time is monotonic and does not depend on how often we can paint.
export function battleClock(epoch) {
  let time=0;
  return now=>time=Math.max(time,(now-epoch)*.001);
}

// Promote an expired shot to a burst on the same paint, preserving any
// elapsed time beyond contact. A long suspension cannot replay stale hits.
export function contactAt(shot,now,lifetime) {
  const start=shot.start+shot.duration;
  if (now<start || now>=start+lifetime) return null;
  return {start,age:(now-start)/lifetime};
}
