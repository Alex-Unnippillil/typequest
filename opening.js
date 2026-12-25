import {drawHero} from './player.js';
import {heroPlacement, heroFor} from './heroes.js';
import {warmPoses, poseImage} from './poses.js';
import {spiritSprite} from './summon.js';
import {playSound, stopSceneSounds} from './sounds.js';

const tau = Math.PI*2;
const {sin, cos, min, max} = Math;
const unit = n => min(1,max(0,n));
const ease = n => unit(n)**2*(3-2*unit(n));
const mix = (a,b,t) => a+(b-a)*t;
const phase = (t,start,duration) => ease((t-start)/duration);
const fraction = n => n-Math.floor(n);
const gold = '#ffcd6a';
const pearl = '#fffae7';
// The open spine moves relative to the cover as it unfolds. Align the
// bottom of the binding in each drawing, including the ribbon.
const pivots = [194,579,966,1343,201,578,960,1342,194,578,961,1345];
const bottoms = [317,316,317,317,655,652,650,650,992,992,992,992];
export const openingLength = 3120;
const cues = [[362,'slash'],[1075,'break'],[1680,'arrival'],[2710,'step']];

// Sample the same timeline on very fast displays and after a missed frame.
// A late audio cue expires instead of playing on top of the next one.
export function openingFrame(ms) {
  const arrival = unit((ms-2060)/650);
  const frame = min(11, Math.floor(unit((ms-250)/866)*12));
  return {
    frame, arrival, wipe:phase(ms,1540,925),
    story:phase(ms,24,240)*(1-phase(ms,1420,360)),
    release:phase(ms,995,560), burst:unit((ms-1040)/1420),
    pose:ms<2060 ? 'run' : ms<2710 ? 'leap' : ms<2910 ? 'land' : 'idle',
    landing:unit((ms-2710)/410),
  };
}

function fit(canvas,c,w,h,maxPixels) {
  const density = min(window.devicePixelRatio||1,2,Math.sqrt(maxPixels/(w*h)));
  const W = max(1, Math.round(w*density)), H = max(1, Math.round(h*density));
  if(canvas.width!==W || canvas.height!==H) {
    canvas.width=W;
    canvas.height=H;
  }
  c.setTransform(W/w,0,0,H/h,0,0);
  c.clearRect(0,0,w,h);
}

function glint(c,x,y,r,color) {
  c.beginPath();
  for (let j=0;j<8;j++) {
    const a=j*tau/8, length=j%2 ? r*.19 : r;
    c.lineTo(x+cos(a)*length,y+sin(a)*length*1.36);
  }
  c.fillStyle=color;
  c.fill();
}

function light(c,x,y,r,color) {
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color);
  glow.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=glow;
  c.fillRect(x-r,y-r,2*r,2*r);
}

function dust(c,w,h,time,amount) {
  c.save();
  for(let i=0;i<amount;i++) {
    const z=fraction(i*.77213);
    const x=w*fraction(i*.61803)+sin(time*.54+i)*22;
    const y=h*fraction(i*.3927-time*(.017+z*.036));
    const pulse=.5+.5*sin(time*2.1+i*17);
    c.globalAlpha=.13+.78*pulse;
    glint(c,x,y,(i%9 ? 1.35 : 4)*(.5+z)*(.6+pulse),i%4 ? gold : pearl);
  }
  c.restore();
}

// Only the selected companion needs an animation loop. Stop immediately
// when the dialog is replaced, reduced motion turns on, or play begins.
export function illustrateRoster(panel, motion, full) {
  const sky=panel.querySelector('.library-lights');
  const preview=document.createElement('canvas');
  preview.className='companion';
  preview.setAttribute('aria-hidden','true');
  const ink=preview.getContext('2d'), c=sky?.getContext('2d');
  let hero, start, handle;
  const select=card=>{
    if (!motion() || !full() || hero?.id===card.dataset.hero) return;
    hero=heroFor(card.dataset.hero);
    warmPoses(hero.id+'-spirit');
    warmPoses(hero.id);
    card.append(preview);
    start=performance.now();
  };
  const cards=panel.querySelectorAll('.hero-choice');
  for (const card of cards) {
    card.addEventListener('focus',()=>select(card));
    card.addEventListener('pointerenter',()=>select(card));
  }
  select(panel.querySelector('.hero-choice:focus')||cards[0]);
  function paint(now) {
    if (!motion() || !panel.open || !cards[0].isConnected) return;
    if (c && full()) {
      const w=sky.clientWidth,h=sky.clientHeight;
      if(w && h) {
        fit(sky,c,w,h,1800000);
        dust(c,w,h,now/1000,w>700 ? 100 : 42);
      }
    }
    if(hero && preview.clientWidth) {
      const size=preview.clientWidth, t=max(0,now-start)*.001;
      fit(preview,ink,size,size,128000);
      light(ink,size*.5,size*.55,size*.5,hero.deep+'70');
      spiritSprite(ink,hero,t,size*.5,size*(.5+.036*sin(t*3)),size*.95,phase(t,0,.22));
    }
    handle=requestAnimationFrame(paint);
  }
  if (motion() && full()) handle=requestAnimationFrame(paint);
  return ()=>cancelAnimationFrame(handle);
}

function astrolabe(c,x,y,r,time,hero) {
  c.save();
  c.translate(x,y);
  light(c,0,0,r*1.19,'#12092eef');
  light(c,0,0,r*.91,hero.deep+'99');
  c.lineWidth=1.35;
  for(let j=0;j<3;j++){
    const radius=r*[.82,.92,1][j];
    c.rotate(time*(j===1 ? -.82 : .48));
    c.strokeStyle=j===1 ? hero.color : gold;
    c.beginPath(); c.arc(0,0,radius,0,tau); c.stroke();
    const n=[12,6,84][j];
    for(let k=0;k<n;k++){
      c.rotate(tau/n);
      if(j===0) glint(c,0,-radius,r*.028,pearl);
      else if(j===1) {
        c.beginPath(); c.moveTo(-radius*.5,-radius*.86);
        c.lineTo(0,-radius*1.08); c.lineTo(radius*.5,-radius*.86); c.stroke();
      } else c.fillRect(-.9,-radius,1.8,r*(k%7 ? .032 : .084));
    }
  }
  c.restore();
}

// A line drawing occupies the same pivot if a slow or interrupted
// connection hasn't delivered the painted book yet.
function inkBook(c,i,hero) {
  const fold=phase(i,0,5);
  for (const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    const width=97+64*fold;
    c.beginPath();
    c.moveTo(0,-17);
    c.quadraticCurveTo(width*.45,-47,width,-30);
    c.lineTo(width,-208);
    c.quadraticCurveTo(width*.5,-225,0,-187);
    c.closePath();
    c.fillStyle=fold>.55 ? '#ffe9bc' : '#1c3373';
    c.fill();c.strokeStyle=gold;c.lineWidth=6;c.stroke();
    c.strokeStyle=fold>.55 ? '#b57a4c' : pearl;c.lineWidth=2;
    for(let y=-152;y<-50;y+=15){
      c.beginPath();c.moveTo(14,y);
      c.quadraticCurveTo(width*.5,y-20,width-15,y-14);c.stroke();
    }
    c.restore();
  }
  glint(c,0,-111,49,hero.color);
}

function book(c,hero,ms,w,h,f) {
  const x=w*.5, y=h*.46;
  const r=min(w*.395,h*.325);
  const t=ms*.001;
  const swell=phase(ms,0,490);
  const size=r*(.54+.46*swell+.17*f.release);
  c.save();
  c.globalAlpha=(1-phase(ms,1320,360))*phase(ms,0,165);
  astrolabe(c,x,y,size,t+f.release*1.1,hero);
  const image=poseImage('grimoire');
  const i=f.frame;
  c.translate(x,y+size*(.54+.032*sin(t*5)-.156*f.release));
  c.rotate(-.15*(1-swell)+.038*sin(t*4));
  const scale=size/224;
  c.scale(scale,scale);
  const left=(i%4)*384, top=[0,342,680][i>>2];
  const height=bottoms[i]+3-top;
  if (image) c.drawImage(image,left,top,384,height,left-pivots[i],-height,384,height);
  else inkBook(c,i,hero);
  c.restore();

  if (f.release>0) {
    c.save();
    c.translate(x,y);
    c.globalAlpha=sin(Math.PI*f.release)*.83;
    c.globalCompositeOperation='lighter';
    for(let i=0;i<22;i++) {
      c.rotate(tau/22);
      c.beginPath(); c.moveTo(0,0);
      const reach=r*(1+fraction(i*.412))*(.5+f.release);
      c.lineTo(-r*.018,reach); c.lineTo(r*.024,reach);
      c.fillStyle=i%2 ? '#ffca5d60' : hero.color+'4a'; c.fill();
    }
    light(c,0,0,r*1.22,'#fff7ca');
    c.restore();
  }
}

// Project the four corners of a free sheet independently as it tumbles
// toward the viewer. Its ruling turns with the paper.
function pages(c,w,h,f,hero,full) {
  if (!f.burst || f.burst===1) return;
  c.save();
  for(let i=0;i<(full ? 32 : 8);i++) {
    const t=unit((f.burst-fraction(i*.67)*.24)*1.35);
    if(t===0 || t===1) continue;
    const a=i*2.39996+t*.59, phi=t*9+i*71;
    const r=t*(.45+.7*t), s=min(w,h)*(.019+.053*t);
    const x=w*(.5+r*cos(a)), y=h*(.46+r*sin(a)+.21*t*t);
    const point=(u,v)=>{
      const depth=1/(1+.22*(u*sin(phi)+v*cos(phi*.57)));
      const dx=.72*u*cos(phi), dy=v*sin(phi*.57)+.72*u*sin(phi)*cos(phi*.57);
      c.lineTo(x+s*(dx*cos(a)-dy*sin(a))*depth,y+s*(dx*sin(a)+dy*cos(a))*depth);
    };
    c.globalAlpha=unit(t*9)*unit(6*(1-t));
    c.beginPath();
    point(-1,-1);point(1,-1);point(1,1);point(-1,1);c.closePath();
    c.fillStyle=cos(phi)*sin(phi*.57)>0 ? pearl : '#e8bc75';
    c.fill(); c.strokeStyle=gold; c.stroke();
    c.strokeStyle='#a855365e';
    for(let v=-.65;v<.75;v+=.29) {
      c.beginPath();point(-.52,v);point(.52,v);c.stroke();
    }
    if (full) glint(c,x+s*1.7,y+s,s*.23,hero.color);
  }
  c.restore();
}

function reveal(c,archive,w,h,ms,f,hero,full) {
  if(f.wipe===1) return;
  // Pull the two edges of the same diagonal seam apart, exposing the
  // actual stage behind the canvas. No second copy of the battle.
  const slope=h*.22, edge=(h+slope)*.502*f.wipe;
  c.save();
  if(edge) {
    c.beginPath();
    for(const dir of [1,-1]) {
      const top=h/2+dir*edge;
      c.moveTo(0,top+slope/2); c.lineTo(w,top-slope/2);
      c.lineTo(w,dir===1 ? h : 0); c.lineTo(0,dir===1 ? h : 0); c.closePath();
    }
    c.clip();
  }
  c.fillStyle='#110e29';c.fillRect(0,0,w,h);
  if(archive.complete && archive.naturalWidth) {
    const zoom=max(w/archive.naturalWidth,h/archive.naturalHeight)*(1+.000064*ms+.14*f.wipe);
    const W=archive.naturalWidth*zoom,H=archive.naturalHeight*zoom;
    c.drawImage(archive,(w-W)/2,(h-H)/2,W,H);
  }
  c.fillStyle='#0c0a2659'; c.fillRect(0,0,w,h);
  if (full) dust(c,w,h,ms*.001,88);
  book(c,hero,ms,w,h,f);
  c.restore();
  if (edge) for(const dir of [1,-1]) {
    const y=h/2+dir*edge;
    c.save();
    c.translate(0,y+slope/2);
    c.transform(1,-slope/w,0,1,0,0);
    const beam=c.createLinearGradient(0,-27,0,27);
    beam.addColorStop(0,hero.deep+'00');beam.addColorStop(.45,hero.color);
    beam.addColorStop(.5,pearl);beam.addColorStop(.55,gold);beam.addColorStop(1,gold+'00');
    c.fillStyle=beam;c.fillRect(0,-27,w,54);
    c.fillStyle=pearl;c.fillRect(0,-1.8,w,3.6);
    if(full)for(let i=1;i<36;i++)
      glint(c,w*fraction(i*.754+dir*f.wipe*.11),40*sin(i+ms*.01),2+i%6,pearl);
    c.restore();
  }
}

function arrive(c,rect,hero,ms,now,f,full) {
  if(ms<1630) return;
  const rig=heroPlacement(rect.width,rect.height,hero.id);
  const run=unit((ms-1630)/430);
  const h=rig.height;
  const x=rect.left+rig.x, y=rect.top+rig.y;
  const left=mix(-.6*h,x*.36,run);
  const px=mix(left,x,1-(1-f.arrival)**1.45);
  const py=y-4*f.arrival*(1-f.arrival)*min(h*.36,(y-h)*.84);
  if (full && ms<2910) {
    const fly=ease((ms-1630)/1240);
    spiritSprite(c,hero,ms/1000,px+h*(.16+fly*.85),py-h*(.7+.38*sin(fly*Math.PI)),h*.76,sin(fly*Math.PI));
  }
  const u=f.landing;
  if (u>0) {
    c.save(); c.translate(x,y);
    c.globalAlpha=sin(Math.PI*u**.5);
    light(c,0,0,.56*h,hero.deep+'c0');
    c.beginPath();c.ellipse(0,0,h*(.13+u*.53),h*(.02+u*.11),0,0,tau);
    c.strokeStyle=hero.color;c.lineWidth=3*(1-u);c.stroke();
    if (full)for(let i=0;i<22;i++) {
      const v=i*2.4;
      glint(c,cos(v)*h*.65*u,-h*u*(1.1-u)*(.85+sin(v)*.59),h*.018,i%2 ? hero.color : pearl);
    }
    c.restore();
  }
  drawHero(c,hero.id,{x:px,y:py,height:h,pose:f.pose,t:unit((ms-2710)/200),
    stride:f.pose==='idle' ? now/1660 : ms/378});
}

export function createOpening(el,stage,full) {
  const canvas=el.querySelector('canvas'), c=canvas.getContext('2d');
  const story=el.querySelector('.opening-story');
  const archive=new Image();
  let handle, start, hero, active=false, last;
  function warm() {
    if(!archive.src) {
      archive.decoding='async';
      archive.src=new URL('./assets/archive.webp',import.meta.url);
    }
    warmPoses('grimoire');
    warmPoses('stride');
  }
  function stop() {
    if (!active) return;
    active=false;
    cancelAnimationFrame(handle);
    stopSceneSounds();
    el.hidden=true;
    document.body.classList.remove('opening');
    canvas.width=canvas.height=1;
  }
  function frame(now) {
    if(!active) return;
    try { paint(now); }
    catch(error) {
      stop();
      console.warn('Skipping the opening',error);
    }
  }
  function paint(now) {
    const ms=max(0,now-start);
    if(ms>=openingLength || document.hidden) return stop();
    const w=el.clientWidth,h=el.clientHeight;
    if(!w || !h) return stop();
    const f=openingFrame(ms);
    fit(canvas,c,w,h,4600000);
    reveal(c,archive,w,h,ms,f,hero,full());
    pages(c,w,h,f,hero,full());
    arrive(c,stage.getBoundingClientRect(),hero,ms,now,f,full());
    story.style.opacity=f.story;
    el.classList.toggle('unveiled',f.wipe>.73);
    for (const [at,cue] of cues) if(last<at && ms>=at && ms-at<95) playSound(cue);
    last=ms;
    handle=requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop()});
  return {
    get active(){return active}, warm, stop,
    play(chosen,word,touch) {
      if(!c) return;
      stop();
      warm();
      hero=chosen;
      active=true;
      document.body.classList.add('opening');
      el.hidden=false;
      el.querySelector('button span').textContent=touch ? 'Tap to type' : 'Type “'+word+'” or skip';
      start=performance.now();
      last=-1;
      frame(start);
    },
  };
}
