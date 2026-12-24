// The Arcanist. Cel coordinates are hundredths of the player's height.
// Right-facing, feet at the origin. Keep the crystal and emitter on one rig.
const { sin, cos, sqrt, PI } = Math;
const tau = PI*2;
const mix = (a,b,t) => a+(b-a)*t;
function smooth(t,a,b) {
  const r = Math.max(0,Math.min(1,(t-a)/(b-a)));
  return r*r*(3-2*r);
}

const ink = '#100d28', deep = '#20123e', navy = '#282055', indigo = '#393787';
const fold = '#5241b8', iris = '#8961ff', violet = '#bf83ff', lilac = '#e3c2ff';
const bronze = '#904729', gold = '#ffb544', sun = '#ffea95', ice = '#fcffff';
const mist = '#a4a9ea', pearl = '#dceaff', ash = '#7368b9';
const umber = '#47223a', skin = '#874433', cheek = '#bf6240', edge = '#ed9654';

// Compile the small layers only on first use. Keep the edges of folds hard
// so silhouettes stay legible at the smallest supported sprite size.
function piece(...layers) {
  let art;
  return c => {
    if (!art) {
      art = [];
      for (let i=0;i<layers.length;i+=2) art.push([layers[i],new Path2D(layers[i+1])]);
    }
    for (const [color,p] of art) {
      c.fillStyle = color;
      c.fill(p);
    }
  };
}

function place(c,draw,x,y,angle=0,sx=1,sy=1) {
  c.save();
  c.translate(x,y);
  if (angle) c.rotate(angle);
  if (sx!==1 || sy!==1) c.scale(sx,sy);
  draw(c);
  c.restore();
}

const star = piece(
  bronze,'M0 -8L2 -2L6 0L2 2L0 8L-2 2L-6 0L-2 -2Z',
  gold,'M0 -7L2 -1L6 0L1 1L0 7L-1 1L-6 0L-2 -1Z',
  sun,'M0 -7L1 -1L6 0H0V7L-1 1L-6 0L-1 -1Z',
  ice,'M0 -3L2 0L0 2L-2 0Z'
);

// Hip origin. Layers of violet velvet over a boned, gilded corset.
const coat = piece(
  ink,'M-10 -20L-5 -25H6L11 -19L12 -15L8 -9L10 0L5 4L-7 4L-11 1L-8 -8Z',
  navy,'M-9 -18L-4 -24H5L10 -18L11 -15L6 -10L8 0L-7 1L-6 -8Z',
  fold,'M-5 -23L6 -21L10 -17L9 -14L4 -11L0 -14Z',
  iris,'M6 -20L10 -16L7 -13L4 -14Z',
  bronze,'M-8 -15L3 -10L9 -13L6 -8L3 -6L-7 -11Z',
  gold,'M-8 -15L3 -11L10 -15L7 -10L3 -8L-7 -12Z',
  sun,'M3 -11L10 -15L7 -11L3 -9Z',
  deep,'M-6 -11L3 -8L7 -10L6 -6L8 -4L4 0L-8 -2Z',
  indigo,'M-4 -10L2 -7V-4L-5 -7ZM4 -7L7 -9L6 -6L4 -5Z',
  bronze,'M-8 -7L3 -4L7 -7L9 -3L3 1L-9 -2Z',
  gold,'M-8 -6L3 -4L7 -7L8 -4L3 0L-8 -3Z',
  sun,'M0 -5L4 -7L7 -3L4 0Z',
  iris,'M2 -4L4 -6L6 -3L4 -1Z',
  ice,'M3 -5H5V-3H3Z',
  deep,'M-10 -18L-13 -26L-8 -29L0 -26L7 -27L9 -23L5 -19L-4 -16Z',
  fold,'M-10 -23L-9 -27L-1 -23L7 -25L6 -21L1 -20L-6 -20Z',
  violet,'M-9 -27L0 -24L6 -26L6 -24L1 -22Z',
  gold,'M-8 -22L1 -19L7 -23L4 -18L2 -16Z',
  sun,'M0 -20L4 -22L6 -19L3 -16Z'
);

const head = piece(
  ink,'M-10 -7L0 -11L9 -8V-1L11 2L10 3L9 7L6 9L2 9L1 13H-6V8L-10 3Z',
  skin,'M-8 -7H8V0L10 2L8 3V7L6 8H1L-1 11H-4V7L-8 4Z',
  umber,'M-6 0L-2 1L0 6L4 8L0 9L-2 11H-4Z',
  cheek,'M0 -1L7 -3L8 0L10 2L8 3V6L6 8L3 7L1 5Z',
  edge,'M7 -3L8 0L10 2H7ZM8 5V6L6 8H4L7 6Z',
  umber,'M6 4H9L7 5Z',
  ink,'M1 -4L3 -5L8 -4V-3ZM1 -2L9 -3L8 1L4 2Z',
  ice,'M3 -1L8 -2V1H5Z',
  iris,'M5 -1L8 -2L7 1H5Z',
  deep,'M6 -1H8V1H6Z',
  ice,'M5 -1H6V0H5Z',
  ash,'M-13 -1L-7 -10L2 -12L8 -9L11 -4L8 -6L5 -6L3 -1L0 1L1 5L-3 10L-2 6L-5 1L-5 6L-11 9L-9 3L-17 4Z',
  pearl,'M-12 -2L-8 -9L5 -10L9 -6L5 -6L2 -2L0 2L-1 6L-5 -1L-8 3L-13 5L-10 0L-15 1Z',
  ice,'M-9 -6L0 -9L-5 -4L-6 -1L-11 2L-9 -3L-13 0ZM0 -6L6 -7L2 -3L-1 3L-3 -1Z',
  mist,'M-9 -1L-5 -4L-4 -6L-4 -2L-8 1ZM-3 -2L-2 -7L1 -8Z',
  umber,'M-6 1L-2 2L-2 5L-4 6L-7 2Z',
  gold,'M-5 2L-3 3V7L-5 10L-7 7L-4 6Z',
  sun,'M-5 5L-4 7L-6 9L-6 7Z'
);
const blink = piece(
  cheek,'M2 -2L8 -3V2H3Z',
  ink,'M2 -1L6 0L8 -1V1L5 2Z'
);

// Curled, star-tipped crown. The brim is tilted to reveal her gaze.
const hat = piece(
  ink,'M-28 -19L-24 -25L-17 -29L-8 -30L3 -24L6 -18L12 -10L14 -5L24 -6L28 -3L22 0L4 3L-10 7L-22 8L-31 6L-26 3L-18 -1L-13 -4L-12 -11L-9 -16L-8 -21L-14 -23L-21 -22Z',
  navy,'M-26 -21L-18 -27L-8 -29L1 -24L4 -17L10 -10L12 -5L-11 1L-11 -11L-8 -15L-7 -21L-13 -24L-19 -24Z',
  indigo,'M-24 -22L-15 -27L-9 -28L-1 -21L-1 -16L4 -13L1 -12L9 -9L-4 -5L-8 -10L-4 -18L-8 -24L-16 -25Z',
  fold,'M-15 -27L-8 -29L0 -24L4 -17L8 -13L0 -16L-5 -24ZM1 -13L6 -14L10 -8L6 -6Z',
  iris,'M-11 -28L-7 -28L1 -23L5 -16L0 -19L-4 -24Z',
  deep,'M-9 -14L-7 -20L-2 -17L1 -17L-1 -15ZM-10 -9L-4 -12L5 -10L-4 -8Z',
  gold,'M-26 -21L-21 -25L-17 -26L-22 -22ZM-18 -25H-14V-23H-17Z',
  sun,'M-5 -21H-3V-19H-5ZM4 -14H6V-12H4ZM-8 -12H-6V-10H-8Z',
  bronze,'M-11 -7L1 -8L10 -12L14 -5L-14 1Z',
  gold,'M-11 -7L0 -8L9 -11L12 -7L0 -5L-13 -2Z',
  sun,'M-5 -7L2 -9L9 -11L10 -9L-1 -6Z',
  deep,'M-29 6L-21 3L-8 0L16 -5L26 -3L18 0L3 3L-12 6L-20 7Z',
  indigo,'M-27 5L-14 -3L1 -6L19 -6L25 -5L13 -3L-9 2L-19 6Z',
  fold,'M-27 5L-16 -2L-5 -4L-12 -1L-16 3ZM6 -5L18 -6L24 -5L10 -3Z',
  iris,'M-24 4L-14 -2L-9 -2L-17 3Z',
  gold,'M-29 5L-17 3L4 -2L16 -5L27 -4L13 -2L-2 1L-19 6L-27 6Z',
  sun,'M-17 3L13 -4L24 -5L15 -3L-10 3L-18 5Z',
  bronze,'M-11 -7L-6 -12L-1 -9L-1 -4L-4 -1L-11 -2Z',
  gold,'M-10 -6L-6 -11L-2 -8V-5L-5 -2L-9 -3Z',
  iris,'M-9 -6L-6 -9L-3 -7L-5 -3L-8 -4Z',
  ice,'M-8 -7L-6 -9L-5 -7L-8 -5Z'
);

const shin = piece(
  ink,'M-5 -18L5 -20L4 -11L4 1H-4Z',
  deep,'M-4 -18L4 -18L3 -1L-3 0Z',
  indigo,'M-1 -14L3 -16L2 -6L0 -4Z',
  fold,'M1 -11L3 -15L2 -6L0 -5Z',
  gold,'M-5 -17L1 -15L5 -18L5 -15L1 -13L-5 -15ZM-4 -6L3 -8V-6L-4 -4Z',
  sun,'M1 -15L5 -17V-15L1 -14Z'
);
const boot = piece(
  ink,'M-5 -2L-1 -5L4 -4L6 -1L12 1L12 4H-5Z',
  deep,'M-4 -2L1 -4L6 0L11 2L-4 3Z',
  indigo,'M0 -3H3L6 1L0 0Z',
  gold,'M-4 2L10 1L11 3H-4Z',
  sun,'M5 1H10V2H7Z'
);

const cuff = piece(
  ink,'M-5 -1L-4 -6H4L5 -1L7 12L0 17L-6 15Z',
  indigo,'M-4 -4L3 -5L6 11L0 15L-4 13Z',
  fold,'M-2 -4L2 -4L3 7L-2 12Z',
  gold,'M-5 4L6 3L6 6L-5 7ZM-5 10L6 8L6 11L0 15L-5 14Z',
  sun,'M1 4L6 3V5L-2 6ZM1 9L6 8L6 10L1 12Z'
);
const glove = piece(
  ink,'M-4 -1L0 -4H3L5 -2V3L1 5L-3 3Z',
  skin,'M-3 1L-1 -3H2L4 -1L3 3L0 4Z',
  cheek,'M-1 -3L3 -3L4 1H0Z',
  edge,'M0 -3H3L4 -2L0 -1Z',
  gold,'M-3 -1L-1 -3L1 0L3 1L1 2Z'
);
const palm = piece(
  ink,'M-3 -3H1L5 -7H7L5 -3L10 -6L11 -4L8 -1L13 -2V1L5 4H-3Z',
  skin,'M-3 -1L1 -2L6 -6L3 -1L10 -5L6 0L12 -1L5 3L-2 3Z',
  edge,'M2 -2L6 -6L4 -2L10 -5L5 0L12 -1L8 1L4 1Z',
  gold,'M-3 -2H0L1 4H-3Z'
);

const staff = piece(
  ink,'M-2 39L-3 33L-2 30V-22L-5 -27L-10 -32L-11 -40L-8 -47L-4 -50L-7 -41L-6 -35L-2 -32H4L8 -36L10 -43L12 -39L10 -32L5 -28L2 -22V30L4 34L0 45Z',
  bronze,'M-1 38V-25H1V32L3 34L0 43Z',
  gold,'M0 35V-24H1V33L2 35L0 42ZM-2 -21H2V-17H-2ZM-2 17H2V21H-2Z',
  sun,'M0 33H2L0 40ZM-1 -25H1V-18H-1Z',
  bronze,'M-9 -41L-5 -48L-8 -38L-5 -32L0 -30L6 -32L9 -36L10 -41L10 -34L6 -29L2 -26L2 -23L-2 -23L-4 -28L-9 -33Z',
  gold,'M-10 -39L-7 -45L-8 -39L-6 -34L-1 -31L5 -32L9 -36L10 -41L10 -34L5 -30L2 -29L0 -25L-3 -30L-6 -31L-9 -35Z',
  sun,'M-9 -40L-7 -45L-8 -38L-5 -33L0 -31L-5 -32L-9 -35ZM4 -31L9 -36L10 -41L10 -35L6 -31Z',
  ice,'M-9 -37L-7 -35L-5 -32L-8 -34ZM-2 -31L2 -31V-29L0 -27Z',
  violet,'M-3 32L0 28L3 32L0 36Z',
  ice,'M-2 32L0 29V33Z'
);
const jewel = piece(
  deep,'M0 -10L7 -1L5 4L0 9L-6 4L-7 -1Z',
  iris,'M0 -9L6 -1L4 4L0 8L-5 3L-6 -1Z',
  violet,'M0 -9L6 -1L0 0L-6 -1ZM0 1L5 0L0 8Z',
  lilac,'M0 -9L1 -3L-2 1L-6 -1ZM0 3L5 0L2 5Z',
  ice,'M0 -9L-1 -3L-4 -1L-5 -2ZM0 0L2 -1L1 2L0 3L-1 0Z'
);

// Two-link IK. Local +Y runs from the joint to its neighbor. Bend the
// elbows back and knees forward, even as the staff pivots or the torso dips.
function chain(x,y,tx,ty,length,sign) {
  const dx = tx-x, dy = ty-y, l2 = dx*dx + dy*dy;
  const r = sign*sqrt(Math.max(0,length*length/Math.max(.001,l2)-.25));
  const cx = (x+tx)*.5 + dy*r, cy = (y+ty)*.5 - dx*r;
  return { cx,cy, upper:Math.atan2(x-cx,cy-y), lower:Math.atan2(cx-tx,ty-cy),
    stretch:Math.max(1,sqrt(l2)*.5/length) };
}
function stroke(c,x,y,j,tx,ty,width,color) {
  c.beginPath();
  c.moveTo(x,y);
  c.lineTo(j.cx,j.cy);
  c.lineTo(tx,ty);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
function leg(c,hx,hy,phase,run,lift,front) {
  const step = phase - Math.floor(phase);
  const swing = Math.max(0,(step-1/3)*1.5);
  const angle = (1.15*sin(swing*PI)+.58*sin(swing*tau))*run + lift*.028;
  const stride = step<1/3 ? 18-108*step : -18 + 36*smooth(swing,.24,.92) - 7*sin(tau*swing);
  const x = mix(front ? -12 : 12,stride,run);
  const y = -4*cos(angle)-12*sin(angle) - run*7*sin(swing*PI) - lift*(front ? .86 : 1.13);
  const j = chain(hx,hy,x,y,19,1);
  stroke(c,hx,hy,j,x,y,8,ink);
  stroke(c,hx,hy,j,x,y,6,front ? indigo : navy);
  place(c,shin,x,y,j.lower,1,j.stretch);
  // Keep the sole level with the surface when the knee bends.
  place(c,boot,x,y,angle);
}

function arm(c,sx,sy,wx,wy,near,angle) {
  const joint = chain(sx,sy,wx,wy,14,-1);
  stroke(c,sx,sy,joint,wx,wy,10,ink);
  stroke(c,sx,sy,joint,wx,wy,7,near ? fold : navy);
  place(c,cuff,joint.cx,joint.cy,joint.lower,1,joint.stretch);
  if (near) {
    place(c,glove,wx,wy,angle);
    place(c,star,sx,sy,.1,.78,.78);
  } else place(c,palm,wx,wy,angle);
}

// A swept cape with a rigid yoke and free hem. Embroidery, lining and folds
// follow the same ribs, including during the aerial cast.
const cloth = new Float32Array(17*4);
function cloak(c,x,y,wind,wave) {
  c.save();
  c.translate(x,y);
  for(let i=0;i<=16;i++) {
    const u = i/16, a = wave-6*u;
    cloth[i*4] = -u*(32+23*wind)+2*u*sin(a);
    cloth[i*4+1] = u*(30-20*wind) + u*(4.5*sin(a)+2*cos(a*2));
    cloth[i*4+2] = (10+6*u+2*cos(a))*(1.15-wind*.8);
    cloth[i*4+3] = (15+12*u+u*4*cos(a))*(1-wind*.22);
  }
  function at(i,f,start=false) {
    const px=cloth[i*4]+f*cloth[i*4+2], py=cloth[i*4+1]+f*cloth[i*4+3];
    if (start) c.moveTo(px,py);
    else c.lineTo(px,py);
  }
  function panel(color,end,a,b,d,e) {
    c.beginPath();
    for(let i=0;i<=end;i++) at(i,mix(a,b,i/end),i===0);
    for(let i=end;i>=0;i--) at(i,mix(d,e,i/end));
    c.fillStyle=color;
    c.fill();
  }
  panel(ink,16,0,-.05,1,.5);
  panel(navy,16,0,0,1,.38);
  panel(indigo,16,0,.02,.8,.2);
  panel(iris,16,0,.02,.53,.06);
  panel(ink,14,0,.29,1,1.02);
  panel(deep,14,0,.33,1,.94);
  panel(indigo,14,.13,.37,.55,.48);
  panel(fold,14,.17,.41,.39,.47);
  panel(fold,13,.49,.56,.57,.77);
  panel(gold,14,.71,.8,.82,.9);
  panel(sun,14,.72,.8,.76,.85);
  panel(ink,11,.78,.95,1,1.12);
  panel(navy,11,.82,.96,1,1.07);
  panel(iris,11,.87,.97,1,1.02);
  const f = .62;
  for(let i=8;i<=13;i+=4) {
    const scale = i===8 ? .52 : .35;
    place(c,star,cloth[i*4]+f*cloth[i*4+2],cloth[i*4+1]+f*cloth[i*4+3],.4,scale,scale);
  }
  c.restore();
}

function mane(c,x,y,wind,wave) {
  // Interleaved white curls terminate at different lengths and phases.
  c.save();
  c.translate(x,y);
  for(let n=0;n<4;n++) {
    const w = 30-2*n + wind*17;
    const bend = 21 + n*3 - 16*wind;
    const flick = 6*sin(wave+n*.92);
    function lock(color,offset,thick) {
      const h = offset+n*2;
      c.beginPath();
      c.moveTo(-3,h);
      c.bezierCurveTo(-14,h+9,-w*.56,h+bend*.8+flick,-w*.84,h+bend+flick);
      c.quadraticCurveTo(-w,h+bend+flick,-w-2,h+bend-6+flick);
      c.quadraticCurveTo(-w-.04,h+bend+thick+flick,-w*.72,h+bend+thick+flick);
      c.bezierCurveTo(-w*.47,h+bend+thick+flick,-16,h+5+thick,0,h+thick);
      c.fillStyle=color;
      c.fill();
    }
    lock(ink,0,10);
    lock(n%2?ash:mist,1,8);
    lock(n%2?mist:pearl,1,5);
    lock(ice,1,2);
  }
  c.restore();
}

const train=piece(
  ink,'M-8 -3L6 -2L14 12L21 22L14 28L7 25L5 29L0 26L-8 31L-19 26L-14 14Z',
  navy,'M-7 0L5 -1L10 12L19 22L13 26L7 23L5 26L0 24L-8 29L-17 25Z',
  indigo,'M-5 0L4 0L4 9L12 24L6 22L5 25L0 20L-7 26L-13 24Z',
  fold,'M2 1L5 0L10 12L17 22L13 23L6 15ZM-2 1L-5 14L-7 23L-11 22Z',
  iris,'M6 4L9 13L16 21L8 16ZM-4 0L-5 11L-10 21L-7 9Z',
  gold,'M-17 24L-8 26L-1 21L5 24L8 21L14 24L19 21L14 27L8 24L5 28L0 24L-8 30L-17 26Z',
  sun,'M-16 24L-8 27L0 21L5 25L-1 23L-8 28ZM8 22L14 24L19 22L14 25Z',
  bronze,'M0 0L6 0L9 14L5 22L1 15Z',
  gold,'M1 0L6 0L8 14L5 20L2 15Z',
  iris,'M2 1H5L7 13L5 18L3 14Z',
  lilac,'M3 5L6 9L5 15L4 10Z'
);

function motion({stride=0,pose='run',t=0}) {
  const gait = tau*stride;
  const land = pose==='land', running = pose==='run', idle = pose==='idle';
  const run = running ? 1 : land ? 1-smooth(t,0,.35) : 0;
  const brake = land ? smooth(t,0,.33)-smooth(t,.33,1) : 0;
  const hurt = pose==='hurt' ? smooth(t,0,.19)-smooth(t,.26,1) : 0;
  const special = pose==='special';
  const cast = special || pose==='slash' || pose==='attack';
  const release = pose==='attack' ? .34 : .5;
  const pull = cast ? smooth(t,0,release*.61)-smooth(t,release*.61,release) : 0;
  const force = cast ? smooth(t,release*.61,release)-smooth(t,release+.09,1) : 0;
  const power = special ? smooth(t,0,.32)-smooth(t,.51,1) : 0;
  const wave = running ? gait : idle ? t*tau : land ? gait+(tau-gait%tau)*t : tau*t;
  const sway = cos(gait)*run;
  const lift = power*9;
  const hx = -1 + force*5 - pull*4 - hurt*6;
  const hy = -38 + sin(2*gait-.52)*2*run + 7*brake + 3*hurt + 3*force - lift + (idle ? sin(wave) : 0);
  const lean = .055 + run*.27 + brake*.31 - pull*.23 + force*.21 - hurt*.31;
  const sx = hx+21*sin(lean), sy = hy-21*cos(lean);
  const wx = sx+18 + .4*force - pull*4 - hurt*7 - 4*sway;
  const wy = sy+8 - 10.5*force - pull*4 + hurt*4 + 3*sway + 9*power;
  const angle = .18 + force*1.08 - .15*pull + run*.39 + .09*sway + hurt*.15 + brake*.7;
  const reach = 40 + (idle ? 1.2*sin(wave) : 0);
  return {stride,run,sway,brake,hurt,power,pull,force,wave,lift,hx,hy,lean,sx,sy,wx,wy,angle,
    gx:wx+reach*sin(angle),gy:wy-reach*cos(angle)};
}

export function arcanistFocus(options) {
  const {gx,gy} = motion(options);
  return { x:options.x+gx*options.height/100, y:options.y+gy*options.height/100 };
}

// A small, warm purple halo in the sprite itself. Full-screen trails and
// projectiles belong to the battle renderer.
let cel,glow;
function crystal(c,gx,gy,force,power,wave) {
  const r=12+force+power*2;
  c.drawImage(glow,gx-r,gy-r,r*2,r*2);
  place(c,jewel,gx,gy,0,1+power*.18,1+power*.18);
  for (let i=0;i<(power ? 6 : 3);i++) {
    const a = i*tau/3+wave;
    const d = 11 + 1.25*sin(wave+i);
    const size = (.22+.11*cos(2*a)) * (i>=3 ? power : 1);
    place(c,star,gx+cos(a)*d,gy+sin(a)*d*(i>=3 ? -1.3 : .8),0,size,size);
  }
}

function constellation(c,x,y,power,wave) {
  c.save();
  c.translate(x,y);
  c.rotate(wave*.5);
  c.globalAlpha = power*.84;
  c.strokeStyle = lilac;
  c.lineWidth = 1;
  const r = 26+power*15;
  c.beginPath();
  for (let i=0;i<8;i++) {
    const a=tau*i/8;
    c.moveTo(cos(a+.13)*r,sin(a+.13)*r);
    c.arc(0,0,r,a+.13,a+tau/8-.13);
    c.moveTo(cos(a)*r,sin(a)*r);
    c.lineTo(cos(a+3*PI/4)*r,sin(a+3*PI/4)*r);
  }
  c.stroke();
  for (let i=0;i<8;i++) {
    const a=tau*i/8;
    place(c,star,cos(a)*r,sin(a)*r,-wave*.5,.67,.67);
  }
  c.restore();
}

export function drawArcanist(ctx,options) {
  if (!cel) {
    const surface=document.createElement('canvas');
    surface.width=206;
    surface.height=150;
    cel=surface.getContext('2d',{willReadFrequently:true});
    cel.translate(103,140);
    cel.lineCap=cel.lineJoin='round';
    glow=document.createElement('canvas');
    glow.width=glow.height=48;
    const g=glow.getContext('2d');
    const lamp=g.createRadialGradient(24,24,0,24,24,24);
    lamp.addColorStop(0,'#fff0ff');
    lamp.addColorStop(.42,'#bf63ffd6');
    lamp.addColorStop(1,'#8700ff00');
    g.fillStyle=lamp;
    g.fillRect(0,0,48,48);
  }
  const {x,y,height}=options;
  const {stride,run,sway,brake,hurt,power,pull,force,wave,lift,hx,hy,lean,sx,sy,wx,wy,angle,gx,gy} = motion(options);
  const c=cel;
  c.clearRect(-103,-140,206,150);
  const wind = run+.63*brake+.8*force+.12*power;
  const nx = hx + sin(lean)*33, ny = hy - cos(lean)*33;
  const tilt = .37*lean-.13*pull+.11*hurt;
  if (power) constellation(c,sx-6,sy+9,power,wave);
  cloak(c,sx-5,sy,wind,wave);
  leg(c,hx+1,hy,stride+.5,run,lift,false);
  leg(c,hx-2,hy,stride,run,lift,true);
  place(c,train,hx,hy,.02+.3*run+.24*force+.05*sin(wave)*power,1,1-.25*run-.17*brake);
  arm(c,sx+3,sy,sx+21+5*sway+4*pull-9*force+power*5,sy+1+7*sway-9*pull+force*11-14*power,false,
    -.3-.4*pull+.17*force);
  place(c,coat,hx,hy,lean);
  mane(c,nx-1,ny-3,wind,wave);
  place(c,head,nx,ny,tilt);
  if (hurt>.35 || (options.pose==='idle' && wave>4.1 && wave<4.31)) place(c,blink,nx,ny,tilt);
  const bx=nx+7*sin(tilt), by=ny-7*cos(tilt);
  place(c,hat,bx,by,tilt-.05);
  place(c,star,bx-6+6*sin(tilt),by-6-6*sin(tilt),tilt,.83,.83);
  place(c,staff,wx,wy,angle);
  arm(c,sx-4,sy,wx,wy,true,angle);
  crystal(c,gx,gy,force,power,wave);
  const scale=height/100;
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(c.canvas,x-103*scale,y-140*scale,206*scale,150*scale);
  ctx.restore();
}
