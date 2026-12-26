// A second, batched layer for the whole viewport. Each impulse travels
// through a persistent cloud of motes, rather than spawning another canvas
// or a timer for each spark. The sky and two edge lanes never cross the text.
const {min,max,sin,cos,PI,abs} = Math;
const tau = 2*PI;
const frac = x => x-Math.floor(x);
const clamp = x => min(1,max(0,x));
const capacity = 240;

export function sparkField() {
  const waves = Array.from({length:6},()=>({time:-Infinity}));
  const active = new Array(waves.length);
  let activeCount=0, sampledAt;
  const seeds = Array.from({length:capacity},(_,i)=>({
    x:frac(.124+i*.61803399), y:frac(.417+i*.381966*i+.147*i),
    spin:tau*frac(.41*i+.1037*i*i), speed:.58+frac(i*.3149)*.82,
    edge:i%5<2, right:(i%5===1), band:i%3,
  }));
  for(const seed of seeds) seed.pace=1.06+seed.speed*.08;
  let width,height,high,low,side,unit,limit=0,end=0,next=0;
  let ink,miss,hero,charged,power=0;
  function reset(){
    limit=end=next=power=0;
    sampledAt=undefined;
    for(const wave of waves) wave.time=-Infinity;
  }
  function fit(w,h,top,bottom,lane,scale){
    width=w; height=h;
    high=max(0,top);
    low=min(h,bottom);
    side=min(w*.158,lane*.84);
    unit=scale;
  }
  function hit(time,id,colors,tier,beat,energy,burst,broken,density,overdrive) {
    if(miss!==broken || id!==hero || time>=end) reset();
    hero=id; miss=broken;
    ink=colors;
    charged=overdrive && !broken;
    const wave=waves[next];
    next=(next+1)%waves.length;
    wave.time=time;
    wave.gain=(burst ? 1 : .59)+energy*.32;
    wave.accent=burst && !broken;
    wave.length=broken ? .55 : .78-energy*.24;
    wave.spin=beat%2 ? 1 : -1;
    sampledAt=undefined;
    end=time+(broken ? .53 : burst ? 1.21 : .86);
    power=broken ? .45 : min(1,.25+tier*.102+energy*.16+(burst ? .24 : 0)+(overdrive ? .22 : 0));
    limit=min(capacity,Math.floor((45+power*195)*density));
  }

  // Time and duration are shared by every mote. Normalise only the active
  // waves once per frame, including hits that arrive on the same timestamp.
  function prepare(time) {
    sampledAt=time;
    activeCount=0;
    for(const wave of waves) {
      if(wave.time===-Infinity) continue;
      const age=(time-wave.time)/wave.length;
      if(age<0 || age>1) continue;
      wave.age=age;
      active[activeCount++]=wave;
    }
  }

  // The wavefront lights the particles in sequence. A mistake sends
  // the wake back from the ward, shattering the upward currents.
  function sample(i,time,out) {
    if(sampledAt!==time) prepare(time);
    const seed=seeds[i];
    const drift=time*seed.speed;
    const dir=miss ? -1 : 1;
    const u=seed.edge ? (seed.right ? .92 : .08) :
      frac(seed.x+time*.073*seed.speed+.011*cos(seed.spin+time*1.7));
    const distance=abs(u-(miss ? .79 : .21));
    let kick=0,twist=0,focus=0;
    for(let j=0;j<activeCount;j++){
      const wave=active[j];
      const delta=(wave.age*seed.pace-distance)*5.6;
      if(delta<=-1 || delta>=1) continue;
      const amount=wave.gain*(1-delta*delta);
      kick+=amount;
      twist+=amount*wave.spin;
      if (wave.accent) focus=max(focus,amount);
    }
    const crest=min(1,kick);
    const a=seed.spin+time*seed.speed*2.1;
    let x,y,dx,dy;
    if(seed.edge) {
      const v=frac(seed.y-drift*.21*dir);
      const bend=sin(a+v*7+twist*.42);
      x=side*(.5+.31*bend+crest*.13);
      y=height*v;
      dx=cos(a+v*7)*.31;
      if(seed.right) {x=width-x;dx=-dx;}
      dy=-dir;
    } else {
      // Orbit two counter-rotating streams around the route of the bolt.
      const spiral=a+u*7+seed.band*2.1+twist*.68;
      const bend=sin(PI*u);
      const centre=.52-.09*bend;
      let v=centre+(.21+.09*power)*sin(spiral)+(seed.y-.5)*.19;
      dy=.56*cos(spiral);
      // A space, fourth beat or ability pulls the cloud into a moving
      // formation. Bend only the sparks the pulse is passing through.
      if (focus) {
        const mix=min(1,focus)*.84;
        const strand=seed.band-1;
        let arc,slope;
        if (hero==='arcanist') {
          const turn=u*tau*1.15+strand*tau/3;
          arc=.24*sin(turn);
          slope=.49*cos(turn);
        } else if (hero==='ranger') {
          // Three lines of wind converge as they reach the ward.
          arc=strand*(.29-.31*u)-.09*bend;
          slope=-.12*strand-.11*cos(u*PI);
        } else {
          const tilt=seed.band===0 ? -1 : 1;
          arc=(.52*u-.26)*tilt-.11*bend+strand*.065;
          slope=.26*tilt-.12*cos(u*PI);
        }
        v+=(centre+arc-v)*mix;
        dy+=(slope-dy)*mix;
      }
      x=width*u;
      y=high+(low-high)*clamp(v-crest*.051*dir);
      dx=dir;
    }
    const pulse=.61+.39*sin(a*2+seed.spin);
    const size=unit*(.74+.61*seed.speed+.86*pulse+crest*1.82)*(.69+.47*power);
    out.x=x; out.y=y;
    out.vx=dx*size; out.vy=dy*size;
    out.length=.86+crest*2.8+(hero==='ranger' ? .84 : 0)+focus*3.5;
    out.width=size*(hero==='arcanist' ? .46 : .31);
    out.glint=!miss && crest>.5 && i%7<2;
  }

  // Four contiguous ink runs. On dense displays, keeping each contour
  // local avoids rasterizing viewport-sized paths for distant specks.
  // Saturated bursts fall back to one fill per ink to bound submission.
  const p={};
  function paint(c,time,local=false){
    if(!limit || time>=end) return false;
    c.save();
    for(let band=0;band<4;band++) {
      if(!local) c.beginPath();
      c.fillStyle=ink[band];
      c.globalAlpha=clamp((end-time)*3.5)*(.41+.42*power)*(band===3 ? .83 : 1);
      for(let i=band;i<limit;i+=4){
        if(!seeds[i].edge && high>=low) continue;
        if(local) c.beginPath();
        sample(i,time,p);
        const {x,y,vx,vy,length,width:r}=p;
        const n=r/(Math.sqrt(vx*vx+vy*vy)||1);
        const dx=vy*n,dy=-vx*n;
        c.moveTo(x+vx,y+vy);
        c.lineTo(x+dx,y+dy);
        if(hero==='ranger' && !miss) c.lineTo(x-vx*.57,y-vy*.57);
        c.lineTo(x-vx*length,y-vy*length);
        c.lineTo(x-dx,y-dy);
        c.closePath();
        if(p.glint && charged && hero==='ranger') {
          // A swept arrowhead leads each green streak.
          c.moveTo(x+vx*2,y+vy*2);
          c.lineTo(x-vx+dx*4,y-vy+dy*4);
          c.lineTo(x,y);
          c.lineTo(x-vx-dx*4,y-vy-dy*4);
          c.closePath();
        } else if(p.glint && charged && hero==='vanguard') {
          // Flame cuts travel in pairs on the same trajectory.
          c.moveTo(x+dx*3,y+dy*3);
          c.lineTo(x+dx*5-vx*1.65,y+dy*5-vy*1.65);
          c.lineTo(x+dx*3-vx*3,y+dy*3-vy*3);
          c.closePath();
        } else if(p.glint) {
          const scale=hero==='arcanist' ? 5.6 : 3.3;
          c.moveTo(x+dx*scale,y+dy*scale);
          c.lineTo(x+vx*.36,y+vy*.36);
          c.lineTo(x-dx*scale,y-dy*scale);
          c.lineTo(x-vx*.36,y-vy*.36);
          c.closePath();
          if (charged) {
            // Two smaller diagonals make an eight-point violet star.
            for (let j=-1;j<=1;j+=2) {
              const ax=vx*1.1+dx*2.5*j, ay=vy*1.1+dy*2.5*j;
              c.moveTo(x+ax,y+ay);
              c.lineTo(x-ay*.15,y+ax*.15);
              c.lineTo(x-ax,y-ay);
              c.lineTo(x+ay*.15,y-ax*.15);
              c.closePath();
            }
          }
        }
        if(local) c.fill();
      }
      if(!local) c.fill();
    }
    c.restore();
    return true;
  }
  return {reset,fit,hit,paint,sample,get count(){return limit;}};
}
