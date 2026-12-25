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
  [hawks,145,66,gold, colosseum,157,73,141],
  [doves,114,58,ice, falls,194,68,16,66],
  [lamps,134,18,pink, water,225,117,116],
  [gulls,147,76,gold, water,149,119,55],
  [ravens,305,20,blue, falls,258,95,25,49],
  [planets,225,56,gold, beacon,103,79,10],
  [butterflies,355,67,gold, water,262,119,101],
  [kites,140,36,'#ffcf81'],

  [lamps,214,75,gold, water,225,123,99],
  [kites,226,91,gold],
  [airships,201,39,gold, plume,290,49,19],
  [doves,227,27,gold, beacon,225,9,10],
  [ravens,236,74,'#b0cbff', water,227,126,96],
  [butterflies,223,22,blue, falls,235,34,20,76],
  [airships,353,21,ice, water,201,116,101],
  [lamps,337,51,pink, water,224,117,51],

  [hawks,237,14,gold, water,267,112,65],
  [planets,159,35,blue, beacon,264,66,6],
  [gulls,243,8,gold, water,254,125,129],
  [butterflies,117,29,ice, falls,251,64,9,65],
  [kites,224,21,gold],
  [hawks,56,63,'#ffc970'],
  [lamps,123,53,gold, water,220,117,65],
  [doves,269,13,ice, water,226,111,111],

  [doves,226,29,blue, beacon,226,118,9],
  [butterflies,93,50,gold, plume,230,29,9],
  [lamps,215,70,'#ffdd98', beacon,215,34,6],
  [kites,122,63,'#ffbb7f', water,230,115,95],
  [gulls,204,12,ice],
  [gulls,301,67,blue, water,231,112,93],
  [airships,218,59,'#ffe098', water,204,128,77],
  [butterflies,222,57,pink, falls,225,83,8,27],

  [hawks,142,17,gold],
  [ravens,390,16,blue, water,248,121,77],
  [lamps,207,64,gold],
  [lamps,301,45,gold, water,227,118,85],
  [ravens,152,33,ice, beacon,240,95,12],
  [butterflies,231,102,'#cdff86', plume,232,67,8],
  [airships,225,46,gold, beacon,225,102,11],
  [hawks,292,39,ice],

  [doves,227,111,gold],
  [hawks,403,83,gold],
  [butterflies,222,19,gold],
  [lamps,208,78,pink, water,235,120,86],
  [gulls,368,109,gold, beacon,226,12,19],
  [planets,391,20,'#b6cbff', beacon,221,52,9],
  [doves,229,78,pink, falls,223,83,34,31],
  [hawks,82,14,gold],

  [lamps,163,28,'#e4d8ff', water,225,125,93],
  [butterflies,135,54,gold, falls,129,118,24,18],
  [gulls,265,89,gold, water,348,116,41],
  [airships,130,59,gold, water,186,120,81],
  [butterflies,226,120,blue, falls,227,35,9,84],
  [butterflies,224,105,pink, water,220,132,77],
  [kites,227,123,gold],
  [ravens,167,34,'#ff624c', beacon,331,18,8],

  [gulls,250,9,ice],
  [butterflies,225,66,pink, falls,226,71,27,49],
  [planets,112,31,'#ffb2dc'],
  [gulls,217,33,blue, falls,60,28,9,90],
  [lamps,243,65,gold, water,243,115,55],
  [planets,227,27,gold],
  [hawks,59,112,gold, plume,224,110,27],
  [gulls,80,73,gold, water,220,112,119],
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
  // Three tiers of torches follow the curved face of the amphitheatre.
  // An input wave lights the arches in sequence as it crosses Rome.
  for (let i=0;i<13;i++) {
    const u = .5+.46*sin((i-6)*.22);
    const px = x+d*u, arch = Math.pow((u-.57)*2,2);
    const crest = s.front.sample(px/s.w);
    const r = d*(.062+.036*abs(crest))*(1-arch*.34);
    for (let row=0;row<3;row++) {
      const fire = min(1,.43+.17*sin(i*27+row*6+s.t*5)+.19*s.bright+.44*abs(crest));
      const py = y+d*((row-1)*.092+.065*arch);
      light(s,px,py,r,r*(1.36+crest*.62),fire);
      if (crest>.23) light(s,px,py,r*.25,r*2.1,crest);
    }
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

// Identical draw path for the transferred surface and the local fallback.
// No readbacks: a browser with accelerated Canvas2D can keep this texture
// in GPU memory across paints, including while the main thread accepts keys.
export function worldPainter(layer) {
  const c = layer.getContext('2d',{willReadFrequently:false});
  if (!c) throw new Error('No landscape drawing context');
  let scaleX,scaleY,paintedW,paintedH;
  function draw(frame,front,glow,warning) {
    const {width,height,w,h,index,px,py,fx,fy,d,drop,tx,ty,legacy} = frame;
    if (layer.width!==width || layer.height!==height || scaleX!==width/w || scaleY!==height/h) {
      if (layer.width!==width) layer.width=width;
      if (layer.height!==height) layer.height=height;
      paintedW=w;
      paintedH=h;
      scaleX=width/w;
      scaleY=height/h;
      c.setTransform(scaleX,0,0,scaleY,0,0);
    }
    const s={...frame,c,front,glow,warning};
    const [focus,,,,spot]=scenes[index];
    c.clearRect(0,0,w,h);
    c.save();
    c.translate(tx,ty);
    sunlight(s,px,py,s.ink);
    if (!legacy) spot?.(s,fx,fy,d,drop);
    if (focus===planets) focus(s,px,py);
    c.restore();
    front.draw(s);
    if (focus!==planets) {
      c.save();
      focus(s);
      c.restore();
    }
  }
  return {draw,clear:()=>{ if (paintedW) c.clearRect(0,0,paintedW,paintedH); }};
}

// Backdrop owns the only clock. Keep the camera and weather simulation
// synchronous with combat. Only independent scenery drawing goes off-thread.
export function createVista(plate) {
  let layer=plate.ownerDocument?.createElement('canvas');
  if (!layer) return;
  layer.id='vista';
  layer.setAttribute('aria-hidden','true');
  layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  plate.after(layer);
  const front=createFront();
  const s={};
  let last, painter, worker, busy=false, queued=false, glow, warning;
  let blocked=false, needsSurface=false;
  function replaceLayer() {
    const fresh=layer.cloneNode(false);
    layer.replaceWith(fresh);
    layer=fresh;
    painter=null;
  }
  function sizeSurface() {
    const {w,h}=s, ratio=window.devicePixelRatio || 1;
    // Matching desktop device pixels avoids filtering three million
    // translucent pixels every frame. The fallback stays compact.
    const native=worker && w>=1200 && w*ratio>=2000;
    const scale=min(native ? 2 : 1.75,ratio,Math.sqrt((native ? 4200000 : 850000)/(w*h)));
    s.width=Math.round(w*scale);
    s.height=Math.round(h*scale);
  }
  function local() {
    if (!painter) {
      try { painter=worldPainter(layer); }
      catch { return; }
    }
    if (layer.dataset) layer.dataset.renderer='local';
  }
  function fallback() {
    if (blocked) return;
    blocked=true;
    worker?.terminate();
    worker=null;
    busy=queued=false;
    // A transferred canvas cannot be reclaimed after a worker error.
    replaceLayer();
    local();
    sizeSurface();
    if (last!=null) painter?.draw(s,front,glow,warning);
  }
  function initialize() {
    needsSurface=false;
    const area=s.w*s.h*min(1.75,window.devicePixelRatio || 1)**2;
    if (!worker && !blocked && area>=500000 && layer.transferControlToOffscreen &&
        typeof Worker!=='undefined' && typeof OffscreenCanvas!=='undefined') {
      try {
        worker=new Worker(new URL('./vista-worker.js?v=velocity-1',import.meta.url),{type:'module'});
        worker.onmessage=({data})=>{
          if (data==='lost') return fallback();
          busy=false;
          if (queued) submit();
        };
        worker.onmessageerror=fallback;
        worker.onerror=event=>{ event.preventDefault(); fallback(); };
        // Resizing from a phone layout can promote the existing local layer.
        if (painter) replaceLayer();
        const surface=layer.transferControlToOffscreen();
        worker.postMessage({surface},[surface]);
        layer.dataset.renderer='worker';
      } catch { fallback(); }
    }
    if (!worker) local();
    sizeSurface();
  }
  // A slow renderer gets the newest state as soon as it is ready. No
  // unbounded queue of stale camera positions or image transfers.
  function submit() {
    if (busy) { queued=true; return; }
    busy=true;
    queued=false;
    worker.postMessage({frame:s,weather:front.snapshot()});
  }
  function configure(index,w,h,left,top,sw,sh,cellW,cellH,weather,padX=0,padY=0,legacy=false,secondary) {
    needsSurface=true;
    const [,x,y,ink,spot,a,b,span,rise]=scenes[index];
    const dx=(w+2*padX)/sw, dy=(h+2*padY)/sh;
    const toX=x=>(x*cellW/450-left)*dx-padX;
    const toY=y=>(y*cellH/150-top)*dy-padY;
    Object.assign(s,{index,ink,weather,w,h,legacy,secondary,
      px:toX(x),py:toY(y),u:max(.53,min(1.7,w/1080,h/380))});
    if (spot) {
      s.fx=toX(a);
      s.fy=toY(b);
      s.d=span*cellW/450*dx;
      s.drop=rise*cellH/150*dy;
    }
  }
  function reset() {
    last=null;
    queued=false;
    front.reset();
    s.wind=s.sway=s.charge=s.bright=s.counter=0;
    if (worker) worker.postMessage({clear:true});
    else painter?.clear();
    plate.style.transform='';
  }
  function paint(t,gust,phase,light,danger) {
    if (last!==null && t-last<.004) return;
    if (needsSurface) initialize();
    const dt=last===null ? 0 : min(.1,t-last);
    last=s.t=t;
    glow=light;
    warning=danger;
    const {w,h,index}=s;
    front.advance(t);
    s.source=front.sample(s.px/w);
    s.landmark=!s.legacy && scenes[index][4] ? front.sample(s.fx/w) : 0;
    s.charge+=(min(1,abs(gust)*.85)-s.charge)*(1-exp(-dt*5));
    s.sway+=(.013*gust-s.sway)*(1-exp(-dt*7));
    s.bright=min(1,s.charge+.12*phase);
    s.counter+=(Number(gust<-.05)-s.counter)*(1-exp(-dt*9));
    s.wind+=dt*(1+.78*s.charge+.09*phase);
    // Whole device pixels keep outlines stable. Only touch the composited
    // plate when at least one component actually moved.
    const ratio=window.devicePixelRatio || 1;
    const tx=Math.round(w*max(-.02,min(.02,.009*sin(t*.37+index)+.22*s.sway))*ratio)/ratio;
    const ty=Math.round((.006*cos(t*.46+index)-.004*s.charge)*h*ratio)/ratio;
    if (tx!==s.tx || ty!==s.ty || !plate.style.transform) {
      s.tx=tx;
      s.ty=ty;
      plate.style.transform='translate('+tx+'px,'+ty+'px)';
    }
    if (worker) submit();
    else painter?.draw(s,front,glow,warning);
  }
  return {configure,paint,reset,front};
}
