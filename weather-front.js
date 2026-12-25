// A fixed one-dimensional pressure field links the distant landscape to
// the near weather. Sampling it takes the same time for every raindrop,
// regardless of how many keystrokes are crossing the scene.
const {sin,cos,PI,min,max,abs} = Math;
const clamp = n => min(1,max(0,n));
const slots = 8;
const resolution = 96;

export function createFront() {
  const field = new Float32Array(resolution+1);
  const waves = Array.from({length:slots},()=>({active:false}));
  let cursor=0, count=0, blocked=false;
  function reset() {
    field.fill(0);
    for (const wave of waves) wave.active=false;
    count=cursor=0;
    blocked=false;
  }
  function hit(time,correct,rhythm={},accent=false,hero,light) {
    const energy=clamp(rhythm.energy ?? .2);
    const flow=clamp(rhythm.flow ?? 0);
    const pace=clamp((800-(rhythm.interval ?? 350))/730);
    const strong=accent || (rhythm.beat>0 && rhythm.beat%4===0);
    const wave=waves[cursor];
    cursor=(cursor+1)%slots;
    if (!wave.active) count++;
    const recovery=correct && blocked;
    blocked=!correct;
    wave.active=true;
    wave.start=time;
    wave.duration=correct ? .94-.32*pace-.09*energy : .63;
    wave.direction=correct ? 1 : -1;
    wave.color=hero?.color;
    wave.light=light;
    wave.strength=clamp(.41+.21*flow+.23*energy+(strong || recovery || blocked ? .27:0));
    wave.width=.098+.048*flow+(strong ? .033:0);
    wave.offset=cursor*2.4;
    wave.fork=strong || recovery;
  }
  function advance(time) {
    if (!count) return;
    field.fill(0);
    for (const wave of waves) {
      if (!wave.active) continue;
      const t=clamp((time-wave.start)/wave.duration);
      if (t>=1) {
        count--;
        wave.active=false;
        continue;
      }
      const x=wave.direction>0 ? .06+t : .94-t;
      const radius=wave.width;
      const level=wave.strength*min(1,t*10,(1-t)*5);
      wave.x=x;
      wave.age=t;
      wave.level=level;
      const a=max(0,Math.ceil((x-radius)*resolution));
      const b=min(resolution,Math.floor((x+radius)*resolution));
      for (let i=a;i<=b;i++) {
        const u=(i/resolution-x)/radius;
        field[i]+=wave.direction*level*(1-u*u)**2;
      }
    }
  }
  function sample(x) {
    if (!count || x<=0 || x>=1) return 0;
    const i=x*resolution;
    const a=i|0;
    return min(1,max(-1,field[a]+(field[a+1]-field[a])*(i-a)));
  }
  function draw(s) {
    if (!count) return;
    const {c}=s;
    c.save();
    c.lineCap='round';
    // Coalesce overlapping wakes at extreme input rates. Every wave still
    // influences the physics and the layers below the hero and opponent.
    const gain=1/Math.sqrt(max(1,count*.58));
    for (const wave of waves) if (wave.active) stratus(s,wave,wave.level*gain);
    c.restore();
  }
  // Only the small, already integrated pressure field and visible crests
  // cross threads. Textures stay resident in the renderer that uses them.
  function snapshot() {
    if (!count) return null;
    const crests=[];
    for (const wave of waves) if (wave.active) {
      const {x,age,offset,direction,fork,color,level}=wave;
      crests.push({x,age,offset,direction,fork,color,level});
    }
    return {field,crests};
  }
  function restore(frame, light) {
    if (!frame && !count) return;
    count=frame?.crests.length ?? 0;
    if (count) field.set(frame.field);
    for (let i=0;i<slots;i++) {
      const wave=waves[i];
      wave.active=i<count;
      if (wave.active) {
        Object.assign(wave,frame.crests[i]);
        wave.light=wave.color && light(wave.color);
      }
    }
  }
  return {hit,advance,draw,sample,reset,snapshot,restore,get count(){return count;}};
}

// Each family of weather draws a different wake at the crest of the field.
// The tip crosses the world from left to right. The trailing points retrace
// the same path, with settling ash, forked cloud light, or airborne petals.
function stratus(s,wave,level) {
  const {c,w,h,ink,index,u,weather,glow,warning}=s;
  const {x,age,offset,direction,fork}=wave;
  const storm=weather==='rain' || weather==='lightning';
  const orbit=weather==='stars' || weather==='aurora' || weather==='fireflies';
  const fire=weather==='embers' || weather==='dust';
  const miss=direction<0;
  const hue=miss ? '#ff829b' : wave.color ?? ink;
  const bloom=(miss ? warning : wave.light) ?? glow;
  const n=fork ? 13:9;
  const k=index*.83+offset;
  const altitude=.3+.153*sin(k);
  const stretch=min(.27*w,.81*h)*(fork ? 1.06:.84);
  const rad=h*(.051+.055*level);
  const curve=fire ? 2.9:orbit ? 2.1:3.65;
  const phase=age*curve*PI+k;
  const headX=x*w;
  const headY=h*(altitude+.08*cos(phase)+.036*sin(phase*1.8));
  c.globalAlpha=level*.64;
  c.drawImage(bloom,headX-rad*1.8,headY-rad*.45,rad*3.6,rad*.9);
  c.strokeStyle=hue;
  c.fillStyle=hue;
  for (let j=0;j<(fork ? 2:1);j++) {
    let lastX=headX, lastY=headY;
    for (let i=1;i<=n;i++) {
      const along=i/n;
      const a=phase-curve*PI*along*stretch/w;
      const high=cos(a-1.1)*along;
      const px=headX-direction*stretch*along;
      const py=h*(altitude+.08*cos(a)+.036*sin(a*1.8)) +
        rad*(j ? high*1.55 : 0) + (storm ? u*sin(k+i*5.1)*8 : fire ? rad*along*along : 0);
      const strength=level*(1-along)*(j ? .61:1);
      c.globalAlpha=strength*(storm ? .85:.57);
      c.lineWidth=u*(storm ? 1.5:.8)+strength*(orbit ? 1:1.6);
      c.beginPath();
      c.moveTo(lastX,lastY);
      c.lineTo(px,py);
      if (storm && i%4===2) {
        c.lineTo(px+u*4,py+u*7);
        c.lineTo(px-u*11,py+u*12);
      }
      c.stroke();
      if (!j) {
        const r=u*(1.4+strength*3.6);
        const dy=py+rad*along*sin(i*5+k)*.83;
        if (orbit && i%2) {
          c.globalAlpha=strength;
          c.drawImage(bloom,px-r*4,dy-r*4,r*8,r*8);
          c.fillRect(px-r,dy-r*.15,r*2,r*.3);
          c.fillRect(px-r*.15,dy-r,r*.3,r*2);
        } else if (fire || storm) {
          c.globalAlpha=strength*.92;
          c.fillRect(px,dy-r,r*.61,r*1.9);
        } else if (!orbit && i%2) {
          c.globalAlpha=strength*.9;
          c.beginPath();
          c.ellipse(px,dy,r*1.55,r*(.23+.32*abs(sin(phase+i))),phase+i,0,2*PI);
          c.fill();
        }
      }
      lastX=px;
      lastY=py;
    }
  }
}
