import { actionCels } from './flourish.js';
import { poses, poseImage } from './poses.js';
import { drawHero } from './player.js';
import { mounts, fitCostume } from './armaments.js';
import { spriteDensity, drawSprite } from './sprite-manifest.js';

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
// Preparation is keyed to the accepted cursor, independent of real time.
// The final drawing in each row is also the first drawing of the attack.
const ready={
  vanguard:[[11,4],[0,4],[1,5]],
  arcanist:[[11,4],[10,5],[2,5]],
  ranger:[[8,4],[0,4],[1,5]],
};

// The partner reacts to the lead's weapon. At .40 the indicated release
// cel meets the same world-space point for all six attacks.
const attacks={
  // A suspended downward cleave through the eclipse, then fall to one knee.
  eclipseCleave:[[0,1,5],[8,4,9],[19,5,9],[31,4,5],[38,6,6],[56,7,7],[67,8,4],[78,0,4],[89,9,5],[96,11,7]],
  // Raise the blade in a vault and strike the floor under the wind tunnel.
  emberStrike:[[0,1,5],[7,2,5],[14,3,9],[23,5,9],[31,6,6],[38,7,6],[52,0,7],[66,8,7],[76,9,4],[84,1,5],[93,4,9]],
  // A raised staff holds the lens as the blade passes through.
  eclipseLens:[[0,2,5],[9,3,5],[18,4,9],[25,5,9],[32,6,6],[39,7,6],[51,9,7],[64,10,4],[78,2,5],[86,3,9],[94,4,9]],
  // Each gate opens one hand width farther out, then trails the retreat.
  moonGates:[[0,2,5],[11,10,5],[21,1,9],[31,5,9],[38,6,6],[52,7,6],[61,8,7],[73,9,7],[82,11,4],[92,4,9]],
  // Crouch, then fan three arrows in one grounded release.
  emberFan:[[0,1,5],[11,8,4],[19,0,4],[28,1,5],[39,2,6],[48,9,6],[57,10,7],[67,8,7],[75,7,4],[83,6,9],[91,4,9]],
  // Leap to catch the constellation, nock, loose and roll into a low landing.
  moonDraw:[[0,1,5],[8,2,5],[17,3,9],[29,4,9],[38,5,6],[47,6,6],[61,7,7],[72,8,4],[82,9,7],[93,4,9]],
};
const ref={vanguard:316,arcanist:319,ranger:316};
// Solve the foot position once from each weapon's release socket. Keep a
// constant scale through crouches so the spell always leaves from the tip.
function release(id,cel) {
  if (cel===null) {
    const [left,top,,h,foot,unit]=poses[id][6];
    const [,,x,y]=mounts[id][6];
    return {reach:(x-left-foot)/unit,rise:(top+h-y)/unit};
  }
  const [,,,base,pivot,x,y]=actionCels[id][cel];
  return {reach:(x-pivot)/ref[id],rise:(base-y)/ref[id]};
}
function part(id,frames) {
  return {frames,...release(id,frames.findLast(([start])=>start<=40)[1])};
}
const parts={
  vanguard:{
    base:part('vanguard',takes.vanguard),
    arcanist:part('vanguard',attacks.eclipseCleave),
    ranger:part('vanguard',attacks.emberStrike),
  },
  arcanist:{
    base:part('arcanist',takes.arcanist),
    vanguard:part('arcanist',attacks.eclipseLens),
    ranger:part('arcanist',attacks.moonGates),
  },
  ranger:{
    base:part('ranger',takes.ranger),
    vanguard:part('ranger',attacks.emberFan),
    arcanist:part('ranger',attacks.moonDraw),
  }
};

export function assistPose(id,t,w,h,lead='base') {
  const {frames,reach,rise}=parts[id][lead];
  let n=0;
  while (n+1<frames.length && frames[n+1][0]<=100*t) n++;
  const [,cel,frame]=frames[n];
  const height=min(.136*w,(id==='ranger' || lead==='ranger' && id==='arcanist' ? .338 : .358)*h);
  const blade=id==='vanguard', mage=id==='arcanist';
  const enter=1-ease(0,.29,t), thrust=1-ease(.29,.4,t), leave=ease(.76,1,t);
  const fall=ease(.47,.66,t), jump=sin(PI*ease(.01,.36,t));
  let dx,dy;
  if (blade && lead==='arcanist') {
    dx=-.17*enter-.18*thrust-.12*fall-.23*leave;
    dy=-.25*jump+.53*ease(.42,.66,t)-.16*leave;
  } else if (blade && lead==='ranger') {
    dx=-.15*enter-.12*thrust+.025*fall-.31*leave;
    dy=-.31*jump+.495*ease(.42,.66,t)-.28*leave;
  } else if (mage && lead==='ranger') {
    dx=-.19*enter-.08*thrust+.035*fall-.16*leave;
    dy=.072*enter-.19*jump-.11*fall-.15*leave;
  } else if (id==='ranger' && lead==='arcanist') {
    dx=-.32*enter-.09*thrust-.16*fall-.24*leave;
    dy=-.21*jump+.16*fall-.23*leave;
  } else if (blade) {
    dx=-.18*enter-.135*thrust-.07*fall-.27*leave;
    dy=-.21*jump+.048*fall-.22*leave;
  } else if (mage) {
    dx=-.18*enter-.08*thrust-.07*fall-.09*leave;
    dy=.151*enter-.12*jump+.09*fall-.17*leave;
  } else {
    dx=-.42*enter-.06*thrust-.09*fall-.4*leave;
    dy=-.16*jump+.023*sin(PI*ease(.19,.39,t))-.013*fall-.27*leave;
  }
  const x=.415*w+height*(dx-reach), y=.415*h+height*(dy+rise);
  if (lead==='base') return {x,y,height,frame,cel,opacity:ease(0,.135,t)*(1-ease(.75,1,t))};
  // Emerge from the prepared stance without a one-frame disappearance.
  const intro=ease(0,.24,t);
  return {x:x*intro+.366*w*(1-intro),y:y*intro+(.415*h+height*.415)*(1-intro),
    height:height*(.82+.18*intro),frame,cel,opacity:(.86+.14*intro)*(1-ease(.75,1,t))};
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
  if (!plate) return drawSprite(c,sheet,x,y,w,h,left,top,w*s,h*s);
  const density=spriteDensity(sheet);
  if (cached!==cell || plate.canvas.width!==432*density) {
    if (plate.canvas.width!==432*density) {
      plate.canvas.width=432*density;
      plate.canvas.height=360*density;
    }
    plate.clearRect(0,0,plate.canvas.width,plate.canvas.height);
    plate.save();
    plate.scale(density,density);
    plate.translate(pad,pad);
    drawSprite(plate,sheet,x,y,w,h,0,0,w,h);
    fitCostume(plate,hero,i,arts ? cell : null);
    plate.restore();
    cached=cell;
  }
  c.imageSmoothingQuality='high';
  c.drawImage(plate.canvas,0,0,(w+2*pad)*density,(h+2*pad)*density,left-pad*s,top-pad*s,(w+2*pad)*s,(h+2*pad)*s);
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

export function drawPreparation(c,lead,ally,beat,w,h,full,seconds) {
  if (!(w>0 && h>0 && beat>=0 && beat<=2)) return;
  const id=ally.id;
  const [cel,frame]=ready[id][beat];
  const size=min(.136*w,(id==='ranger' || lead.id==='ranger' && id==='arcanist' ? .338 : .358)*h);
  const height=size*(.7+.06*beat);
  const x=.366*w,y=.415*h+size*.415;
  const p={x,y,height,frame,cel};
  const [,,,bottom,pivot,u,v]=actionCels[id][cel];
  const s=height/ref[id], tx=x+(u-pivot)*s,ty=y+(v-bottom)*s;
  const phase=seconds*3.8;
  c.save();
  c.globalCompositeOperation='source-over';
  c.globalAlpha=.48+.19*beat;
  c.fillStyle='#120b17ca';
  c.strokeStyle=ally.color;
  c.lineWidth=max(1,height*.012);
  c.beginPath();
  c.ellipse(x,y,height*.44,height*.07,0,0,tau);
  c.fill(); c.stroke();
  if (beat===2) {
    // The two strands lock onto the raised blade, arrow or crystal.
    const start=w*.237;
    for (let k=0;k<2;k++) {
      c.beginPath();
      c.moveTo(start,.443*h);
      c.quadraticCurveTo((tx+start)*.5,.414*h+height*(k ? .16 : -.16),tx,ty);
      c.strokeStyle=k ? lead.color : ally.color;
      c.stroke();
    }
  }
  stamp(c,ally,p,0);
  c.globalAlpha=.94;
  kite(c,tx,ty,height*(.05+beat*.026),ally.color,phase);
  kite(c,tx,ty,height*(.04+beat*.016),'#fff6cd',phase+PI*.5);
  if (full) for (let j=0;j<3+beat;j++) {
    const a=phase+tau*j/(3+beat), r=height*(.11+beat*.025);
    kite(c,tx+r*cos(a),ty+r*.63*sin(a),height*.025,j%2 ? lead.color : ally.color,a);
  }
  c.restore();
}

export function drawAssist(c,lead,ally,t,w,h,full) {
  if (!(t>0 && t<1 && w>0 && h>0)) return;
  const p=assistPose(ally.id,t,w,h,lead.id);
  c.save();
  c.globalCompositeOperation='source-over';
  c.globalAlpha=p.opacity;
  landing(c,lead,ally,t,p,h,full);
  if (full) wake(c,lead,ally,t,p);
  stamp(c,ally,p,t);
  c.restore();
}
