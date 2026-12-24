import { createFront } from './weather-front.js';

// Every landmark is registered in a 450 by 150 design space covering its
// complete painted plate. The actual crop varies with the device. This keeps
// the light on the beacon and the spray on the falls, even in portrait.
const {sin, cos, PI, min, max, exp, abs} = Math;
const tau = PI * 2;
const cycle = x => x - Math.floor(x);
const gold = '#fff1ad', blue = '#b2faff', pink = '#ffc0ee', ice = '#f0fcff';

// Air traffic, light source and optional secondary feature. Each row follows
// the corresponding world sheet in reading order.
const scenes = [
  [hawks,221,70,gold, colosseum,265,78,97],
  [doves,180,13,ice, falls,226,30,11,53],
  [lamps,282,37,pink, water,295,112,90],
  [gulls,140,71,gold, water,246,116,107],
  [ravens,304,2,blue, beacon,377,38,13],
  [planets,314,47,gold, beacon,184,126,12],
  [butterflies,161,25,gold, water,242,116,44],
  [kites,266,24,'#ffcf81'],

  [lamps,212,62,gold, water,213,106,67],
  [kites,266,13,gold],
  [airships,196,24,gold, plume,312,50,24],
  [doves,209,50,gold, beacon,343,27,23],
  [ravens,248,4,'#b0cbff', water,209,127,64],
  [butterflies,192,11,blue, falls,308,27,43,92],
  [airships,396,20,ice, beacon,335,81,13],
  [lamps,210,52,pink, water,276,126,45],

  [hawks,231,2,gold, water,396,107,43],
  [planets,254,43,blue, beacon,347,58,7],
  [gulls,276,4,blue, beacon,323,15,10],
  [butterflies,194,9,ice, falls,288,100,82,38],
  [kites,154,68,gold],
  [hawks,139,64,'#ffc970'],
  [lamps,157,51,gold, water,182,100,45],
  [doves,139,9,ice, water,259,124,105],

  [doves,353,34,blue, falls,224,99,13,25],
  [butterflies,125,7,gold, plume,399,51,14],
  [lamps,211,25,'#abccff', beacon,344,45,12],
  [kites,169,62,'#ffbb7f', water,170,103,39],
  [gulls,206,8,ice, water,171,85,35],
  [gulls,263,3,blue, plume,347,22,21],
  [airships,337,27,'#ffe098', water,248,128,97],
  [butterflies,222,17,pink, water,306,109,100],

  [hawks,176,9,gold],
  [ravens,348,31,blue, water,301,112,90],
  [planets,299,57,gold, beacon,194,61,18],
  [lamps,417,47,gold, water,283,103,105],
  [ravens,186,23,ice, plume,271,56,16],
  [butterflies,260,68,pink, plume,373,80,18],
  [airships,318,40,gold, beacon,244,92,17],
  [hawks,289,21,ice, falls,353,64,29,61],

  [doves,152,4,gold, falls,416,67,17,42],
  [hawks,133,57,gold, water,200,121,47],
  [butterflies,152,9,gold],
  [lamps,187,24,pink, falls,393,87,26,39],
  [gulls,140,79,gold, beacon,339,17,32],
  [planets,325,44,'#b6cbff', beacon,264,81,12],
  [doves,162,12,pink, falls,322,88,29,20],
  [hawks,145,0,gold],

  [lamps,346,22,'#e4d8ff', water,273,118,95],
  [butterflies,174,12,gold, water,260,103,61],
  [gulls,157,85,gold, water,182,104,43],
  [airships,139,63,gold, water,202,86,50],
  [butterflies,260,65,blue, falls,301,65,14,27],
  [butterflies,219,15,pink, beacon,380,81,17],
  [kites,200,20,gold],
  [ravens,259,31,'#ff624c'],

  [gulls,150,12,ice, water,332,110,80],
  [butterflies,275,19,pink, falls,321,95,6,21],
  [planets,250,17,'#ffb2dc'],
  [gulls,174,4,blue, falls,374,45,14,43],
  [lamps,127,40,gold, water,199,117,55],
  [planets,216,36,gold],
  [hawks,139,91,gold, plume,337,103,32],
  [gulls,236,3,gold, water,402,96,38],
];

// A prepainted soft spot is shared between fire, cloud, trail and ripple
// effects. The individual lights never use canvas shadows or blur filters.
function light(s, x, y, width, height, alpha) {
  s.c.globalAlpha = alpha;
  s.c.drawImage(s.glow, x-width/2, y-height/2, width, height);
}

// The origin remains on the painted sun, moon, brazier or lamp. Light spreads
// across multiple depths, opening into a fan when a ward breaks.
function sunlight(s, x, y, ink) {
  const {c,t,h,charge,bright,source} = s;
  const r = h*(.29+.013*cos(t*2)+charge*.06+source*.08);
  light(s,x,y,r,r,.43+bright*.18);
  light(s,x,y,r*1.75,r*.071,.48+bright*.28);
  if (y > h*.78 || y < -h*.38) return;
  c.save();
  c.translate(x,y);
  const fall = c.createLinearGradient(0,0,0,h*.7);
  fall.addColorStop(0,ink);
  fall.addColorStop(1,ink+'00');
  c.fillStyle = fall;
  for (let i=0;i<6;i++) {
    const a = (i-2.5)*(.41+.12*source)+.15*sin(t*.45)+.052*sin(t*.79+i);
    const width = (.02+.024*(i%3))*(1+charge*.7);
    c.globalAlpha = (.09 + .04*cos(t+i*2) + bright*.072) * (1-.46*s.counter);
    c.beginPath();
    c.moveTo(0,0);
    c.lineTo((a-width)*h*.76,h*.76);
    c.lineTo((a+width)*h*.76,h*.76);
    c.fill();
  }
  c.restore();
}

function beacon(s,x,y,d) {
  const r = d*(1.6+.34*sin(s.t*4)+s.bright*.7+s.landmark*.64);
  light(s,x,y,r,r,.82);
  light(s,x,y,r*3,r*.11,.7);
}

function colosseum(s,x,y,d) {
  // Follow the two painted tracks of Rome's celestial clock. Restrict each
  // spark to the part of the dial above the amphitheatre's stone wall.
  const cx = x+d*.462, cy = y-d*.226;
  for (let i=0;i<2;i++) {
    const r = d*(i ? .674 : .9);
    const a = PI+cycle(s.wind*.18+i*.37)*PI;
    for (let j=0;j<12;j++) {
      const at = a+(i ? 1 : -1)*.016*j;
      const gx = cx+r*cos(at), gy = cy+r*sin(at);
      if (gy > cy || (gx>x && gy>cy-d*(.09+.23*sin((gx-x)/d*PI)))) continue;
      const size = d*.092*(1-j/12);
      light(s,gx,gy,size,size,1-j/12);
      if (!j) {
        light(s,gx,gy,size*3,size*.14,.9);
        light(s,gx,gy,size*.14,size*1.65,.87);
      }
    }
  }
  for (let i=0;i<12;i++) {
    const u = (i/12)**1.35;
    const crest = s.front.sample((x+d*u)/s.w);
    const r = d*(.053+.058*u+.029*abs(crest));
    const fire = min(1,.38+.17*sin(i*27+s.t*4)+.3*s.bright+.32*abs(crest));
    light(s,x+d*u,y+d*.048*(1-u)**3-.057*r*crest,r,r*(1.42+crest*.91),fire);
  }
}

function falls(s,x,y,d,drop) {
  const {c,t,bright} = s;
  c.fillStyle = '#f4ffff';
  for (let i=0;i<22;i++) {
    const u = cycle(i*.39+t*(.82+.37*cycle(i*7.32)));
    const xp = x+d*(cycle(i*.631)-.5)-u*u*drop*(.087-.1*s.landmark);
    const yp = y+drop*u*u;
    c.globalAlpha = sin(PI*u)*(.36+.25*bright);
    c.fillRect(xp,yp,.55+(i%3)*.28,drop*u*.14);
  }
  for (let i=0;i<8;i++) {
    const u = cycle(t*.58+i*.73);
    const r = (8+u*18)*(1+bright*.34+abs(s.landmark)*.65);
    light(s,x+d*(cycle(i*.61)-.5)-drop*.087+sin(i*13)*u*14,y+drop-10*u,r,r*.75,.5*sin(PI*u));
  }
}

function plume(s,x,y,d) {
  for(let i=0;i<14;i++) {
    const u = cycle(i/14+s.t*.27);
    const r = d*(.33+u*1.28);
    light(s,x+d*(u*u*(1.7+.48*s.landmark)+sin(i*3+s.t)*.18),y-u*d*2,r,r*.88,(1-u)*.3);
  }
}

function water(s,x,y,d) {
  const {c,t,ink,bright} = s;
  for(let i=0;i<40;i++) {
    const u = cycle(i*.61+t*.19);
    const px = x+d*(cycle(i*.312)*2-1)+4*sin(i+t*3);
    const wave = s.front.sample(px/s.w);
    const py = y+u*24-wave*5;
    c.fillStyle = i%2 ? ink : ice;
    c.globalAlpha = sin(PI*u)*(.45+.21*sin(t*4+i)+.32*bright);
    c.fillRect(px,py,(1+cycle(i*.763)*8)*(.65+u+abs(wave)*1.5),.68+.4*u);
    if (wave>.24 && i%5===0) {
      c.lineWidth=.85;
      c.strokeStyle=ice;
      c.globalAlpha=wave*.72;
      c.beginPath();
      c.ellipse(px,py,15*s.u*wave,4*s.u*wave,0,.33,2.86);
      c.stroke();
    }
  }
}

// The flock banks as a unit. Each bird has an independent wrist, a short
// upstroke and a longer glide. The two ranks fly at different depths.
function hawks(s) { flock(s, false, false); }
function doves(s) { flock(s, true, false); }
function gulls(s) { flock(s, true, true); }
function ravens(s) { flock(s, false, true); }
function flock(s, pale, swift) {
  const {c,w,h,t,u,wind,index,charge,bright} = s;
  const dir = (index%3===2) ? -1 : 1;
  for (let j=0;j<2;j++) {
    const travel = cycle(.34+.55*j+index*.17+wind*(j ? .043 : .078));
    const x = (dir===1 ? travel : 1-travel)*1.48-.24;
    const y = .25+.11*j+.077*sin(wind*.62+4*j+index)-.07*charge;
    for (let i=0;i<(j ? 5 : 7);i++) {
      const r = u*(j ? 9 : 17)*(1-.056*i)*(swift ? .83 : 1);
      const rank = (i+1)>>1;
      const px = x*w-dir*u*(rank*38+sin(i+t)*5+(i%2)*12);
      const py = y*h+u*(rank*(i%2 ? -17 : 17)*(1+charge*.38)+5*sin(t*1.7+i));
      if (px < -r || px > w+r) continue;
      const beat = (swift ? 16 : 11)*wind+i*15;
      const elbow = -.38+(.6+.42*bright)*sin(beat)*(.7+.3*cos(wind*2+i));
      const tip = elbow+.44*sin(beat-.84);
      c.save();
      const wave = s.front.sample(px/w);
      c.translate(px,py-h*.046*wave);
      c.scale(r*dir,r);
      c.rotate(.13*cos(t*.72+j)-.32*wave);
      c.globalAlpha = j ? .58 : .94;
      c.fillStyle = pale ? '#ffffee' : '#26172b';
      c.strokeStyle = pale ? '#51506b' : '#ffc789';
      c.lineWidth = .04;
      c.beginPath();
      c.moveTo(-.33,.10);
      c.lineTo(-.08,-.015);
      c.quadraticCurveTo(-.46,elbow,-1,tip);
      c.quadraticCurveTo(-.47,elbow-.26,0,-.13);
      c.quadraticCurveTo(.43,elbow-.26,1,tip-.05);
      c.quadraticCurveTo(.45,elbow,.17,-.08);
      c.lineTo(.32,-.04);
      c.lineTo(.07,.045);
      c.lineTo(-.3,.19);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }
  }
}

function lamps(s) {
  const {w,h,u,c,t,index,wind} = s;
  for (let i=0;i<14;i++) {
    const d = .58 + cycle(i*.344)*.93;
    const phase = cycle(i*.869+wind*.071*d+index*.024);
    const x = (cycle(i*.713+index*.217)+.034*sin(t*.86+i)+s.sway)*w;
    const wave = s.front.sample(x/w);
    const y = (.8-phase*.89-.049*wave)*h;
    const r = d*8*u;
    light(s,x,y,r*5.8,r*6.6,.43+.43*wave);
    c.save();
    c.translate(x,y);
    c.rotate(.12*cos(i+t)+s.sway*4+.39*wave);
    c.scale(r,r);
    c.globalAlpha = .96;
    c.fillStyle = '#942533';
    c.fillRect(-.56,-.9,1.12,1.8);
    c.fillStyle = '#ff8027';
    c.fillRect(-.6,-.67,1.2,1.24);
    c.fillStyle = gold;
    c.fillRect(-.43,-.62,.86,1.13);
    c.fillStyle = '#ed6224';
    c.fillRect(-.085,-.65,.17,1.2);
    c.fillRect(-.55,-.10,1.1,.16);
    c.fillStyle = '#66172b';
    c.fillRect(-.43,.71,.86,.15);
    c.fillStyle = '#ffd34c';
    c.fillRect(-.07,.92,.14,.48);
    c.restore();
  }
}

function butterflies(s) {
  const {w,h,u,c,t,index,ink,wind} = s;
  for (let i=0;i<11;i++) {
    const d = .54+cycle(i*.713)*.94;
    const x = w*(cycle(.13+i*.23+wind*.052*d+index*.07)*1.18-.09);
    const y = h*(.39+.18*sin(i*4+t*.84)+.063*cos(wind*3.7+i*5)-.07*s.charge-.076*s.front.sample(x/w));
    const r = d*13*u;
    light(s,x,y,r*3.1,r*3.1,.52);
    c.save();
    c.translate(x,y);
    c.rotate(.47*sin(wind*3+i));
    c.scale(r*(.58+.43*sin(wind*19+i)),r);
    c.fillStyle = ink;
    c.strokeStyle = '#271338';
    c.lineWidth = .1;
    c.globalAlpha = .95;
    for (let k=0;k<2;k++) {
      c.scale(-1,1);
      c.beginPath();
      c.moveTo(0,0);
      c.bezierCurveTo(.54,-1.18,1.82,-1.19,.63,.04);
      c.bezierCurveTo(1.27,.7,.27,.95,0,.17);
      c.closePath();
      c.fill();
      c.moveTo(0,.11);
      c.lineTo(.64,-.55);
      c.stroke();
    }
    c.restore();
  }
}

function kites(s) {
  const {w,h,u,c,t,index,wind} = s;
  for (let i=0;i<5;i++) {
    const d = .63+cycle((i+1)*.716)*.92;
    const x = w*(cycle(i*.397+.1+index*.14+wind*.046*d)*1.25-.12);
    const wave = s.front.sample(x/w);
    const y = h*(.29+.17*sin(i*5+wind*1.1)-s.charge*.07-.06*wave);
    const r = 14*u*d;
    c.save();
    c.translate(x,y);
    c.rotate(-.32+.21*cos(i+wind*1.1)-.29*wave);
    c.scale(r,r);
    c.globalAlpha = .87;
    c.lineWidth = .078;
    c.strokeStyle = i%2 ? '#cb1937' : '#ffbb30';
    c.beginPath();
    c.moveTo(0,.98);
    for (let n=1;n<16;n++) {
      c.lineTo(-n*.21,1+n*.032+.14*sin(n*.61-t*7+i));
    }
    c.stroke();
    c.beginPath();
    c.moveTo(-.92,0);
    c.lineTo(0,-.55);
    c.lineTo(.92,0);
    c.lineTo(0,1);
    c.closePath();
    c.fillStyle = i%2 ? '#ffc651' : '#db2144';
    c.fill();
    c.moveTo(-.92,0);
    c.lineTo(.92,0);
    c.moveTo(0,-.55);
    c.lineTo(0,1);
    c.strokeStyle = gold;
    c.stroke();
    c.restore();
  }
}

function airships(s) {
  const {w,h,u,c,t,index,ink,wind} = s;
  for (let i=0;i<3;i++) {
    const x = w*(cycle(i*.42+wind*(.042-i*.009)+.33+.18*index)*1.26-.13);
    const wave = s.front.sample(x/w);
    const y = h*(.24+.071*sin(t+i)+.115*i-.05*s.charge-.022*wave);
    const r = u*(40-i*10);
    c.save();
    c.translate(x,y);
    c.rotate(.043*sin(t*1.4+i)-.08*wave);
    c.scale(r,r);
    c.lineWidth = .044;
    c.strokeStyle = '#392037';
    c.fillStyle = '#62303e';
    c.globalAlpha = .95-.14*i;
    c.beginPath();
    c.moveTo(-.69,.54);
    c.lineTo(.74,.51);
    c.lineTo(.47,.79);
    c.lineTo(-.4,.79);
    c.closePath();
    for (let k=-1;k<=1;k++) {
      c.moveTo(k*.46,.52);
      c.lineTo(k*.58,.22);
    }
    c.fill();
    c.stroke();
    // Ribbed gas envelope, brass rudders, gondola windows and propeller.
    c.fillStyle = '#b55c37';
    c.beginPath();
    c.moveTo(-.62,0);
    c.lineTo(-1.15,-.34);
    c.lineTo(-1.03,0);
    c.lineTo(-1.15,.32);
    c.closePath();
    c.fill();
    c.stroke();
    const body = c.createLinearGradient(0,-.42,0,.42);
    body.addColorStop(0,'#ffba5b');
    body.addColorStop(.25,'#fff2c0');
    body.addColorStop(.7,'#e09747');
    body.addColorStop(1,'#6d2b46');
    c.fillStyle = body;
    c.beginPath();
    c.ellipse(0,0,1,.42,0,0,tau);
    c.fill();
    c.stroke();
    c.strokeStyle = '#793739';
    c.lineWidth = .032;
    for (let k=-2;k<3;k++) {
      const dx = k*.381;
      c.beginPath();
      c.ellipse(dx,0,.09,.41*Math.sqrt(1-dx*dx),0,0,tau);
      c.stroke();
    }
    c.fillStyle = '#9d3743';
    c.fillRect(-.97,-.04,1.94,.09);
    c.fillStyle = ink;
    c.fillRect(-.54,-.22,.83,.052);
    for (let k=-2;k<3;k++) c.fillRect(k*.164,.6,.07,.075);
    c.fillRect(-.74,.57-.22*sin(t*19),.06,.44*sin(t*19));
    c.restore();
  }
}

function planets(s,x,y) {
  const {c,h,u,wind,ink} = s;
  c.save();
  c.translate(x,y);
  c.rotate(-.24);
  c.strokeStyle = ink;
  for (let i=0;i<3;i++) {
    const r = h*(.37+.21*i+.05*s.source);
    c.globalAlpha = .32;
    c.lineWidth = .84*u;
    c.beginPath();
    c.ellipse(0,0,r,r*.33,0,0,tau);
    c.stroke();
    const theta = wind*(.9-i*.16)+i*4+s.index;
    for (let j=0;j<9;j++) {
      const a = theta-j*.034;
      const d = u*(16+6*sin(a))*(1-j/10);
      light(s,r*cos(a),r*.33*sin(a),d,d,1-j/9);
    }
  }
  c.restore();
}

// Backdrop owns both the animation clock and the gust velocity. The moving
// layer sits behind both actors and their platforms, never over the passage.
export function createVista(plate) {
  const layer = plate.ownerDocument?.createElement('canvas');
  const c = layer?.getContext('2d');
  if (!c) return;
  layer.id = 'vista';
  layer.setAttribute('aria-hidden','true');
  layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  plate.after(layer);
  const front = createFront();
  const s = { c, front };
  let last, focus, feature, zoom;
  let px, py, fx, fy, d, drop;
  function configure(index,w,h,left,top,sw,sh,cellW,cellH,weather) {
    const [move,x,y,ink,spot,a,b,span,rise] = scenes[index];
    const scale = min(1.75, window.devicePixelRatio || 1, Math.sqrt(850000/(w*h)));
    const width = Math.round(w*scale), height = Math.round(h*scale);
    if(layer.width!==width) layer.width = width;
    if(layer.height!==height) layer.height = height;
    c.setTransform(width/w,0,0,height/h,0,0);
    const dx = cellW*w/sw/450, dy = cellH*h/sh/150;
    const toX = x => x*dx-left*w/sw;
    const toY = y => y*dy-top*h/sh;
    px = toX(x);
    py = toY(y);
    if (spot) {
      fx = toX(a);
      fy = toY(b);
      d = span*dx;
      drop = rise*dy;
    }
    Object.assign(s,{ index, ink, weather, w,h, u:max(.53,min(1.7,w/1080,h/380)) });
    focus = move;
    feature = spot;
  }
  function reset() {
    last = null;
    zoom = 0;
    front.reset();
    s.wind = s.sway = s.charge = s.bright = s.counter = 0;
    c.clearRect(0,0,s.w,s.h);
    plate.style.transform = '';
  }
  function paint(t,gust,phase,glow,warning) {
    if (last!==null && t-last<.015) return;
    const dt = last===null ? 0 : min(.1,t-last);
    last = s.t = t;
    s.glow = glow;
    s.warning = warning;
    const {w,h,index} = s;
    front.advance(t);
    s.source=front.sample(px/w);
    s.landmark=feature ? front.sample(fx/w) : 0;
    // Ease the camera separately from foreground flight. It follows sustained
    // typing with a gentle push, returning smoothly when the player rests.
    s.charge += (min(1,abs(gust)*.85)-s.charge)*(1-exp(-dt*5));
    s.sway += (.013*gust-s.sway)*(1-exp(-dt*7));
    zoom += (.015*s.charge+.003*phase-zoom)*(1-exp(-dt*4));
    s.bright = min(1,s.charge+.12*phase);
    s.counter += (Number(gust<-.05)-s.counter)*(1-exp(-dt*9));
    s.wind += dt*(1+.78*s.charge+.09*phase);
    const tx = (.009*sin(t*.37+index)+.22*s.sway)*w;
    const ty = (.006*cos(t*.46+index)-.004*s.charge)*h;
    const scale = 1.033+zoom;
    plate.style.transform = 'translate('+tx.toFixed(2)+'px,'+ty.toFixed(2)+'px) scale('+scale.toFixed(5)+')';
    c.clearRect(0,0,w,h);
    c.save();
    c.translate(tx+(1-scale)*w*.5,ty+(1-scale)*h*.5);
    c.scale(scale,scale);
    sunlight(s,px,py,s.ink);
    feature?.(s,fx,fy,d,drop);
    if (focus===planets) focus(s,px,py);
    c.restore();
    front.draw(s);
    if (focus!==planets) {
      c.save();
      focus(s);
      c.restore();
    }
  }
  return { configure, paint, reset, front };
}
