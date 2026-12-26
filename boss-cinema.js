import { drawGuardian, guardianNames } from './boss-guardians.js';
import { impactAt } from './boss-combat.js';
import { revealEnd } from './exchange.js';

const {min,max,sin,cos,PI}=Math;
const turn=2*PI;
const clamp=n=>max(0,min(1,n));
function ease(n) {
  const t=clamp(n);
  return t*t*(3-2*t);
}
const ivory='#fff7ce', ink='#120f0c';
function path(c,points,fill,stroke,width=1) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (let n=1;n<points.length;n++) c.lineTo(...points[n]);
  if (fill) { c.closePath(); c.fillStyle=fill; c.fill(); }
  if (stroke) { c.lineWidth=width; c.strokeStyle=stroke; c.stroke(); }
}
function star(c,x,y,r,color,angle=0) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  path(c,[[0,-r],[.18*r,-.18*r],[.82*r,0],[.18*r,.18*r],[0,r],[-.18*r,.18*r],[-.82*r,0],[-.18*r,-.18*r]],color);
  c.restore();
}
function ring(c,x,y,r,color,width=1,aspect=1) {
  c.beginPath();
  c.ellipse(x,y,max(0,r),max(0,r*aspect),0,0,turn);
  c.strokeStyle=color;
  c.lineWidth=width;
  c.stroke();
}

// Both the plate and the guardian follow the same safe region. Use the
// space temporarily vacated by the level title on landscape phones.
export function challengeRegion(w,h,take) {
  if (h<=156) return [h*.28,h*.69];
  if (take?.preview) return [h*.12,h*.69];
  const top=min(h*.32,max(w<=700 ? 68:93,h*.17));
  return [top,h*(w<=700 ? .69 : take?.party ? .495 : .625)];
}

function radiance(c,x,y,r,color) {
  const beam=c.createRadialGradient(x,y,0,x,y,r);
  beam.addColorStop(0,ivory);
  beam.addColorStop(.27,color+'aa');
  beam.addColorStop(1,color+'00');
  c.fillStyle=beam;
  c.fillRect(x-r,y-r,r*2,r*2);
}

// The same inlaid relic is assembled in the cut and broken on contact.
// There is no secondary frame loop. Each pose can be sampled independently.
export function drawRelic(c,magic,t,full,hit=false) {
  const {color,accent}=magic;
  const withAlpha=(a,fn)=>{
    c.save();
    c.globalAlpha*=clamp(a);
    fn();
    c.restore();
  };
  magic.rite.paint(c,clamp(t),{
    color,accent,full,hit,white:ivory,ink,
    line:(points,width,tint,a=1)=>withAlpha(a,()=>path(c,points,null,tint,width)),
    star:(x,y,r,tint,a=1,angle=0)=>withAlpha(a,()=>star(c,x,y,r,tint,angle)),
    ring:(x,y,r,tint,width=1,a=1,aspect=1)=>withAlpha(a,()=>ring(c,x,y,r,tint,width,aspect)),
    glyph:(x,y,r,angle=0,a=1)=>withAlpha(a,()=>{
      c.translate(x,y);
      c.scale(r/50,r/50);
      c.rotate(angle);
      magic.draw(c,t,true,2);
    }),
  });
}

function caption(c,words,x,y,width,size,face,color) {
  c.font='700 '+size+'px '+face;
  c.textAlign='center';
  c.textBaseline='middle';
  // A shallow ink offset keeps the type legible without a blur pass.
  c.fillStyle='#050505';
  c.fillText(words,x,y+max(1,size*.035),width);
  c.fillStyle=color;
  c.fillText(words,x,y,width);
}

function lettering(c,magic,fury,w,size,x) {
  const compact=w<=700, width=w*(compact ? .43 : .325);
  if (size>=64) {
    const banner=compact ? (fury?'F U R Y':'D U E L') :
      (fury?'FURY':'DUEL')+'   ✦   '+guardianNames[magic.index].toUpperCase();
    caption(c,banner,x,-size*.24,width,min(max(10,size*.094),w*.029),'Outfit, sans-serif',magic.accent);
  }
  caption(c,fury ? magic.style.name : magic.counter,x,0,width,max(13,min(size*.255,w*.038)),'Vollkorn, serif',ivory);
  caption(c,magic.rite.line,x,size*.223,width,max(10,min(size*.126,w*.027)),'Outfit, sans-serif','#f9edf0');
}

// One small strip per live stage or study. The text is static throughout
// a challenge, while its travel and opacity still follow the cast clock.
let strips=new WeakMap();
if (typeof document!=='undefined') {
  document.fonts?.addEventListener?.('loadingdone',()=>{ strips=new WeakMap(); });
}
function captionStrip(c,magic,fury,w,h,size) {
  if (typeof document==='undefined' || !document.createElement || !c?.canvas || !c.drawImage) return;
  const {width:pw,height:ph}=c.canvas;
  const old=strips.get(c);
  if (old && old.magic===magic && old.fury===fury && old.w===w && old.h===h &&
      old.size===size && old.pw===pw && old.ph===ph) return old;
  const scale=c.getTransform?.()?.a ?? pw/w;
  const pad=max(6,size*.035);
  const width=Math.ceil((w*(w<=700 ? .43 : .325)+2*pad)*scale);
  const height=Math.ceil((size*.7+2*pad)*scale);
  // Oversized canvases use the original vector lettering at full density.
  if (!(width>0 && height>0) || max(width,height)>4096 || width*height>1_500_000) return;
  const sheet=document.createElement('canvas');
  sheet.width=width;
  sheet.height=height;
  const pen=sheet.getContext('2d');
  if (!pen) return;
  pen.setTransform(scale,0,0,scale,width/2,height/2);
  lettering(pen,magic,fury,w,size,0);
  const strip={sheet,magic,fury,w,h,size,pw,ph,scale};
  strips.set(c,strip);
  sheet.addEventListener?.('contextrestored',()=>{
    if (strips.get(c)===strip) strips.delete(c);
  });
  return strip;
}

// Optional idle preparation. Rendering never waits for the strip or fonts.
export function warmChallenge(c,magic,w,h) {
  if (!magic?.style || !magic.rite || !w || !h) return false;
  const [start,end]=challengeRegion(w,h);
  return end-start>=25 && !!captionStrip(c,magic,true,w,h,end-start);
}

// The sunburst rotates as a unit. Group non-overlapping rays by ink and
// engraved ticks by weight, retaining their phase.
const rays=Array.from({length:18},(_,i)=>{
  const a=(i+1)*turn/18, x=cos(a), y=sin(a);
  return [3*x+.29*y,3*y-.29*x,3*x-.24*y,3*y+.24*x];
});
const ticks=Array.from({length:16},(_,i)=>{
  const a=(i+1)*turn/16;
  return [cos(a),sin(a)];
});

// One sweep reveals three planes: the moving sky, a boss-specific relic
// and a fully posed guardian. Leave the HP meter and passage uncovered.
export function drawChallenge(c,e,t,w,h,full) {
  const {magic,bossSpecial,take}=e;
  const {color,accent}=magic;
  const u=t/revealEnd;
  if (u<=0 || u>1.13) return;
  const compact=w<=700;
  const [start,end]=challengeRegion(w,h,take);
  const size=end-start;
  if (size<25) return;
  const cy=(end+start)/2;
  const cut=ease(u/.17)*(1-ease((u-.87)/.26));
  const travel=ease((u-.76)/.37);
  const left=compact ? 0 : w*.08;
  const r=min(size*.465,w*(compact ? .139 : .104));
  const cx=w*(compact ? .153 : .226), slope=size*.057;
  const align=clamp((u-.1)/.22);
  c.save();
  c.translate(0,cy);
  c.globalAlpha=cut;
  const half=.459*size*cut;
  const stroke=max(1,size*.013);
  const metal=c.createLinearGradient(0,0,w,0);
  for (const [stop,col] of [[0,color],[.17,ivory],[.37,accent],[.58,'#ec9a51'],[.78,ivory],[1,color]]) metal.addColorStop(stop,col);
  // Asymmetric sabre tips with a second hairline above and below.
  const edge=[[left*.43,-half+slope],[w,-half-slope],[w,half-slope],
    [left*.28,half+slope],[left,.14*half],[left*.58,.29*half],[left*1.24,-.54*half]];
  path(c,edge,ink,metal,stroke*2.1);
  c.save();
  c.clip();
  const sky=c.createLinearGradient(0,0,w,0);
  for (const [stop,col] of [[0,'#000000'],[.18,color+'88'],[.38,'#101010'],[.6,'#050505'],[.81,color+'9f'],[1,'#000000']]) sky.addColorStop(stop,col);
  c.fillStyle=sky;
  c.fillRect(0,-size,w,size*2);
  c.save();
  c.translate(cx,0);
  c.rotate(-u*.38);
  for (let band=0;band<2;band++) {
    c.beginPath();
    for (let i=band;i<rays.length;i+=2) {
      const [x,y,X,Y]=rays[i];
      c.moveTo(0,0);
      c.lineTo(x*r,y*r);
      c.lineTo(X*r,Y*r);
      c.closePath();
    }
    c.fillStyle=band ? color+'29' : '#f1bf8826';
    c.fill();
  }
  ring(c,0,0,r*1.04,accent,1);
  ring(c,0,0,r*.93,ivory,stroke);
  c.strokeStyle=accent;
  for (let band=0;band<2;band++) {
    c.beginPath();
    for (let i=band;i<ticks.length;i+=2) {
      const [x,y]=ticks[i];
      c.moveTo(.9*r*x,.9*r*y);
      c.lineTo(1.18*r*x,1.18*r*y);
    }
    c.lineWidth=band ? 1 : stroke*1.8;
    c.stroke();
  }
  c.restore();
  const n=full?52:14;
  for (let i=0;i<n;i++) {
    const x=w*(1-((i*.38197+u*(i%5+1)*.3)%1));
    const y=size*(.46*sin(i*101)-.07*(x/w-.5));
    const len=w*(.035+(i%7)*.016);
    if (x<w*.61 && x>w*.25 && Math.abs(y)<size*.34) continue;
    path(c,[[x,y],[x+len,y-slope*.54],[x+len*.63,y-slope*.12]],i%3?accent+'47':'#fff5d97d');
    if (i%6===0) star(c,x,y,size*.042,ivory);
  }
  for (const s of [-1,1]) {
    const y=s*(half-stroke*3);
    path(c,[[0,y+slope],[w,y-slope]],null,metal,1);
    star(c,w*(s<0?u:1-u),y,stroke*4,ivory);
  }
  c.restore();

  // Separate the typography from the two moving silhouettes. Both names
  // and the short fictional challenge are painted with local game fonts.
  if (u>.05 && cut>0) {
    c.save();
    c.globalAlpha*=ease((u-.05)/.2);
    const dx=w*(.5+.033*(1-align)-.02*travel);
    const strip=captionStrip(c,magic,bossSpecial,w,h,size);
    if (strip) {
      const {sheet,scale}=strip;
      const x=Math.round(dx*scale-sheet.width/2)/scale;
      const y=Math.round(cy*scale-sheet.height/2)/scale-cy;
      c.drawImage(sheet,x,y,sheet.width/scale,sheet.height/scale);
    } else lettering(c,magic,bossSpecial,w,size,dx);
    c.restore();
  }
  c.save();
  c.translate(cx-w*.036*travel,0);
  const zoom=r/54*(.52+.48*ease(u/.3)+.09*travel);
  c.scale(zoom,zoom);
  drawRelic(c,magic,u,full);
  c.restore();
  c.restore();
}

// Articulate the summon over the attack's own curve. The intervals below
// position the claws at the moment the relic unfurls. The historical
// artwork is kept on its own still layer.
export function drawFamiliar(c,e,t,w,h,full) {
  const {magic,take,bossSpecial}=e;
  const rich=!!take;
  const travel=rich ? ease((t-.28)/.22) : ease(t/.32);
  const fall=rich ? ease((t-.58)/.19) : ease((t-.4)/.28);
  const alpha=ease(t/(rich ? .075 : .09))*(1-fall);
  if (!alpha) return;
  const compact=w<=700;
  const [top,bottom]=challengeRegion(w,h,take);
  const cy=(top+bottom)/2;
  const tier=rich ? 1 : bossSpecial ? .84 : .62;
  const width=min((rich ? max(h*.36,bottom-top) : h*.39)*1.27,w*(compact ? .31 : .244))*tier;
  const x=w*((rich ? (compact ? .833 : .78) : .766)-.1*travel+.03*fall);
  const y=cy+(h*.42-cy)*travel-sin(t*PI*2)*width*.042;
  const pose=rich ? clamp(t/.814) : clamp(t/.665);
  c.save();
  c.globalAlpha=alpha;
  radiance(c,x,y,width*.59,magic.color);
  c.translate(x,y);
  const unit=width/200;
  c.scale(unit,unit);
  if (full) for (let i=0;i<9;i++) {
    const d=((i*.39+t*1.82)%1);
    const dx=98*d, dy=57*sin(i*7.41+3*t);
    star(c,dx,dy,3.5*(1-d),magic.accent,d*3);
  }
  drawGuardian(c,magic.index,magic,pose,bossSpecial,full);
  c.restore();
}

export function drawFinish(c,e,t,w,h,rig,full,anchor) {
  const {magic,take,hero}=e;
  const u=clamp((t-impactAt)/(1-impactAt));
  const reversed=take?.reversed;
  const x=rig.x+.18*rig.height, y=rig.y-.54*rig.height;
  const dx=(anchor?.x ?? w*.738)-x, dy=(anchor?.y ?? h*.43)-y;
  const front=reversed ? ease(u/.67) : 0;
  const r=min(h*.19,w*.096);
  const tint=reversed?hero.color:magic.color;
  c.save();
  c.globalAlpha=(1-ease((u-.63)/.37))*ease(u/.085);
  if (reversed) {
    const last=max(0,u-.26);
    const tail=ease(last/.67);
    const bend=hero.id==='arcanist' ? -r : hero.id==='ranger' ? -.23*r : .38*r;
    for (let k=-1;k<=1;k++) {
      const trail=[];
      for (let i=0;i<=14;i++) {
        const f=tail+(front-tail)*i/14;
        trail.push([x+dx*f,y+dy*f+(bend+k*r*.38)*sin(PI*f)]);
      }
      path(c,trail,null,k===0 ? ivory : tint,r*(k===0 ? .055:.03));
    }
  }
  c.translate(x+dx*front,y+dy*front);
  const force=ease(reversed ? (u-.55)/.45 : u);
  radiance(c,0,0,r*(1.61+force),tint);
  const zoom=r/54*(.74+force*.5);
  c.scale(zoom,zoom);
  ring(c,0,0,45+force*44,ivory,1.4);
  const n=full?24:10;
  for (let i=0;i<n;i++) {
    c.save();
    c.rotate(turn*i/n+u*.32);
    const reach=41+force*(36+i%4*13);
    path(c,[[reach,0],[reach+18*force,3],[reach+14*force,-2]],i%2?tint:ivory);
    if (full) star(c,reach,0,3*sin(PI*u),ivory);
    c.restore();
  }
  drawRelic(c,magic,1-force*.94,full,true);
  c.restore();
}
