import { poses, poseImage } from './poses.js';
import { spriteDensity, drawSprite } from './sprite-manifest.js';
import { lightCostume } from './illustration.js';

// Attachment coordinates in each 1536 x 1024 combat sheet. The sword
// tracks the guard and tip, the staff its crystal and the bow both nocks.
export const mounts = {
  vanguard:[
    [182,208,309,284],[566,199,699,273],[950,193,1088,269],[1331,208,1459,283],
    [244,519,351,466],[568,388,467,346],[1069,494,1178,487],[1389,562,1494,637],
    [182,862,287,783],[537,694,430,730],[1041,759,1118,689],[1377,794,1376,688],
  ],
  arcanist:[
    [274,66],[658,65],[1043,65],[1427,76],
    [281,396],[663,372],[1088,384],[1412,394],
    [145,796],[690,708],[945,699],[1408,749],
  ],
  ranger:[
    [281,99,230,256],[676,100,614,256],[1065,100,998,256],[1438,100,1383,256],
    [293,414,248,582],[644,364,646,538],[1045,346,1078,554],[1457,414,1394,567],
    [271,732,240,902],[651,697,690,870],[986,693,1073,879],[1416,695,1428,899],
  ],
};

// The larger gestures have their own weapon mounts. The two crystals
// inset in the Ranger's recurve are visible even when the nocks overlap
// the hands, cape or boots.
export const actionMounts = {
  vanguard:[
    [231,243,350,220],[525,113,409,86],[1058,77,1124,13],[1418,75,1503,6],
    [208,367,94,360],[558,386,456,367],[1031,542,1105,616],[1418,598,1515,631],
    [242,880,328,812],[549,786,445,829],[1004,767,1119,765],[1388,826,1486,774],
  ],
  arcanist:[
    [337,286],[432,178],[922,114],[1433,18],
    [283,386],[455,507],[1115,432],[1507,516],
    [313,839],[703,771],[864,752],[1402,742],
  ],
  ranger:[
    [281,202,271,275],[679,172,676,247],[1069,110,1072,177],[1455,43,1467,107],
    [297,405,297,483],[697,443,678,500],[1101,488,1075,563],[1465,533,1463,601],
    [290,840,288,906],[679,793,681,868],[1026,754,1041,821],[1450,786,1451,860],
  ],
};

// Temple, hat brooch or hood clasp: x, y, pitch in degrees. Each row
// follows a row on the sprite sheet. A raised gauntlet occasionally
// covers the helmet hinge completely, so leave those cels unadorned.
export const headwear = {
  vanguard:[
    [208,69,14],[592,64,14],[976,62,13],[1361,69,14],
    [205,429,16],null,[965,444,30],[1356,422,14],
    [126,782,-12],[606,739,22],[936,778,-9],[1334,761,7],
    [209,156,22],[616,105,10],[971,97,-7],[1338,105,-6],
    null,[609,411,20],[989,441,41],[1356,512,24],
    [215,811,6],[605,747,8],[970,758,-4],[1346,744,8],
  ],
  arcanist:[
    [195,32,0],[579,32,0],[964,31,0],[1347,39,0],
    [184,377,1],[561,375,-2],[965,380,7],[1331,374,-3],
    [155,737,-6],[589,710,0],[998,738,5],[1334,710,0],
    [230,124,12],[618,77,4],[947,44,-3],[1306,64,-14],
    [195,375,-5],[626,387,2],[956,391,10],[1354,452,13],
    [206,729,0],[591,722,8],[953,729,6],[1325,710,-4],
  ],
  ranger:[
    [175,55,2],[559,55,2],[943,55,2],[1327,55,2],
    [169,398,0],[538,400,0],[926,403,-7],[1314,397,0],
    [127,771,-21],[571,736,10],[920,789,-10],[1329,733,-7],
    [175,168,23],[552,155,6],[930,117,-2],[1308,77,-7],
    [173,398,4],[596,400,26],[995,446,31],[1356,501,19],
    [185,813,10],[575,768,8],[929,755,3],[1324,742,8],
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

const ink='#311623', brass='#ffda86', light='#fff6cd';

function bevel(c,fill,stroke,width) {
  c.fillStyle=fill;
  c.fill();
  c.strokeStyle=stroke;
  c.lineWidth=width;
  c.stroke();
}

function jewel(c,hero,x,y,r) {
  c.save();
  c.translate(x,y);
  c.beginPath();
  c.moveTo(0,-r);
  c.lineTo(r*.72,0);
  c.lineTo(0,r);
  c.lineTo(-r*.72,0);
  c.closePath();
  bevel(c,hero.deep,ink,3.4);
  bevel(c,hero.deep,brass,1.45);
  c.beginPath();
  c.moveTo(-r*.5,0);
  c.lineTo(0,-r*.85);
  c.lineTo(r*.5,0);
  c.lineTo(0,r*.6);
  c.fillStyle=hero.color;
  c.fill();
  gem(c,0,-1,r,hero.color);
  c.restore();
}

function crest(c,hero,anchor) {
  if (!anchor) return;
  const [x,y,angle]=anchor;
  c.save();
  c.translate(x,y);
  c.rotate(angle*Math.PI/180);
  if (hero.id==='arcanist') {
    // A tilted crescent around the hat pin with raised stones along
    // the bright edge. The lower stud follows the brim into a crouch.
    c.beginPath();
    c.moveTo(-2,-21);
    c.bezierCurveTo(-28,-18,-29,16,-4,14);
    c.quadraticCurveTo(-20,2,-2,-21);
    const gold=c.createLinearGradient(-9,-21,-15,14);
    gold.addColorStop(0,light);
    gold.addColorStop(.28,'#aa6123');
    gold.addColorStop(.51,'#ffebae');
    gold.addColorStop(.85,'#a7592c');
    gold.addColorStop(1,light);
    bevel(c,gold,ink,1.6);
    c.beginPath();
    c.moveTo(-7,-18);
    c.bezierCurveTo(-20,-9,-19,6,-9,12);
    c.strokeStyle='#6d412d';
    c.lineWidth=.9;
    c.stroke();
    gem(c,-16,-6,7,light);
    gem(c,-14,4,5,hero.color);
    jewel(c,hero,0,0,7);
  } else {
    // The knight's pin fans out into an enamel wing. The scout's twin
    // flight feathers have deep green vanes and lighter central shafts.
    const knight=hero.id==='vanguard';
    const fill=c.createLinearGradient(-32,-22,0,0);
    fill.addColorStop(0,knight ? '#ffe9a5' : '#c7ffe1');
    fill.addColorStop(.23,knight ? '#c77430' : '#0ea47a');
    fill.addColorStop(.46,knight ? '#f7c987' : '#3fd6a0');
    fill.addColorStop(.64,knight ? '#ba592c' : '#097460');
    fill.addColorStop(1,knight ? '#5b1524' : '#003033');
    for (let i=knight ? 2 : 1;i>=0;i--) {
      c.save();
      c.rotate((knight ? .44 : 1.14)-i*.38);
      const len=(knight ? 35 : 40)-i*7;
      c.beginPath();
      c.moveTo(0,2);
      c.quadraticCurveTo(-len*.73,7,-len,-10);
      c.quadraticCurveTo(-len*.73,-6,-len*.62,-8);
      c.quadraticCurveTo(-len*.24,-10,0,-2);
      c.closePath();
      bevel(c,fill,ink,2.6);
      bevel(c,fill,brass,.85);
      // Barbs follow the direction of the feather and shorten near
      // the quill. A dark cut just below each line gives a metal lip.
      for (let j=0;j<3;j++) {
        const a=len*(.23+j*.15);
        c.beginPath();
        c.moveTo(-a,-3);
        c.lineTo(-a-5,-7.5);
        c.lineTo(-a-2,-3.2);
        c.fillStyle=knight ? '#92392b' : '#005241';
        c.fill();
        c.strokeStyle='#fff6cd9e';
        c.lineWidth=.58;
        c.stroke();
      }
      c.beginPath();
      c.moveTo(-len*.79,-6);
      c.quadraticCurveTo(-len*.29,-1,-2,-3);
      c.lineTo(-4,0);
      c.fillStyle=knight ? '#8a231d' : '#003c3b';
      c.fill();
      c.restore();
    }
    jewel(c,hero,0,0,knight ? 7 : 6);
  }
  c.restore();
}

// Draw a red enamel fuller, tapered to leave the original steel edge and
// a bright tip. Every attack has its own foreshortening and blade angle.
function blade(c,hero,x,y,u,v) {
  const len=Math.hypot(u-x,v-y);
  c.translate(x,y);
  c.rotate(Math.atan2(v-y,u-x));
  const fire=c.createLinearGradient(0,0,len,0);
  fire.addColorStop(0,'#991431');
  fire.addColorStop(.36,hero.deep);
  fire.addColorStop(.69,hero.color);
  fire.addColorStop(1,light);
  c.beginPath();
  c.moveTo(7,0);
  c.lineTo(21,-3.1);
  c.lineTo(len-2,0);
  c.lineTo(21,3.1);
  c.closePath();
  bevel(c,fire,'#60112acc',1.2);
  c.beginPath();
  c.moveTo(10,0);
  c.lineTo(21,-2);
  c.lineTo(len-5,0);
  c.lineTo(27,-.7);
  c.lineTo(21,1.2);
  c.fillStyle=light;
  c.fill();
  gem(c,0,0,14,hero.color);
  gem(c,len-3,0,6,light);
}

function crystal(c,hero,x,y) {
  c.translate(x,y);
  c.globalCompositeOperation='destination-over';
  c.beginPath();
  c.ellipse(0,0,23,9,-.34,0,Math.PI*2);
  c.strokeStyle=hero.color+'be';
  c.lineWidth=1.5;
  c.stroke();
  c.globalCompositeOperation='source-over';
  c.beginPath();
  c.ellipse(0,0,23,9,-.34,0,Math.PI);
  c.strokeStyle=brass;
  c.lineWidth=1.3;
  c.stroke();
  gem(c,0,0,18,hero.color);
  gem(c,21.7,-7.7,5,light);
  gem(c,-21.7,7.7,5,hero.color);
}

// One pass on a transparent cel at native resolution. The equipped hero
// and guest both reuse the finished detail as the actor moves.
export function fitCostume(c,hero,frame,artsCell) {
  const [left,top]=artsCell || poses[hero.id][frame];
  const [x,y,u,v]=(artsCell ? actionMounts : mounts)[hero.id][frame];
  c.save();
  c.translate(-left,-top);
  c.lineJoin='round';
  c.globalCompositeOperation='source-over';
  crest(c,hero,headwear[hero.id][frame+(artsCell ? 12 : 0)]);
  if(hero.id==='vanguard') blade(c,hero,x,y,u,v);
  else if(hero.id==='arcanist') crystal(c,hero,x,y);
  else if(artsCell) {
    jewel(c,hero,x,y,6);
    jewel(c,hero,u,v,6);
  } else {
    // Drawn and just-released arrows already have a string. In the
    // stagger pose the lower nock passes behind the Ranger's knee.
    if(frame!==5 && frame!==6 && frame!==10) {
      c.globalCompositeOperation='destination-over';
      c.strokeStyle=hero.color+'ac';
      c.lineWidth=1.35;
      c.beginPath();
      c.moveTo(x,y);
      c.lineTo(u,v);
      c.stroke();
      c.globalCompositeOperation='source-over';
    }
    gem(c,x,y,9,hero.color);
    if(frame!==8) gem(c,u,v,9,hero.color);
  }
  c.restore();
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
export function costumeSet(hero,previous) {
  const cels=poses[hero.id];
  const sheet=poseImage(hero.id);
  if (!sheet || previous?.sheet===sheet) return previous;
  const density=spriteDensity(sheet);
  const lit=litCels(cels,frame=>{
    const [u,v,w,h]=cels[frame];
    const draw=ctx=>{
      drawSprite(ctx,sheet,u,v,w,h,0,0,w,h);
      return true;
    };
    return lightCostume(w,h,hero.color,1,draw,ctx=>fitCostume(ctx,hero,frame),density);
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
  paint.sheet=sheet;
  return paint;
}
