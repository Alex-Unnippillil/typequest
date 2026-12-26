// Speeds and positions are CSS pixels. One bounded ring serves the muzzle,
// contact and team strikes. Oldest decoration is overwritten first. No
// per-frame particle objects, transforms, gradients, or per-spark fills.
const capacity=128;
const {sin,cos,min,max,PI}=Math;
const steel=0,arcane=1,wind=2;
const classes={vanguard:steel,arcanist:arcane,ranger:wind};
const colors=['#ff7036','#d3acff','#52ed93','#ffd077','#fffce7'];
const budget={key:3,word:6,special:10,impact:4,heavy:13,finisher:24};
const clamp=x=>min(1,max(0,x));

// A spinning flake of steel, a faceted four-point star or a leaf with
// a recurved tip. Project into the current basis directly in path space.
function mark(c,p,x,y,u,v,r) {
  const dx=u*r,dy=v*r;
  const q=p.width;
  c.moveTo(x+dx,y+dy);
  if (p.id===arcane) {
    c.lineTo(x+q*(dx-dy),y+q*(dy+dx));
    c.lineTo(x-dy*.78,y+dx*.78);
    c.lineTo(x-q*(dx+dy),y-q*(dy-dx));
    c.lineTo(x-dx,y-dy);
    c.lineTo(x-q*(dx-dy),y-q*(dy+dx));
    c.lineTo(x+dy*.78,y-dx*.78);
    c.lineTo(x+q*(dx+dy),y+q*(dy-dx));
  } else if (p.id===wind) {
    c.quadraticCurveTo(x+.36*dx-q*dy,y+.36*dy+q*dx,x-dx,y-dy);
    c.quadraticCurveTo(x-.15*dx+q*dy,y-.15*dy-q*dx,x+dx,y+dy);
  } else {
    c.lineTo(x+.56*dx-q*dy,y+.56*dy+q*dx);
    c.lineTo(x-dx,y-dy);
    c.lineTo(x+.21*dx+q*dy,y+.21*dy-q*dx);
  }
  c.closePath();
}

export function createStrikeParticles() {
  const pool=Array.from({length:capacity},()=>({start:-Infinity,life:0}));
  const heads=new Int16Array(colors.length);
  let write=0,serial=0,until=-Infinity;

  function emit({hero,x,y,vx,vy,now,combo,kind='key',full=true}) {
    if (!hero) return;
    const id=classes[hero.id];
    const mage=id===arcane, bow=id===wind;
    const contact=kind==='impact' || kind==='heavy' || kind==='finisher';
    const power=kind==='heavy' || kind==='special' || kind==='finisher' || combo?.empowered;
    const tier=clamp((combo?.tier ?? 0)/5);
    const quality=clamp(combo?.quality ?? .55);
    const pace=clamp((combo?.rollingWpm ?? 60)/160);
    const speed=Math.hypot(vx,vy);
    const scale=min(1.72,max(.62,Math.sqrt(speed/1520)));
    const axis=Math.atan2(vy,vx);
    const intensity=(.76+.36*quality+.27*tier)*(power ? 1.42 : 1);
    const count=Math.round((budget[kind]+tier*3+(combo?.promoted ? 4 : 0))*(full ? 1 : .33));
    const phase=(serial++*.61803399)%1;
    for (let i=0;i<count;i++) {
      const p=pool[write];
      write=(write+1)%capacity;
      const jitter=(phase+i*.381966)%1;
      const side=i%2 ? 1 : -1;
      const spread=side*(.11+.74*jitter)*(bow ? .62 : mage ? 1.47 : 1);
      // Rebound from the struck surface. Every third fragment follows
      // through, so the moving point of contact reads through the spray.
      const back=contact && i%3!==0;
      const angle=axis+(back ? PI : 0)+spread;
      const speed=(81+191*jitter+65*pace)*scale*intensity;
      p.start=now;
      p.life=(.165+.099*jitter)*(power ? 1.7 : 1);
      p.x=x; p.y=y;
      p.vx=cos(angle)*speed;
      p.vy=sin(angle)*speed-(id===steel ? 64 : 14)*scale;
      p.drag=mage ? 5.8 : bow ? 3.6 : 2.8;
      p.gravity=(mage ? -34 : bow ? 112 : 734)*scale;
      p.orbit=(mage ? 11 : bow ? 4 : 0)*scale*intensity;
      p.phase=phase*6.28+i*2.4;
      p.turn=angle;
      p.spin=side*(mage ? 2.1 : bow ? 3.6 : .3)*(1.1+jitter+.43*tier);
      p.length=(mage ? 4 : bow ? 5.7 : 6.6)*(1.25-.54*jitter)*scale*intensity;
      p.width=mage ? .19+.05*tier : bow ? .43+.31*tier : .13+.1*tier;
      p.id=id;
      p.distant=i%3!==0 && full;
      p.bin=i%4===1 ? 4 : i%4===2 ? 3 : id;
      until=max(until,now+p.life);
    }
  }

  function paint(c,now,full=true) {
    if (now>=until) return false;
    heads.fill(-1);
    for (let i=0;i<capacity;i++) {
      const p=pool[i], age=now-p.start;
      if (age<0 || age>=p.life || (!full && p.distant)) continue;
      p.next=heads[p.bin];
      heads[p.bin]=i;
    }
    c.save();
    c.globalAlpha=.91;
    for (let b=0;b<heads.length;b++) {
      if (heads[b]<0) continue;
      c.fillStyle=colors[b];
      c.beginPath();
      for (let i=heads[b];i>=0;) {
        const p=pool[i];
        const age=now-p.start, t=age/p.life;
        // Analytic drag keeps the same trajectory at 30 and 240 Hz.
        const travel=(1-Math.exp(-p.drag*age))/p.drag;
        const orbit=p.orbit*sin(PI*t), turn=p.phase+t*5.2;
        const x=p.x+p.vx*travel+orbit*cos(turn);
        const y=p.y+p.vy*travel+orbit*sin(turn)+.5*p.gravity*age*age;
        const a=p.turn+p.spin*age;
        const r=p.length*(1-t*t)*(.51+.49*min(1,7*t));
        mark(c,p,x,y,cos(a),sin(a),r);
        i=p.next;
      }
      c.fill();
    }
    c.restore();
    return true;
  }

  function reset() {
    for (const p of pool) p.start=-Infinity;
    serial=write=0;
    until=-Infinity;
  }
  return {emit,paint,reset};
}
