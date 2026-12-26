import { createGuardianAtlas, drawGuardianState } from './boss-guardians.js';
import { guardianScores } from './guardian-motion.js';
import { createGuardianFX, fragment } from './guardian-fx.js';
import { challengeRegion } from './boss-cinema.js';
import { impactAt } from './boss-combat.js';
import { revealEnd } from './exchange.js';

const {sin,PI,min,max} = Math;
const smooth=x=>{const t=min(1,max(x,0));return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
export const defeatSpan=.91;

// The animated guardian stands just in front of its author's still image.
// All coordinates are CSS pixels in the panorama, including on high DPI.
export function guardianAnchor(w,h) {
  const narrow=w<=700;
  const size=min(w*(narrow?.22:.204),h*(h<=156?.406:.49));
  return {
    x:.8*w-min(w*(narrow?.18:.159),h*.452),
    y:min(h*(narrow?.49:.459),h*.695-size*.5),
    size,
  };
}

// A reaction is tied to a shot's contact time, not the input timestamp.
// Keep the windup legible through fast volleys. The most recent contact can
// take over once the attack lands. Defeat always wins, even in mid-Fury.
export class GuardianTimeline {
  reset(index) {
    this.score=guardianScores[index];
    this.down=this.damage=-Infinity;
    this.span=.31;
    this.force=0;
    this.hold=0;
    this.state='idle';
    this.t=0;
    this.cutin=0;
  }
  hit(time,heavy=false,word=false,finisher=false) {
    if (time<this.damage || this.down!==-Infinity) return;
    const force=finisher ? 1.24 : heavy ? 1 : word ? .74 : .42;
    // A stray dart must not restart a stagger on its recoil frame.
    // A stronger hit can still promote a lighter one at the same instant.
    if (force<=this.force && time-this.damage<(this.force>=1 ? .168 : .095)) return;
    this.damage=time;
    this.force=force;
    this.span=finisher ? .475 : heavy ? .415 : word ? .31 : .235;
    this.hold=finisher ? .045 : heavy ? .027 : 0;
  }
  defeat(time) { this.down=time; }
  sample(time,cast) {
    this.cutin=0;
    if (this.down!==-Infinity) {
      this.state='defeat';
      this.t=min(1,max(0,(time-this.down)/defeatSpan));
      return;
    }
    const elapsed=cast ? (time-cast.start)/cast.duration : -1;
    if (elapsed>=0 && elapsed<1 && !cast.take?.cancelled) {
      if (cast.take?.reversed && elapsed>=.855) {
        // The counter travels back along the hero's own arc.
        const returnAt=cast.start+cast.duration*.855;
        if (this.damage<returnAt) this.hit(returnAt,true);
      }
      if (elapsed<impactAt || time-this.damage>=this.span) {
        this.state=cast.bossSpecial?'fury':'attack';
        this.t=elapsed;
        if (cast.take) this.cutin=smooth(elapsed/.078)*(1-smooth((elapsed-revealEnd+.045)/.14));
        return;
      }
    }
    if (time-this.damage<this.span) {
      this.state='damage';
      // Pin only the guardian rig at the peak of its authored reaction.
      // Actor travel, particles, input and the duel clock never stop.
      const travel=this.span-this.hold;
      const elapsed=max(0,time-this.damage);
      this.t=(elapsed-min(this.hold,max(0,elapsed-.235*travel)))/travel;
    } else {
      this.state='idle';
      this.t=(time/this.score.seconds)%1;
    }
  }
}

// Wind up along the guardian's own approach axis, then sweep through the
// painted contact pose at .62. Recovery settles at the same home point.
// The projectile keeps its fixed contact time even during a reversal.
export function approach(score,t,fury) {
  const draw = smooth(t/.25)*(1-smooth((t-.25)/.22));
  const sweep = smooth((t-.38)/.24)*(1-smooth((t-.62)/.34));
  const settle = smooth((t-.63)/.18)*(1-smooth((t-.81)/.19));
  const strength = fury ? 1 : .72;
  return {
    x:strength*(.06*draw + (.004*score.contact[0]-.118)*sweep + .022*settle),
    y:strength*(.005*score.feint[1]*draw + .007*score.contact[1]*sweep - .014*settle),
    scale:1+strength*(.107*sweep-.044*draw),
    sweep, draw
  };
}

// A foreshortened arc gathers the same symbols engraved on the ward.
// The trail goes behind the body and clears before the return flight.
function windup(c,magic,score,motion,t,fury) {
  const alpha=smooth(t/.14)*(1-smooth((t-.53)/.19));
  if (alpha<=0) return;
  const mark=fragment(magic.index);
  const n=score.beats+(fury ? 5 : 2);
  const turn=score.contact[1]>0 ? -1 : 1;
  const r=94+motion.draw*17-motion.sweep*27;
  c.save();
  c.rotate(score.feint[1]*.045 + turn*(t-.34)*.91);
  c.lineWidth=fury ? 2.3 : 1.35;
  c.strokeStyle=magic.accent;
  c.fillStyle=magic.color;
  const a=turn*(t*5.7+motion.sweep*1.22);
  const depth=.46+motion.draw*.32;
  for (let i=0;i<n;i++) {
    const start=a+i*2*PI/n;
    const end=start+turn*4.4/n;
    c.globalAlpha=alpha*.85;
    c.beginPath();
    c.ellipse(0,0,r,r*depth,0,start,end,turn<0);
    c.stroke();
    if (!mark) continue;
    c.save();
    c.translate(r*Math.cos(end),r*depth*sin(end));
    c.rotate(Math.atan2(depth*Math.cos(end),-sin(end)));
    const scale=(fury ? .94 : .68)*(1+.24*sin(end));
    c.scale(scale,scale);
    c.fill(mark,'evenodd');
    c.lineWidth=1.4;
    c.stroke(mark);
    c.restore();
  }
  c.restore();
}

// Reuse a single canvas for the shadow and light beneath the moving rig.
function aura(magic) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=192;
  const c=canvas.getContext('2d');
  if (!c) return null;
  const shade=c.createRadialGradient(96,96,0,96,96,96);
  shade.addColorStop(0,magic.accent+'cd');
  shade.addColorStop(.28,magic.color+'a1');
  shade.addColorStop(.57,'#0c0607a1');
  shade.addColorStop(1,'#08070800');
  c.fillStyle=shade;
  c.fillRect(0,0,192,192);
  return canvas;
}

export function createGuardianStage(canvas,particles) {
  const timeline=new GuardianTimeline();
  const atlas=createGuardianAtlas();
  const fx=createGuardianFX();
  let magic,light,home,previous;
  function reset(next,defeated=false) {
    fx.reset();
    if (magic!==next) {
      magic=next;
      light=magic && aura(magic);
    }
    if (magic) timeline.reset(magic.index);
    if (defeated) timeline.defeat(-defeatSpan);
    previous=null;
    delete canvas.dataset.guardian;
  }
  function resize(w,h) { home=guardianAnchor(w,h); }
  function hit(time,event) {
    if (!magic) return;
    if (event.final) timeline.defeat(time);
    else if (!event.miss) timeline.hit(time,event.special || event.phaseUp || event.reversal,
      event.space || event.power===1,!event.shot && (event.combo?.finisher || event.finisher));
    if (particles() && (event.final || timeline.down===-Infinity)) fx.hit(time,event);
  }
  function paint(c,time,w,h,cast,full) {
    if (!magic || !home || typeof Path2D==='undefined') return;
    timeline.sample(time,cast);
    const {state,t,cutin}=timeline;
    if (state!==previous) {
      canvas.dataset.guardian=previous=state;
    }
    if (state==='defeat' && t>=1) return;
    let {x,y,size}=home;
    if (cutin) {
      const [top,bottom]=challengeRegion(w,h,cast.take);
      x=lerp(x,w*(w<=700?.83:.78),cutin);
      y=lerp(y,(top+bottom)*.5,cutin);
      size=lerp(size,min((bottom-top)*1.23,w*(w<=700?.312:.245)),cutin);
    }
    const beat=sin(t*PI);
    let action;
    if (state==='attack' || state==='fury') {
      action=approach(timeline.score,t,state==='fury');
      x+=size*action.x;
      y+=size*action.y;
      size*=action.scale;
    } else if (state==='damage') {
      const jolt=smooth(t/.235)*(1-smooth((t-.235)/.56));
      const catchStep=smooth((t-.54)/.2)*(1-smooth((t-.74)/.26));
      x+=size*timeline.force*(.074*jolt-.015*catchStep);
      y-=size*timeline.force*(.017*jolt-.011*catchStep);
    }
    c.save();
    c.globalAlpha=state==='defeat'?1-smooth((t-.49)/.5):1;
    if (light && state!=='defeat') {
      const r=size*(.606+(state==='idle'?0:beat*.09));
      c.drawImage(light,x-r,y-r,2*r,2*r);
    }
    c.translate(x,y);
    c.scale(size/200,size/200);
    if (action && full && !cutin && particles()) {
      windup(c,magic,timeline.score,action,t,state==='fury');
    }
    // Choose density from the resting size so the attack's zoom doesn't
    // rebuild the sheet. Extreme close-ups stay at native vector fidelity.
    const unit=canvas.width/(200*w);
    if (atlas) atlas.prepare(magic,full,home.size*unit);
    const cached=atlas && c.globalAlpha===1 && size*unit*1.4<=atlas.scale;
    drawGuardianState(c,magic.index,magic,state,t,full,cached ? atlas : null);
    c.restore();
  }
  function particlesAt(c,time,w,h,full) {
    if (!fx.active) return;
    if (!particles()) return fx.reset();
    fx.paint(c,time,w,h,home.x,home.y,home.size,full);
  }
  return {paint,hit,reset,resize,particlesAt,
    get anchor(){return home;},
    get active(){return fx.active || (timeline.state==='defeat' && timeline.t<1);}};
}
