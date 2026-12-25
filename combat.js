import { samplePose } from './poses.js';
import { actionFrame } from './flourish.js';
import { strikeMs, furyMs, impactAt, furyLimit } from './boss-combat.js';

const clamp = x => Math.min(1,Math.max(0,x));
const smooth = t => clamp(t)**2*(3-2*clamp(t));
const resting = () => ({pose:'idle', start:0, duration:0});

// [beat %, drawing, horizontal step, lift] with distances in hundredths
// of standing height. Hold the drawing between beats while the pivot
// travels. Each response is cut to the actual poses on its own art sheet.
const rest = [100];
const impact = 100*impactAt;
const footwork = {
  vanguard: {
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

function gesture(id,move,body,t) {
  const steps=footwork[id][move.style];
  if (steps) {
    let i=0;
    // Avoid slipping one cel when subtracting fractional rAF timestamps.
    while (i+1<steps.length && steps[i+1][0]<=100*t+1e-7) i++;
    const [beat,cel,x=0,y=0]=steps[i];
    const [end,,tx=0,ty=0]=steps[i+1] ?? rest;
    const u=smooth((100*t-beat)/(end-beat));
    body.dx=(x+(tx-x)*u)*.01;
    body.lift=(y+(ty-y)*u)*.01;
    return cel;
  }

  // Keep the release, airborne drawings and landing in phase. The sword
  // dives late, the mage hangs at the apex and the bow fires in retreat.
  const {action}=move;
  const leap=action!=='launch';
  const u=clamp(action==='finale' ? (t-.235)/.385 : (t-.15)/.49);
  const air=leap ? 4*u*(1-u) : 0;
  const windup=smooth(t/.15)-smooth((t-.15)/.21);
  const recover=smooth((t-.68)/.32);
  if (id==='vanguard') {
    body.dx=.18*(smooth((t-(leap ? .31 : .12))/(leap ? .32 : .24))-recover)-.04*windup;
    body.lift=.157*air;
  } else if (id==='arcanist') {
    const drift=smooth((t-.14)/.4)-recover;
    body.dx=.117*drift-.021*windup;
    body.lift=leap ? .179*air*(2-air) : .107*(smooth((t-.08)/.29)-smooth((t-.55)/.43));
  } else {
    const shoot=smooth((t-.38)/.19)-recover;
    body.dx=.056*(smooth(t/.26)-recover)-.149*shoot;
    body.lift=.154*air;
  }
  return actionFrame(action,t);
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

  function sample(id,now) {
    const age = Math.max(0,now-move.start);
    const done = age>=move.duration;
    const win = done && move.final && age<move.duration+1100;
    const pose = done ? (win ? 'victory' : 'idle') : move.pose;
    const t = done ? now%3200/3200 : age/move.duration;
    const stride = now/1660;
    if (pose==='entrance') {
      const air = clamp(t/.69);
      const stance = air<1 ? 'leap' : t<.95 ? 'land' : 'idle';
      const body = samplePose(id,stance,clamp((t-.69)/.26),stride);
      body.dx -= .5*(1-air)**2;
      body.lift += .68*air*(1-air);
      return {body,pose:stance,t,stride,arrival:air};
    }
    const body = samplePose(id,pose,t,stride,move.reverse);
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
    if (action) return {body,pose,t,stride,action,cel,style:move.style};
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
    if (event && !miss && (final || event.phaseUp)) special = true;
    const energy = clamp(rhythm.energy ?? 0);
    const flow = clamp(rhythm.flow ?? 0);
    const interval = Math.max(70,Math.min(800,rhythm.interval ?? gap));
    reverse = !miss && !special && gap<275 && !reverse;
    last = now;
    const contact = contacts[cursor];
    cursor = (cursor+1)%contacts.length;
    // Distinct weapon contacts still fire while the body holds an earlier
    // special. Take the step from the actual streak, never the render rate.
    const variant = Math.max(0,(event?.streak ?? 1)-1)%3;
    Object.assign(contact,{start:now,miss,special,reverse,energy,flow,variant,hot:!!event?.overdrive,
      duration:miss ? 210 : special ? 335 : 169+flow*24});
    // One airborne motion can release several bolts. A miss is an
    // immediate interrupt and the final keystroke always wins.
    if (!miss && move.pose==='special' && now-move.start<move.duration*.8) {
      move.final ||= final;
      return;
    }
    if (!special && !final && !miss && !recover && (move.action==='draw' || move.action==='return') &&
      now-move.start < move.duration*.72) return;
    if (!heavy && !brace && !event?.parry && !special && !final &&
      move.pose===(miss ? 'hurt' : 'attack') && now-move.start<65) return;
    const {body} = sample(id,now);
    let action;
    if (event) {
      if (miss) action='guard';
      else if (special) {
        casts++;
        action = final || event.stageArt ? 'finale' :
          event.overdrive || casts%2===0 ? 'vault' : 'launch';
      } else if (recover) action='return';
      else if (event.space || event.overdrive && event.streak%4===0) action='draw';
      else if (variant) action=variant===1 ? 'rise' : 'drive';
    }
    const duration = action==='finale' ? 566 : action==='vault' ? 504-energy*34 :
      heavy ? (event.take?.span ?? furyMs) : miss ? strikeMs : special ? 457-energy*56 :
      action==='draw' || action==='return' ? 258-energy*24 :
      142+Math.min(91,(interval-70)*.56);
    begin(now,miss ? 'hurt' : special ? 'special' : 'attack',
      duration,body.dx,body.lift,final);
    move.action=action;
    move.style=heavy ? 'break' : brace ? 'brace' : action;
  }

  return {reset,hit,sample,contacts, entrance(now) {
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
