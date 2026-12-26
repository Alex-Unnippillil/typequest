import { strikeMs, furyMs, impactAt, flight } from './boss-combat.js';

import { drawChallenge, drawFamiliar, drawFinish } from './boss-cinema.js';
import { spellAge, revealEnd } from './exchange.js';

const { sin, cos, PI, max, min } = Math;
const turn = 2 * PI;
const clamp = n => min(1,max(0,n));
function smooth(n) {
  const u = clamp(n);
  return u*u*(3-2*u);
}

// Coordinates run from the seal (0,0) to the hero's guard (100,0).
// Keep the ink keyline visible against bright skies, even on a phone.
function brushes(c, magic, e, t, alpha, full, sx, sy) {
  const ink = '#19152e', white = '#fff9da';
  const u = flight(magic.style.pattern,t);
  // Sweep highlights along the actual linework. Reuse the same two
  // gradients for every stroke of even the most intricate seal.
  function glint(color) {
    if (!full || !e.bossSpecial) return color;
    const x=100*u;
    const g=c.createLinearGradient(x-16,0,x+7,0);
    g.addColorStop(0,color);
    g.addColorStop(.67,white);
    g.addColorStop(1,color);
    return g;
  }
  const primary=glint(magic.color), secondary=glint(magic.accent);
  const stroke = (width, color, opacity) => {
    const w = max(width, .86 / sy);
    const a = clamp(alpha*opacity);
    if (!a) return;
    c.lineWidth = w + max(.28,1.5 / sy);
    c.strokeStyle = ink;
    c.globalAlpha = a * .68;
    c.stroke();
    c.lineWidth = w;
    c.strokeStyle = color===magic.color ? primary : color===magic.accent ? secondary : color;
    c.globalAlpha = a;
    c.stroke();
  };
  return {
    color:magic.color, accent:magic.accent, ink, white, full, side:e.side,
    power:smooth(t/.15), u, hit:smooth((t-impactAt)/(1-impactAt)),
    line(points,width,color,opacity=1) {
      if (!points.length) return;
      c.beginPath();
      c.moveTo(...points[0]);
      for (let i=1;i<points.length;i++) c.lineTo(...points[i]);
      stroke(width,color,opacity);
    },
    bolt(x,y,X,Y,bend,color,width=.45,opacity=1) {
      c.beginPath();
      c.moveTo(x,y);
      c.quadraticCurveTo((x+X)*.5,(y+Y)*.5+bend,X,Y);
      stroke(width,color,opacity);
    },
    ring(x,y,r,color,width=.4,opacity=1,aspect=1) {
      if (r<=0 || aspect<=0) return;
      c.beginPath();
      c.ellipse(x,y,r,r*aspect,0,0,turn);
      stroke(width,color,opacity);
    },
    star(x,y,r,color,opacity=1,angle=0) {
      c.beginPath();
      for (let i=0;i<8;i++) {
        const a=angle+i*PI/4, d=i%2 ? .23*r : r;
        c.lineTo(x+d*cos(a),y+d*sin(a));
      }
      c.closePath();
      c.globalAlpha=clamp(alpha*opacity);
      c.fillStyle=color;
      c.fill();
    },
    glyph(x,y,r,angle=0,opacity=1) {
      if (r<=0 || opacity<=0) return;
      c.save();
      c.translate(x,y);
      if (full && e.light) {
        c.globalAlpha=clamp(alpha*opacity*.88);
        c.drawImage(e.light,-2.4*r,-2.4*r,4.8*r,4.8*r);
        if (r>=4 && t<impactAt) {
          // Embers flutter in the wake of moving glyphs. Parameterize
          // from the cast clock so skipped frames don't leave a gap.
          const count = e.bossSpecial ? 14 : 6;
          for (let i=0;i<count;i++) {
            const age=(t*4+i/count)%1;
            const dx=-r*(.52+age*2.65)*sin(u*PI);
            const dy=r*(.3+age)*sin(i*54+t*8);
            this.star(dx,dy,(1-age)*r*.25,i%2 ? white : magic.accent,opacity*.9,t+i);
          }
        }
      }
      // Unmirror the illustration, preserving its aspect on wide screens.
      const scale=r*min(sx,sy*1.22)/50;
      c.scale(-scale/sx,scale/sy);
      c.rotate(angle);
      c.fillStyle=c.strokeStyle=magic.accent;
      c.globalAlpha=clamp(alpha*opacity);
      magic.draw(c,t,true,e.phase);
      c.restore();
    },
  };
}

function ignition(f,e,t) {
  const charge = 1-smooth((t-.14)/.29);
  if (!charge) return;
  const r = (e.bossSpecial ? 15 : 9)*(.65+.35*f.power);
  f.ring(0,0,r,f.accent,.38,charge);
  f.ring(0,0,r*.91,f.color,.72,charge);
  const n = e.bossSpecial ? 12 : 5;
  for (let i=0;i<n;i++) {
    const a=turn*i/n + e.side*t*4;
    const x=r*cos(a), y=r*sin(a);
    f.line([[x*.76,y*.76],[x*1.14,y*1.14]],.38,f.white,charge);
    if (f.full) f.star(x,y,i%2 ? .9 : 1.6,f.white,charge,a);
  }
}

// Even if the next key has already started another pose, the parry lands
// on the exact frame of the incoming spell. Each hero has a distinct guard.
function contact(f,e,t,hero) {
  const open = smooth((t-impactAt+.17)/.17);
  if (!open) return;
  const h=f.hit, r=open*(9+5*h), tint=e.parry ? hero.color : '#ff635d';
  if (e.parry) {
    if (hero.id==='vanguard') {
      for (const s of [-1,1]) {
        f.line([[100,0],[100+s*r*.35,-r],[100-s*r*.4,r*.47],[100,0]],1,tint);
        f.line([[100,r*.7*s],[100-r*.54,r*.38*s],[100-r*.54,0]],.43,f.white);
      }
    } else if (hero.id==='arcanist') {
      f.ring(100,0,r,tint,.65);
      for (let i=0;i<2;i++) {
        const pts=[];
        for (let j=0;j<4;j++) {
          const a=turn*j/3 + t*2 + PI*i;
          pts.push([100+r*cos(a),r*sin(a)]);
        }
        f.line(pts,.48,i ? f.white : tint);
      }
    } else {
      for (let i=0;i<3;i++) {
        const x=100+3*i-6*h;
        f.bolt(x,-r,x-4,r,0,tint,.47);
        f.line([[x,-r],[x-6,0],[x-4,r]],.58,f.white);
      }
    }
  }
  if (t<impactAt) return;
  const d=(e.bossSpecial ? 17 : 9)*(.18+.82*h);
  f.ring(100,0,d,tint,.84,1-h);
  f.star(100,0,(1-h)*10,f.white,.96,e.side*.44);
  const count=f.full ? (e.bossSpecial ? 24 : 12) : 6;
  for (let i=0;i<count;i++) {
    const a=i*turn/count+e.side*.3;
    const x=d*(i%3 ? 1.06 : .8)*cos(a), y=d*sin(a);
    f.line([[100+x*.74,y*.74],[100+x*1.15,y*1.15]],i%3 ? .42 : .75,i%2 ? f.white : tint);
    if (i%3===0) f.star(100+x,y,1.4,f.accent);
  }
}

// A cold graphics process compiles the combinations of clips, gradients
// and strokes the first time it sees a cast. Submit the actual art once
// during idle on a detached layer, at the same scale as the stage. This
// has no connection to the exchange clock, sound or live effect queues.
export function primeCast(c,magic,hero,light,w,h,rig,anchor,full) {
  if (!globalThis.createImageBitmap || !c.getTransform || !magic?.rite || !hero ||
      !anchor || !w || !h || globalThis.navigator?.deviceMemory<=4) return false;
  const surface=document.createElement('canvas');
  surface.width=c.canvas.width;
  surface.height=c.canvas.height;
  const pen=surface.getContext('2d');
  if (!pen) return false;
  pen.setTransform(c.getTransform());
  const cast={bossSpecial:true,magic,phase:0,hero,light,take:{span:furyMs}};
  // Sample the opening, fully engraved plate, flight and contact. A
  // snapshot submits pending drawing without a synchronous pixel read.
  for (const t of [.033,.15,.54,.79]) paintBossCast(pen,cast,t,w,h,rig,full,anchor);
  createImageBitmap(surface).then(bitmap=>bitmap.close(),()=>{});
  return true;
}

export function paintBossCast(c,e,t,w,h,rig,full,anchor) {
  if (t<0 || t>=1 || e.take?.cancelled || !w || !h) return;
  const {magic,take}=e;
  // A single monotone clock owns the cut, pose, shot, deflection and
  // recoil. A dropped frame simply skips ahead to the next valid pose.
  if (take) drawChallenge(c,e,t,w,h,full);
  if (!anchor && magic.rite && typeof Path2D!=='undefined') drawFamiliar(c,e,t,w,h,full);
  if (take && t<revealEnd) return;
  const parry=e.parry || take?.reversed;
  drawFlight(c,e,take ? spellAge(t) : t,w,h,rig,full,parry,anchor);
  if ((take || e.bossSpecial) && t>=impactAt && magic.rite && typeof Path2D!=='undefined') {
    drawFinish(c,e,t,w,h,rig,full,anchor);
  }
}

function drawFlight(c,e,t,w,h,rig,full,parry,anchor) {
  const {magic,hero,bossSpecial} = e;
  const x=anchor?.x ?? w*(e.take ? .67 : .735), y=anchor?.y ?? h*(w<=700 ? .49 : .45);
  const sx=(x-rig.x-rig.height*.18)/100, sy=min(sx,h*.013);
  if (sx<=0 || sy<=0 || t<0 || t>=1) return;
  const alpha = (.3+.7*smooth(t/.07))*(1-smooth((t-.84)/.16));
  const hit=smooth((t-impactAt)/(1-impactAt));
  c.save();
  if (bossSpecial) {
    c.globalAlpha=alpha*.42;
    const shade=c.createLinearGradient(0,h*.1,0,h*.7);
    shade.addColorStop(0,'#00000000');
    shade.addColorStop(.55,'#000000');
    shade.addColorStop(1,'#00000000');
    c.fillStyle=shade;
    c.fillRect(0,0,w,h*.7);
  }
  c.transform(-sx,(rig.y-rig.height*.54-y)/100,0,sy,x,y);
  c.lineCap=c.lineJoin='round';
  const f=brushes(c,magic,e,t,alpha,full,sx,sy);
  const pulse=t<impactAt ? 1-f.u : 1-hit;
  if (pulse>0) {
    const color=t<impactAt ? f.color : parry ? hero.color : '#ff4654';
    const cx=t<impactAt ? 0 : 100, size=bossSpecial ? 21 : 13;
    const glow=c.createRadialGradient(cx,0,0,cx,0,size);
    glow.addColorStop(0,'#fff7d9');
    glow.addColorStop(.38,color);
    glow.addColorStop(1,color+'00');
    c.fillStyle=glow;
    c.globalAlpha=alpha*pulse*.64;
    c.fillRect(cx-size,-size,2*size,2*size);
  }
  ignition(f,e,t);
  c.globalAlpha=alpha;
  if (bossSpecial) magic.style.special(c,t,f);
  else magic.style.strike(c,t,f);
  contact(f,parry && !e.parry ? {...e,parry} : e,t,hero);
  c.restore();
}

// Keep boss windups independent of the player's bounded projectile pool.
// A flurry of wrong keys cannot crowd out a special before contact.
export function bossTrack() {
  const casts=[];
  return {
    get active() { return casts.length>0; },
    get lead() { return casts.at(-1); },
    reset() { casts.length=0; },
    hit(time,duel,magic,phase,hero,light) {
      if (!duel) return;
      if (duel.parry) for (const cast of casts) {
        if (!cast.bossSpecial && time<cast.start+cast.duration*impactAt) cast.parry=true;
      }
      if (!duel.attack || duel.inExchange) return;
      const duration=(duel.take?.span ?? (duel.bossSpecial ? furyMs : strikeMs))/1000;
      if (duel.take) {
        casts.length=0;
      } else if (duel.bossSpecial) {
        // Replace the windup animation on the third miss. Keep one earlier
        // ultimate in flight if another full combo arrives before it lands.
        const earlier=casts.find(c=>c.bossSpecial && time<c.start+c.duration*impactAt);
        casts.length=0;
        if (earlier) casts.push(earlier);
      } else if (casts.length>=2) {
        const i=casts.findIndex(c=>!c.bossSpecial);
        if (i<0) return;
        casts.splice(i,1);
      }
      casts.push({...duel,magic,hero,phase,light,start:time,duration});
    },
    paint(c,time,w,h,rig,full,anchor) {
      for (let i=casts.length-1;i>=0;i--) {
        const e=casts[i], t=(time-e.start)/e.duration;
        if (e.take?.cancelled || t>=1) casts.splice(i,1);
        else paintBossCast(c,e,t,w,h,rig,full,anchor);
      }
    },
  };
}
