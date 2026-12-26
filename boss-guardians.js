import { sampleMotion } from './guardian-motion.js';

// Eight original familiars, each with eight heraldic variants. Every call
// assembles a new pose from the same ink paths. No frame atlas is resampled.
// The order is campaign order, independent of chapter or character class.
const spirits = [
  [griffin,0,'Aurelian Griffin'], [dragon,1,'Mountain Dragon'],
  [stag,6,'Banyan Stag'], [lion,3,'Harbour Lion'],
  [dragon,3,'Tempest Dragon'], [owl,2,'Astral Owl'],
  [stag,0,'Willow Stag'], [fox,1,'Vanguard Fox'],

  [phoenix,0,'Dawn Phoenix'], [dragon,2,'Temple Dragon'],
  [owl,4,'Midnight Owl'], [koi,6,'Lotus Koi'],
  [stag,3,'Frost Stag'], [koi,4,'Rain Koi'],
  [owl,1,'Delta Owl'], [koi,7,'Spiral Koi'],

  [lion,1,'Herald Lion'], [fox,2,'Moon Fox'],
  [phoenix,1,'Beacon Phoenix'], [koi,2,'Millrace Koi'],
  [griffin,3,'Chariot Griffin'], [stag,5,'Prairie Stag'],
  [fox,5,'Masked Fox'], [griffin,6,'Cherry Griffin'],

  [dragon,0,'Atlas Dragon'], [griffin,1,'Union Griffin'],
  [phoenix,7,'Chalice Phoenix'], [fox,0,'Imperial Fox'],
  [owl,0,'Lyceum Owl'], [koi,0,'Coral Koi'],
  [griffin,2,'Signal Griffin'], [fox,6,'Rose Fox'],

  [lion,4,'Sanctuary Lion'], [stag,1,'Maple Stag'],
  [lion,7,'Lantern Lion'], [lion,6,'Saffron Lion'],
  [fox,3,'Phantom Fox'], [phoenix,2,'Aurora Phoenix'],
  [owl,3,'Loom Owl'], [griffin,4,'Andean Griffin'],

  [lion,5,'Basalt Lion'], [griffin,7,'Dusk Griffin'],
  [lion,0,'Dharma Lion'], [koi,3,'Mirror Koi'],
  [owl,5,'Compass Owl'], [owl,7,'Sidereal Owl'],
  [stag,7,'Garden Stag'], [stag,4,'Cedar Stag'],

  [fox,7,'Wisteria Fox'], [dragon,6,'Mist Dragon'],
  [koi,1,'Verse Koi'], [phoenix,4,'Liberation Phoenix'],
  [fox,4,'Dream Fox'], [stag,2,'Jade Stag'],
  [dragon,5,'Desert Dragon'], [phoenix,3,'Heart Phoenix'],

  [lion,2,'Citadel Lion'], [owl,6,'Violet Owl'],
  [dragon,4,'Southern Dragon'], [phoenix,6,'Camellia Phoenix'],
  [koi,5,'Atlantic Koi'], [dragon,7,'Thunder Dragon'],
  [griffin,5,'Lunar Griffin'], [phoenix,5,'Protea Phoenix'],
];

export const guardianNames = spirits.map(row=>row[2]);

const paths = new Map();
const {sin,cos,PI} = Math;
const tau = PI*2;
const ink='#170e27', plum='#441c36', bronze='#90502b', gold='#f5b452';
const light='#ffe2a0', ivory='#fff9db';

// Only immutable pieces of ink go in this sheet. Joints (including each
// feather, claw and scale) still sample the current timestamp on every draw.
// Pack one costume at a time, at up to 4 pixels per design unit (3 MiB).
// Retain the vector path for larger close-ups and transparent defeat poses,
// where flattening several translucent strokes changes the apparent colour.
export function createGuardianAtlas() {
  if (typeof document==='undefined') return null;
  const sheet=document.createElement('canvas');
  const ctx=sheet.getContext('2d');
  if (!ctx) return null;
  const slots=new Map();
  const atlas={prepare,brush,slots,sheet,get scale(){return scale;}};
  const kits=[null,null];
  let current,rich,scale=0,target;
  sheet.addEventListener('contextrestored',()=>{
    current=null;
    kits.fill(null);
    scale=0;
  });
  // Reuse the six local gradients across poses, including during attacks.
  function brush(c,m) {
    if (target!==c) {
      target=c;
      kits.fill(null);
    }
    const kit=kits[rich?1:0] ??= paints(c,current.color,current.accent,trims[spirits[current.index][1]],rich,m,atlas);
    kit.m=m;
    return kit;
  }
  function prepare(magic,full,size) {
    const resolution=Math.max(2,Math.min(4,Math.ceil(size*1.5)));
    rich=full;
    if (magic===current && resolution===scale) return;
    current=magic;
    kits.fill(null);
    slots.clear();
    if (scale!==resolution) {
      scale=resolution;
      sheet.width=256*scale;
      sheet.height=192*scale;
      ctx.lineCap=ctx.lineJoin='round';
    } else {
      ctx.resetTransform();
      ctx.clearRect(0,0,sheet.width,sheet.height);
    }
    // Pressure and overlapping casts can change detail every few frames.
    // Share unchanged tiles and stamp both versions of variable linework
    // before the first draw. Neither switch needs a new texture upload.
    const [pose,id]=spirits[magic.index];
    const m=sampleMotion(magic.index,'idle',0);
    const tiles=new Map();
    function collect(key,x,y,w,h,draw) {
      if (!tiles.has(key)) tiles.set(key,{key,x,y,w,h,draw});
    }
    for (const mode of [true,false]) {
      const p=paints(ctx,magic.color,magic.accent,trims[id],mode,m,atlas,collect);
      pose(p,m.wind,m.thrust,m.recover,m.wave,m.t);
    }
    // Tallest first fits both sets inside the original 256×192 sheet,
    // preserving each tile's transparent antialiasing gutter.
    const rows=[];
    let bottom=0;
    for (const {key,x,y,w,h,draw} of [...tiles.values()].sort((a,b)=>b.h-a.h)) {
      let row=rows.find(r=>r.left+w<=256);
      if (!row) {
        if (bottom+h>192 || w>256) continue; // Fall back to vector detail.
        row={left:0,top:bottom};
        rows.push(row);
        bottom+=h;
      }
      const slot={x:row.left*scale,y:row.top*scale,w:w*scale,h:h*scale};
      slots.set(key,slot);
      row.left+=w;
      ctx.setTransform(scale,0,0,scale,slot.x-x*scale,slot.y-y*scale);
      draw(ctx);
    }
  }
  return atlas;
}

// Stroke widths are in local drawing units. A heavier outline contains
// each moving part, with thinner lines reserved for the feather filaments.
function paints(c, color, accent, trim, full, m, atlas, tile) {
  function detail(key,x,y,w,h,draw) {
    if (tile) {
      tile(key,x,y,w,h,target=>{ c=target; draw(); c=null; });
      return;
    }
    const slot=atlas?.slots.get(key);
    if (slot) c.drawImage(atlas.sheet,slot.x,slot.y,slot.w,slot.h,x,y,w,h);
    else draw();
  }
  // Only pieces with optional engravings need a second stamp.
  const variant=full ? detail : (key,x,y,w,h,draw)=>detail(key+'-plain',x,y,w,h,draw);
  function frame(x,y,a=0,s=1,sy=s) {
    if (!c) return;
    c.save();
    c.translate(x,y);
    if (a) c.rotate(a);
    if (s!==1 || sy!==1) c.scale(s,sy);
  }
  const pop=()=>c?.restore();
  function path(d,fill,edge=ink,w=1.65) {
    if (!c) return;
    if (!paths.has(d)) paths.set(d,new Path2D(d));
    const p=paths.get(d);
    if (fill) {c.fillStyle=fill; c.fill(p);}
    if (edge) {c.strokeStyle=edge; c.lineWidth=w; c.stroke(p);}
  }
  const line=(d,edge=light,w=1)=>path(d,null,edge,w);
  function dot(x,y,r,fill,edge=ink,w=1) {
    if (!c) return;
    c.beginPath(); c.arc(x,y,r,0,tau);
    c.fillStyle=fill; c.fill();
    if (edge) {c.strokeStyle=edge; c.lineWidth=w; c.stroke();}
  }
  function gradient(y0,y1,...stops) {
    const g=c.createLinearGradient(0,y0,0,y1);
    stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));
    return g;
  }
  const steel=gradient(-14,15,ivory,gold,bronze,plum);
  const coat=gradient(-19,18,ivory,color,trim,ink);
  const pale=gradient(-17,16,ivory,light,bronze);
  const enamel=gradient(-9,15,gold,plum,ink);
  const edge=gradient(-4,4,light,gold,bronze,plum);
  const scale=gradient(-5,6,accent,color,trim);
  if (tile) c=null;
  function jewel(x,y,r,tint=color) {
    frame(x,y,0,r/6);
    path('M0 -9L7 0L0 9L-7 0Z',gold,ink,2);
    path('M0 -7L5 0L0 7L-5 0Z',tint,bronze,.85);
    path('M-5 0L0 7 5 0 0 2Z',trim,null);
    path('M-4 0L0 -6 1 -2Z',ivory,null);
    pop();
  }
  function eye(x,y,a=0,s=1) {
    frame(x,y,a,s,s*(1-.93*kit.m.blink));
    path('M-6 -3Q0 -2 7 -6L3 0Q0 5 -6 -3Z',color,ink,2.3);
    dot(-1,-1,1.7,ivory,null);
    line('M-8 -5Q-2 -4 7 -9',light,1.25);
    pop();
  }
  // The eight ornaments are cut to fit the same jewel socket.
  function crown(x,y,a=0,s=1) {
    frame(x,y,a,s);
    detail('crown',-24,-30,48,43,()=>{
      switch (trimId) {
        case 0: // Tied branches
          for(let i=0;i<5;i++) {
            frame(i*3,-i*2.8,i*.15,.86);
            path('M0 1Q-6 -5 -1 -13Q7 -8 0 1Z',scale,gold,1.2);
            line('M0 0V-8',light);
            pop();
          }
          break;
        case 1: // Spearheads
          path('M-8 0L-13 -17 -5 -12 0 -26 5 -12 13 -17 8 0Z',steel);
          path('M-6 -2L0 -20 6 -2',trim,light,1);
          break;
        case 2: // Orrery
          dot(0,-10,10,trim,gold,2);
          dot(0,-10,6,plum,light,1);
          dot(0,-10,3,accent);
          for (let i=0;i<6;i++) dot(10*cos(i*tau/6),-10+10*sin(i*tau/6),1.5,ivory);
          break;
        case 3: // Thunder plate
          path('M-11 -6L-12 -12 -4 -9 1 -22 1 -10 16 -18 10 -9 15 -10 6 0Z',coat,gold,1.8);
          line('M-8 -8L0 -5 11 -13',ivory);
          break;
        case 4: // Swept feathers
          for (let i=0;i<3;i++) {
            frame(0,0,-i*.44,1-i*.13);
            path('M0 0Q4 -8 18 -11Q13 -1 0 0Z',i===1?color:steel,ink,1.5);
            line('M2 -1L14 -8',ivory);
            pop();
          }
          break;
        case 5: // Solar horns
          path('M0 2Q-17 -7 -13 -21Q-6 -10 0 -9Q6 -10 13 -21Q17 -7 0 2Z',steel);
          dot(0,-13,5,accent,gold,2);
          break;
        case 6: // Petals
          for(let i=-2;i<=2;i++) {
            frame(0,0,i*.59,1-.09*Math.abs(i));
            path('M0 0Q-8 -8 0 -19Q8 -8 0 0Z',scale,gold,1.4);
            line('M0 0V-12',ivory);
            pop();
          }
          break;
        case 7: // Curl
          path('M-3 2C-10 -17 17 -24 16 -9C15 -1 6 1 5 -6Q11 -5 10 -10Q1 -11 4 2Z',steel);
          line('M-3 -4Q3 -20 14 -12',light);
          break;
      }
      jewel(0,0,6,accent);
    });
    pop();
  }
  const trimId=trims.indexOf(trim);
  const kit={frame,pop,path,line,dot,jewel,eye,crown,detail,variant,steel,coat,pale,enamel,edge,scale,trim,color,accent,full,m};
  return kit;
}

const trims=['#862f26','#314772','#484379','#523363','#16616d','#9d4130','#873560','#36544f'];

export function drawGuardian(c,index,magic,t,special,full) {
  drawGuardianState(c,index,magic,special?'fury':'attack',t,full);
}

export function drawGuardianState(c,index,magic,state,t,full=true,atlas) {
  if (typeof Path2D==='undefined') return;
  const [pose,id]=spirits[index];
  const m=sampleMotion(index,state,Math.max(0,Math.min(t,1)));
  if (!m.alpha) return;
  c.save();
  c.lineCap=c.lineJoin='round';
  c.globalAlpha*=m.alpha;
  // Leave the long whiskers and swept wingtips inside a 200×200 cache,
  // even during the extreme recoil and downstroke poses.
  const fit=pose===dragon?.89:pose===owl?.93:pose===stag?1:.95;
  c.scale(fit,fit);
  c.translate(m.x,m.y);
  c.rotate(m.turn);
  c.scale(m.scale,m.scale);
  const p=atlas && c.globalAlpha===1 ? atlas.brush(c,m) : paints(c,magic.color,magic.accent,trims[id],full,m);
  pose(p,m.wind,m.thrust,m.recover,m.wave,m.t);
  c.restore();
}

// Pinions pivot at the carpal joint. The second row travels a shorter arc.
function wing(p,x,y,a,s,spread,far=false) {
  const {frame,pop,path,line,edge,coat,scale,jewel,trim,color,full}=p;
  // Droop first from the shoulder, then narrow the fan and roll the wrist.
  const {fold,wing}=p.m;
  const lag=far?.77:1;
  frame(x,y,a+wing*lag+.71*fold,s*(1-.38*fold),s);
  spread+=.36*wing-.84*fold;
  for (let i=7;i>=0;i--) {
    frame(16+i*.2,-8+i*1.4,-.70+i*(.1+.055*spread)-wing*.24,1-i*.053,1);
    (far?p.detail:p.variant)(far?'rear':i%2?'primary':'secondary',-9,-12,77,23,()=>{
      path('M-6 -2Q22 -13 65 -3Q47 -1 42 2L46 2Q10 10 -6 4Z',far?trim:i%2?coat:scale);
      path('M31 -5Q48 -6 63 -3Q42 -1 30 3L38 -1Z',edge,null);
      line('M0 -1Q29 -3 55 -3',far?gold:ivory,1);
      if (full && !far) line('M28 -3L23 -6M21 -2L13 4M32 -2L27 2M44 -3L49 -5M53 -3L47 -2',light,.8);
    });
    pop();
  }
  p.detail('shoulder',-11,-31,62,53,()=>{
    for (let i=5;i>=0;i--) {
      frame(10,-6+i*1.6,-.63+i*.21,1-i*.061,1);
      path('M-4 -4Q13 -10 35 0Q12 11 -4 4Z',i%2?edge:coat,ink,1.55);
      line('M-1 0Q14 4 30 0',light,1.05);
      pop();
    }
    path('M-8 5Q-7 -11 12 -19L36 -21 30 -16 37 -15Q14 -12 7 6Z',edge);
    line('M-4 -3Q4 -15 27 -19',ivory,1.5);
    jewel(3,-4,6,color);
  });
  pop();
}

function paw(p,x,y,a,s,claws=true) {
  const {frame,pop,path,line,coat,steel,pale,accent,edge}=p;
  frame(x,y,a,s);
  p.detail('paw',-37,-16,46,34,()=>{
    path('M4 -9Q-10 -14 -20 0L-32 -2 -33 9 -17 13Q9 9 4 -9Z',coat);
    path('M-13 -4L-24 -6 -28 12 -14 14 -18 9 -14 6 -17 2Z',steel);
    line('M-21 -5L-24 10M-8 -8L-15 2 -8 3 -14 7',accent,1.1);
  });
  for (let i=2;i>=0;i--) {
    frame(-31-i*2,i*4-1,.15*i+.33*p.m.limb+.27*p.m.fold);
    p.detail('toe',-16,-8,26,22,()=>{
      path('M6 -2Q-5 -7 -8 3Q-3 6 6 3Z',pale);
      if (claws) path('M-5 -1Q-13 0 -12 10L-3 3Z',edge,ink,1.1);
    });
    pop();
  }
  pop();
}

function breast(p,x,y,s) {
  const {frame,pop,path,line,jewel,steel,enamel,accent}=p;
  frame(x,y,0,s);
  p.detail('chest',-23,-15,46,43,()=>{
    for (let i=2;i>=0;i--) {
      frame(0,i*7,.04*i,1-i*.08);
      path('M-19 -10Q-14 3 -2 11Q12 5 19 -11L6 -7 -2 -11 -12 -7Z',i%2?enamel:steel);
      line('M-15 -5L-2 6 14 -5',accent,1.1);
      pop();
    }
    jewel(-2,-1,7);
  });
  pop();
}

function griffin(p,b,u,r,w) {
  const {frame,pop,path,line,eye,crown,steel,pale,coat,edge,trim,color}=p;
  frame(5+5*b-10*u,-3+8*b-4*r,.07*b-.07*u,.91);
  frame(31,8,.24*w+p.m.tail);
  line('M0 0C27 18 57 18 46 -10Q37 -23 33 -9',ink,7);
  line('M0 0C27 18 57 18 46 -10Q37 -23 33 -9',gold,3);
  path('M35 -5Q29 -20 20 -19Q21 -5 35 -5Z',color);
  pop();
  wing(p,-20,-6,-.48-.17*b+.38*u,.74,.7,true);
  paw(p,-19,6,-.56-.37*b+.62*u-p.m.limb,.88);
  paw(p,28,14,-1.18-.27*u+.72*p.m.limb,.91);
  path('M-39 -9Q-27 -30 -7 -15Q9 -4 36 -9Q55 -6 47 14Q40 27 15 28Q-36 38 -39 -9Z',coat);
  line('M8 8Q22 32 46 9M6 13Q24 37 48 12',gold,1.16);
  paw(p,40,7,-1.39-.32*u-.68*p.m.limb,.86);
  breast(p,-18,8,1.06);
  wing(p,3,-8,-.2-.19*b+.34*u,.99,1-.7*b+.45*u);
  paw(p,-17,20,-.7-.34*b+.74*u+p.m.limb,1.18);
  frame(-35-5*u,-15+6*b+7*p.m.fold,-.16*b+.17*u+p.m.neck);
  path('M-18 -9Q-6 -29 14 -14L30 -14 18 -7 32 -5 18 0 24 10 11 8 17 20 4 16 0 29 -11 18 -15 24 -21 3Z',pale);
  path('M-18 3Q-38 -4 -36 17Q-29 8 -9 12Z',steel);
  frame(-10,11,-.37*u-.13*b);
  path('M1 0Q-7 9 -21 2L-17 -2Z',edge);
  pop();
  line('M-32 6Q-29 2 -21 4',light,1.5);
  line('M-30 8L-24 6M-23 8L-17 7',trim,1);
  path('M-23 -7Q-18 -21 3 -20L23 -17 5 -12 9 -7 -4 -10 -17 0Z',coat);
  eye(-9,-2,-.04,1.15);
  line('M1 1L13 -3M-1 7L10 4M-6 12L-1 18',trim,1.4);
  crown(-5,-17,.25,.95);
  pop(); pop();
}

function dragon(p,b,u,r,w,t) {
  const {frame,pop,path,line,eye,crown,dot,steel,coat,enamel,scale,trim,accent,color,full}=p;
  frame(3+3*b-7*u,0,0,.94);
  // Each vertebra follows a later part of the coil. Diverging taper and
  // phase let the tip of the tail whip up after the jaws snap forward.
  const body=q=>[
    -41+(110-20*p.m.fold)*q+7*b*sin(q*PI),
    -4+(35+10*b-7*u-21*p.m.fold)*sin(q*7.7+.4*w)*(1-q*.32)+
      10*q*sin(t*tau-5*q)+q*q*(p.m.tail*30+10*p.m.fold)
  ];
  const end=body(1);
  frame(...end,.4+.8*w+p.m.tail);
  path('M0 6Q18 8 18 -22L11 -14 10 -24Q-7 -10 0 6Z',coat,gold,2);
  pop();
  // Underlap the mail along the spine, especially on the crest of
  // tight curves where neighboring plates expose the hide.
  for (let i=25;i>=0;i--) {
    const q=i/25;
    dot(...body(q),12-7*q,trim,ink,1.85);
  }
  for(let i=32;i>=0;i--) {
    const k=i/32, [x,y]=body(k), [tx,ty]=body(k+.01);
    frame(x,y,Math.atan2(ty-y,tx-x),1.16-k*.66);
    p.variant(i%3?'plate':'spine',-9,-28,30,45,()=>{
      if (i%3===0) path('M-6 -9L10 -24 9 -15 15 -14 6 -6Z',steel);
      path('M6 -12Q-17 0 6 13Q24 0 6 -12Z',i%3?coat:steel);
      if (full) line('M6 -10Q-11 -1 6 10',light,.9);
      if (i%3===0) dot(6,0,3,accent);
    });
    pop();
  }
  frame(-39-7*u,-2+13*w+6*p.m.fold,-.22*b+.29*u+p.m.neck,1.14);
  for (let i=5;i>=0;i--) {
    frame(7,0,-.68+i*.25+.12*w+p.m.wing*.6);
    p.detail(i%2?'gill':'frill',-3,-14,45,26,()=>{
      path('M0 -11L31 -6 22 -2 38 2 1 8Z',i%2?scale:enamel);
      line('M8 1L27 -4',gold,1.4);
    });
    pop();
  }
  frame(-7,9,-.13-.51*u-.24*b);
  path('M3 2L-23 3 -30 -2Q-32 15 -2 13L9 9Z',steel);
  path('M-25 4L-23 -6 -20 3 -15 -2 -13 3Z',ivory);
  pop();
  path('M-32 -4L-23 -2 -17 -14Q-4 -23 8 -17L24 -22 16 -9 26 -4 8 4 11 15 -3 12 -12 7 -30 8Z',coat);
  path('M-28 7L-26 15 -22 7 -18 12 -14 6Z',ivory,ink,1);
  path('M-32 -4L-20 1 -28 7 -35 6Z',enamel);
  path('M-5 -13Q10 -14 24 -35L20 -25 31 -28Q19 -16 6 -8Z',steel);
  line('M-9 3L6 0 0 6 9 6',light,1.3);
  eye(-11,-5,0,1.16);
  crown(-7,-15,.1,1.04);
  frame(-29,3,-.23*w-p.m.tail);
  line('M0 0C2 26 43 18 57 37Q60 46 50 40',ink,3.5);
  line('M0 0C2 26 43 18 57 37Q60 46 50 40',accent,1.7);
  dot(50,40,2.2,color);
  pop(); pop(); pop();
}

function stag(p,b,u,r,w) {
  const {frame,pop,path,line,eye,crown,steel,edge,coat,pale,dot,accent,trim}=p;
  frame(6+4*b-12*u,9+5*b-5*r,-.09*b+.06*u,.87);
  function legs(x,y,a,joint,s) {
    frame(x,y,a,s);
    path('M-11 -2Q-2 -17 9 -8L1 24 -7 24Z',pale);
    line('M-8 -6L-4 14 6 -2M-5 -7L-3 6 2 -4',trim,1.1);
    frame(-4,20,joint);
    p.detail('hoof',-11,-6,18,51,()=>{
      path('M-4 0L-2 31 4 32 3 -3Z',coat,ink,1.45);
      line('M-2 0L0 26',gold,1.4);
      path('M-6 28L-8 40 3 42 4 26Z',trim,gold,1.5);
      line('M-5 30L2 29M-2 31L-4 39',light,1.25);
    });
    pop();
    dot(-4,20,5,gold);
    pop();
  }
  const {limb,fold}=p.m;
  legs(-21,2,.51+.97*u-limb+.35*fold,-1.17+.7*u+.45*limb-.82*fold,.94);
  legs(35,0,.27-.54*u+limb+.51*fold,-1-.31*limb-.9*fold,.85);
  path('M-40 -6Q-20 -22 1 -16Q26 -23 43 -15L62 -27 52 -13 67 -16 46 2Q42 20 14 20L-12 25Q-40 29 -40 -6Z',coat);
  path('M-42 -38Q-24 -39 -11 -11L0 0 -11 2 -3 12 -32 16Z',pale);
  legs(40,2,.79-.88*u-.67*limb+.38*fold,-1.61+.4*limb-.75*fold,.99);
  legs(-20,10,1.29-.33*b+.33*u+limb+.42*fold,-1.9+1.05*u-.5*limb-.73*fold,.93);
  breast(p,-26,-4,.86);
  line('M-8 -12Q14 19 37 -11M-5 -13Q15 15 36 -14',gold,1.2);
  for (let i=0;i<7;i++) dot(3+i*5,-8+5*(i%2),1.7,accent);
  frame(-40-8*u,-28+11*u+12*fold,.18-.13*b-.51*u+p.m.neck);
  for (let i=0;i<2;i++) {
    frame(0,-10,-.48+i*.61+.11*p.m.wing,i?.99:.78);
    p.detail(i?'antler':'far-antler',-6,-56,88,62,()=>{
      const antler='M0 0Q16 -20 34 -21Q57 -23 66 -45M23 -19Q32 -23 25 -46M28 -37L34 -50M40 -22L51 -43M62 -37L76 -39M52 -27L74 -26M11 -12L7 -33';
      line(antler,ink,5.8); line(antler,i?gold:trim,3.2); line(antler,accent,1.05);
      for (const [x,y] of [[66,-45],[74,-26],[34,-50],[25,-46],[7,-33]]) dot(x,y,2.8,accent,gold);
    });
    pop();
  }
  path('M-17 -7Q-9 -24 10 -15L31 -17Q30 -4 12 0L7 10 -9 14 -30 21 -34 14Z',pale);
  path('M-17 -8L-10 -17 7 -10 -5 2 -16 4Z',steel);
  line('M-20 1L-28 13 -15 10M-17 7L-12 5 -4 8',light);
  eye(-11,1,.16);
  path('M-35 13L-26 13 -30 21 -35 19Z',ink);
  line('M9 -8L25 -14',trim,2);
  crown(-11,-14,-.4,.86);
  pop(); pop();
}

function koi(p,b,u,r,w,t) {
  const {frame,pop,path,line,eye,crown,coat,scale,steel,enamel,pale,trim,color,accent,full}=p;
  frame(-5+8*b-8*u,-2-5*w,.05+.13*w,.94);
  frame(35,0,-.47*w+p.m.tail,1-.22*p.m.fold,1-.55*p.m.fold);
  for(let j=-1;j<=1;j+=2) {
    frame(0,0,0,1,j);
    for (let i=3;i>=0;i--) {
      frame(0,0,-.71+i*.22+.11*sin(t*tau*2+i)+.28*p.m.wing);
      p.variant(i%2?'fin':'tail',-10,-24,72,35,()=>{
        path('M-7 0Q14 -26 58 -13Q45 -11 50 0Q43 -3 34 -2Q14 10 -7 3Z',i%2?coat:scale);
        line('M1 1Q27 -14 50 -12',gold,1.2);
        if (full) line('M23 -3Q37 -8 50 -9M31 -11L40 -14',trim,.88);
      });
      pop();
    }
    pop();
  }
  pop();
  frame(4,-22,.15*w+.6*p.m.wing,1,1-.65*p.m.fold);
  path('M-28 -2Q-16 -33 21 -34L16 -24 34 -22 25 -15 42 -6 24 0Z',coat);
  for(let i=0;i<6;i++) {
    frame(-22+i*8,0,.44,.94-i*.08);
    line('M0 0Q0 -16 11 -28',light,1.26);
    pop();
  }
  pop();
  p.variant('scales',-66,-43,120,80,()=>{
    path('M-63 0C-40 -53 -1 -41 50 -2Q28 29 -14 32Q-54 35 -63 0Z',coat);
    for(let k=4;k>=0;k--) for(let i=0;i<5-k;i++) {
      frame(-3+9*k,(i-(4-k)*.5)*10-3,0,1-.09*k);
      path('M-10 -6Q10 -8 9 0Q6 10 -10 6Q-2 0 -10 -6Z',i%3?scale:steel,trim,1.15);
      if (full) line('M-5 4Q4 6 6 0',ivory,.8);
      pop();
    }
  });
  frame(-18,14,-.29*w-.23*u+p.m.limb-.44*p.m.fold);
  p.detail('flipper',-10,-9,58,47,()=>{
    for(let i=0;i<4;i++) {
      frame(0,0,.19+i*.25);
      path('M-4 0Q8 -8 43 -4Q26 7 -3 5Z',i%2?steel:coat);
      line('M1 1L33 -3',ivory);
      pop();
    }
  });
  pop();
  frame(-22,0,p.m.neck*.57);
  frame(22,0);
  path('M-62 1Q-47 -29 -20 -30Q-7 -10 -24 14L-37 24 -51 13Z',pale);
  path('M-41 -16Q-26 -24 -9 -13Q-17 9 -33 18L-26 6Z',enamel);
  line('M-19 -11L-30 8M-23 -14L-34 4',accent,1.3);
  eye(-43,-6,.36,1.34);
  crown(-35,-24,-.24,1.12);
  path('M-62 2L-51 -1 -58 9Z',steel);
  frame(-58,5,-.23*w+p.m.tail);
  line('M0 0C14 -1 5 38 43 38C61 37 56 51 45 47',trim,4);
  line('M0 0C14 -1 5 38 43 38C61 37 56 51 45 47',color,1.8);
  pop(); pop(); pop(); pop();
}

function owl(p,b,u,r,w,t) {
  const {frame,pop,path,line,dot,crown,jewel,coat,edge,steel,pale,trim,color,accent,full}=p;
  frame(-5*u,5+9*b-10*u,.09*w,.96);
  for(const side of [-1,1]) {
    frame(0,0,0,side,1);
    wing(p,15,-1,.32+.23*b-.39*u+.19*side*p.m.limb,.95,1-.4*b);
    paw(p,9,22,-1.8+.41*u+.72*side*p.m.limb,.73);
    pop();
  }
  path('M-29 -12Q-37 15 2 49Q35 23 30 -12Z',coat);
  breast(p,2,14,.9);
  frame(1,18,t*tau);
  p.detail('dial',-21,-21,42,42,()=>{
    for(let i=0;i<8;i++) {
      frame(0,0,i*tau/8);
      path('M-3 10L-3 17 3 17 3 10Z',edge);
      pop();
    }
    dot(0,0,13,trim,gold,2);
    line('M0 -10V0L8 3',light,2);
    dot(0,0,3,accent);
  });
  pop();
  frame(-5-5*u,-17-3*w+10*p.m.fold,-.07-.24*b+.14*u+p.m.neck);
  path('M-40 -31Q-32 -22 0 -26Q25 -23 39 -34L31 -8Q35 18 2 28Q-30 23 -35 -8Z',steel);
  for (const side of [-1,1]) {
    frame(0,0,0,side,1);
    path('M0 12Q31 29 33 -19L20 -17 38 -24 44 -37Q9 -34 0 -14Z',coat);
    dot(15,0,16,ink,light,1.3);
    frame(15,0,t*tau);
    if (full) for(let i=0;i<12;i++) dot(13*cos(i*PI/6),13*sin(i*PI/6),1.4,gold,null);
    pop();
    frame(0,0,0,1,1-.96*p.m.blink);
    dot(15,0,11,trim,gold,2);
    dot(15-side*2,1,7+2*u,color,accent);
    dot(15-side*2,1,4,ink);
    dot(13,-2,2.1,ivory,null);
    pop();
    path('M0 -6L39 -23Q27 -17 24 -10L31 -11 0 1Z',pale);
    line('M3 -5L26 -15M6 -4L21 -11',bronze,.93);
    pop();
  }
  path('M-6 7L0 2 6 7 -2 22Z',edge);
  line('M-5 7L-2 18',ivory);
  crown(0,-18,0,1.4);
  jewel(0,-7,4);
  pop(); pop();
}

// The lion's ruff is assembled from overlapping tufts. Its outer guard
// hairs lift first, followed by the inner row as it opens its jaws.
function lion(p,b,u,r,w) {
  const {frame,pop,path,line,dot,eye,crown,coat,pale,steel,enamel,edge,trim,color,accent,full}=p;
  frame(10+6*b-12*u,1+6*b-6*r,.05*b-.12*u,.91);
  frame(37,3,.23*w+p.m.tail);
  line('M0 6Q32 6 31 -24C30 -55 -7 -44 7 -29',ink,8);
  line('M0 6Q32 6 31 -24C30 -55 -7 -44 7 -29',gold,4);
  path('M5 -34L14 -29 21 -10Q0 -13 5 -34Z',coat);
  pop();
  paw(p,34,12,-1.24+p.m.limb,.83);
  path('M-20 -12Q37 -38 52 -1Q66 32 -3 32Z',steel);
  line('M5 -14L28 -19 44 -11 19 -3M34 -12L6 -7',light,1.2);
  paw(p,48,12,-1.24-.54*u-p.m.limb,.92);
  paw(p,-36,18,-.76-.23*b+.94*u-p.m.limb,1.08);
  frame(-21-4*u,-6+10*p.m.fold,-.18*b+.08*u+p.m.neck);
  for (let i=0;i<16;i++) {
    frame(0,0,i*tau/16+.17*w+.21*p.m.wing,1+.12*u-(i%3)*.075-.2*p.m.fold);
    p.variant(i%2?'ruff':'mane',4,-24,55,49,()=>{
      path('M8 2Q19 -31 55 -11L45 -10 53 -2Q26 -8 15 21Z',i%2?coat:enamel);
      line('M16 1Q29 -14 46 -9',gold,1.35);
      if (full) line('M17 8Q23 6 30 0',accent,.85);
    });
    pop();
  }
  for (let i=0;i<10;i++) {
    frame(0,0,i*tau/10-.23*w,.86+u*.15);
    p.detail(i%2?'guard':'tuft',-3,-16,51,28,()=>{
      path('M0 -8L38 -13 29 -4 44 3 7 8Z',i%2?edge:steel);
    });
    pop();
  }
  frame(-16,-5,-.19*u);
  for(const s of [-1,1]) {
    dot(s*18,-14,9,trim,gold,2);
    dot(s*18,-14,4,ink);
  }
  path('M-22 -15Q-5 -29 20 -16L23 -4 15 14 -4 24 -20 7Z',steel);
  frame(-6,9,-.14*u,1,.22+.96*u+.31*b);
  path('M-13 0L13 -3 6 21 -9 20Z',plum,light,2);
  path('M-10 16Q-8 8 5 15L3 18 -8 18Z',color);
  path('M-11 18L-9 10 -5 18M1 17L5 10 5 16Z',ivory);
  pop();
  for(const s of [-1,1]) {
    frame(-5,0,0,s,1);
    eye(10,-3,-.13,1.2);
    path('M0 6Q15 1 12 11L8 19 6 12 -1 11Z',ivory);
    if (full) line('M10 7L24 5M10 10L26 13',light,.88);
    pop();
  }
  path('M-12 3L1 3 -5 9Z',ink);
  crown(-2,-17,.03,1.34);
  pop(); pop();
  paw(p,4,26,-.49+.39*u+p.m.limb,1.26);
  pop();
}

function fox(p,b,u,r,w,t) {
  const {frame,pop,path,line,crown,eye,jewel,pale,coat,steel,scale,trim,accent,color,full}=p;
  frame(-6*u+6*b,5+7*b-6*r,-.13*w,.88);
  // Seven tails coil at staggered intervals rather than rotating as a fan.
  for (let i=6;i>=0;i--) {
    const curl=sin(t*tau+i*.94);
    frame(18,3,(i-3)*.382*(1-.72*p.m.fold)+.09*curl+p.m.tail,1-i%2*.125,1);
    frame(0,0,-.11*w,1,.93+.15*curl);
    p.variant(i%2?'brush':'tail',-3,-28,74,49,()=>{
      path('M0 -6Q7 -26 33 -22Q55 -14 67 -24Q63 11 30 8L37 12Q6 21 0 -6Z',i%2?coat:scale);
      path('M34 -22L43 -12 32 -10 46 -3 40 6Q63 4 67 -24Q53 -14 34 -22Z',pale);
      line('M0 -3Q13 -21 34 -18M4 5Q17 9 36 2',light,1.32);
      if (full) {
        line('M42 -17Q52 -12 62 -19',ivory);
        line('M50 -5L46 0Q57 -3 62 -14Q53 -8 43 -9',gold,1.1);
      }
    });
    pop(); pop();
  }
  paw(p,-26,8,-.86+.69*u-p.m.limb,.92,false);
  path('M-45 -17Q-26 -19 -9 -9Q17 -1 23 -9Q53 1 30 24Q-27 43 -45 -17Z',coat);
  paw(p,27,15,-1.3-.53*u-p.m.limb*.76,.88,false);
  path('M-39 -10L-1 -20 -5 -12 12 -8 2 -3 9 6 -12 11 -7 18 -34 22Z',pale);
  paw(p,-15,15,-1.1+.9*u+p.m.limb,.91,false);
  jewel(-12,0,7);
  frame(-37-11*u,-16+7*b+9*p.m.fold,-.22*b+.2*u+p.m.neck);
  for(const i of [-1,1]) {
    frame(3,0,0,i*.94,1);
    frame(13,-10,.14+.29*b+.62*p.m.fold+i*p.m.wing*.42);
    p.detail('ear',-14,-39,36,46,()=>{
      path('M-11 2Q-9 -24 18 -35Q15 -11 8 3Z',coat);
      path('M-6 0Q-1 -19 13 -27L3 0Z',trim,gold,1.4);
      path('M-6 0L0 -12 -1 -6 7 -14 3 0Z',pale,trim,.95);
    });
    pop(); pop();
  }
  path('M-22 0Q-21 -26 5 -21L29 -3 21 -3 33 7 14 9 23 15 3 17 -24 19 -34 12Z',pale);
  path('M-27 5L-18 -8 -11 1 -7 -8 14 -14 5 1 21 2 -6 8 -10 15 -14 5 -23 10Z',coat);
  eye(-10,3,.21,1.32);
  path('M-36 11L-27 10 -30 17Z',ink);
  line('M-27 16L-13 14M0 6L10 3M3 10L15 9',trim,1.5);
  line('M-21 -6L-15 -12 -9 -8 -4 -13',color,1.8);
  crown(-7,-15,-.29,1.03);
  jewel(-12,-8,3,accent);
  pop(); pop();
}

function phoenix(p,b,u,r,w,t) {
  const {frame,pop,path,line,dot,crown,eye,edge,coat,steel,pale,scale,trim,accent,full}=p;
  frame(-9+5*b-8*u,-5+4*b-7*r,.17*w-.11*u,.88);
  wing(p,-12,7,-1.15+.17*b+.36*u,.97,1-b*.6,true);
  for(let i=0;i<6;i++) {
    const plume=sin(t*tau+i*.71);
    frame(4,17,.07+i*.19*(1-.64*p.m.fold)+.05*plume+p.m.tail,1-i*.045,.86+.18*plume);
    p.variant(i%2?'plume':'tail',-11,-18,106,39,()=>{
      path('M-8 2C19 -28 56 9 91 -14C52 25 40 1 -8 10Z',i%2?steel:coat);
      line('M0 0Q14 -6 39 -2Q68 5 84 -9',light,1.45);
      if (full) line('M21 4Q44 8 70 2',accent,.88);
      frame(68,-1,-.4);
      path('M-11 0Q0 -10 12 0Q2 9 -11 0Z',scale,gold,1.2);
      dot(0,0,3,trim);
      pop();
    });
    pop();
  }
  path('M-43 -17Q-31 15 -5 24L22 25Q10 8 -17 -7Q-24 -18 -21 -34Z',pale);
  breast(p,-14,9,.86);
  wing(p,3,0,-.14-.28*b+.48*u,1.15,1.19-.69*b+.22*u);
  frame(-34-10*u,-27+13*u+12*p.m.fold,-.25*b+.16*u+p.m.neck);
  for(let i=0;i<4;i++) {
    frame(6,-4,-.6+i*.24+.15*w,1-i*.115);
    path('M0 0Q19 -18 45 -7Q16 -8 0 9Z',i%2?coat:edge);
    line('M1 1Q17 -9 35 -8',light);
    pop();
  }
  path('M-18 0Q-12 -21 10 -12L21 -2 12 -1 20 10 5 6 -5 17 -9 8Z',coat);
  path('M-13 -2Q-29 -1 -38 13L-10 6Z',steel);
  frame(-8,6,-.32*u-.2*b);
  path('M0 0L-27 6 -2 5Z',edge);
  pop();
  eye(-6,1,.2,1.12);
  crown(-3,-10,.31,.96);
  pop(); pop();
}
