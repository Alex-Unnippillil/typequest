// Streak effects are visual only. Each hit updates one small pool and schedules
// the next paint. A pause, a hidden tab or inactivity stops the animation.
import { sparkField } from './spark-field.js';
import { heroes } from './heroes.js';
import { streakTier } from './score.js';
export { streakTier };

const { min, max, sin, cos, PI, random } = Math;
const tau = 2 * PI;
const maxPixelRatio = 1.75;
const clamp = n => max(0,min(1,n));
// Keep the launch, the air and the two side lanes in the hero's spectrum.
// The boss supplies the stage effects, never the ink on a correct key.
const highlights = {
  vanguard: ['#ffaaaa','#ff3544'],
  arcanist: ['#e6caff','#b86cff'],
  ranger: ['#afffc7','#37eb67'],
};
const palettes = Object.fromEntries(heroes.map(({id,color,deep})=>
  [id,[deep,color,...highlights[id]]]));
const shattered = ['#f22250','#ff525c','#ffd6d8','#ff939b'];
const capacity = 320;
const ember = 0, star = 1, needle = 2, shard = 3;
const slash = 4, spiral = 5, leaf = 6, firework = 7;

export function createSurge(canvas, motion) {
  const c = canvas?.getContext('2d',{alpha:true});
  if (!c) {
    const noop = () => {};
    return {hit:noop,refresh:noop,reset:noop};
  }
  const field = sparkField();
  const pool = Array.from({length:capacity}, () => ({}));
  const heads = new Array(4);
  // Additive glints commute with the ink. Submit one texture run after
  // the geometry, avoiding a pipeline change at every individual spark.
  const lights = new Float64Array(capacity*4);
  let lightCount=0;
  function queueLight(x,y,size,alpha) {
    lights[lightCount++]=x;
    lights[lightCount++]=y;
    lights[lightCount++]=size;
    lights[lightCount++]=alpha;
  }
  const viewport = window.visualViewport;
  const bloom = document.createElement('canvas');
  bloom.width = bloom.height = 40;
  const glow = bloom.getContext('2d');
  // The additive edge fade is constant down its whole height. Keep its
  // horizontal ramp at full resolution and reuse it on both sides.
  const edge = document.createElement('canvas');
  const ramp = edge.getContext('2d');
  const bolts = new Float64Array(15);
  const taper = Float64Array.from(bolts,(_,n)=>sin(PI*n/15));
  let width=0, height=0, left=0, top=0, unit, margin, lane;
  let pending=0, last=0, lastTick=0, count=0, overwrite=0, slow=0;
  let tier=0, hero='', colors, light, edgeInk;
  let strike=0, wave=0, power=0, dirty=false;
  let charged=false, chargeStart=0;
  let soft=false, energy=0, flow=0;
  let compact=false, follow=false, late=0, large=false;

  function reset() {
    if (pending) cancelAnimationFrame(pending);
    field.reset();
    pending = count = overwrite = tier = last = lastTick = slow = power = energy = flow = 0;
    if (dirty) clear();
    dirty = false;
    charged=false;
    late=0;
    if (compact) {
      compact=follow=false;
      canvas.style.cssText='';
      width=0;
    }
  }

  function refresh() {
    reset();
    width = 0;
  }

  // The canvas occupies the fixed layout viewport. Keep the lower glints
  // above a software keyboard, even when it only shrinks the visual viewport.
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const device=window.devicePixelRatio || 1;
    large=w*h*device*device>3_000_000;
    // This transparent overlay is the only surface covering the entire
    // window. Keep the text and the actor on their own native surfaces.
    const ratio = min(device,maxPixelRatio,Math.sqrt(1_250_000/(w*h)));
    canvas.width = Math.round(ratio*w);
    canvas.height = Math.round(ratio*h);
    left = viewport?.offsetLeft || 0;
    top = viewport?.offsetTop || 0;
    width = min(w,viewport?.width || w);
    height = min(h,viewport?.height || h);
    c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    if (left || top || w!==width || h!==height) {
      c.beginPath();
      c.rect(left,top,width,height);
      c.clip();
    }
    c.globalCompositeOperation = 'lighter';
    unit = max(.62,min(1.6,width/1140,height/760));
    // The passage card can fill almost all of a tablet. Reserve its center.
    const card = document.getElementById('game')?.getBoundingClientRect();
    const gap = card ? min(card.left-left,width+left-card.right) : width*.18;
    lane = max(width*.049,gap);
    margin = min(width*.093,height*.15,lane);
    const stage = document.getElementById('landscape')?.getBoundingClientRect();
    const upper = stage ? stage.top-top+stage.height*.17 : height*.08;
    const lower = stage ? stage.top-top+stage.height*.62 : height*.44;
    field.fit(width,height,upper,min(lower,card ? card.top-top-25 : lower),max(0,gap-9),unit);
    hero = '';
  }

  // Large software-composited displays can spend longer blending an empty
  // full-screen sheet than drawing the battle. After sustained missed
  // frames keep the caret jets on a small local surface. Major arena bursts
  // stay on the panorama. A rest or a resize restores the full viewport.
  function fitPassage(x,y) {
    const card=document.getElementById('game')?.getBoundingClientRect();
    if (!card || !canvas.style || !card.width || !card.height) return;
    // The quote has a fixed scrolling window. Exclude the stats and bars,
    // leaving room above and behind the first glyph for a full-length tail.
    const quote=document.getElementById('quote')?.getBoundingClientRect();
    const crop=quote?.width && quote.height && (quote.width+256)*(quote.height+220)<(card.width+144)*(card.height+156);
    let w=Math.ceil(crop ? quote.width+256 : card.width+144);
    let h=Math.ceil(crop ? quote.height+220 : card.height+156);
    if (w*h>width*height*.55) return;
    left=Math.floor(crop ? quote.left-192 : card.left-72);
    top=Math.floor(crop ? quote.top-172 : card.top-112);
    // At native 4K a whole line can be over 2,000 pixels. A smaller,
    // unscaled tile preserves the fine tail edges without blending the
    // empty part of the line every frame. Leave extra space behind the key.
    follow=crop && w*h>650000 && Number.isFinite(x) && Number.isFinite(y);
    if (follow) {
      w=1024;
      h=424;
      left=Math.floor(x-412);
      top=Math.floor(y-242);
    }
    compact=true;
    field.reset();
    count=power=0;
    width=w;
    height=h;
    canvas.style.cssText='left:'+left+'px;top:'+top+'px;width:'+w+'px;height:'+h+'px';
    const ratio=min(1,Math.sqrt(650000/(w*h)));
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
    c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    c.globalCompositeOperation='lighter';
  }

  // Move once per group of keys or line wrap. Keep live sparks in screen
  // coordinates when the underlying surface changes its origin.
  function followCaret(x,y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x-left>=216 && x-left<=width-96 && y-top>=175 && y-top<=height-56) return;
    const nextLeft=Math.floor(x-412), nextTop=Math.floor(y-242);
    for(let i=0;i<count;i++) {
      pool[i].x+=left-nextLeft;
      pool[i].y+=top-nextTop;
    }
    left=nextLeft;
    top=nextTop;
    canvas.style.left=left+'px';
    canvas.style.top=top+'px';
  }

  // In compact mode the canvas itself is positioned relative to the page.
  // Its local (0,0) already includes left and top.
  function clear() {
    c.clearRect(compact?0:left,compact?0:top,width,height);
  }

  function palette(id,miss) {
    hero = miss ? 'break' : id;
    colors = miss ? shattered : palettes[id] || palettes.vanguard;
    const ink = colors[0];
    light = colors[2];
    if (glow) {
      glow.clearRect(0,0,40,40);
      const radial = glow.createRadialGradient(20,20,0,20,20,20);
      radial.addColorStop(0,light);
      radial.addColorStop(.16,colors[3]+'c0');
      radial.addColorStop(.45,ink+'42');
      radial.addColorStop(1,ink+'00');
      glow.fillStyle = radial;
      glow.fillRect(0,0,40,40);
    }
    const pixels = Math.ceil(margin*maxPixelRatio);
    if (ramp && !miss && !compact && (edgeInk!==ink || edge.width!==pixels)) {
      edgeInk = ink;
      edge.width = pixels;
      edge.height = 1;
      const gradient = ramp.createLinearGradient(0,0,edge.width,0);
      gradient.addColorStop(0,colors[3]+'c0');
      gradient.addColorStop(.18,ink+'7b');
      gradient.addColorStop(1,ink+'00');
      ramp.fillStyle = gradient;
      ramp.fillRect(0,0,edge.width,1);
    }
  }

  // Typed letters, side jets and shattering fragments share this hard cap.
  // Recycle slots in place, prioritizing new feedback under rapid input.
  function emit(x,y,vx,vy,size,life,ink,shape,gravity,side,spin=random()*tau) {
    const p = count < capacity ? pool[count++] : pool[(overwrite++)%capacity];
    p.x=x; p.y=y; p.vx=vx; p.vy=vy; p.size=size; p.life=life; p.ink=ink;
    p.shape=shape; p.gravity=gravity; p.side=side; p.start=strike;
    p.spin = spin;
  }

  // A span of the actual launch path forms the glowing tail. Project the
  // curl behind the caret so the player always has a clear view ahead.
  function curl(p,t) {
    if (p.shape===spiral) return p.gravity*sin(PI*t)*cos(p.spin+t*tau*1.22);
    if (p.shape===leaf) return p.gravity*sin(t*PI*1.65)*sin(PI*t);
    return p.gravity*t*(1-t);
  }
  function wake(p,t,size,opacity) {
    const end = 1-(1-t)**2;
    const start = max(0,end-.54*(1-t));
    const mid = (start+end)*.5;
    const x0 = p.x+start*p.vx+curl(p,start);
    const y0 = p.y+start*p.vy;
    const x = p.x+end*p.vx+curl(p,end);
    const y = p.y+end*p.vy;
    const cx = 2*(p.x+mid*p.vx+curl(p,mid))-(x+x0)*.5;
    // Spread a curved ribbon normal to its flight path. Its tip meets the
    // glint, its tail tapers to zero. No line caps or per-spark gradients.
    const cy=p.y+mid*p.vy;
    const scale=size*(p.shape===slash ? 1.28 : .54)/(Math.sqrt((x-x0)**2+(y-y0)**2)||1);
    const dx=(y-y0)*scale, dy=(x0-x)*scale;
    c.globalAlpha = opacity;
    c.beginPath();
    c.moveTo(x0,y0);
    c.quadraticCurveTo(cx+dx,cy+dy,x,y);
    c.quadraticCurveTo(cx-dx,cy-dy,x0,y0);
    // An offset sliver follows the outer edge of the Vanguard's cut.
    if (p.shape===slash) {
      c.moveTo(x0+dx*.53,y0+dy*.53);
      c.quadraticCurveTo(cx+dx*2,cy+dy*2,x,y);
      c.quadraticCurveTo(cx+dx*1.51,cy+dy*1.51,x0+dx*.53,y0+dy*.53);
    }
    if (p.shape===spiral) {
      const s = size*(.87+.34*cos(t*11));
      c.moveTo(x,y-s*1.6);
      c.lineTo(x+s*.22,y-s*.22);
      c.lineTo(x+s,y);
      c.lineTo(x+s*.22,y+s*.22);
      c.lineTo(x,y+s*1.6);
      c.lineTo(x-s*.22,y+s*.22);
      c.lineTo(x-s,y);
      c.lineTo(x-s*.22,y-s*.22);
    } else if (p.shape===leaf) {
      const a = p.spin+t*5;
      const dx = size*1.31*cos(a), dy = size*1.31*sin(a);
      c.moveTo(x+dx,y+dy);
      c.quadraticCurveTo(x-.59*dy,y+.59*dx,x-dx,y-dy);
      c.lineTo(x+.25*dy,y-.25*dx);
      c.lineTo(x-.66*dx+.1*dy,y-.66*dy-.1*dx);
      c.quadraticCurveTo(x+1.2*dy,y-1.2*dx,x+dx,y+dy);
    }
    c.fill();
    const glow = size*2.55;
    queueLight(x-glow,y-glow,glow*2,opacity);
  }

  // Additive blending is order-independent. Link live slots by ink while
  // retiring expired ones. This preserves each particle's exact alpha with
  // at most four fill-style changes, even on a 320-spark ignition.
  function sparks(now) {
    heads.fill(null);
    lightCount=0;
    for (let i=count-1;i>=0;i--) {
      const p = pool[i];
      if (now-p.start>=p.life) {
        pool[i] = pool[--count];
        pool[count] = p;
        continue;
      }
      p.next=heads[p.ink];
      heads[p.ink]=p;
    }
    for (let ink=0;ink<heads.length;ink++) {
      if (!heads[ink]) continue;
      c.fillStyle=colors[ink];
      drawSparks(heads[ink],now);
    }
    for(let i=0;i<lightCount;i+=4) {
      c.globalAlpha=lights[i+3];
      c.drawImage(bloom,lights[i],lights[i+1],lights[i+2],lights[i+2]);
    }
  }

  function drawSparks(head,now) {
    for(let p=head;p;p=p.next) {
      const age = max(0,now-p.start);
      const t = age/p.life;
      const size = p.size*(1-t*t);
      // Dim the previous ejection as soon as a new key takes the lead.
      // The transition is timed, so a rapid burst still reads as one stream.
      const foreground = p.side || p.start===strike ? 1 : 1-clamp(age*3.8)*flow*.61;
      const opacity = (1-t)*(soft ? .52 : .93)*foreground;
      if (p.shape>=slash && p.shape<=leaf) {
        wake(p,t,size,opacity);
        continue;
      }
      // Radial bursts lose speed before the embers start to fall.
      const flight = p.shape===firework ? 1-(1-t)**3 : age;
      const x = p.x + flight*p.vx;
      const y = p.y + flight*p.vy + age*age*p.gravity;
      // Cull only when both the glint and its longest possible tail are
      // outside the view. Retain the slot in case a moving caret tile returns.
      if (x<0 || x>width || y<0 || y>height) {
        const speed=max(Math.abs(p.vx),Math.abs(p.vy));
        const radius=max(3.6*size,speed*(p.shape===firework ? .09/p.life : .03)+age*.06*p.gravity)+2;
        if (x<-radius || x>width+radius || y<-radius || y>height+radius) continue;
      }
      const k = p.side ? clamp(1.35 - min(x,width-x)/margin) : 1;
      if (k<=0) continue;
      c.globalAlpha = k*opacity;
      if (p.shape===star || p.shape===shard || p.shape===firework || !p.side && p.size>3) {
        const r = size*(p.side ? 3.6 : 2.2);
        queueLight(x-r,y-r,2*r,k*opacity);
      }
      if (p.shape===ember) {
        c.fillRect(x-size*.42,y-size*.42,size,size);
        continue;
      }
      c.beginPath();
      if (p.shape===star) {
        // A four-point glint, twinkling as it fades.
        const r = size*(1.2+.6*cos(t*9+p.spin)), d = r*.2;
        c.moveTo(x,y-r*1.3);
        c.lineTo(x+d,y-d); c.lineTo(x+r,y); c.lineTo(x+d,y+d);
        c.lineTo(x,y+r*1.3);
        c.lineTo(x-d,y+d); c.lineTo(x-r,y); c.lineTo(x-d,y-d);
      } else if (p.shape===needle || p.shape===firework) {
        // Hot needle with its tail aligned to instantaneous velocity.
        const rate = p.shape===firework ? .09*(1-t)**2/p.life : .03;
        const dx = p.vx*rate, dy = p.vy*rate+age*.06*p.gravity;
        c.moveTo(x+dx*.55,y+dy*.55);
        c.lineTo(x-dy*.12,y+dx*.12);
        c.lineTo(x-dx,y-dy);
        c.lineTo(x+dy*.12,y-dx*.12);
      } else {
        const a = p.spin + age*9, dx = size*cos(a), dy = size*sin(a);
        c.moveTo(x+dx,y+dy);
        c.lineTo(x+dy*.52,y-dx*.52);
        c.lineTo(x-dx*1.5,y-dy*1.5);
        c.lineTo(x-dy*.38,y+dx*.38);
      }
      c.closePath();
      c.fill();
    }
  }

  // Flowing blades of flame, jagged lightning and wind trails occupy
  // narrow strips at the sides so they never cross the central passage.
  function trails(now,side,strength) {
    c.save();
    if (side) { c.translate(width,0); c.scale(-1,1); }
    c.globalAlpha = strength*(.21+tier*.095);
    if (ramp) {
      // At least one source sample per output column. Avoid filtering
      // thousands of identical rows, then restore smooth bloom sampling.
      c.imageSmoothingEnabled=false;
      c.drawImage(edge,0,0,margin,height);
      c.imageSmoothingEnabled=true;
    }
    // In Overdrive replace up to three of the background trails on each
    // edge with weapon silhouettes, keeping the peak draw budget unchanged.
    const layers = charged ? 1+Math.floor(tier/2) : 1+tier;
    if (!side && hero==='arcanist') {
      for (let n=1;n<=14;n++) bolts[n]=(n%2 ? .15 : -.15)+.17*sin(n*3.5+now*14);
    }
    for (let j=0;j<layers;j++) {
      const f = now*(.58+j*.082)+j*1.381+side*.26;
      const tip = height*(1.22-1.73*(f%1));
      const reach = height*(.2 + .045*tier);
      const span = margin*(.27+.5*(j+1)/layers+.105*flow);
      const center = span*(.52+.2*sin(3*f));
      const flame = hero==='vanguard';
      c.beginPath();
      c.moveTo(0,tip+reach);
      if (hero==='arcanist') {
        for (let n=1;n<=14;n++) {
          c.lineTo((center+bolts[n]*span)*taper[n],tip+reach*(1-n/15));
        }
        c.lineTo(0,tip);
      } else {
        c.quadraticCurveTo(span*(flame ? .26 : .42),tip+reach*.56,center,tip);
      }
      c.strokeStyle = colors[j%4];
      c.globalAlpha = strength*(.4+.075*tier);
      c.lineWidth = unit*(j%2 ? 1 : 1.9);
      c.stroke();
      if (tier>=2 && j%2===0) {
        c.globalAlpha *= .17;
        c.lineWidth = unit*7;
        c.stroke();
        c.globalAlpha /= .17;
      }
      if (hero!=='arcanist') {
        c.quadraticCurveTo(span*(flame ? .04 : .26),tip+reach*.53,0,tip+reach);
        c.fillStyle = c.strokeStyle;
        c.globalAlpha *= .32;
        c.fill();
      }
    }
    if (charged && slow<.8) overdriveTrail(now,side,strength);
    c.restore();
  }

  // After ignition, a procession of spectral weapons climbs each edge.
  // The clock is continuous between keys, so rapid input never pins a pose.
  function overdriveTrail(now,side,strength) {
    const r=min(31*unit,margin*.24);
    const phase=(now-chargeStart)*.37+side*.11;
    const n=width<760 ? 2 : 3;
    const pace=clamp((now-chargeStart)*5)*strength;
    for(let i=0;i<n;i++) {
      const u=(phase+i/n)%1;
      const x=margin*(.45+.17*sin(u*tau+i));
      const y=height*(1.12-1.24*u);
      // The echo retraces the weapon's actual sine path, fanning apart
      // as Flow builds. Reuse the margin lane and skip offscreen heads.
      const lag=.08+.06*flow;
      if (y>height+2*r || y<-height*lag*1.24-2*r) continue;
      const tail=margin*(.45+.17*sin((u-lag)*tau+i));
      const bend=2*margin*(.45+.17*sin((u-lag*.5)*tau+i))-(x+tail)*.5;
      const fall=height*1.24*lag;
      const spread=r*(.09+.16*flow);
      c.strokeStyle=colors[1];
      c.globalAlpha=pace*.52;
      c.lineWidth=unit*1.18;
      c.beginPath();
      c.moveTo(x,y);
      c.quadraticCurveTo(bend+spread,y+fall*.5,tail,y+fall);
      c.moveTo(x,y);
      c.quadraticCurveTo(bend-spread,y+fall*.5,tail-spread*1.35,y+fall*.84);
      c.stroke();
      c.save();
      c.translate(x,y);
      c.globalAlpha=pace*(.53+.42*sin(u*PI));
      c.drawImage(bloom,-r*1.65,-r*1.65,r*3.3,r*3.3);
      // Opaque tinted cores stay visible over the lit parts of the arena.
      c.globalCompositeOperation='source-over';
      c.fillStyle=colors[1];
      c.strokeStyle=light;
      c.lineWidth=unit;
      c.beginPath();
      if (hero==='ranger') {
        c.rotate(.18*cos(u*tau+i));
        c.moveTo(0,-r*1.9);
        c.lineTo(r*.59,-r*.42);
        c.lineTo(r*.09,-r*.82);
        c.lineTo(r*.06,r*.74);
        c.lineTo(r*.39,r*.26);
        c.lineTo(r*.33,r*1.02);
        c.lineTo(0,r*1.53);
        c.lineTo(-r*.33,r*1.02);
        c.lineTo(-r*.39,r*.26);
        c.lineTo(-r*.06,r*.74);
        c.lineTo(-r*.09,-r*.82);
        c.lineTo(-r*.59,-r*.42);
      } else if (hero==='arcanist') {
        c.rotate(phase*3+i);
        c.arc(0,0,r,0,tau);
        c.stroke();
        c.beginPath();
        for (let j=0;j<8;j++) {
          const a=j*PI/4, d=r*(j%2 ? .25 : j%4 ? .82 : 1.38);
          c.lineTo(d*cos(a),d*sin(a));
        }
      } else {
        c.rotate(.54*cos(u*PI*3+i));
        c.moveTo(0,-r*1.95);
        c.lineTo(r*.27,-r*1.3);
        c.lineTo(r*.18,r*.56);
        c.lineTo(r*.76,r*.34);
        c.lineTo(r*.51,r*.79);
        c.lineTo(r*.09,r*.85);
        c.lineTo(0,r*1.64);
        c.lineTo(-r*.09,r*.85);
        c.lineTo(-r*.51,r*.79);
        c.lineTo(-r*.76,r*.34);
        c.lineTo(-r*.18,r*.56);
        c.lineTo(-r*.27,-r*1.3);
      }
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }
  }

  // Each milestone sends two weapon-shaped fans up the edges.
  function fan(side,t) {
    c.save();
    if (side) { c.translate(width,0); c.scale(-1,1); }
    const radius = min(height*.31,width*.2)*(.59+power*.09);
    const span = min(lane+unit*8,radius);
    const y = height*(.63-.34*t);
    const flare = sin(PI*Math.sqrt(t));
    c.translate(0,y);
    if (hero==='arcanist') {
      const r = span*(.26+.47*t);
      c.rotate(t*2.7);
      c.strokeStyle = light;
      c.globalAlpha = .72*flare;
      c.lineWidth = unit*1.8;
      c.beginPath();
      c.arc(0,0,r,0,tau);
      c.moveTo(r*.83,0);
      c.arc(0,0,r*.83,0,tau);
      c.stroke();
      c.drawImage(bloom,-r,-r,r*2,r*2);
      for (let i=0;i<10;i++) {
        c.rotate(tau/10);
        c.strokeStyle = i%2 ? colors[1] : colors[3];
        c.beginPath();
        c.moveTo(r*.64,0);
        c.lineTo(r*.94,-r*.18);
        c.lineTo(r*1.35,0);
        c.drawImage(bloom,r*1.16,-r*.19,r*.38,r*.38);
        c.lineTo(r*.94,r*.18);
        c.closePath();
        c.stroke();
      }
    } else if (hero==='vanguard') {
      // Curved sword cuts, staggered with bright advancing tips.
      for (let i=0;i<3;i++) {
        const q = clamp(t*1.48-i*.14);
        const d = span*(.52+.43*q)*(1-i*.14);
        const v = radius*(.42+.68*q)*(i%2 ? -1 : 1);
        const sign = i===2 ? -1 : 1;
        const base = sign*v*.56;
        c.globalAlpha = .94*sin(PI*q);
        c.fillStyle = colors[(i+2)%4];
        c.beginPath();
        c.moveTo(-2,base);
        c.quadraticCurveTo(d*.78,v*.11,d,-v);
        c.quadraticCurveTo(d*.72,v*.34,-3,base+v*.17);
        c.closePath();
        c.fill();
        const r = unit*(17+power*3);
        c.drawImage(bloom,d-r,-v-r,r*2,r*2);
      }
    } else {
      for (let j=0;j<4+power;j++) {
        const f = j/(4+power);
        const wide = span*(.7+.45*t)*(1-.78*f);
        const reach = radius*(.35+.8*t)*(.5+f);
        c.globalAlpha = flare*(.72-.42*f);
        c.fillStyle = colors[j%4];
        c.beginPath();
        c.moveTo(-2,reach*.29);
        c.quadraticCurveTo(wide*.63,-reach*.24,wide,-reach);
        c.lineTo(wide*.81,-reach*.74);
        c.lineTo(wide*.84,-reach*.61);
        c.quadraticCurveTo(wide*.57,-reach*.12,-2,reach*.47);
        c.closePath();
        c.fill();
      }
    }
    c.restore();
  }

  function frame(ms) {
    pending = 0;
    if (document.hidden || !motion()) return reset();
    const now = ms*.001;
    // Measure the browser clock before deliberately skipping a paint.
    // Otherwise our own 30 Hz throttle can keep a recovered 60 Hz display
    // in low detail forever.
    const delta=now-lastTick;
    if (lastTick && delta>0) {
      slow=clamp(slow+(delta>.020 ? .12 : -.024));
      late=max(0,late+(delta>.047?1:-2));
    }
    lastTick=now;
    const dt = now-last;
    // The first frame of a new keystroke always goes through. Additional
    // decorative frames can run slower than the foreground combat clock.
    const minGap=compact || soft ? .006 : slow>.6 ? .024 : large ? .015 : .011;
    if (last && last>strike && dt<minGap) {
      pending = requestAnimationFrame(frame);
      return;
    }
    last = now;
    clear();
    c.save();
    if (!compact && (left || top)) c.translate(left,top);
    const age = max(0,now-strike);
    const pulse = power && clamp((now-wave)/(.55+power*.048));
    const strength = soft || compact ? 0 : clamp((1.35-age)*1.3)*(.69+.17*energy+.14*clamp(1-age*5));
    // Keep sparse glints in four small batches. Larger fields share the
    // particle ring's submission budget to keep the peak cost bounded.
    const local = large && field.count>=64 && count+field.count<=capacity;
    const airborne = !soft && !compact && field.paint(c,now,local);
    if ((tier || charged) && strength) {
      trails(now,0,strength);
      trails(now,1,strength);
    }
    if (pulse>0 && pulse<1) {
      fan(0,pulse);
      fan(1,pulse);
    }
    sparks(now);
    c.restore();
    dirty = true;
    if (airborne || count || (tier || charged) && strength || power && pulse<1) pending = requestAnimationFrame(frame);
    else reset();
  }

  // Give every key a distinct rising stroke. The life and spread follow
  // typing cadence, while only a few lead sparks carry a long curved tail.
  function launch(px,py,beat,interval,boost,density,headroom) {
    const kind = hero==='arcanist' ? spiral : hero==='ranger' ? leaf : slash;
    const count = soft ? (charged ? 2 : 1) : compact || slow>.7 ? 2 : charged ? 6 : 3 + Number(boost);
    const gain = unit*(soft ? .59 : 1+.17*energy+(charged ? .12 : 0));
    const life = .21 + min(.15,interval*.00038) + .06*flow;
    for (let i=0;i<count;i++) {
      const turn = (beat+i)%2 ? 1 : -1;
      // Pair the heads into crossing cuts, star orbits and leaf arcs.
      const depth = charged ? (i-i%2+1)/count : (i+.5)/count;
      const reach = gain*(boost ? 53 : 37)*(.96+.35*depth);
      const sweep = kind===slash ? 38 : kind===spiral ? 9 : 17;
      // Fan out behind the last letter, keeping the crest in the gap
      // above this row. Long runs have the same number of live strokes.
      const rise = min(reach*1.22,headroom)*(1-.46*depth);
      emit(px,py,-reach*(.22+1.04*depth),-rise,
        gain*(kind===slash ? 4 : 5.2),life*(1+.14*i),
        i===0 ? 2 : i%2 ? 1 : 3,kind,turn*sweep*gain,false,kind===spiral ? PI*.5 : turn*PI*.5);
    }
    const amount = (7+tier*1.4+(boost ? 6 : 0)+energy*3)*density;
    for (let i=0;i<amount;i++) {
      const angle = .18+random()*1.07;
      const v = gain*(78+random()*(132+tier*15));
      const duration = .21+random()*.21;
      const lift = min(v,headroom/duration)*cos(angle);
      emit(px,py,-v*sin(angle),-lift,gain*(1.7+random()*2.3),
        duration,i%4,i%4===0 ? star : i%3 ? ember : needle,min(gain*71,lift/duration),false);
    }
  }

  function fireworks(side,beat,density) {
    const n = Math.ceil((13+power*2)*density);
    const center = margin*.41;
    const y = height*(.26+.18*sin(.87*beat+side*1.4));
    for (let i=0;i<n;i++) {
      const a = i*tau/n+beat*.53;
      const reach = min(margin*.47,unit*64)*(i%2 ? 1 : .61);
      emit(side ? width-center : center,y,cos(a)*reach,sin(a)*reach*.94,
        unit*(i%2 ? 3.3 : 2.7),.5+random()*.27,i%4,
        firework,unit*93,true);
    }
  }

  function hit({now=performance.now(),hero:id='vanguard',streak=0,x,y,miss=false,special=false,final=false,
    space=false,overdrive=false,ignition=false,intensity='full',rhythm,headroom=Infinity}) {
    if (document.hidden || !motion()) return reset();
    if (!width) fit();
    if (!width || !height) return;
    strike = now*.001;
    if (!compact && large && (late>=(width*height>6_000_000 ? 4 : 7) || intensity==='soft')) fitPassage(x,y);
    if (follow) followCaret(x,y);
    if (soft!==(intensity==='soft')) {
      field.reset();
      count=0;
    }
    soft=intensity==='soft';
    const local=compact || soft;
    energy = clamp(rhythm?.energy ?? 0);
    flow = clamp(rhythm?.flow ?? 0);
    const beat = rhythm?.beat || streak;
    const interval = min(800,max(70,rhythm?.interval ?? 160));
    const downbeat = flow>.52 && beat>0 && beat%4===0;
    const next = miss ? 0 : streakTier(streak);
    const rise = next>tier;
    const broken = miss ? tier : 0;
    if (hero!==(miss ? 'break' : id)) {
      count=power=0;
      charged=false;
      palette(id,miss);
    }
    if (miss) count = 0;
    if (miss || local) power = 0;
    if (!charged && overdrive) chargeStart=strike;
    charged=overdrive && !miss;
    tier = next;
    const burst = !miss && (rise || special || final || ignition);
    if (burst && !local) {
      power = final ? 7 : ignition ? 6 : tier + (special ? 1 : 0);
      wave = strike;
    }
    const px = x>=left && x<=left+width ? x-left : width*.5;
    const py = y>=top && y<=top+height ? y-top : height*.67;
    // At high cadences many more strokes are alive at once. Budget for
    // the overlap instead of filling the ring with duplicated edge jets.
    const overlap=clamp((160-interval)/92);
    const density = (1-slow*.52)*(width<760 ? .78 : 1)*(soft ? .48 : 1-overlap*(large ? .57 : .43));
    const boost = burst || space || downbeat;
    if(!local) field.hit(strike,id,colors,tier,beat,energy,boost,miss,density*(large ? .68 : .86),charged);
    if (miss) {
      for(let i=0;i<12*density;i++) {
        const a=.16+random()*1.27;
        const v=unit*(72+random()*114);
        const duration=.22+random()*.19;
        const lift=min(v*cos(a),headroom/duration);
        emit(px,py-unit*6,-v*sin(a),-lift,unit*(2.6+random()*2.9),
          duration,i%3,shard,min(unit*148,lift/duration),false);
      }
    } else {
      launch(px,py-unit*6,beat,interval,boost,density,headroom);
    }
    const amount = miss ? 4+broken*3 : 5+2*tier+3*energy+(boost ? 4+power : 0);
    for (let side=0;side<2;side++) {
      if (local) break;
      if (!miss && (rise || final || ignition || (tier===5 && special))) fireworks(side,beat,density);
      // Two mirrored jets take off at the active baseline. Spaces and
      // regular fourth strokes add a second stream from a higher ledge.
      const jetY = min(height*.94,max(height*.26,py))+margin*.15*sin(beat*1.72);
      const jetX = margin*(.13+.05*cos(beat*1.57+side));
      for (let i=0;i<amount*density;i++) {
        const offset = !miss && i<4 ? jetX+unit*random()*6 : margin*(.04+random()*(miss ? .66 : .38));
        const y0 = i<4 ? jetY+random()*unit*12 : height*(boost && i%2 ? .36+.08*random() : random());
        const vx = (side ? -1 : 1)*margin*(boost ? 1.42 : .86)*random();
        const vy = (miss ? 1 : -1)*unit*(129+random()*(193+tier*38+(boost?158:0)));
        const signature = hero==='arcanist' ? star : hero==='ranger' ? shard : ember;
        const shape = miss ? shard : i%5===0 ? star : i%3 ? needle : signature;
        emit(side ? width-offset : offset,y0,vx,vy,unit*(3.1+random()*4.9),
          .29+random()*.42,i%4,
          shape,miss ? unit*117 : unit*55,true);
      }
    }
    if (!pending) pending = requestAnimationFrame(frame);
  }

  window.addEventListener('resize',refresh);
  window.addEventListener('scroll',refresh,{passive:true});
  viewport?.addEventListener('resize',refresh);
  viewport?.addEventListener('scroll',refresh);
  document.addEventListener('visibilitychange',refresh);
  return {hit,reset,refresh};
}
