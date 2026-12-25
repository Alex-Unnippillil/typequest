import { actionCels } from './flourish.js';
import { poses, poseImage } from './poses.js';
import { drawHero } from './player.js';
import { mounts, fitCostume } from './armaments.js';

const { PI, sin, cos, min, max } = Math;
const tau = PI*2;
function ease(a,b,t) {
  const x=max(0,min(1,(t-a)/(b-a)));
  return x*x*(3-2*x);
}

// [onset %, action cel or null, combat cel]. Each pose has a counterpart
// in the base sheet so a late download never postpones the assist.
const takes = {
  // Jump from behind the lead, drive the blade through the seal, skid and retreat.
  vanguard:[[0,4,9],[10,5,9],[21,9,5],[30,1,5],[35,10,4],[39,null,6],
    [51,0,4],[61,8,7],[71,11,7],[81,4,9],[90,5,9]],
  // Levitate with the crystal overhead, trace the orbit and plant the staff low.
  arcanist:[[0,4,9],[11,2,0],[20,3,5],[28,10,5],[34,6,6],[39,7,6],
    [55,8,6],[65,9,7],[76,11,1],[85,4,9],[92,5,9]],
  // Nock in flight, land in a crouch, loose from one knee and vault away.
  ranger:[[0,4,9],[9,5,9],[17,6,7],[23,7,4],[28,0,4],[33,1,5],[39,2,6],
    [49,9,6],[57,10,7],[67,8,7],[75,7,4],[83,6,9],[91,4,9]],
};
const ref={vanguard:316,arcanist:319,ranger:316};
// Solve the foot position once from each weapon's release socket. Keep a
// constant scale through crouches so the spell always leaves from the tip.
function release(id) {
  if (id==='vanguard') {
    const [left,top,,h,foot,unit]=poses[id][6];
    const [,,x,y]=mounts[id][6];
    return {reach:(x-left-foot)/unit,rise:(top+h-y)/unit};
  }
  const [,,,base,pivot,x,y]=actionCels[id][id==='arcanist' ? 7 : 2];
  return {reach:(x-pivot)/ref[id],rise:(base-y)/ref[id]};
}
const socket=Object.fromEntries(Object.keys(takes).map(id=>[id,release(id)]));

export function assistPose(id,t,w,h) {
  const frames=takes[id];
  let n=0;
  while (n+1<frames.length && frames[n+1][0]<=100*t) n++;
  const [,cel,frame]=frames[n];
  const height=min(.136*w,(id==='ranger' ? .338 : .358)*h);
  const blade=id==='vanguard', mage=id==='arcanist';
  const {reach,rise}=socket[id];
  const enter=1-ease(0,.29,t), thrust=1-ease(.29,.4,t), leave=ease(.76,1,t);
  const fall=ease(.47,.66,t), jump=sin(PI*ease(.01,.36,t));
  let dx,dy;
  if (blade) {
    dx=-.18*enter-.135*thrust-.07*fall-.27*leave;
    dy=-.21*jump+.048*fall-.22*leave;
  } else if (mage) {
    dx=-.18*enter-.08*thrust-.07*fall-.09*leave;
    dy=.151*enter-.12*jump+.09*fall-.17*leave;
  } else {
    dx=-.42*enter-.06*thrust-.09*fall-.4*leave;
    dy=-.16*jump+.023*sin(PI*ease(.19,.39,t))-.013*fall-.27*leave;
  }
  return {x:.415*w+height*(dx-reach),y:.415*h+height*(dy+rise),height,frame,cel,
    opacity:ease(0,.135,t)*(1-ease(.75,1,t))};
}

// One reusable frame for all guests. Keep the fine metalwork at atlas
// resolution and redraw it only on a change of pose, never for translation.
let plate, cached;
const pad=12;
function stamp(c,hero,p,t) {
  const {id}=hero;
  const arts=p.cel!==null && poseImage(id+'-arts');
  const sheet=arts || poseImage(id);
  if (!sheet) {
    drawHero(c,id,{...p,pose:'special',t:min(t/.8,1),stride:t});
    return;
  }
  const i=arts ? p.cel : p.frame;
  const cell=arts ? actionCels[id][i] : poses[id][i];
  const [x,y,r,b,pivot,unit]=cell;
  const w=arts ? r-x : r, h=arts ? b-y : b;
  const s=p.height/(arts ? ref[id] : unit);
  const left=p.x-(arts ? pivot-x : pivot)*s, top=p.y-h*s;
  if (plate===undefined) {
    const canvas=document.createElement('canvas');
    canvas.width=432;
    canvas.height=360;
    plate=canvas.getContext('2d');
  }
  if (!plate) return c.drawImage(sheet,x,y,w,h,left,top,w*s,h*s);
  if (cached!==cell) {
    plate.clearRect(0,0,plate.canvas.width,plate.canvas.height);
    plate.save();
    plate.translate(pad,pad);
    plate.drawImage(sheet,x,y,w,h,0,0,w,h);
    fitCostume(plate,hero,i,arts ? cell : null);
    plate.restore();
    cached=cell;
  }
  c.imageSmoothingQuality='high';
  c.drawImage(plate.canvas,0,0,w+2*pad,h+2*pad,left-pad*s,top-pad*s,(w+2*pad)*s,(h+2*pad)*s);
}

// Light pools behind the costume. The lead hero's two crescents
// follow the boot plane even as the ally rises clear of the seal.
function landing(c,lead,ally,t,p,h,full) {
  const s=p.height, r=s*.69;
  const y=p.y-s*.45;
  const shade=c.createRadialGradient(p.x,y,0,p.x,y,r);
  shade.addColorStop(0,'#080711d6');
  shade.addColorStop(.43,'#0d0a199c');
  shade.addColorStop(.73,ally.deep+'38');
  shade.addColorStop(1,ally.deep+'00');
  c.fillStyle=shade;
  c.fillRect(p.x-r,y-r,r*2,r*2);
  const power=sin(PI*ease(.28,.63,t));
  c.save();
  c.translate(p.x,.415*h+s*(ally.id==='ranger' ? .62 : .58));
  c.scale(s,s*.16);
  const radius=.33+.14*power;
  c.fillStyle='#150e20c9';
  c.beginPath();
  c.arc(0,0,radius,0,tau);
  c.fill();
  c.lineWidth=.018;
  c.strokeStyle=ally.color;
  c.stroke();
  if (full) {
    c.rotate(t*tau);
    for (let i=0;i<2;i++) {
      c.rotate(PI);
      c.fillStyle=lead.color;
      c.beginPath();
      c.arc(0,0,radius+.06,0,2.9);
      c.arc(.03,0,radius+.03,2.9,0,true);
      c.fill();
    }
  }
  c.restore();
}

function kite(c,x,y,r,ink,angle) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.fillStyle=ink;
  c.beginPath();
  c.moveTo(-r,0); c.lineTo(0,-r*.27); c.lineTo(r,0); c.lineTo(0,r*.27);
  c.fill();
  c.restore();
}

// Local effects occupy only the ally's silhouette and wake. The partner
// projectile owns the entire lane to the right of the release socket.
function wake(c,lead,ally,t,p) {
  const pulse=sin(PI*ease(.155,.635,t));
  c.save();
  c.translate(p.x,p.y);
  c.scale(p.height,p.height);
  c.globalCompositeOperation='lighter';
  if (ally.id==='arcanist') {
    // Concentric paths precess in opposite directions around the caster.
    c.translate(0,-.43);
    for (let i=0;i<2;i++) {
      c.save();
      c.rotate(i ? -.31-t*2.1 : .19+t*2.5);
      const radius=.48+.065*pulse;
      c.lineWidth=.008;
      c.strokeStyle=(i ? lead.color : ally.color)+'c8';
      c.beginPath();
      c.ellipse(0,0,radius,.2,0,0,tau); c.stroke();
      for (let j=0;j<4;j++) {
        const a=j*PI/2+t*8;
        kite(c,radius*cos(a),.2*sin(a),.047,j%2 ? '#fff1b9' : ally.color,a);
      }
      c.restore();
    }
  } else {
    const blade=ally.id==='vanguard';
    // The cape throws off curved feather tips. Wind lifts leaves in the
    // opposite direction, starting at the Ranger's heel during the vault.
    const crouch=ease(.39,.56,t)-ease(.7,.82,t);
    for (let i=0;i<4;i++) {
      const phase=i*.25+t*2;
      const x=-.42-.055*cos(phase*tau)-.21*pulse-.022*i;
      const y=blade ? -.6+.104*i+.14*crouch : -.19-.049*i;
      const end=blade ? y-.23+.045*i : y+.15-.026*i;
      const bend=blade ? .07 : .21;
      const ink=i===2 ? lead.color : ally.color;
      c.fillStyle=ink+'b8';
      c.beginPath();
      c.moveTo(0,y);
      c.quadraticCurveTo(x*.65,y+bend,x,end);
      c.quadraticCurveTo(x*.67,y+bend+(blade ? .067 : -.036),0,y); c.fill();
      const u=phase%1;
      kite(c,x-.18*u,end-.12*u,.043*sin(PI*u),i%2 ? '#fff3b5' : ink,blade ? .8 : -.6+u*2);
    }
  }
  c.restore();
}

export function drawAssist(c,lead,ally,t,w,h,full) {
  if (!(t>0 && t<1 && w>0 && h>0)) return;
  const p=assistPose(ally.id,t,w,h);
  c.save();
  c.globalCompositeOperation='source-over';
  c.globalAlpha=p.opacity;
  landing(c,lead,ally,t,p,h,full);
  if (full) wake(c,lead,ally,t,p);
  stamp(c,ally,p,t);
  c.restore();
}
