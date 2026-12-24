import { heroes, heroFor } from './heroes.js';
import { drawHero } from './player.js';
import { warmPoses } from './poses.js';

const active = new WeakMap();
const {PI,sin,cos,round,min,max} = Math;
const span = (t,a,b)=>max(0,min(1,(t-a)/(b-a)));
const ease = t=>1-(1-t)**3;
const gold = '#ffcc55', cream = '#fff8c0';

function glow(c,x,y,r,color) {
  const g = c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(1,color+'00');
  c.fillStyle=g;
  c.fillRect(x-r,y-r,2*r,2*r);
}

function firework(c,x,y,r,t,color) {
  if (!t || t===1) return;
  c.save();
  c.globalAlpha = 1-t*t;
  glow(c,x,y,r*(1-t)*.6,color);
  for(let i=0;i<26;i++) {
    const a=i*2*PI/26;
    for(let j=0;j<4;j++) {
      const u=max(0,t-j*.036);
      const d=ease(u)*r*(i%2 ? .62:1);
      c.fillStyle=j ? color : cream;
      const size=j ? 1 : 2;
      c.fillRect(round(x+cos(a)*d),round(y+sin(a)*d+u*u*32),size,size);
    }
  }
  c.restore();
}

function stars(c,ms) {
  for(let i=0;i<8;i++) {
    const t=span(ms,370+i*240,800+i*240);
    const x=round(236+(i-3.5)*42), y=round(19+(i-3.5)**2*1.66);
    const flash=sin(t*PI);
    c.save();
    c.translate(x,y);
    glow(c,0,0,14+flash*11,t ? '#ffbd28':'#281636');
    c.rotate((1-ease(t))*PI*.4);
    c.beginPath();
    for(let j=0;j<10;j++) {
      const a=j*PI/5;
      const r=(j%2 ? .49:1)*(6+3*t+5*flash);
      c.lineTo(sin(a)*r,-cos(a)*r);
    }
    c.closePath();
    c.lineWidth=1.3;
    c.strokeStyle=t ? cream:'#dbb68a';
    c.fillStyle=t ? gold:'#402749';
    c.fill();
    c.stroke();
    if(t) {
      c.fillStyle=cream;
      c.fillRect(-1,-4,2,7);
      c.fillRect(-3,-1,6,2);
    }
    c.restore();
  }
}

function paint(c,image,party,ms) {
  // Fixed artboard coordinates keep each chapter star clear of the portraits.
  c.setTransform(c.canvas.width/472,0,0,c.canvas.height/200,0,0);
  const dawn=ease(span(ms,0,2130));
  const sky=c.createLinearGradient(0,0,0,200);
  sky.addColorStop(0,'#28154a');
  sky.addColorStop(.69,'#ff9987');
  sky.addColorStop(1,'#341641');
  c.fillStyle=sky;
  c.fillRect(0,0,472,200);
  if (image.naturalWidth) {
    c.imageSmoothingEnabled=false;
    const sw=770+62*dawn;
    c.drawImage(image,8,1093,sw,sw/2.36,0,0,472,200);
  }
  const shade=c.createLinearGradient(0,0,0,200);
  shade.addColorStop(0,'#160933f0');
  shade.addColorStop(.42,'#1c12423d');
  shade.addColorStop(.76,'#27133863');
  shade.addColorStop(1,'#0c0c24ed');
  c.fillStyle=shade;
  c.fillRect(0,0,472,200);
  c.fillStyle='rgba(17,9,54,'+(.57*(1-dawn))+')';
  c.fillRect(0,0,472,200);
  glow(c,57,97,54+17*dawn,'#ffda7e');
  firework(c,61,61,40,span(ms,430,1370),'#ffd170');
  firework(c,415,63,45,span(ms,1000,1920),'#66f8ff');
  firework(c,110,61,46,span(ms,1600,2650),'#ff94dd');
  firework(c,367,55,52,span(ms,1980,3000),'#ffcc55');
  stars(c,ms);

  c.fillStyle='#271933';
  c.fillRect(0,148,472,52);
  for(let i=0;i<12;i++) {
    c.fillStyle=i%2 ? '#6b415d':'#82516a';
    c.fillRect(i*40,149,39,15);
    c.fillStyle='#462944';
    c.fillRect(i*40,169,39,14);
    c.fillStyle=gold;
    c.fillRect(i*40,166,39,2);
  }
  c.fillStyle=cream;
  c.fillRect(0,148,472,1);
  c.imageSmoothingEnabled=true;
  party.forEach((hero,i)=>{
    const center=i===2;
    const t=ease(span(ms,100+i*180,1030+i*180));
    const x=center ? 236 : i ? 346+83*(1-t):126-83*(1-t);
    const y=center ? 186-19*(1-t):159;
    const height=center ? 130*t+103*(1-t):100;
    c.save();
    c.globalAlpha=.33;
    glow(c,x,y-height*.48,height*.73,hero.color);
    c.globalAlpha=.88;
    c.fillStyle='#140b28';
    c.beginPath();
    c.ellipse(x,y,height*.36,6,0,0,PI*2);
    c.fill();
    c.globalAlpha=1;
    c.translate(x,y);
    if(i===1) c.scale(-1,1);
    const pose=t<1 && !center ? 'run' : ms<1780+i*180 ? 'idle' : 'victory';
    drawHero(c,hero.id,{x:0,y:0,height,pose,stride:ms/395,t:1});
    c.restore();
  });
  for(let i=0;i<56;i++) {
    const t=(i*.618+min(1,ms/3000)*1.43)%1;
    c.globalAlpha=sin(PI*t)*(.84-.48*dawn);
    c.fillStyle=i%3 ? cream : gold;
    c.fillRect(round(((i*179)%472)+9*sin(i+t*8)),round(193-t*117),2,2);
  }
  c.globalAlpha=1;
}

export async function playFinale(canvas,heroId,animate) {
  const c=canvas?.getContext('2d');
  if(!c || !canvas.isConnected) return;
  const leader=heroFor(heroId);
  const party=[...heroes.filter(h=>h!==leader),leader];
  const token={};
  active.set(canvas,token);
  const dialog=canvas.closest('dialog');
  const visible=()=>canvas.isConnected && (!dialog || dialog.open) && active.get(canvas)===token;
  const width=round((canvas.clientWidth || 400)*min(2,window.devicePixelRatio || 1));
  canvas.width=width;
  canvas.height=round(width/2.36);
  const image=new Image();
  image.decoding='async';
  image.src=new URL('./assets/road-1.webp',import.meta.url);
  const assets=[image.decode().catch(()=>{}),...party.map(h=>warmPoses(h.id))];
  if (animate) assets.push(warmPoses('stride'));
  paint(c,image,party,animate ? 0 : 3000);
  await Promise.all(assets);
  if(!visible()) return;
  if(!animate) return paint(c,image,party,3000);
  const start=performance.now();
  function frame(now) {
    if(!visible()) return;
    const ms=span(now-start,0,3000)*3000;
    paint(c,image,party,ms);
    if(ms<3000) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
