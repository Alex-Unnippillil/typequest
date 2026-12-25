import { poses, paintPose } from './poses.js';
import { lightCostume } from './illustration.js';

// Attachment coordinates in each 1536 x 1024 combat sheet. The sword
// tracks the guard and tip, the staff its crystal and the bow both nocks.
export const mounts = {
  vanguard:[
    [182,208,311,285],[566,199,701,274],[950,193,1088,269],[1331,208,1462,285],
    [244,519,354,464],[568,388,464,344],[1069,494,1178,487],[1389,562,1496,638],
    [182,862,289,781],[537,694,427,731],[1041,759,1120,687],[1377,794,1376,688],
  ],
  arcanist:[
    [274,66],[658,65],[1043,65],[1427,76],
    [281,396],[663,372],[1088,384],[1412,394],
    [145,796],[690,708],[945,699],[1408,749],
  ],
  ranger:[
    [279,99,230,261],[663,99,614,261],[1047,99,998,261],[1431,99,1382,261],
    [288,437,233,591],[644,364,644,540],[1044,346,1078,555],[1454,414,1395,570],
    [267,733,240,902],[650,697,694,870],[986,699,1073,869],[1419,728,1393,903],
  ],
};

function gem(c,x,y,r,color) {
  const flare=c.createRadialGradient(x,y,0,x,y,r);
  flare.addColorStop(0,'#fffeeecf');
  flare.addColorStop(.24,color+'85');
  flare.addColorStop(1,color+'00');
  c.fillStyle=flare;
  c.fillRect(x-r,y-r,r*2,r*2);
  c.fillStyle='#ffffe6';
  c.beginPath();
  c.moveTo(x,y-r*.35);
  c.lineTo(x+r*.16,y);
  c.lineTo(x,y+r*.35);
  c.lineTo(x-r*.16,y);
  c.fill();
}

function fittings(c,hero,frame) {
  const [x,y,u,v]=mounts[hero.id][frame];
  const [left,top]=poses[hero.id][frame];
  c.translate(-left,-top);
  const tint=hero.color;
  if(hero.id==='arcanist') {
    c.globalCompositeOperation='destination-over';
    c.strokeStyle=tint+'bd';
    c.lineWidth=1.3;
    c.beginPath();
    c.ellipse(x,y,24,8,-.34,0,Math.PI*2);
    c.stroke();
    c.globalCompositeOperation='source-over';
    gem(c,x,y,20,tint);
    gem(c,x+22,y-8,7,'#ffe2a0');
    return;
  }
  if(hero.id==='ranger') {
    // The drawn bow already includes both angled halves of the string.
    c.globalCompositeOperation='destination-over';
    if(frame!==5 && frame!==10) {
      c.strokeStyle=tint+'ce';
      c.lineWidth=1.35;
      c.beginPath();
      c.moveTo(x,y);
      c.lineTo(u,v);
      c.stroke();
    }
    c.globalCompositeOperation='source-over';
    gem(c,x,y,9,tint);
    gem(c,u,v,9,tint);
    return;
  }
  const shine=c.createLinearGradient(x,y,u,v);
  shine.addColorStop(0,tint+'00');
  shine.addColorStop(.28,tint);
  shine.addColorStop(.84,'#fff8d5');
  shine.addColorStop(1,'#fffefc');
  c.lineWidth=2.6;
  c.strokeStyle=shine;
  c.beginPath();
  c.moveTo(x,y);
  c.lineTo(u,v);
  c.stroke();
  gem(c,x,y,15,tint);
  gem(c,u,v,8,'#fff8d5');
}

// Idle preparation and immediate draws share the same storage. A key
// arriving before warmup finishes can use any frame without waiting.
export function litCels(cels,light) {
  const frames=[];
  let next=0;
  function get(frame) {
    if (frames[frame]===undefined) frames[frame]=light(frame);
    return frames[frame];
  }
  function warm() {
    while (next<cels.length && frames[next]!==undefined) next++;
    if (next===cels.length) return false;
    get(next++);
    return true;
  }
  return {get,warm};
}

// One equipped set, at most twelve cels. Store the actor about its foot
// pivot so stepping, jumping and airborne interrupts retain subpixel motion.
export function costumeSet(hero) {
  const cels=poses[hero.id];
  const lit=litCels(cels,frame=>{
    const [,,w,h,pivot,ref]=cels[frame];
    const draw=ctx=>paintPose(ctx,hero.id,{x:pivot,y:h,height:ref,body:{frame,dx:0,lift:0}});
    return lightCostume(w,h,hero.color,1,draw,ctx=>fittings(ctx,hero,frame));
  });
  function paint(c,rig,body) {
    const {frame,dx,lift}=body;
    const [,,,h,pivot,ref]=cels[frame];
    const render=lit.get(frame);
    if (!render) return false;
    const s=rig.height/ref;
    render(c,rig.x+rig.height*dx-pivot*s,rig.y-rig.height*lift-h*s,s);
    return true;
  }
  paint.warm=lit.warm;
  return paint;
}
