// The arena owns time and the only drawing surface. All motion is sampled
// from the hit timestamp, even when several keystrokes arrive in one frame.
const { sin, cos, PI, min, max, floor } = Math;
const tau = 2*PI;
const clamp = v => max(0,min(1,v));
const out = t => t*(2-t);
const ivory = '#fffbe2', ink = '#1c0d1a';

// Fragments of each encounter's spell. The long axis points along local X.
// Only the silhouettes used in this session are compiled.
const silhouettes = {
  leaf:'M-12 0Q-2 -12 12 0Q2 10 -12 0ZM-8 0L4 1 7 0Z',
  peak:'M-10 6L-3 -6 0 0 5 -8 11 6 4 1 1 5 -4 0Z',
  seed:'M-9 1Q-7 -8 2 -5L12 0 0 5Q-7 6 -9 1Z',
  link:'M-10 4L-10 -3 -6 -7 2 -7 2 -3 -5 -3 -5 2 4 2 4 -4 10 -4 10 4 6 7 -6 7Z',
  bolt:'M-13 5L-2 -5 -2 -1 13 -5 0 6 0 1Z',
  prism:'M-9 -6L11 0 -9 7 -5 0ZM-4 -3L-2 1 6 0Z',
  quill:'M-11 6L-5 -3 0 -6 -1 -2 3 -6 12 -6 5 1 1 1 2 3Z',
  arrow:'M-11 -6L12 0 -11 6 -5 0Z',
  bloom:'M-9 1Q2 -12 10 -4L8 0 10 4Q1 11 -9 1Z',
  light:'M-11 0L-2 -2 0 -9 2 -2 11 0 2 2 0 9 -2 2Z',
  fire:'M-12 0Q-8 -7 4 -6L0 -3 12 -2Q10 4 2 6L4 3Q-4 8 -12 0Z',
  drop:'M13 0Q-10 13 -10 0Q-10 -13 13 0Z',
  moon:'M6 -8A9 9 0 1 0 6 8Q-5 0 6 -8Z',
  star:'M-9 6L-6 -1 -11 -6 -3 -5 0 -12 3 -5 11 -6 6 -1 9 6 0 3Z',
  heart:'M-8 0Q-13 -11 0 -7L11 0 0 7Q-13 11 -8 0Z',
  hex:'M10 0L5 8 -5 8 -10 0 -5 -8 5 -8ZM5 0L2 -4 -2 -4 -5 0 -2 4 2 4Z',
  card:'M-10 -6H10V6H-10ZM-7 -3V1H-4V-3ZM-1 0V4H2V0ZM5 -3V1H8V-3Z',
  wing:'M0 0Q-8 -17 -9 -4L-6 2Q-7 12 0 4Q7 12 6 2L9 -4Q8 -17 0 0Z',
  sail:'M-10 7L-3 -9Q0 0 10 5Z',
  wheel:'M-10 0A10 10 0 1 0 10 0A10 10 0 1 0 -10 0ZM-6 0A6 6 0 1 1 6 0A6 6 0 1 1 -6 0Z',
};
const motifs = [
  'leaf','peak','seed','link','bolt','prism','quill','arrow',
  'quill','leaf','light','bloom','fire','drop','leaf','moon',
  'card','moon','fire','link','arrow','light','heart','bloom',
  'wheel','star','drop','peak','hex','leaf','bolt','bloom',
  'quill','leaf','fire','prism','quill','light','card','quill',
  'link','wing','wheel','drop','prism','star','bloom','arrow',
  'moon','leaf','quill','light','wing','seed','star','heart',
  'link','drop','star','bloom','sail','bolt','fire','bloom',
];
const paths = new Map();
export function fragment(index) {
  if (typeof Path2D==='undefined') return null;
  const kind = motifs[index] ?? 'light';
  if (!paths.has(kind)) paths.set(kind,new Path2D(silhouettes[kind]));
  return paths.get(kind);
}

// How far the debris turns, how high it flies and how sharply it falls.
// The twelve movements echo the attack rhythms in boss-combat.js.
const currents = {
  March:[.08,.83,.41], Staircase:[.36,1.1,.22], Orbit:[1.57,.62,0],
  Tide:[-.92,.69,.26], Lightning:[-.13,.88,.07], Gravity:[.34,.92,.87],
  Cascade:[-.58,1,.76], Feint:[-1.2,.67,.12], Volley:[.15,.55,.24],
  Echo:[.77,.82,.16], Pulse:[-.37,.96,.06], Waltz:[1.31,.93,.23],
};

// A low-discrepancy fan keeps even the three-fragment soft version balanced.
// Seeds are immutable and shared by the four impact slots.
const seeds = Array.from({length:48},(_,i)=>({
  theta:i*2.39996323, delay:(i*13%19)*.006, range:.52+(i*23%31)*.023,
  roll:((i*11%17)-8)*.46, size:.68+(i*7%13)*.051,
}));

// A short gold edge and a longer streak share one tapered tip.
function gleam(c,x,y,r,tint) {
  c.beginPath();
  c.moveTo(x-r,y);
  c.lineTo(x-r*.14,y-r*.1);
  c.lineTo(x,y-r*.68);
  c.lineTo(x+r*.14,y-r*.1);
  c.lineTo(x+r,y);
  c.lineTo(x+r*.14,y+r*.1);
  c.lineTo(x,y+r*.68);
  c.lineTo(x-r*.14,y+r*.1);
  c.closePath();
  c.fillStyle=tint;
  c.fill();
}

// One hit stroke per weapon. The centre clears early to expose the recoil.
function cut(c,e,t,r) {
  const life=clamp(1-t*1.86);
  if (!life) return;
  c.save();
  c.globalAlpha=.89*life;
  c.rotate(e.angle+e.hand*.3*t);
  c.scale(r,r);
  c.lineWidth=.028;
  c.strokeStyle=ink;
  c.fillStyle=e.hero;
  c.beginPath();
  if (e.miss) {
    c.moveTo(-1,.23);
    c.lineTo(-.06,-.16);
    c.lineTo(-.14,.02);
    c.lineTo(1,-.16);
    c.lineTo(-.04,.17);
    c.lineTo(.02,-.01);
  } else if (e.weapon==='arcanist') {
    for (let k=0;k<12;k++) {
      const a=k*PI/6, d=k%2 ? .12 : k%6 ? .54 : 1;
      c.lineTo(d*cos(a),d*sin(a));
    }
  } else if (e.weapon==='ranger') {
    c.moveTo(-1,-.32);
    c.lineTo(.13,-.11);
    c.lineTo(0,-.29);
    c.lineTo(1,0);
    c.lineTo(0,.29);
    c.lineTo(.13,.11);
    c.lineTo(-1,.32);
    c.lineTo(-.13,0);
  } else {
    c.moveTo(-1,.24);
    c.quadraticCurveTo(-.04,-.36,1,0);
    c.quadraticCurveTo(.03,-.07,-1,.24);
  }
  c.closePath();
  c.stroke();
  c.fill();
  gleam(c,0,0,.59,ivory);
  c.restore();
}

// A segmented blade of light spreads outwards, then breaks into thin arcs.
// Failed keys rebound towards the ward instead, drawing the ring inwards.
function ripple(c,e,t,r,power) {
  const a=e.spin+e.hand*t*.77;
  const n=power ? 6 : 3;
  const arc=tau/n;
  const width=max(1,r*.048*(1-t));
  c.globalAlpha=(power ? .81 : .55)*(1-t);
  c.beginPath();
  for (let i=0;i<n;i++) {
    const start=a+i*arc;
    c.moveTo(r*cos(start),r*sin(start));
    c.arc(0,0,r,start,start+arc*(.87-t*.5));
  }
  c.lineWidth=width+1.8;
  c.strokeStyle=ink;
  c.stroke();
  c.lineWidth=width;
  c.strokeStyle=e.tint;
  c.stroke();
  if (power) {
    c.beginPath();
    c.arc(0,0,r*1.07,0,tau);
    c.strokeStyle=ivory;
    c.lineWidth=1;
    c.stroke();
    for (let i=0;i<n;i+=2) {
      const angle=a+i*arc;
      gleam(c,r*cos(angle),r*sin(angle),width*3.4,e.light);
    }
  }
}

// Lines of force stop short of the combatants and originate on the arena
// edges. Collapse them into a pair of fills, with no full-screen flash.
function edges(c,w,h,x,y,e,t) {
  const n=e.final ? 18 : 10;
  const pulse=sin(PI*t);
  for (let side=-1;side<=1;side+=2) {
    const base=side<0 ? 0 : w;
    c.beginPath();
    for (let i=0;i<n;i++) {
      const s=seeds[i];
      const origin=h*(.09+.59*((i*.618+e.spin*.05)%1));
      const depth=(e.final ? .5 : .25)*s.range*pulse;
      const d=s.size*min(4,h*.009);
      c.moveTo(base,origin-d);
      c.lineTo(base+(x-base)*depth,origin+(y-origin)*depth);
      c.lineTo(base,origin+d);
    }
    c.fillStyle=side<0 ? e.hero : e.tint;
    c.globalAlpha=(e.final ? .52 : .32)*pulse;
    c.fill();
  }
}

function scatter(c,e,t,reach,count,full) {
  const lift=e.current[1], fall=e.current[2];
  const bend=e.current[0]*e.hand;
  const base=max(2.9,min(8,reach*.079))*(e.major ? 1.22 : .96);
  for (let i=0;i<count;i++) {
    const p=seeds[i];
    // The second fan of the finale comes off the collapsing seal in waves.
    const delay=e.final && i>=count/2 ? .32+p.delay : p.delay;
    const v=(t-delay)/(1-delay);
    if (v<0 || v>=1) continue;
    const tail=1-v;
    const a=e.spin+p.theta+bend*v;
    const dx=cos(a), dy=sin(a);
    const d=(.085+.915*out(v))*reach*p.range;
    const px=d*dx, py=d*dy*lift + reach*v*(fall*v-.25);
    const scale=base*p.size*min(1,tail*2.6);
    const tint=i%3===0 ? e.tint : i%3===1 ? e.light : ivory;
    c.globalAlpha=min(1,tail*1.8)*min(1,.62+v*6);
    if (i%3===0 && e.mark) {
      c.save();
      c.translate(px,py);
      c.rotate(a+p.roll*v);
      c.scale(.086*scale,.086*scale);
      c.fillStyle=tint;
      c.strokeStyle=ink;
      c.lineWidth=2.3;
      c.stroke(e.mark);
      c.fill(e.mark,'evenodd');
      c.restore();
    } else if (i%3===1 && full) {
      gleam(c,px,py,scale*(1+.37*sin(v*13+p.theta)),tint);
    } else {
      const width=scale*.23;
      const length=scale*(.72+2.7*tail*tail);
      c.beginPath();
      c.moveTo(px+dy*width,py-dx*width);
      c.lineTo(px+dx*scale*.6,py+dy*scale*.6);
      c.lineTo(px-dy*width,py+dx*width);
      c.lineTo(px-dx*length,py-dy*length);
      c.closePath();
      c.fillStyle=tint;
      c.fill();
    }
  }
}

export function createGuardianFX() {
  // The major slot survives fast typing. Regular hits reuse the other
  // three slots. A finisher takes the entire budget and clears the trail.
  const slots=[{},{},{},{}];
  let next=0, serial=0, alive=false;
  function reset() {
    for (const e of slots) e.life=0;
    next=serial=0;
    alive=false;
  }
  reset();
  function hit(time,{magic,phase=0,streak=0,hero,final,phaseUp,special,overdrive,
    reversal,miss,fury,full=true}) {
    if (!magic) return;
    if (final) reset();
    const major=!!(final || phaseUp || reversal || special || fury);
    const e=slots[major ? 3 : next];
    if (!major) next=(next+1)%3;
    alive=true;
    const gain=clamp(streak/35+(overdrive ? .28 : 0)+phase*.06);
    const id=magic.index ?? 0;
    e.start=time;
    e.life=final ? 1.1 : major ? .59 : .245+gain*.085;
    e.major=major;
    e.final=final;
    e.miss=miss;
    e.full=full;
    e.weapon=hero?.id;
    e.hero=miss ? '#ff545d' : hero?.color ?? ivory;
    e.tint=miss ? '#ff8368' : reversal ? '#76ffda' : hero?.deep ?? magic.color;
    e.light=miss ? '#ffd1a3' : hero?.color ?? magic.accent;
    e.current=currents[magic.style?.pattern] ?? currents.March;
    e.mark=fragment(id);
    e.spin=(id*.73+serial++*2.4)%tau;
    e.hand=serial%2 ? 1 : -1;
    e.angle=e.hand*(e.weapon==='ranger' ? .16 : .78)+.17*cos(e.spin);
    e.gain=final ? 1.42 : major ? .88 : .4+.2*gain;
    e.count=final ? 48 : major ? 24 : 6+floor(6*gain);
  }

  function paint(c,time,w,h,x,y,size,full=true) {
    if (!alive) return;
    alive=false;
    c.save();
    c.lineJoin='round';
    for (let i=0;i<slots.length;i++) {
      const e=slots[i];
      if (!e.life) continue;
      const age=(time-e.start)/e.life;
      if (age>=1) { e.life=0; continue; }
      alive=true;
      if (age<0 || size<=0) continue;
      const rich=full && e.full;
      const radius=max(24,size*e.gain);
      // Finishers first wind in, then split on the projectile's contact.
      const t=e.final ? clamp((age-.21)/.79) : age;
      if (rich && e.major && t>0 && t<.7) edges(c,w,h,x,y,e,t/.7);
      c.save();
      c.translate(x-(e.major ? 0 : .17*size),y+.065*size*cos(e.spin));
      if (e.final && age<.21) {
        ripple(c,e,age/.21,radius*(.54-.38*age/.21),true);
      } else {
        const crest=e.miss ? 1-out(t) : out(t);
        if (rich || e.major) ripple(c,e,t,radius*(.19+.52*crest),e.major);
        cut(c,e,t,radius*(.55+.39*out(t)));
        const count=rich ? e.count : floor(e.count/2.5);
        scatter(c,e,t,radius,count,rich);
        if (rich && e.final && t>.3) {
          const u=(t-.3)/.7;
          c.scale(1,.26);
          ripple(c,e,u,radius*(.2+1.31*out(u)),true);
        }
      }
      c.restore();
    }
    c.restore();
  }
  return { hit,paint,reset,get active() { return alive; } };
}
