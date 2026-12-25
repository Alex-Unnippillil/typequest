// A 100-unit archer rig. The bow grip, arrow nock and two boot soles drive
// the joints, so the string stays in the fingers even through the crouch.
import { heroFor } from './heroes.js';

const { sin, cos, atan2, max, min, hypot, sqrt, PI } = Math;
const tau = PI * 2;
const mix = (a,b,w) => a + (b-a)*w;
function ease(a,b,t) {
  const u = max(0,min(1,(t-a)/(b-a)));
  return u*u*(3-2*u);
}

const ink = '#101127', shadow = '#22203b', blue = '#394361', slate = '#667893';
const pine = '#073340', green = '#075950', teal = '#079274', leaf = '#32c598', mint = '#9bfed2';
const bark = '#3a1b25', hide = '#77402b', boot = '#a86132', sun = '#df8d50', tan = '#ffbb73';
const brass = '#bd7024', gold = '#ffc34b', light = '#fff29a';
const {deep:emerald, color:glow} = heroFor('ranger');
const white = '#f3ffff';

function art(...layers) {
  let shapes;
  return c => {
    if (!shapes) {
      shapes = [];
      for (let i=0;i<layers.length;i+=2) shapes.push([layers[i],new Path2D(layers[i+1])]);
    }
    for (const [color,path] of shapes) {
      c.fillStyle = color;
      c.fill(path);
    }
  };
}

function put(c,shape,x,y,angle=0,sy=1) {
  c.save();
  c.translate(x,y);
  if (angle) c.rotate(angle);
  if (sy!==1) c.scale(1,sy);
  shape(c);
  c.restore();
}

// The gold edge of the hood is a single silhouette around the shaded face.
const hood = art(
  ink,'M-14 3L-12-6L-17-8L-14-13L-11-21L-6-26L1-28L8-27L15-21L20-15L15-12L14-7L16-5L14-4L11 2L3 5L-6 5Z',
  pine,'M-13 2L-11-7L-15-9L-10-21L-5-25L2-27L9-25L17-16L7-9L3 3L-6 3Z',
  green,'M-14-9L-10-21L-5-25L1-27L9-25L16-16L5-13L-1-9L-5-2L-11 1L-7-11Z',
  teal,'M-12-13L-9-21L-4-25L2-27L9-25L15-18L6-17L0-14L-5-7L-3-15Z',
  leaf,'M-10-18L-8-22L-4-25L3-27L8-25L13-20L5-22L0-21L-6-16L-5-20Z',
  mint,'M-5-24L2-27L8-25L10-23L3-25Z',
  teal,'M-12-2L-8-9L-8-4ZM-5-6L0-13L-3-7L-9 1Z',
  ink,'M0-7L4-14L10-17L17-17L18-14L14-12L13-5L11 2L5 3Z',
  brass,'M-2 1L0-9L4-15L11-19L17-18L19-15L12-15L6-12L3-8L2-2Z',
  gold,'M0-7L4-15L11-19L16-18L19-15L12-17L7-14L3-11Z',
  light,'M9-18L12-19L16-18L19-15L13-17Z',
  hide,'M4-9L8-12L14-13L13-9L15-6L12-4L6-5Z',
  tan,'M6-10L13-12V-9L14-6L10-5L6-7Z',
  ink,'M5-11L10-10L14-12L13-8L9-7L5-9Z',
  emerald,'M6-10L10-9L13-11L12-8L9-7Z',
  white,'M8-9L12-10L11-8H9Z',
  ink,'M3-7L8-6L13-8L15-6L12 1L7 3L1-1Z',
  green,'M3-6L8-5L14-7L13-4L9-2L5-3Z',
  teal,'M5-5L13-7L11-5L8-4ZM6-2L13-4L11-2L9-1Z',
  gold,'M-5-6L-2-10L0-7L-3-3Z',
  light,'M-4-7L-2-9L-1-7L-3-6Z'
);
const chest = art(
  ink,'M-12-26L-6-30H5L11-26L12-19L9-10L12 1L5 5L-10 4L-14 1L-10-10L-13-18Z',
  green,'M-10-25L8-26L11-20L8-11L10 0L-11 3L-8-8Z',
  bark,'M-10-23L7-25L11-17L8-10L8-4L-7-5L-9-14Z',
  hide,'M-10-22L8-24L10-18L8-13L1-11L-8-16Z',
  boot,'M-3-22L7-23L10-18L7-14L3-13L-4-16Z',
  sun,'M4-19L8-22L10-18L7-15H5Z',
  gold,'M-3-16L3-14L10-18L8-15L3-12Z',
  hide,'M-8-13L1-10L7-12L6-9L1-8L-8-10Z',
  ink,'M-12-25L-8-27L9-9L7-5Z',
  boot,'M-11-25L-8-25L8-9L6-7Z',
  gold,'M-4-17L-1-20L2-16L-1-13Z',
  light,'M-2-18L0-17L-1-15L-3-17Z',
  green,'M-8 1L7-1L14 10L5 15L0 10L-8 14L-17 8Z',
  teal,'M-9 2L-4 3L-9 12L-15 8ZM0 3L8 0L11 9L5 13Z',
  leaf,'M4 3L7 2L10 8L8 10ZM-9 3L-7 4L-12 9L-14 8Z',
  gold,'M-16 7L-9 10L-4 6L-8 12ZM2 8L6 11L12 8L6 14Z',
  ink,'M-12-7L4-5L11-8L12-2L4 2L-12-1Z',
  boot,'M-11-6L4-4L10-6V-3L4 0L-11-2Z',
  gold,'M1-5L5-7L9-5L7 0L3 1L1-1Z',
  green,'M3-4L5-5L7-4L6-2L4-1Z',
  mint,'M4-4H6V-3H4Z',
  bark,'M-12-5L-5-4L-6 3L-13 1Z',
  sun,'M-11-4L-6-3V-1L-10-2Z'
);
const cowl = art(
  ink,'M-12-4L-5-2L3-3L12-6L13 1L10 5L11 8L6 10L-7 5L-15 3Z',
  green,'M-11-3L-4-1L4-2L11-5L12 1L9 4L10 7L6 9L-11 4L-13 1Z',
  teal,'M-11-3L-3-1L4-1L11-4V0L4 2L-9 0ZM-7 3L6 4L11 1L9 5L4 6Z',
  leaf,'M-9-2L2 0L11-4L9-1L4 1ZM2 5L9 4L6 6Z',
  mint,'M7-2L11-4L9-2Z',
  gold,'M-11 2L-6 0L-4 4L-8 7Z'
);
const quiver = art(
  ink,'M-6-37L7-38L6-28L4 0L-4 2L-6-14Z',
  bark,'M-5-35H6L3 0L-3 1Z',
  hide,'M-4-33L4-34L2-2L-2-1Z',
  boot,'M-4-31L0-32L-1-6L-3-9Z',
  brass,'M-6-36L6-37V-32L-5-31ZM-4-11L4-12V-9L-4-8Z',
  light,'M-6-36L6-37V-35L-6-34ZM-4-11L2-12V-11L-4-10Z',
  gold,'M-4-26L0-30L4-27L0-22Z',
  green,'M-2-26L0-28L2-26L0-24Z'
);
const fletching = art(
  ink,'M-1 1L-1-8L-3-12L-3-21L0-19L3-21L3-12L1-8L1 1Z',
  gold,'M-1 0L-1-15H0L1 0Z',
  teal,'M-2-12V-19L0-17L2-19V-12L0-9Z',
  mint,'M-2-15V-19L0-17L2-19V-17L0-14ZM0-11L-2-14L1-12Z'
);
const shoulder = art(
  ink,'M-10 3L-10-3L-6-8L3-9L9-4L10 1L7 4L3 8L-4 6Z',
  bark,'M-9 2V-3L-5-7L2-8L8-4L9 1L4 6L-5 5Z',
  boot,'M-8 1L-7-4L-4-7L1-7L7-4L8 0L4 3L-1 1Z',
  gold,'M-9 2L-6-6L-1-8L4-7L8-3L3-5L0-6L-4-5ZM-7 3L-1 1L6 3L3 6L-1 3Z',
  sun,'M-1-5L5-4L7-1L1-2Z',
  light,'M-3-7L2-8L6-6L0-6ZM0 1L5 3L3 4Z',
  teal,'M-5-2L-2-5L1-2L-2 1Z',
  mint,'M-3-3H-1V-1H-3Z'
);
const sleeve = art(
  ink,'M-6-1H5L6 6L4 17L-4 18L-6 9Z',
  pine,'M-5 1L4 0L5 6L3 15L-3 16Z',
  teal,'M0 3L4 3L4 9L2 13L0 10Z',
  hide,'M-5 8L5 6L4 10L-4 12Z',
  gold,'M-4 8L5 6L4 8L-2 10Z'
);
const glove = art(
  ink,'M-4-3L1-5L5-2L5 6L3 15H-4L-5 9Z',
  hide,'M-3-2L1-4L4-1L3 13H-3Z',
  boot,'M-2 1L4-1L3 11L1 13Z',
  sun,'M1 2L3 1L2 9Z',
  gold,'M-4-1L4-2V1L-4 2ZM-3 11L3 10V12L-3 13Z',
  light,'M0-2H4V-1H0Z',
  bark,'M-3 6L4 4L4 6L-3 8Z'
);
const fist = art(
  ink,'M-4-3L-1-5L4-4L5 0L3 4L-2 5L-5 2Z',
  hide,'M-4-1L0-4L4-3L4 1L1 3L-3 3Z',
  sun,'M-3-1L-1-4L3-3L4-1L1-2Z',
  tan,'M2-2L4-1V1H2Z'
);
const pants = art(
  ink,'M-6 0L6 0L7 9L4 20L-4 22L-7 10Z',
  shadow,'M-5 1L5 2L6 10L3 19H-3Z',
  blue,'M-3 3L4 3L6 11L3 17L1 17L2 11L-3 9Z',
  hide,'M-6 10L6 9L5 13L-5 14Z',
  gold,'M1 10L5 9V11H1Z'
);
const calf = art(
  ink,'M-6-3L-1-6L6-4L6 7L3 20L-4 21L-6 9Z',
  bark,'M-5-2L-1-5L5-3L4 6L2 19L-3 20Z',
  hide,'M-4-3L1-4L5-2L4 5L1 17L-2 17Z',
  boot,'M0-1L4-1L4 7L1 15Z',
  brass,'M-5 2L-1-4L5-2L4 2L1 6L-1 6Z',
  gold,'M-4 1L-1-4L5-2V0L0 4ZM-3 14L3 12V14L-3 16Z',
  light,'M-1-3L4-2V0L1 1Z',
  teal,'M-5 6L1 8L4 6L3 9L0 11L-5 9Z'
);
const shoe = art(
  ink,'M-5-1L2-5L6-1L10 0L12 5H-5Z',
  bark,'M-4 0L2-4L6 0L10 1L11 4H-4Z',
  boot,'M-3 0L1-2L6 1L9 1L10 3L3 2Z',
  gold,'M5 1L7 0L10 1V2H7Z'
);

// Each bow limb flexes separately around the grip. The string is attached
// to the very tips of the recurves, even on the rebound after release.
const limb = art(
  ink,'M-4-4L-6-16L-2-14L1-8L2-20L-6-32L-14-38L-15-46L-11-44L-6-38L1-34L6-26L8-18L10-22L9-14L5-9L5-4Z',
  brass,'M-3-4L-5-14L0-8L3-16L2-22L-5-33L-13-38L-14-44L-9-40L-6-37L0-33L5-26L7-16L9-18L5-11L3-5Z',
  gold,'M-3-6L-4-13L1-7L4-17L3-24L-1-31L-13-40L-13-44L-9-39L0-32L4-26L6-19L5-13L3-7ZM7-15L9-18L7-13Z',
  light,'M-12-42L-7-37L0-33L5-25L6-17L3-25L-1-32L-11-39ZM5-12L3-7L0-6Z',
  ink,'M0-29L-3-33L3-28L5-18L2-23Z',
  glow,'M2-27L4-21L1-25L-1-30ZM-5-15L-3-14L0-8L-4-11Z',
  white,'M-4-13L-3-11H-4Z'
);
const crystal = art(
  ink,'M0-3L5-7L9-3L6 2L2 3Z',
  gold,'M1-3L5-6L8-3L6 1L3 1Z',
  emerald,'M3-3L5-5L7-3L5 0Z',
  white,'M4-3L5-4L6-3L5-2Z'
);
function bow(c, grip, angle, tension, length, arrow, charge, flash, phase) {
  c.save();
  c.translate(grip.x,grip.y);
  c.rotate(angle);
  const sy = 1-tension*.16, sx= .8+.32*tension;
  c.beginPath();
  c.moveTo(-12*sx,-41*sy);
  c.lineTo(-length,-2);
  c.lineTo(-12*sx,41*sy);
  c.lineWidth=2.15;
  c.strokeStyle=ink;
  c.stroke();
  c.lineWidth=1.1;
  c.strokeStyle=glow;
  c.stroke();
  c.fillStyle=bark;
  c.fillRect(-3,-8,6,16);
  for (const side of [-1,1]) {
    c.save();
    c.scale(sx,sy*side);
    limb(c);
    c.restore();
  }
  put(c,crystal,0,2);
  if (arrow>0) {
    c.save();
    c.globalAlpha=arrow;
    const point=16, tail=-length;
    c.translate(0,-3);
    c.beginPath();
    c.moveTo(tail,0);
    c.lineTo(point-1,0);
    c.lineWidth=3.4;
    c.strokeStyle=pine;
    c.stroke();
    c.lineWidth=1.9;
    c.strokeStyle=glow;
    c.stroke();
    c.fillStyle=emerald;
    c.fillRect(tail, -2, 7, 4);
    c.fillStyle=white;
    c.fillRect(tail,-.6,length+point,1.2);
    c.beginPath();
    c.moveTo(point+1,0);
    c.lineTo(point-9,-4);
    c.lineTo(point-7,0);
    c.lineTo(point-9,4);
    c.closePath();
    c.fillStyle=glow;
    c.fill();
    c.fillStyle=white;
    c.fillRect(point-7,-1,6,2);
    c.restore();
  }
  if (charge>0 || flash>0) {
    c.translate(16,-3);
    c.globalAlpha=.8*max(charge,flash);
    c.drawImage(flare,-18,-18,36,36);
    if (charge) {
      for (let i=0;i<3;i++) {
        const a = phase+i*tau/3;
        c.beginPath();
        c.ellipse(-6,0,4,16*charge,0,a,a+1.6);
        c.lineWidth=1.5;
        c.strokeStyle=white;
        c.stroke();
      }
    }
    if (flash) {
      c.scale(flash,flash);
      c.fillStyle=white;
      c.fillRect(-16,-1,35,2);
      c.fillRect(-1,-12,2,24);
    }
  }
  c.restore();
}

function ribbon(c,x,y,flutter,wind,upper) {
  const width = (upper?53:43)+9*wind;
  const dip = (upper?17:38)-16*wind;
  const thick = upper ? 11 : 8;
  c.save();
  c.translate(x,y);
  if (!upper) c.rotate(.1);
  for (const [color,top,bottom] of [
    [ink,-.1,1], [upper?green:pine,.02,.87], [upper?teal:green,.04,.67],
    [upper?leaf:teal,.05,.25],[gold,.76,.86]
  ]) {
    c.beginPath();
    for (let k=0;k<=33;k++) {
      const u=(k>16?33-k:k)/16;
      const v=k>16 ? bottom : top;
      const wave=flutter-u*8;
      const hem=thick*(.8+.28*sin(wave)+.38*u);
      const px=-width*u+v*8*u;
      const py=dip*u+u*6*sin(wave)+v*hem;
      if (!k) c.moveTo(px,py); else c.lineTo(px,py);
    }
    c.fillStyle=color;
    c.fill();
  }
  c.restore();
}

// Ground speed is 108 units per gait cycle to match the road. The heel
// lifts, passes the planted leg, and reaches forward on a smooth arc.
function leg(c,hx,hy,stride,run,far) {
  const phase = (stride+(far ? .5 : 0))%1;
  const air = max(0,(phase-1/3)*1.5);
  const ax=mix(far?18:-18,air ? -18-72*air+108*air*air*(3-2*air) : 18-108*phase, run);
  const tilt=run*(1.12*sin(air*PI)+.47*sin(air*tau)-.06);
  const ay=-5*cos(tilt)-max(-5*sin(tilt),12*sin(tilt))-15*run*sin(air*PI);
  const dx=ax-hx,dy=ay-hy;
  const reach=hypot(dx,dy);
  const bend=sqrt(max(0,20.5*20.5-reach*reach/4))/reach;
  const kx=(ax+hx)/2+dy*bend,ky=(ay+hy)/2-dx*bend;
  const stretch=max(1,reach/41);
  put(c,pants,hx,hy,atan2(hx-kx,ky-hy),stretch);
  put(c,shoe,ax,ay,tilt);
  put(c,calf,kx,ky,atan2(kx-ax,ay-ky),stretch);
}

function arm(c,sx,sy,ex,ey,wx,wy) {
  put(c,sleeve,sx,sy,atan2(sx-ex,ey-sy),hypot(ex-sx,ey-sy)/16);
  put(c,glove,ex,ey,atan2(ex-wx,wy-ey),hypot(wx-ex,wy-ey)/15);
}

let cel,flare;
function prepare() {
  const surface = document.createElement('canvas');
  surface.width=176;
  surface.height=134;
  cel=surface.getContext('2d',{willReadFrequently:true});
  cel.translate(88,128);
  flare=document.createElement('canvas');
  flare.width=flare.height=48;
  const c=flare.getContext('2d');
  const g=c.createRadialGradient(24,24,0,24,24,24);
  g.addColorStop(0,white);
  g.addColorStop(.2,glow);
  g.addColorStop(.44,glow+'84');
  g.addColorStop(1,emerald+'00');
  c.fillStyle=g;
  c.fillRect(0,0,48,48);
}

export function drawRanger(ctx,{x,y,height,stride=0,pose='run',t=0}) {
  if (!cel) prepare();
  const c=cel;
  c.clearRect(-88,-128,176,134);
  const run = pose==='run' ? 1 : pose==='land' ? 1-ease(0,.32,t) : 0;
  const land = pose==='land' ? ease(0,.34,t)-ease(.34,1,t) : 0;
  const hurt = pose==='hurt' ? ease(0,.21,t)-ease(.21,.91,t) : 0;
  const shoot = pose==='slash' || pose==='attack' || pose==='special';
  const fireAt=pose==='attack' ? .34 : .5;
  const draw = shoot ? ease(0,fireAt*.88,t)-ease(fireAt+.1,1,t) : 0;
  const loose = shoot ? ease(fireAt-.012,fireAt+.045,t) : 0;
  const recoil = shoot ? ease(fireAt-.01,fireAt+.08,t)-ease(fireAt+.08,.94,t) : 0;
  const spark = shoot ? ease(fireAt-.04,fireAt,t)-ease(fireAt,fireAt+.14,t) : 0;
  const burst = pose==='special' ? draw : 0;
  const approach = burst*sin(PI*min(1,t/fireAt));
  const breathe = pose==='idle' ? sin(t*tau) : 0;
  const gait=stride*tau, bob=run*cos(gait*2-.3), swing=run*sin(gait+.74);
  const flutter = pose==='idle' ? t*tau : gait*2 + (pose==='land' ? 3*t : pose==='slash' ? 3+t*tau : t*tau);
  const hx=-2-3*draw+5*land-5*hurt+recoil*3;
  const hy=-42-1.25*breathe+3*bob+10*land+4*hurt-2*draw+7*approach;
  const lean=.12+.31*run+.4*land-.15*draw-.5*hurt+.07*recoil;
  const neckX=hx+29*sin(lean),neckY=hy-29*cos(lean);
  const sx=hx+22*sin(lean),sy=hy-22*cos(lean);
  const wind=run+draw*.33+recoil*.66;
  ribbon(c,neckX-5,neckY,flutter+.8,wind,false);
  c.save();
  c.translate(hx-7,hy+1);
  c.rotate(lean-.67);
  for (let i=-1;i<=1;i++) put(c,fletching,i*3,-35+2*i*i,i*.135);
  quiver(c);
  c.restore();
  ribbon(c,neckX-6,neckY,flutter,wind,true);

  const grip={
    x:mix(sx+28+7*run+3*swing-3*hurt,30,draw)+recoil*2,
    y:mix(sy+6+7*run-4*swing+5*hurt,-67,draw)-10*approach
  };
  const angle=.23*(1-draw)+.28*run+.14*swing+.25*hurt-.22*approach-.08*recoil;
  const drawLength=mix(17,35,draw);
  const length=drawLength-recoil*5-loose*draw*18;
  const tension=draw*(1-loose)-.18*recoil;
  const arrow = shoot ? 1-loose+ease(.76,1,t) : 1;
  leg(c,hx+2,hy,stride,run,true);
  arm(c,sx+4,sy,(sx+4+grip.x)/2,(sy+grip.y)/2+6*(1-draw),grip.x,grip.y);
  leg(c,hx-3,hy,stride,run,false);
  put(c,chest,hx,hy,lean);
  put(c,hood,neckX+2,neckY,lean*.23+.18*hurt+.045*bob);
  put(c,cowl,neckX,neckY,lean*.33);
  bow(c,grip,angle,tension,length,arrow,burst,spark,t*tau*2);
  put(c,fist,grip.x,grip.y,angle);
  // The gleam crosses the string as the sight line settles on the target.
  c.save();
  c.globalAlpha=.28+.24*draw+.26*burst;
  c.drawImage(flare,neckX+3,neckY-15,17,11);
  c.restore();

  // After release the draw hand follows through past the ear before
  // returning to the nock. The bow hand absorbs the opposite recoil.
  const handX=grip.x-drawLength*cos(angle)+3*sin(angle)-recoil*6;
  const handY=grip.y-drawLength*sin(angle)-3*cos(angle)-recoil*2;
  const ex=sx-6-14*draw+3*run+2*swing-3*recoil;
  const ey=sy+10-14*draw+2*swing;
  arm(c,sx-4,sy,ex,ey,handX,handY);
  put(c,shoulder,sx-4,sy,lean-.28*draw);
  put(c,fist,handX,handY,angle);
  const unit=height/100;
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(c.canvas,x-88*unit,y-128*unit,176*unit,134*unit);
  ctx.restore();
}
