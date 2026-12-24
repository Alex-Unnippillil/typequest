// Streak effects are visual only. Each hit updates one small pool and schedules
// the next paint. A pause, a hidden tab or inactivity stops the animation.
const { min, max, sin, cos, PI, random } = Math;
const tau = 2 * PI;
const clamp = n => max(0,min(1,n));
const palettes = {
  vanguard: ['#ff3928','#ff8b26','#ffe776'],
  arcanist: ['#883cff','#ec65ff','#a6cbff'],
  ranger: ['#08ca9e','#2affd8','#dbff67'],
};
const shattered = ['#f22250','#ff525c','#ffd6b8'];
const capacity = 320;

export function streakTier(streak) {
  return streak >= 50 ? 5 : streak >= 35 ? 4 : streak >= 20 ? 3 :
    streak >= 10 ? 2 : streak >= 5 ? 1 : 0;
}

export function createSurge(canvas, motion) {
  const c = canvas?.getContext('2d',{alpha:true});
  if (!c) {
    const noop = () => {};
    return {hit:noop,refresh:noop,reset:noop};
  }
  const pool = Array.from({length:capacity}, () => ({}));
  const viewport = window.visualViewport;
  const bloom = document.createElement('canvas');
  bloom.width = bloom.height = 40;
  const glow = bloom.getContext('2d');
  let width=0, height=0, left=0, top=0, unit, margin, lane;
  let pending=0, last=0, count=0, overwrite=0, slow=0;
  let tier=0, hero='', colors, light, edge;
  let strike=0, wave=0, boss='', power=0, dirty=false;

  function reset() {
    if (pending) cancelAnimationFrame(pending);
    pending = count = overwrite = tier = last = power = 0;
    if (dirty) c.clearRect(left,top,width,height);
    dirty = false;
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
    const ratio = min(window.devicePixelRatio || 1,1.75,Math.sqrt(2_000_000/(w*h)));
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
    hero = '';
  }

  function palette(id,miss) {
    hero = miss ? 'break' : id;
    colors = miss ? shattered : palettes[id] || palettes.vanguard;
    const ink = colors[0];
    light = colors[2];
    if (glow) {
      glow.clearRect(0,0,40,40);
      const radial = glow.createRadialGradient(20,20,0,20,20,20);
      radial.addColorStop(0,'#fff9e9');
      radial.addColorStop(.16,colors[1]+'ad');
      radial.addColorStop(.45,ink+'42');
      radial.addColorStop(1,ink+'00');
      glow.fillStyle = radial;
      glow.fillRect(0,0,40,40);
    }
    edge = c.createLinearGradient(0,0,margin,0);
    edge.addColorStop(0,colors[1]+'c0');
    edge.addColorStop(.18,ink+'7b');
    edge.addColorStop(1,ink+'00');
  }

  // Typed letters, side jets and shattering fragments share this hard cap.
  // Recycle slots in place, prioritizing new feedback under rapid input.
  function emit(x,y,vx,vy,size,life,color,shape,gravity,side) {
    const p = count < capacity ? pool[count++] : pool[(overwrite++)%capacity];
    p.x=x; p.y=y; p.vx=vx; p.vy=vy; p.size=size; p.life=life; p.color=color;
    p.shape=shape; p.gravity=gravity; p.side=side; p.start=strike;
    p.spin = random()*tau;
  }

  function sparks(now) {
    for (let i=count-1;i>=0;i--) {
      const p = pool[i];
      const age = max(0,now-p.start);
      const t = age/p.life;
      if (t>=1) {
        pool[i] = pool[--count];
        pool[count] = p;
        continue;
      }
      const x = p.x + age*p.vx;
      const y = p.y + age*(p.vy + age*p.gravity);
      const size = p.size*(1-t*t);
      const k = p.side ? clamp(1.2 - min(x,width-x)/margin) : 1;
      if (k<=0) continue;
      c.globalAlpha = k*(1-t);
      c.fillStyle = p.color;
      if (p.shape===1 || p.shape===3 || !p.side && p.size>3) {
        const r = size*(p.side ? 3.6 : 2.2);
        c.drawImage(bloom,x-r,y-r,2*r,2*r);
      }
      if (p.shape===0) {
        c.fillRect(x-size*.42,y-size*.42,size,size);
        continue;
      }
      c.beginPath();
      if (p.shape===1) {
        // A four-point glint, twinkling as it fades.
        const r = size*(1.2+.6*cos(t*9+p.spin)), d = r*.2;
        c.moveTo(x,y-r*1.3);
        c.lineTo(x+d,y-d); c.lineTo(x+r,y); c.lineTo(x+d,y+d);
        c.lineTo(x,y+r*1.3);
        c.lineTo(x-d,y+d); c.lineTo(x-r,y); c.lineTo(x-d,y-d);
      } else if (p.shape===2) {
        // Hot needle with its tail aligned to instantaneous velocity.
        const dx = p.vx*.03, dy = (p.vy+age*2*p.gravity)*.03;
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
    c.fillStyle = edge;
    c.fillRect(0,0,margin,height);
    const layers = 1+tier;
    for (let j=0;j<layers;j++) {
      const f = now*(.58+j*.082)+j*1.381+side*.26;
      const tip = height*(1.22-1.73*(f%1));
      const reach = height*(.2 + .045*tier);
      const span = margin*(.34+.54*(j+1)/layers);
      const center = span*(.52+.2*sin(3*f));
      const flame = hero==='vanguard';
      c.beginPath();
      c.moveTo(0,tip+reach);
      if (hero==='arcanist') {
        for (let n=1;n<=14;n++) {
          const offset = (n%2 ? .15 : -.15) + .17*sin(n*3.5+now*14);
          c.lineTo((center+offset*span)*sin(PI*n/15),tip+reach*(1-n/15));
        }
        c.lineTo(0,tip);
      } else {
        c.quadraticCurveTo(span*(flame ? .26 : .42),tip+reach*.56,center,tip);
      }
      c.strokeStyle = j%3===1 ? boss : colors[j%3];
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
    c.restore();
  }

  // Each milestone sends two fans up the edges. The shape language mirrors
  // the chosen weapon and the boss contributes its own colors to the flare.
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
        c.strokeStyle = i%2 ? colors[1] : boss;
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
        c.fillStyle = [light,boss,colors[1]][i];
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
        c.fillStyle = j%3 ? colors[j%3] : boss;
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
    // Skip excess frames on high-refresh displays without ever deferring
    // the first frame after a new keystroke. Reduce spawn rate under load.
    const dt = now-last;
    if (last && last>strike && dt<.006) {
      pending = requestAnimationFrame(frame);
      return;
    }
    if (last && dt>0) slow = clamp(slow+(dt>.032 ? .1 : -.045));
    last = now;
    c.clearRect(left,top,width,height);
    c.save();
    c.translate(left,top);
    const age = max(0,now-strike);
    const pulse = power && clamp((now-wave)/(.55+power*.048));
    const strength = clamp((1.35-age)*1.3)*(.75+.25*clamp(1-age*5));
    if (tier && strength) {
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
    if (count || tier && strength || power && pulse<1) pending = requestAnimationFrame(frame);
    else reset();
  }

  function hit({hero:id='vanguard',streak=0,magic,x,y,miss=false,special=false,final=false}) {
    if (document.hidden || !motion()) return reset();
    if (!width) fit();
    if (!width || !height) return;
    strike = performance.now()*.001;
    const next = miss ? 0 : streakTier(streak);
    const rise = next>tier;
    const broken = miss ? tier : 0;
    if (miss) { count = 0; power = 0; }
    if (hero!==(miss ? 'break' : id)) palette(id,miss);
    tier = next;
    boss = magic?.color || light;
    const rare = magic?.accent || light;
    const burst = !miss && (rise || special || final);
    if (burst) {
      power = final ? 7 : tier + (special ? 1 : 0);
      wave = strike;
    }
    const px = x>=left && x<=left+width ? x-left : width*.5;
    const py = y>=top && y<=top+height ? y-top : height*.67;
    const density = (1-slow*.54)*(width<760 ? .78 : 1);
    const local = (miss ? 8 : 5+tier*1.7+(burst ? 8 : 0))*density;
    for (let i=0;i<local;i++) {
      const a = (random()-.5)*(miss ? 3.5 : 2.5);
      const v = unit*(74+random()*(124+tier*18));
      const color = miss ? shattered[i%3] : i%4===0 ? rare : i%4===1 ? boss : colors[i%3];
      emit(px,py,v*sin(a),-v*cos(a),unit*(2.4+random()*2.8),.23+random()*.25,
        color,miss ? 3 : i%4===0 ? 1 : i%3===0 ? 2 : 0,unit*126,false);
    }
    const amount = miss ? broken*4 : 2*tier+(burst ? 9+power*3 : 0);
    for (let side=0;side<2;side++) {
      for (let i=0;i<amount*density;i++) {
        const offset = margin*(.04+random()*(miss ? .66 : .38));
        const y0 = height*(burst && i%2 ? .58+.08*random() : random());
        const vx = (side ? -1 : 1)*margin*(burst ? 1.42 : .72)*random();
        const vy = (miss ? 1 : -1)*unit*(86+random()*(141+tier*41+(burst?204:0)));
        const signature = hero==='arcanist' ? 1 : hero==='ranger' ? 3 : 0;
        const shape = miss ? 3 : i%5===0 ? 1 : i%3 ? 2 : signature;
        emit(side ? width-offset : offset,y0,vx,vy,unit*(3.1+random()*5.7),
          .29+random()*.47,miss ? shattered[i%3] : i%3 ? colors[i%3] : boss,
          shape,miss ? unit*117 : unit*55,true);
      }
    }
    if (!pending) pending = requestAnimationFrame(frame);
  }

  window.addEventListener('resize',refresh);
  viewport?.addEventListener('resize',refresh);
  viewport?.addEventListener('scroll',refresh);
  document.addEventListener('visibilitychange',refresh);
  return {hit,reset,refresh};
}
