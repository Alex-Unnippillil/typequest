import { lightCostume } from './illustration.js';
import { poseImage } from './poses.js';
import { spriteDensity, drawSprite } from './sprite-manifest.js';
import { fitCostume, litCels } from './armaments.js';

// Atlas bounds, weight-bearing pivot and physical weapon contact, all in
// source pixels. Keep a crouched body on the same scale as a standing one.
export const actionCels = {
  vanguard:[
    [20,88,356,320,194,345,224],[403,46,723,320,577,418,89],
    [796,9,1128,320,953,1116,21],[1179,2,1508,320,1345,1497,12],
    [53,347,306,660,193,97,359],[420,343,691,650,566,459,369],
    [775,361,1110,627,946,1098,611],[1157,445,1520,659,1341,1507,632],
    [18,751,336,1005,195,324,823],[434,694,712,1004,566,448,826],
    [792,696,1125,1004,948,1112,765],[1191,686,1492,1005,1330,1478,778]
  ],
  arcanist:[
    [21,93,361,325,192,340,287],[408,53,703,330,577,430,178],
    [819,20,1090,327,958,924,115],[1205,1,1448,331,1350,1434,15],
    [79,354,298,670,192,282,382],[405,363,687,661,559,452,506],
    [769,368,1138,642,941,1114,433],[1156,424,1531,661,1352,1506,515],
    [38,704,337,1012,193,317,839],[406,696,723,1011,571,705,770],
    [789,702,1090,1013,960,865,750],[1212,688,1428,1015,1345,1402,738]
  ],
  ranger:[
    [28,97,298,327,178,284,198],[413,110,712,325,552,701,200],
    [799,46,1105,324,941,1094,126],[1203,2,1488,325,1350,1478,51],
    [41,352,335,659,181,323,430],[415,350,722,626,568,710,483],
    [799,358,1117,659,950,1102,540],[1195,443,1480,659,1336,1464,558],
    [36,758,306,1012,178,289,885],[402,716,695,1012,556,680,832],
    [792,698,1075,1014,948,1032,828],[1196,694,1466,1014,1344,1446,864]
  ]
};

// A sweep joins two sampled weapon sockets. Reversing the direction of
// travel reverses the curve too. Each pair of curves meets at both tips.
function sweep(c,hero,x,y,tx,ty,power) {
  const dx=x-tx, dy=y-ty, mx=(tx+x)*.5, my=(ty+y)*.5;
  function strand(bend,width,color) {
    c.fillStyle=color;
    c.beginPath();
    c.moveTo(tx,ty);
    c.quadraticCurveTo(mx+dy*bend,my-dx*bend,x,y);
    c.quadraticCurveTo(mx+dy*(bend-width),my-dx*(bend-width),tx,ty);
    c.fill();
  }
  if (hero.id==='vanguard') {
    // Broad edge with a hairline chase on the outside of the blade.
    strand(.43,.25*power,hero.deep);
    strand(.43,.105*power,hero.color);
    strand(.48,.017*power,'#fff9d9');
  } else if (hero.id==='arcanist') {
    // Twin orbits around the crystal cross at the ends of each gesture.
    strand(.35,.11*power,hero.color);
    strand(-.35,-.08*power,hero.deep);
  } else {
    // The bowstring snaps straight just ahead of its wake.
    strand(.04,.08*power,'#fff9d9');
    strand(.31,.16*power,hero.color);
  }
}

const ref = {vanguard:316,arcanist:319,ranger:316};
// The leap release has a bare recurve. These intermediate string drawings
// bridge the full draw to the settled bow, anchored to the two gold nocks.
const recoil=[[0,-51],[11,34],[23,-21],[36,14],[54,-8],[72,4],[92,0]];
function string(c,rig,state) {
  const [,,,base,pivot]=actionCels.ranger[6];
  const age=state.body.celAge ?? 92;
  let bend=0;
  for (let i=1;i<recoil.length;i++) {
    const [end,to]=recoil[i];
    if (age>end) continue;
    const [start,from]=recoil[i-1];
    bend=from+(to-from)*(age-start)/(end-start);
    break;
  }
  const s=rig.height/ref.ranger;
  c.save();
  c.translate(rig.x+rig.height*state.body.dx-pivot*s,rig.y-rig.height*state.body.lift-base*s);
  c.scale(s,s);
  c.strokeStyle='#cef4dda8';
  c.lineWidth=1.65;
  c.beginPath();
  c.moveTo(1074,411);
  c.quadraticCurveTo(1047+bend,513+bend*.26,1022,614);
  c.stroke();
  c.restore();
}
export function actionCostume(hero,previous) {
  const sheet = poseImage(hero.id+'-arts');
  if (!sheet || previous?.sheet===sheet) return previous;
  const cels = actionCels[hero.id];
  // As with the base costume, each drawn silhouette gets its own rim
  // light. The following frames reuse that composite, including echoes.
  const lit=litCels(cels,i=>{
    const [x,y,r,b]=cels[i];
    const w=r-x,h=b-y;
    return lightCostume(w,h,hero.color,1,ctx=>{
      drawSprite(ctx,sheet,x,y,w,h,0,0,w,h);
      return true;
    },ctx=>fitCostume(ctx,hero,i,cels[i]),spriteDensity(sheet));
  });
  function stamp(c,rig,state) {
    const i = state.cel;
    const [x,y,r,b,pivot] = cels[i];
    const w=r-x, h=b-y, scale=rig.height/ref[hero.id];
    const left=rig.x+state.body.dx*rig.height-(pivot-x)*scale;
    const top=rig.y-state.body.lift*rig.height-h*scale;
    const render=lit.get(i);
    if (render) render(c,left,top,scale);
    else drawSprite(c,sheet,x,y,w,h,left,top,w*scale,h*scale);
  }
  function socket(rig,state) {
    const [,,,b,pivot,tipX,tipY] = cels[state.cel];
    return [rig.x+rig.height*(state.body.dx+(tipX-pivot)/ref[hero.id]),
      rig.y+rig.height*((tipY-b)/ref[hero.id]-state.body.lift)];
  }
  function paint(c,rig,state,combat,now,full) {
    if(state.cel===undefined) return false;
    const [x,y]=socket(rig,state), size=rig.height;
    const guard = state.action==='guard';
    const bright = guard ? '#ff6c80' : hero.color;
    const active = !guard && state.action!=='defeat' && state.t>.14 && state.t<.74;
    if (full && active) {
      const heavy=state.pose==='special' || state.action==='return';
      // Sample once, even at very high refresh rates. A short exposure
      // keeps fast combos readable and the hero remains fully opaque.
      const exposureMs=heavy ? 58 : 39;
      const ghost=combat.sample(hero.id,now-exposureMs,state.assist,exposureMs);
      const [tx,ty]=ghost.cel===undefined ? [x,y] : socket(rig,ghost);
      const span=Math.hypot(x-tx,y-ty)/size;
      if (span>.075) {
        const exposure=Math.sin(Math.PI*(state.t-.14)/.6);
        c.save();
        c.globalCompositeOperation='lighter';
        if (heavy && ghost.cel!==state.cel) {
          c.globalAlpha=.23*exposure;
          stamp(c,rig,ghost);
        }
        c.globalAlpha=.75*exposure;
        sweep(c,hero,x,y,tx,ty,Math.min(1,.62/span)*(1+(state.tier ?? 0)*.042));
        c.restore();
      }
    }
    if (hero.id==='ranger' && state.cel===6) string(c,rig,state);
    stamp(c,rig,state);
    c.save();
    c.translate(x,y);
    const glow=size*(active ? state.empowered ? .168 : .124+.004*(state.tier ?? 0) : .064);
    c.globalCompositeOperation='lighter';
    const g=c.createRadialGradient(0,0,0,0,0,glow);
    g.addColorStop(0,'#fffde9');g.addColorStop(.21,bright+'cb');g.addColorStop(1,bright+'00');
    c.fillStyle=g;
    c.fillRect(-glow,-glow,glow*2,glow*2);
    c.rotate(state.t*2.3);
    c.fillStyle='#fff8df';
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2);
      c.beginPath();
      c.moveTo(-glow*.052,0); c.lineTo(0,glow*(i%2 ? .78 : .38)); c.lineTo(glow*.052,0); c.fill();
    }
    c.restore();
    return true;
  }
  paint.warm=lit.warm;
  paint.sheet=sheet;
  return paint;
}
