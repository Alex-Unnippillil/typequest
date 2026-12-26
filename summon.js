import {poseImage} from './poses.js';
import {drawSprite} from './sprite-manifest.js';

const {PI,sin,cos,max,min} = Math;
const tau=PI*2;
const clamp=v=>min(1,max(0,v));
const ease=t=>t*t*(3-2*t);

// Eight distinct drawings per cycle. Columns have alternating widths
// because the source painting is 1774 pixels wide.
const columns=[0,443,887,1331,1774];
export function spiritCel(id,seconds) {
  const speed = id==='vanguard' ? 13 : id==='arcanist' ? 12 : 18;
  const i=Math.floor(max(0,seconds)*speed)%8;
  const col=i%4, row=i>>2;
  return {i,x:columns[col],y:row*443,w:columns[col+1]-columns[col],h:443+row};
}

export function spiritSprite(c,hero,seconds,x,y,size,alpha) {
  const sheet = poseImage(hero.id+'-spirit');
  if(!sheet) return;
  const frame=spiritCel(hero.id,seconds);
  c.save();
  c.globalAlpha=alpha;
  c.imageSmoothingEnabled=true;
  drawSprite(c,sheet,frame.x,frame.y,frame.w,frame.h,x-size/2,y-size/2,size,size);
  c.restore();
}

// One active spirit. The clock pauses under a rune portrait. Counter
// hits immediately cancel flight, and a new ignition can replace it.
export function summonTrack(){
  let active=null;
  function hit(hero,magic,streak,ignition,stageArt,overdrive,miss,now) {
    if(miss) {active=null;return;}
    if(!ignition && (active || !stageArt && streak%20!==5)) return;
    active={hero,magic,overdrive,last:now,elapsed:0,duration:overdrive ? 1.36 : 1.12};
  }
  function advance(dt,covered,now) {
    if(!active) return null;
    const elapsed=now==null || active.last==null ? dt : Math.max(0,now-active.last);
    active.last=now;
    if(covered) return null;
    active.elapsed+=elapsed;
    if(active.elapsed>=active.duration) active=null;
    return active;
  }
  return {hit,advance,reset(){active=null;},get active(){return !!active;}};
}

export function flight(id,t,w,h,hot) {
  const u=clamp((t-.088)/.76);
  const travel=.52*u+.48*ease(u);
  const x=w*(.275+.409*travel);
  const arch=4*travel*(1-travel);
  const bob=id==='vanguard' ? -.092*arch+.019*sin(tau*1.61*t) :
    id==='ranger' ? -.074*arch-.045*sin(tau*2.28*t)**2 :
    -.077*arch+.042*sin(tau*1.54*t);
  const y=h*(.471+bob);
  const envelope=clamp(t/.145)*clamp((.97-t)/.16);
  const size=min(w*.239,h*.71)*(hot ? 1.14 : 1)*(.72+.28*ease(envelope));
  return {x,y,size,envelope};
}

function ring(c,x,y,r,t,ink,warm) {
  c.save();
  c.translate(x,y);
  c.scale(.55,1);
  c.rotate(t*PI);
  c.strokeStyle=ink;
  c.lineWidth=max(1,r*.014);
  c.beginPath();
  c.arc(0,0,r,0,tau);
  c.moveTo(r*.83,0);
  c.arc(0,0,r*.83,0,tau);
  c.stroke();
  c.fillStyle=warm;
  c.beginPath();
  for(let j=0;j<16;j++){
    const a=j*tau/16, u=cos(a)*r,v=sin(a)*r;
    const q=j%2 ? .93 : 1.24;
    c.moveTo(q*u,q*v);
    c.lineTo(.91*u-.055*v,.91*v+.055*u);
    c.lineTo(.71*u,.71*v);
    c.lineTo(.91*u+.055*v,.91*v-.055*u);
    c.closePath();
  }
  c.fill();
  c.restore();
}

// Traces previously occupied positions. The foot of a leaping wolf,
// the flame feathers and the dragon's tail sit at different heights.
function stream(c,a,w,h,t,size,side) {
  const {hero,overdrive}=a;
  const spread=hero.id==='vanguard' ? .11 : hero.id==='ranger' ? .062 : .15;
  c.beginPath();
  for(let n=0;n<=15;n++){
    const f=n/15;
    const v=max(0,t-f*.33);
    const {x,y}=flight(hero.id,v,w,h,overdrive);
    const turn=sin(f*5.7+t*tau*2.8);
    const px=x-size*(.1+.39*f), py=y+size*(side*spread*turn+(hero.id==='ranger' ? .094 : .04));
    if(n===0)c.moveTo(px,py);
    else c.lineTo(px,py);
  }
  c.lineWidth=size*.034;
  c.globalAlpha*=.32;
  c.strokeStyle=hero.deep;
  c.stroke();
  c.globalAlpha*=2.2;
  c.lineWidth=size*.006;
  c.strokeStyle=hero.color;
  c.stroke();
}

// Echo the spirit's silhouette behind the painted cel. The open centre
// keeps its face and gestures visible against a bright sky.
function mantle(c,hero,x,y,size,t,envelope) {
  c.save();
  c.translate(x,y);
  c.scale(size,size);
  c.globalAlpha=.78*envelope;
  c.fillStyle=hero.deep;
  c.strokeStyle=hero.color;
  c.lineWidth=.009;
  c.beginPath();
  if(hero.id==='arcanist') {
    // A pair of interlocking orbits spin behind the dragon.
    for(let i=0;i<2;i++) {
      const tilt=(i===0 ? 1:-1)*(.52+.18*sin(t*tau));
      const r=.43+.045*cos(t*tau*2);
      c.moveTo(r*cos(tilt),r*sin(tilt));
      c.ellipse(0,0,r,.115,tilt,0,tau);
    }
  } else if(hero.id==='ranger') {
    // Leap-synchronised blades of grass peel away under the wolf.
    for(let i=0;i<5;i++) {
      const px=.14-.092*i, dy=.21+.046*sin(t*tau*2.28-i);
      c.moveTo(px,.073);
      c.quadraticCurveTo(px-.12,dy,px-.417,dy+.036);
      c.quadraticCurveTo(px-.16,dy-.08,px,.073);
    }
    c.fill();
  } else {
    // The phoenix fans a second set of flame feathers mid-flight.
    for(let i=0;i<7;i++) {
      const px=-.08-i*.075, py=-.4+.054*i+.058*sin(t*tau*1.61-i*.57);
      c.moveTo(-.03,.03);
      c.quadraticCurveTo(px+.08,-.15,px,py);
      c.quadraticCurveTo(px-.03,-.08,-.03,.03);
    }
    c.fill();
  }
  c.stroke();
  c.restore();
}

export function drawSummon(c,a,w,h,halo,detail=true) {
  const {hero,elapsed,overdrive,duration}=a;
  const t=elapsed/duration;
  const {x,y,size,envelope}=flight(hero.id,t,w,h,overdrive);
  c.save();
  c.globalCompositeOperation='lighter';
  const tail=clamp(1-t*2.4);
  if(tail>0){
    c.globalAlpha=.72*sin(tail*PI);
    ring(c,w*.274,h*.463,size*(.39-.23*tail),t,hero.color,hero.deep);
  }
  c.globalAlpha=envelope*.7;
  stream(c,a,w,h,t,size,-1);
  c.globalAlpha=envelope*.7;
  stream(c,a,w,h,t,size,1);
  c.globalAlpha=.43*envelope;
  c.drawImage(halo,x-size*.75,y-size*.44,size*1.5,size*.88);
  c.globalCompositeOperation='source-over';
  if(overdrive && detail && envelope>0) mantle(c,hero,x,y,size,t,envelope);
  spiritSprite(c,hero,elapsed,x,y,size,envelope*.98);

  // Composite solid colour first so the impact stays legible in daylight.
  const crash=clamp((t-.7)/.30);
  const impact=sin(crash*PI);
  if(crash>0){
    const px=w*.704,py=h*.444;
    c.globalAlpha=impact*.76;
    ring(c,px,py,size*(.13+.41*crash),-t,hero.deep,hero.color);
    c.drawImage(halo,px-size*.94,py-size*.094,size*1.88,size*.188);
    c.fillStyle=hero.color;
    c.beginPath();
    for(let i=0;i<24;i++){
      const angle=tau*i/24+crash*.53;
      const dx=cos(angle)*size,dy=sin(angle)*size;
      const dist=.12+crash*(i%2 ? .52 : .31);
      c.moveTo(px+dx*dist,py+dy*dist);
      c.lineTo(px+dx*(dist-.12)+dy*.012,py+dy*(dist-.12)-dx*.012);
      c.lineTo(px+dx*(dist-.1)-dy*.012,py+dy*(dist-.1)+dx*.012);
      c.closePath();
    }
    c.fill();
  }
  c.restore();
}
