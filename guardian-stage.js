import { drawGuardianState } from './boss-guardians.js';
import { guardianScores } from './guardian-motion.js';
import { createGuardianFX } from './guardian-fx.js';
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
    this.state='idle';
    this.t=0;
    this.cutin=0;
  }
  hit(time,heavy=false) {
    if (time<=this.damage || this.down!==-Infinity) return;
    if (!heavy && time-this.damage<.095) return;
    this.damage=time;
    this.span=heavy?.415:.31;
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
      this.t=max(0,(time-this.damage)/this.span);
    } else {
      this.state='idle';
      this.t=(time/this.score.seconds)%1;
    }
  }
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
    else if (!event.miss) timeline.hit(time,event.special || event.phaseUp || event.reversal);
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
    if (state==='attack' || state==='fury') {
      const lunge=smooth((t-.415)/.205)*(1-smooth((t-.62)/.34));
      x+=size*(.045*sin(t*PI*2)-lunge*(state==='attack'?.101:.148));
      size*=1+.1*lunge;
    } else if (state==='damage') {
      x+=size*.066*beat;
    }
    c.save();
    c.globalAlpha=state==='defeat'?1-smooth((t-.49)/.5):1;
    if (light && state!=='defeat') {
      const r=size*(.606+(state==='idle'?0:beat*.09));
      c.drawImage(light,x-r,y-r,2*r,2*r);
    }
    c.translate(x,y);
    c.scale(size/200,size/200);
    drawGuardianState(c,magic.index,magic,state,t,full);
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
