import { samplePose } from './poses.js';

const clamp = x => Math.min(1,Math.max(0,x));
const smooth = t => clamp(t)**2*(3-2*clamp(t));
const resting = () => ({pose:'idle', start:0, duration:0});

// Sample on the existing battle clock. There is only one active gesture.
// Contacts have short, independent lifetimes so fast hands can light the
// weapon repeatedly even while the body is still committed to a jump.
export function combatMotion() {
  let move = resting(), last = -Infinity, reverse = false, cursor = 0;
  const contacts = Array.from({length:4},()=>({start:-Infinity}));

  function reset() {
    move = resting();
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
      return {body,pose:stance,t,stride};
    }
    const body = samplePose(id,pose,t,stride,move.reverse);
    if (!done) {
      // Carry the previous pivot through the opening frames. An interrupt
      // cannot teleport the weight-bearing foot or abruptly ground a jump.
      const carry = 1-smooth(age/Math.min(move.duration*.4,68));
      body.dx += (move.x-body.dx)*carry;
      body.lift += (move.y-body.lift)*carry;
      if (pose==='attack') {
        const settle = smooth((t-.50)/.25)-smooth((t-.75)/.25);
        body.dx -= settle*(id==='ranger' ? .032 : .014);
      }
    } else if (pose==='idle' && move.duration) {
      body.lift *= smooth((age-move.duration)/180);
    }
    return {body,pose,t,stride};
  }

  function begin(now,pose,duration,x=0,y=0,final=false) {
    move = {pose,start:now,duration,x,y,final,reverse};
  }

  function hit(id,now,miss,special,final,rhythm={}) {
    const gap = now-last;
    const energy = clamp(rhythm.energy ?? 0);
    const flow = clamp(rhythm.flow ?? 0);
    const interval = Math.max(70,Math.min(800,rhythm.interval ?? gap));
    reverse = !miss && !special && gap<275 && !reverse;
    last = now;
    const contact = contacts[cursor];
    cursor = (cursor+1)%contacts.length;
    Object.assign(contact,{start:now,miss,special,reverse,energy,flow,
      duration:miss ? 210 : special ? 335 : 169+flow*24});
    // One airborne motion can release several bolts. A miss is an
    // immediate interrupt and the final keystroke always wins.
    if (!miss && move.pose==='special' && now-move.start<move.duration*.8) {
      move.final ||= final;
      return;
    }
    if (!special && !final && move.pose===(miss ? 'hurt' : 'attack') && now-move.start<65) return;
    const {body} = sample(id,now);
    const duration = miss ? 183 : special ? 457-energy*56 :
      142+Math.min(91,(interval-70)*.56);
    begin(now,miss ? 'hurt' : special ? 'special' : 'attack',
      duration,body.dx,body.lift,final);
  }

  return {reset,hit,sample,contacts, entrance(now) {
    reset();
    begin(now,'entrance',535);
  }};
}
