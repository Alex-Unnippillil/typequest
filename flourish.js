import { lightCostume } from './illustration.js';
import { poseImage } from './poses.js';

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

// Timing holds the release longer than the transition drawings. A spell,
// a vault and a grounded cut use different anticipation and recovery.
const beats = {
  launch:[[0,0],[.11,1],[.19,2],[.29,3],[.54,10],[.71,9],[.87,11]],
  vault:[[0,0],[.10,1],[.17,4],[.32,5],[.44,6],[.64,7],[.75,8],[.85,9],[.94,11]],
  finale:[[0,0],[.07,2],[.16,3],[.26,4],[.36,5],[.46,6],[.62,7],[.76,8],[.84,10],[.93,11]],
  guard:[[0,11],[.12,10],[.51,0],[.73,8],[.89,11]],
  return:[[0,8],[.16,9],[.32,2],[.47,10],[.82,11]],
  draw:[[0,0],[.19,1],[.34,2],[.47,3],[.74,10],[.87,11]],
};
export function actionFrame(action,t) {
  const keys = beats[action];
  for (let i=keys.length-1;i>=0;i--) if(t>=keys[i][0]) return keys[i][1];
  return keys[0][1];
}

const ref = {vanguard:316,arcanist:319,ranger:316};
export function actionCostume(hero) {
  const sheet = poseImage(hero.id+'-arts');
  if (!sheet) return;
  const cels = actionCels[hero.id], lit = [];
  // As with the base costume, each drawn silhouette gets its own rim
  // light. The following frames reuse that composite, including echoes.
  function stamp(c,rig,state) {
    const i = state.cel;
    const [x,y,r,b,pivot] = cels[i];
    const w=r-x, h=b-y, scale=rig.height/ref[hero.id];
    const left=rig.x+state.body.dx*rig.height-(pivot-x)*scale;
    const top=rig.y-state.body.lift*rig.height-h*scale;
    if(lit[i]===undefined) lit[i]=lightCostume(w,h,hero.color,1,ctx=>{
      ctx.drawImage(sheet,x,y,w,h,0,0,w,h);
      return true;
    });
    if(lit[i]) lit[i](c,left,top,scale);
    else c.drawImage(sheet,x,y,w,h,left,top,w*scale,h*scale);
  }
  function socket(rig,state) {
    const [,,,b,pivot,tipX,tipY] = cels[state.cel];
    return [rig.x+rig.height*(state.body.dx+(tipX-pivot)/ref[hero.id]),
      rig.y+rig.height*((tipY-b)/ref[hero.id]-state.body.lift)];
  }
  return (c,rig,state,combat,now,full)=>{
    if(state.cel===undefined) return false;
    const [x,y]=socket(rig,state), size=rig.height;
    const guard = state.action==='guard';
    const bright = guard ? '#ff6c80' : hero.color;
    const active = !guard && state.t>.14 && state.t<.74;
    if (full && active) {
      c.save();
      c.globalCompositeOperation='lighter';
      for (let i=2;i>=1;i--) {
        const ghost=combat.sample(hero.id,now-i*37);
        if (ghost.cel===state.cel) continue;
        c.globalAlpha=.24/i;
        stamp(c,rig,ghost);
        const [tx,ty]=socket(rig,ghost);
        // Sweep from the actual previous weapon tip, in either direction.
        const mx=(tx+x)*.5, my=(ty+y)*.5;
        c.globalAlpha=.5/i;
        c.beginPath();
        c.moveTo(tx,ty);
        c.quadraticCurveTo(mx+(y-ty)*.4,my-(x-tx)*.4,x,y);
        c.quadraticCurveTo(mx+(y-ty)*.25,my-(x-tx)*.25,tx,ty);
        c.fillStyle=i===1 ? bright : hero.deep;
        c.fill();
      }
      c.restore();
    }
    stamp(c,rig,state);
    c.save();
    c.translate(x,y);
    const glow=size*(active ? .136 : .064);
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
  };
}
