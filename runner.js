// The traveller. Model coordinates are in hundredths of a standing knight,
// with +y down. Armour is attached to the bones, cloth to the gorget.
const tau = Math.PI * 2;
const {sin, cos, sqrt} = Math;
const mix = (a, b, t) => a + (b - a) * t;
function ease(t, a, b) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u*u*(3 - 2*u);
}

const ink = '#100f22', black = '#220e20', night = '#23213b', blue = '#46486c';
const steel = '#848cad', silver = '#c5d7eb', white = '#ffffed';
const bronze = '#82432a', gold = '#ed9a32', light = '#ffea8b';
const wine = '#460a20', plum = '#760d28', red = '#b9162b', scarlet = '#f63538';

// Compile plate outlines on first use. A darker palette separates the far
// arm and leg from the bright foreground armour when they cross.
const shadow = {
  [night]: '#19172f', [blue]: '#303051', [steel]: '#575d81',
  [silver]: '#8997b1', [white]: '#c3d4e6', [gold]: '#ad6634', [light]: '#ffbb5b'
};
function plates(...layers) {
  let paths;
  return (c, far) => {
    if (!paths) {
      paths = [];
      for (let i = 0; i < layers.length; i += 2) {
        const color = layers[i];
        paths.push([color, shadow[color] || color, new Path2D(layers[i+1])]);
      }
    }
    for (const [color, dim, path] of paths) {
      c.fillStyle = far ? dim : color;
      c.fill(path);
    }
  };
}

const helmet = plates(
  ink,    'M-8 2L-7 -3V-10L-5 -15L0 -17L6 -16L10 -12L11 -7L9 -5L8 1L5 4L-2 2Z',
  blue,   'M-6 -4V-10L-4 -14L0 -16L6 -14L9 -10L5 -7V1Z',
  steel,  'M-4 -9L-3 -13L0 -15L5 -14L9 -10L5 -9L1 -6L-4 -7Z',
  silver, 'M-1 -13L1 -15L6 -14L9 -10L4 -10L1 -11Z',
  white,  'M2 -14H6L9 -11H7ZM0 -12H2V-10H0Z',
  night,  'M-6 -5L-3 -7L2 -5L4 -3V0L-6 -2Z',
  steel,  'M-7 -3L1 -2L5 2L-7 0Z',
  silver, 'M-7 -3L2 -2L3 -1L-7 -2Z',
  ink,    'M-1 -8L4 -10L11 -10L9 -5L7 2L4 1L2 -6Z',
  gold,   'M1 -8L4 -10H10L11 -8L9 -4L8 1L6 3L3 -6Z',
  light,  'M3 -9L6 -10H10L11 -8L6 -7L7 2L4 -2Z',
  ink,    'M5 -8L10 -8L9 -5L5 -4Z',
  '#a8f6ff', 'M6 -6L9 -7L8 -6L6 -5Z',
  blue,   'M5 -4L9 -5L8 0L7 2Z',
  white,  'M8 -4L10 -6L8 1L7 2Z',
  gold,   'M0 -8H2V-6H0Z',
  bronze, 'M-5 -15V-19H1V-16Z',
  light,  'M-4 -18H0V-17H-4Z'
);

const cuirass = plates(
  ink,    'M-11 -25L-5 -30H6L13 -24L11 -15L8 -9L10 -2L6 4L-8 5L-12 1L-9 -8L-12 -17Z',
  blue,   'M-9 -24L3 -28L11 -24L10 -16L7 -12L3 -10L-8 -15Z',
  steel,  'M-3 -25H8L12 -21L10 -16L5 -13L0 -15Z',
  silver, 'M7 -23L11 -22L10 -16L7 -14L4 -15L7 -17Z',
  white,  'M9 -21L11 -21L10 -17L8 -16Z',
  night,  'M-9 -14L-3 -17L4 -14L8 -13L6 -10L1 -10Z',
  steel,  'M-8 -14L4 -11L8 -13L6 -10H2ZM-8 -10L3 -7L8 -9L6 -6H1Z',
  bronze, 'M-10 -8L3 -6L9 -8V-3L3 -2L-10 -4Z',
  gold,   'M-10 -7L6 -5L8 -7V-5L5 -3L-10 -5Z',
  light,  'M3 -6H7V-3H3Z',
  ink,    'M-10 -4L-1 -3L8 -4L14 9L6 11L1 8L-6 10L-16 7Z',
  blue,   'M-9 -3L-4 -2L-7 8L-14 6ZM-3 -2H1L1 7L-5 9ZM3 -2L7 -3L12 8L6 9L3 7Z',
  steel,  'M-10 5L-7 -2L-5 -2L-8 6ZM-3 -1H0L-1 7L-4 8ZM4 -2L7 -2L11 8H7Z',
  silver, 'M-2 -1H0V7H-2ZM6 -1L8 0L11 8H9Z',
  gold,   'M-14 6L-7 7V8ZM-6 8L1 7V8L-5 9ZM4 7L7 9L12 7L12 9L7 10Z',
  plum,   'M-12 -26L-7 -30L3 -28L8 -29L6 -25L-3 -22Z',
  scarlet,'M-10 -28L3 -27L8 -29L6 -27L2 -25Z'
);

const shoulder = plates(
  ink,    'M-10 3L-9 -3L-5 -7L2 -8L7 -6L10 -1L11 5L7 7L-4 5L-9 7Z',
  bronze, 'M-9 3V-1L-5 -6L1 -7L6 -5L9 -1L10 4L6 6L-4 4L-8 6Z',
  steel,  'M-8 2L-6 -3L-3 -5L2 -6L7 -3L9 2L3 0L-3 0Z',
  blue,   'M-8 3L-6 -2L-2 -4L-3 0L0 1Z',
  silver, 'M-2 -3L2 -6L6 -4L9 1L4 0L3 -2Z',
  white,  'M1 -5L5 -4L8 -1H6L4 -3H1Z',
  ink,    'M-9 3L-4 0L2 -1L9 1L10 4L1 2L-4 2L-9 5Z',
  gold,   'M-8 3L-4 1H2L9 3L10 5L2 3H-4L-8 5Z',
  light,  'M1 1L8 2L10 4L3 3Z'
);

const limb = plates(
  ink,    'M-5 -1L5 -1L6 7L4 18L-2 19L-5 14L-6 6Z',
  blue,   'M-4 1H4L5 8L2 13L-3 12Z',
  steel,  'M0 2H4V10L1 12Z',
  silver, 'M2 4H4V10H2Z',
  night,  'M-5 5L0 6L5 5L4 8L0 9L-5 8Z',
  gold,   'M-4 6L1 7L5 6L4 8H0Z',
  steel,  'M-4 12L1 13L4 12L3 14L0 15Z'
);
const bracer = plates(
  ink,    'M-5 -3L0 -5L5 -1L5 6L3 15L-4 14L-6 6Z',
  blue,   'M-4 -2L0 -4L4 -1L3 6L1 12L-3 10Z',
  steel,  'M-3 4L2 2L4 1L2 11H0Z',
  silver, 'M0 4L4 2L2 10Z',
  white,  'M2 4L4 3L3 6H2Z',
  night,  'M-4 0L0 -3L3 -1L-2 3Z',
  gold,   'M-3 11L3 12V13H-2Z'
);
const fist = plates(
  ink,    'M-5 -3L-3 -5L3 -5L6 -1L4 4L-1 5L-5 2Z',
  blue,   'M-4 -2L-2 -4H3L4 0L1 3L-3 2Z',
  steel,  'M-3 -3H3L5 0L0 1Z',
  silver, 'M-2 -4H2V-2H-1ZM2 -1H4V1H2Z',
  night,  'M-3 0L2 2L1 3L-3 2Z'
);

const thigh = plates(
  ink,    'M-6 0L6 2L7 12L5 19L-3 23L-6 16L-7 5Z',
  night,  'M-5 1L5 4L6 13L2 19L-3 17Z',
  blue,   'M-2 1L6 5L4 16L0 17Z',
  steel,  'M2 4L5 5V15L3 16Z',
  bronze, 'M-4 14L4 16V18L-3 16Z',
  gold,   'M0 15L5 16L4 17H2Z'
);
const knee = plates(
  ink,    'M-6 -3L0 -6L6 -4L7 1L4 5L-2 6L-6 2Z',
  blue,   'M-5 -2L1 -5L5 -3L6 1L4 4L-2 4Z',
  steel,  'M-2 -3L2 -5L5 -2L5 2L1 4Z',
  silver, 'M1 -4L5 -3L5 1L3 2Z',
  white,  'M3 -3H5V0H4Z',
  gold,   'M-4 0L-2 -2L0 0L-2 2Z'
);
const shin = plates(
  ink,    'M-5 0L5 -1L6 7L4 20L2 23L-4 21L-6 10Z',
  blue,   'M-4 2L4 1L5 6L3 20L-2 19Z',
  steel,  'M-2 5L4 3L4 8L3 18L0 18Z',
  silver, 'M1 5L4 4L4 10L2 18Z',
  white,  'M2 6L4 5V10H3Z',
  night,  'M-4 15L1 17L4 16L3 20L-3 19Z',
  gold,   'M-3 16L0 17H3V18H0Z'
);
const boot = plates(
  ink,    'M-5 -2L1 -5L7 0L11 1L12 5H-5Z',
  blue,   'M-4 -1L0 -3L6 1L10 2V3H-3Z',
  steel,  'M-2 0L1 -3L4 0L1 2ZM4 2L6 0L10 2L11 3Z',
  silver, 'M0 -2L2 -3L4 0H2ZM6 1H9L11 3H8Z'
);
const sword = plates(
  ink,    'M-11 -3L-7 -4L-5 -2H6L6 -7L10 -10L13 -8L10 -5L13 -4L47 -3L57 0L47 3L13 4L10 5L13 8L10 10L6 7V2H-5L-7 4L-11 3Z',
  steel,  'M10 -3L46 -2L55 0L46 2L10 3Z',
  silver, 'M11 -3L47 -2L55 0H11Z',
  white,  'M10 -3L47 -2L54 0L41 -1H10Z',
  blue,   'M13 0H47L14 1Z',
  bronze, 'M-10 -2L-7 -3L-6 -1H7L6 -7L10 -9L12 -8L9 -5L11 -3L16 0L11 3L9 5L12 8L10 9L6 7L7 1H-6L-7 3L-10 2Z',
  gold,   'M-10 0L-8 -3L-6 -1V1L-8 2ZM7 -7L11 -8L8 -6L10 -3L16 0L10 2L8 6L11 8L7 7V2L4 0L7 -2Z',
  light,  'M8 -8L11 -9L9 -6ZM5 0L9 -4L15 0L9 -1ZM7 6L11 8L8 8ZM-9 -2H-7V0H-9Z',
  red,    'M7 0L9 -2L11 0L9 2Z'
);

function place(c, plate, x, y, angle = 0, length = 1, far = false) {
  c.save();
  c.translate(x, y);
  if (angle) c.rotate(angle);
  if (length !== 1) c.scale(1, length);
  plate(c,far);
  c.restore();
}

// A looping Hermite track for the ankle. The first four intervals take
// the body over the planted boot, the rest describe a heel kick and swing.
const steps = [
  [18, 0, -.14], [9, 0, 0], [0, 0, 0], [-9, 0, .14],
  [-18, 0, .65], [-27, 4, 1.12], [-33, 10, 1.43], [-30, 15, 1.46],
  [-20, 16, 1.25], [-6, 13, 1.03], [13, 12, .44], [22, 7, -.17]
];
function foot(phase, i) {
  const frame = phase * steps.length;
  const j = Math.floor(frame), t = frame - j;
  const value = d => steps[(j + d + steps.length) % steps.length][i];
  const a = value(-1), b = value(0), d = value(1), e = value(2);
  return b + .5*t*(d-a + t*(2*a-5*b+4*d-e + t*(3*(b-d)+e-a)));
}

function leg(c, hx, hy, phase, near, run) {
  const turn = foot(phase, 2)*run;
  const ax = mix(near ? -17 : 17, foot(phase, 0), run);
  const ay = -5*cos(turn) - Math.max(-5*sin(turn), 12*sin(turn)) - run*Math.max(0,foot(phase, 1));
  // Solve two 21-unit links, choosing the forward bend. During the ground
  // phase the ankle stays fixed while the knee absorbs the body's weight.
  const dx = ax - hx, dy = ay - hy, d2 = dx*dx + dy*dy;
  const bend = sqrt(Math.max(0, 21*21/d2 - .25));
  const kx = (hx+ax)*.5 + dy*bend;
  const ky = (hy+ay)*.5 - dx*bend;
  const thighAngle = Math.atan2(hx-kx, ky-hy);
  const shinAngle = Math.atan2(kx-ax, ay-ky);
  const stretch = Math.max(1, sqrt(d2)/42);
  place(c, thigh, hx, hy, thighAngle, stretch, !near);
  place(c, boot, ax, ay, turn, 1, !near);
  place(c, shin, kx, ky, shinAngle, stretch, !near);
  place(c, knee, kx, ky, (thighAngle+shinAngle)*.5, 1, !near);
}

// Each of the 25 ribs stores an upper point and a vector to the lower hem.
// The cape's folds, lining and embroidery all track the same flutter.
const ribs = new Float32Array(25 * 4);
function fabric(c, x, y, phase, wind, plume = false) {
  c.save();
  c.translate(x,y);
  const width = plume ? 28 + 5*wind : 73 + 19*wind;
  const drop = plume ? 10 - 9*wind : 32 - 21*wind;
  const wave = plume ? 2.5 : 5.5;
  const hem = plume ? 11 : 30;
  for (let i = 0; i <= 24; i++) {
    const u = i/24;
    const taper = i > 20 ? 1 - (i-20)*.22 : 1;
    ribs[i*4] = -width*u;
    ribs[i*4+1] = drop*u + wave*sin(phase - u*8)*(.18 + .82*u) +
      hem*.34*(1-taper) - (plume ? 9*sin(u*Math.PI) : 2.2*sin(phase*1.5 - u*13)*u);
    ribs[i*4+2] = width*u*.19 + sin(u*9-phase)*2;
    ribs[i*4+3] = hem*taper*(.64 + .36*u) + wave*u*cos(phase-u*7);
  }
  function point(i,v,move = false) {
    const px = ribs[i*4] + v*ribs[i*4+2];
    const py = ribs[i*4+1] + v*ribs[i*4+3];
    if (move) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  function fold(color, end, a, b, d, e) {
    c.beginPath();
    for (let i = 0; i <= end; i++) point(i, mix(a,b,i/end),i===0);
    for (let i = end; i >= 0; i--) point(i, mix(d,e,i/end));
    c.fillStyle = color;
    c.fill();
  }
  fold(black,24,0,-.06,1,.84);
  fold(wine,24,0,0,.95,.72);
  fold(plum,23,0,0,.7,.41);
  fold(red,24,0,.04,.42,.18);
  fold(ink,21,0,.21,1,1.23);
  fold(wine,21,0,.23,1,1.13);
  fold(plum,19,0,.36,.82,1.2);
  fold(red,21,0,.03,.5,.29);
  fold(scarlet,17,0,.03,.23,.07);
  fold(red,20,.39,.32,.57,.86);
  fold(scarlet,16,.35,.33,.39,.51);
  fold(plum,16,.51,.55,.97,.93);
  if (!plume) {
    fold(bronze,20,.71,.76,.9,1.05);
    fold(gold,20,.73,.76,.78,.8);
    fold(gold,20,.85,.98,.89,1.02);
    for (let i = 4; i <= 18; i += 2) {
      c.beginPath();
      point(i-1,.82+i*.003,true);
      point(i,.76+i*.002);
      point(i+1,.82+i*.003);
      point(i,.89+i*.005);
      c.closePath();
      c.lineWidth = .85;
      c.strokeStyle = light;
      c.stroke();
    }
    fold(wine,18,.95,1.1,.95,1.18);
    fold(plum,16,1,1.06,1,1.3);
    fold(red,15,1,1.09,1,1.22);
  }
  c.restore();
}

function arm(c, x, y, upper, lower, blade) {
  const ex = x - sin(upper)*15, ey = y + cos(upper)*15;
  const wx = ex - sin(lower)*15, wy = ey + cos(lower)*15;
  const far = blade === undefined;
  place(c, limb, x, y, upper, 1, far);
  place(c, bracer, ex, ey, lower, 1, far);
  place(c, shoulder, x, y, upper*.36, 1, far);
  if (!far) place(c, sword, wx, wy, blade);
  place(c, fist, wx, wy, lower, 1, far);
}

// One reusable low-resolution cel keeps the sprite's pixels consistent
// across display scales. Compositing once also preserves caller opacity.
let cel;
export function drawRunner(ctx, {x, y, height, stride = 0, pose = 'run', t = 0}) {
  if (!cel) {
    const canvas = document.createElement('canvas');
    canvas.width = 224;
    canvas.height = 164;
    cel = canvas.getContext('2d',{willReadFrequently:true});
    cel.translate(112,154);
  }
  const c = cel;
  c.clearRect(-112,-154,224,164);
  const run = pose === 'run' ? 1 : pose === 'land' ? 1 - ease(t,0,.32) : 0;
  const brake = pose === 'land' ? ease(t,0,.33) - ease(t,.33,.96) : 0;
  const attacking = ['attack','special','slash'].includes(pose);
  const recoil = pose === 'hurt' ? sin(Math.PI*t)*(1-t*.5) : 0;
  const breath = pose === 'idle' ? sin(t*tau) : 0;
  // Quick cuts reach the contact pose earlier. A charged swing starts with
  // the sword held further overhead and carries more weight on the front foot.
  const swing = pose === 'attack' ? t < .34 ? t*.5/.34 : .5+(t-.34)*.5/.66 : t;
  const power = pose === 'special' ? 1.14 : pose === 'attack' ? .76 : 1;
  const windup = attacking ? (ease(swing,0,.31)-ease(swing,.31,.51))*power : 0;
  const cut = attacking ? (ease(swing,.31,.55)-ease(swing,.6,1))*power : 0;
  const gait = stride*tau;
  const sway = cos(gait-.22)*run;
  const bounce = sin(gait*2-.52)*run;
  const lean = .08 + .31*run + .032*bounce + .35*brake - .26*windup + .29*cut - .22*recoil + .022*breath;
  const hx = -2 - 4*windup + 8*cut - 5*recoil;
  const hy = -43 + 2.6*bounce + 8*brake + 4*windup + 7*cut + 5*recoil + 1.15*breath;
  const sx = hx + 25*sin(lean), sy = hy - 25*cos(lean);
  const wind = run + brake*.9 + cut + .64*recoil;
  // Keep the cloth moving after the boots stop. Land and slash share a
  // boundary phase so the crest and embroidered hem never jump at the cut.
  const flutter = gait*2 + (pose === 'land' ? t*2.4 : pose === 'slash' ? 2.4+t*2.8 : 0);
  fabric(c, sx, sy-3, flutter, wind);
  leg(c,hx+2,hy,stride+.5,false,run);
  arm(c,sx+5,sy,.26-.95*sway+.9*cut,-.96-.84*sway+.55*cut);
  leg(c,hx-2,hy,stride,true,run);
  place(c,cuirass,hx,hy,lean);
  const nx = hx + 31*sin(lean), ny = hy - 31*cos(lean);
  const tilt = lean*.42 - .055*bounce;
  fabric(c, nx-2+18*sin(tilt), ny-18*cos(tilt), flutter-.8, wind,true);
  place(c,helmet,nx,ny,tilt);
  const upper = .08 + .31*run + .79*sway + .57*brake - 1.42*windup - 1.18*cut;
  const lower = -1.18 + .52*sway + .77*brake - 1.39*windup + .3*cut;
  const blade = -.72 + .62*run + .39*sway + 1.05*brake - 1.72*windup + 1.35*cut - .5*recoil + breath*.036;
  arm(c,sx-3-2*sway,sy+1,upper,lower,blade);
  const unit = height/100;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c.canvas,x-112*unit,y-154*unit,224*unit,164*unit);
  ctx.restore();
}
