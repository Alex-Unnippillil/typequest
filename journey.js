import { stageSheet, sceneKey } from './preload.js';
import { panorama } from './panorama.js';
import { storyAt } from './chronicle.js';
import { drawHero } from './player.js';
import { spiritSprite } from './summon.js';
import { heroFor } from './heroes.js';
import { projectile } from './techniques.js';
import { procession } from './procession.js';

const { sin, cos, min, max, PI } = Math;
const tau = 2 * PI;
const clamp = n => min(1, max(0,n));
const span = (ms, start, end) => clamp((ms-start)/(end-start));
const ease = x => 1-(1-x)**3;
const smooth = x => x*x*(3-2*x);
const frac = x => x-Math.floor(x);
const gold = '#ffcc64', ivory = '#fff6ce', night = '#000000';

let route;
export function warmRoute(index) {
  route = stageSheet('world',index,true);
}

function path(c, color, ...points) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for (let j=2;j<points.length;j+=2) c.lineTo(points[j],points[j+1]);
  c.closePath();
  c.fill();
}

function beam(c, x, y, radius, color) {
  const light = c.createRadialGradient(x,y,0,x,y,radius);
  light.addColorStop(0, color);
  light.addColorStop(1, color+'00');
  c.fillStyle = light;
  c.fillRect(x-radius,y-radius,radius*2,radius*2);
}

function lineOfType(c, text, size, x, y, limit, fill, weight = '700', face = 'Outfit') {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = weight + ' ' + size + 'px ' + face + ',sans-serif';
  c.fillStyle = fill;
  c.fillText(text,x,y,limit);
}

function sparks(c, x, y, size, t, color) {
  if (t <= 0 || t >= 1) return;
  c.save();
  c.translate(x,y);
  c.globalAlpha *= 1-t*t;
  for (let i=0;i<48;i++) {
    const d = size * (.3 + frac(i*.629)*.9);
    const a = i * 2.4;
    c.save();
    c.translate(cos(a)*d*ease(t),sin(a)*d*ease(t)+size*.38*t*t);
    c.rotate(a+t*(i%7));
    const r = size * (.004 + (i%5)*.003);
    path(c,[ivory,color,'#ffffff'][i%3], -r*2,0,0,-r*.58,r*1.5,0,0,r);
    c.restore();
  }
  c.restore();
}

// A folded page with two pleats per wing. The far wing leads on each
// downstroke. Colour from the next seal catches the shaded paper.
function crane(c,x,y,r,phase,fold,tilt,color) {
  c.save();
  c.translate(x,y);
  c.rotate(tilt);
  c.scale(r,r);
  beam(c,0,0,1.6,'#ffb745');
  if (fold<1) {
    c.save();
    c.scale(1-fold,1-fold*.82);
    c.rotate(phase*.13);
    path(c,ivory,-.61,-.78,.34,-.78,.61,-.52,.61,.78,-.61,.78);
    path(c,gold,.34,-.78,.34,-.52,.61,-.52);
    c.fillStyle = '#a26338';
    for (let j=0;j<5;j++) c.fillRect(-.42,j*.18-.36,j===4 ? .44 : .83,.064);
    c.restore();
  }
  if (!fold) { c.restore(); return; }
  c.scale(fold,fold);
  for (const near of [false,true]) {
    const stroke=sin(phase+(near ? 0 : .75));
    const tipX=(near ? -.68 : .19)-.14*cos(phase);
    const tipY=-.24-.82*stroke+(near ? .23 : -.18);
    if (near) {
      // A pointed tail, long neck, and folded beak.
      path(c,gold,-1.22,-.32,.15,.13,-.3,.17);
      path(c,ivory,-1.22,-.32,-.25,-.064,.23,.13);
      path(c,'#ffdb92',-.5,-.064,.61,-.12,.13,.27);
      path(c,'#fffef0',-.12,.15,.79,-.59,.44,.091,.13,.27);
      path(c,gold,.79,-.59,1.02,-.22,.67,-.37);
    }
    path(c,near ? '#fffef0' : gold,-.38,-.02,tipX,tipY,.18,.17);
    path(c,near ? '#ffca67' : color,-.13,.08,tipX,tipY,.18,.17);
    path(c,near ? color : '#a35f45',.03,.12,tipX,tipY,.18,.17);
  }
  c.restore();
}

// The loose page folds on the way up, sails ahead of the traveller and
// dives into the seal at the instant of impact. A new chapter brings a
// flock of pages from the book. All positions use the shared film clock.
function delivery(c,shot,ms,index,color) {
  const {top,height,target,cy,size} = shot;
  const t=span(ms,940,2410);
  if (!t || t>=1) return;
  const fold=smooth(span(ms,1200,1510));
  const dive=smooth(span(ms,2000,2410));
  const phase=tau*(t*3.7+index*.0625);
  const start=size*.25;
  const x=start+(target-start)*(1-(1-t)**1.62);
  const air=top+height*(.28+.25*(1-fold)+.024*cos(phase));
  const y=air+(cy-air)*dive;
  const r=size*(.182-.061*fold)*(1-dive*.9);
  const pitch=.14*cos(phase)-.29*(1-fold)+1.12*dive;
  c.save();
  c.globalAlpha=smooth(span(ms,950,1190));
  if (index%8===0) {
    for (let j=0;j<7;j++) {
      const u=span(ms,963+64*j,1950+j*58);
      if (!u || u===1) continue;
      const k=sin(u*PI);
      const y=top+height*(.38+.038*j-.22*k);
      crane(c,target*(1.27*u-.14),y,r*(.38+j*.027)*k,phase+j*.5,
        smooth(span(u,.09,.55)),(u-.5)*.66,color);
    }
  }
  // A brief ribbon breaks into ink glints behind the wing.
  for (let i=1;i<22;i++) {
    const u=i/22;
    const s=size*(1-u)*.021;
    const px=x-u*size*.93;
    const py=y+size*(u*(.09-dive*.61)+sin(phase-5*u)*u*.092);
    path(c,i%3 ? gold : ivory,px-s*2,py,px,py-s,px+s,py,px,py+s);
  }
  crane(c,x,y,r,phase,fold,pitch,color);
  c.restore();
}

// Keep the line readable through the wipe. Short landscapes share the
// bottom bar with Skip and Lobby, so reserve both corners in that case.
function frameInset(w,h) { return min(.17*h,max(.11*h,(h-w*.43)/2)); }
function roomForRoute(w,h,bar) { return bar>=78 || (bar>=65 && w<=700 && h<=480); }

function subtitle(c,w,h,ms,index) {
  if (ms<=245 || ms>=2500) return;
  const bar=frameInset(w,h);
  const stacked=roomForRoute(w,h,bar);
  const gutter=w>700 && h>480 ? 145 : 89;
  const limit=stacked ? w*.92 : max(w*.54,w-gutter*2);
  const y=h-bar*(stacked ? .7 : .51);
  const size=max(14,min(bar*.245,w*.046,34));
  c.save();
  c.translate(w*.5,y);
  c.globalAlpha=smooth(span(ms,245,490))*(1-smooth(span(ms,2270,2500)));
  const shade=c.createLinearGradient(0,-size*1.47,0,size*1.47);
  shade.addColorStop(0,night+'00');
  shade.addColorStop(.38,night);
  shade.addColorStop(.62,night);
  shade.addColorStop(1,night+'00');
  c.fillStyle=shade;
  c.fillRect(-w*.5,-size*1.47,w,size*2.94);
  const text=storyAt(index);
  lineOfType(c,text,size,0,0,limit,'#fff4d7','500');
  const d=c.measureText(text).width*.5+size;
  if (d+size<limit*.5) {
    for (const sign of [-1,1]) {
      const x=sign*d, r=size*.151;
      path(c,gold,x-r,0,x,-r,x+r,0,x,r);
      path(c,'#d08a4e',x+2*r*sign,-.85,x+size*sign,0,x+2*r*sign,.85);
    }
  }
  c.restore();
}

function award(c,points,s,ms) {
  if (!Number.isFinite(points) || ms<135) return;
  const grow=ease(span(ms,135,405));
  const unit=max(16,s*.224);
  const u=unit*.76;
  const half=unit*3.95;
  c.save();
  c.translate(0,s*.84+u*(.48+1.3*(1-grow)));
  c.globalAlpha*=grow;
  c.scale(.72+.28*grow,1);
  const fill=c.createLinearGradient(0,-u,0,u);
  fill.addColorStop(0,'#fff4bb');
  fill.addColorStop(1,'#ffb13f');
  path(c,fill,-half-u,0,-half,-u,half,-u,half+u,0,half,u,-half,u);
  c.strokeStyle='#75311e';
  c.lineWidth=max(1,u*.068);
  c.stroke();
  lineOfType(c,points.toLocaleString('en-US')+' PTS',unit,0,0,half*1.83,'#3c1724','800');
  c.restore();
}


function victory(c, w, h, ms, scene) {
  // Keep the top of the battle visible through the guardian's last pose.
  const s = min(w*.145,h*.16);
  const middle=h*.59;
  const enter = ease(span(ms,0,235));
  const tilt = -.058;
  c.save();
  const shade=c.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,'rgba(0,0,0,'+.08*enter+')');
  shade.addColorStop(.42,'rgba(0,0,0,'+.2*enter+')');
  shade.addColorStop(1,'rgba(0,0,0,'+.61*enter+')');
  c.fillStyle=shade;
  c.fillRect(0,0,w,h);
  c.translate(w*.5,middle);
  c.rotate(tilt);
  c.globalAlpha = enter;
  const ink = c.createLinearGradient(0,-s,0,s);
  ink.addColorStop(0,'#101010ee');
  ink.addColorStop(.54,'#000000f7');
  ink.addColorStop(1,'#101010ef');
  const length = w*.65*enter;
  path(c,ink,-length,-s*.74,length,-s*.94,length,s*.74,-length,s*.94);
  path(c,gold,-length,-s*.71,length,-s*.97,length,-s*.922,-length,-s*.745);
  path(c,gold,-length,s*.93,length,s*.72,-length,s*.983);
  sparks(c,0,0,min(w*.6,h*.72),span(ms,45,1060),gold);
  c.translate(-w*.42*(1-enter),0);
  c.transform(1,0,-.19,1,0,0);
  const gradient = c.createLinearGradient(0,-s*.55,0,s*.23);
  gradient.addColorStop(0,'#ffffff');
  gradient.addColorStop(.45,'#fff4c1');
  gradient.addColorStop(.47,'#ffdb71');
  gradient.addColorStop(1,'#ff965b');
  const title = scene.verdict;
  lineOfType(c,title,s,0,-s*.06,w*.88,'#902637','950');
  lineOfType(c,title,s,0,-s*.105,w*.88,gradient,'950');
  c.restore();
  c.save();
  c.translate(w*.5,middle);
  c.rotate(tilt);
  c.globalAlpha = span(ms,70,190);
  lineOfType(c,scene.stats,max(15,s*.2),0,s*.53,w*.9,ivory);
  award(c,scene.points,s,ms);
  for (let i=0;i<3;i++) {
    const grow = ease(span(ms,95+i*65,255+i*65));
    if (!grow) continue;
    const size = s*(i===1 ? .235 : .195)*grow;
    c.save();
    c.translate((i-1)*s*.48,-s*(i===1 ? .99 : .89));
    c.rotate((i-1)*.25+(1-grow)*.6);
    const points = [];
    for (let n=0;n<10;n++) {
      const a = n*PI/5-PI/2, r = size*(n%2 ? .51 : 1);
      points.push(cos(a)*r,sin(a)*r);
    }
    path(c, i < scene.rating ? gold : '#282724',...points);
    c.strokeStyle = i < scene.rating ? ivory : '#b99977';
    c.lineWidth = max(size*.085,1);
    c.stroke();
    c.restore();
  }
  c.restore();
}

// A moving crop of one panoramic strip. If decoding is late we keep the
// starfield for the whole shot, so a slow request cannot pop into view.
function horizon(c, w, top, height, index, progress, sheet, color) {
  if (sheet) {
    const focus = .23+.18*frac(index*.618)+progress*.29;
    // Leave room for tracking even on ultra-wide displays, with no
    // additional transfer or decode before the handoff to combat.
    const {sx,sy,sw,sh} = panorama(index,sheet,w,height,false,focus);
    const scale = .86;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(sheet,sx+sw*(1-scale)*focus,sy+sh*(1-scale)*.4,sw*scale,sh*scale,0,top,w,height);
  } else {
    beam(c,w*.58,top+height*.75,height,color);
    c.fillStyle = ivory;
    for (let i=1;i<=86;i++) {
      c.fillRect(w*frac(i*.382-progress*.12),top+height*frac(i*.2791),i%3+1,i%3+1);
    }
  }
  const shade = c.createLinearGradient(0,top,0,top+height);
  shade.addColorStop(0,'#000000ec');
  shade.addColorStop(.32,'#00000008');
  shade.addColorStop(.72,'#00000010');
  shade.addColorStop(1,'#000000db');
  c.fillStyle = shade;
  c.fillRect(0,top,w,height);
}

// Pavement joints radiate from the vanishing point. The paving passes
// faster than the railings and the distant sky.
const paving = [
  ['#56394a','#bd7364'], ['#303556','#5b9086'], ['#49437d','#879fcc'], ['#231953','#675fc6'],
  ['#421f35','#ae533f'], ['#152546','#4169a4'], ['#471738','#c24b6a'], ['#382458','#9b88ba'],
];
function bridge(c, w, ground, size, distance, color, chapter) {
  const unit = size*.44;
  const left = -(distance%unit), back = ground-size*.048, edge = ground+size*.086;
  const [dark,pale] = paving[chapter];
  c.fillStyle = '#080808';
  c.fillRect(0,back,w,c.canvas.height);
  c.fillStyle = pale;
  c.fillRect(0,back,w,size*.125);
  for (let i=left-unit;i<w+unit;i+=unit) {
    const x = (i-w*.5)*.91+w*.5;
    const f = (i-w*.5)*1.12+w*.5;
    path(c,dark,x,back,x+unit*.9,back,f+unit*1.09,edge,f,edge);
    path(c,pale,x,back,x+unit*.9,back,x+unit*.9-2,back+size*.018,x-3,back+size*.018);
    const mid = f+unit*.57;
    const d = size*.033;
    path(c,color,mid-d,edge+d*1.5,mid,edge+d*.6,mid+d,edge+d*1.5,mid,edge+d*2.4);
    path(c,pale,mid+d,edge+d*1.5,mid+d*4,edge+d,mid+d*9,edge+d*1.5,mid+d*4,edge+d*1.8);
  }
  c.fillStyle = '#f4ca91';
  c.fillRect(0,back,w,size*.008);
  c.fillStyle = color;
  c.fillRect(0,edge,w,size*.009);
}

// These near-side fixtures move faster than the paving. At a standstill
// they frame the actors at the edges, leaving the weapon and seal clear.
function roadside(c,w,floor,s,travel,chapter) {
  const [base,alloy] = paving[chapter];
  const d = 1-travel/1.0725;
  for (let i=-2;i<=1;i++) {
    const x = w*(.092+i*.816+1.67*d);
    if (x < -.27*s || x > w+.27*s) continue;
    c.save();
    c.translate(x,floor+.22*s);
    c.scale(s,s);
    if (d>.01) {
      const blur = .32*min(1,d*7);
      const tail = c.createLinearGradient(0,0,blur,0);
      tail.addColorStop(0,alloy+'a0');
      tail.addColorStop(1,alloy+'00');
      path(c,tail,0,-.25,blur,-.2,blur,.03,0,.05);
      path(c,gold+'9f',0,-.185,blur*1.36,-.178,0,-.16);
    }
    path(c,night,-.12,.08,-.092,-.13,-.126,-.18,-.126,-.208,0,-.26,
      .126,-.208,.126,-.18,.092,-.13,.12,.08);
    path(c,base,-.112,-.187,.112,-.187,.077,-.133,.078,.065,-.078,.065,-.077,-.133);
    path(c,alloy,-.112,-.207,0,-.254,.112,-.207,0,-.196);
    path(c,gold,-.112,-.207,0,-.254,0,-.245);
    path(c,alloy,-.08,-.124,0,-.15,.08,-.124,0,-.138);
    path(c,alloy,-.054,-.061,0,-.12,.054,-.061,0,.019);
    path(c,night,-.048,-.061,0,-.108,.048,-.061,0,.004);
    path(c,ivory,-.03,-.061,0,-.094,.03,-.061,0,-.015);
    c.restore();
  }
}

function crest(c, x, y, r, t, magic, fade) {
  c.save();
  c.translate(x,y);
  c.globalAlpha = fade;
  beam(c,0,0,r*1.65,magic.color);
  c.lineWidth = max(1,r*.024);
  c.fillStyle = '#090909ee';
  c.strokeStyle = ivory;
  c.beginPath();
  c.arc(0,0,r*.89,0,tau);
  c.fill();
  c.stroke();
  c.save();
  c.rotate(t*tau*.35);
  for (let i=0;i<12;i++) {
    c.rotate(tau/12);
    path(c, i%3 ? magic.accent : ivory, r*.9,0,r*.97,r*.05,r*(i%3?1.07:1.23),0,r*.97,-r*.05);
    c.beginPath();
    c.arc(0,0,r*.994,.09,tau/12-.09);
    c.stroke();
  }
  c.restore();
  c.scale(r/68,r/68);
  c.lineJoin = c.lineCap = 'round';
  c.fillStyle = c.strokeStyle = magic.color;
  magic.draw(c,t,false,0);
  c.restore();
}

// Chapter landmarks pass between the far skyline and the runner. Choose
// positions from the destination so they stay stable when frames are dropped.
function landmarks(c, w, top, height, index, progress, travel) {
  const chapter = Math.floor(index/8);
  const unit = min(w,height)*.019;
  const count = [24,9,7,8,6,14,18,29][chapter];
  for (let i=0;i<count;i++) {
    const depth = .4+frac(i*.741+index*.79);
    const a = i*3.89+progress*tau;
    const x = (frac(i*.621+index*.31-travel*.19*depth-progress*.14)*1.3-.15)*w;
    let y = .27 + frac(i*.439+index*.58)*.57;
    c.save();
    if (chapter===1) y -= progress*.22;
    if (chapter===2) y = .25 + .21*frac(i*.27) + .07*sin(a*.4);
    if (chapter===3) y = frac(y+progress*.52);
    if ([0,6,7].includes(chapter)) y = frac(y+progress*.34);
    c.translate(x,top+y*height);
    c.scale(unit*depth,unit*depth);
    c.globalAlpha = .72;
    if (chapter===0 || chapter===6) {
      c.rotate(a);
      c.scale(.55+.44*sin(a),1);
      path(c,chapter===0?'#ff96bd':'#e33742',-.8,0,-.4,-.56,.27,-.61,1,-.19,.68,.36,-.31,.5);
      path(c,'#ffe8c4',-.8,0,.86,-.15,-.3,.2);
    } else if (chapter===1) {
      c.rotate(.2*cos(a));
      beam(c,0,0,3,'#ffb83c');
      path(c,'#ff6e32',-.8,-1,.8,-1,.59,.91,-.59,.91);
      path(c,ivory,-.5,-.73,.5,-.73,.25,.72,-.25,.72);
      c.fillStyle = '#6b3443';
      c.fillRect(-.53,.8,1.06,.21);
      c.fillRect(-.08,.97,.16,.7);
    } else if (chapter===2) {
      const wing = sin(a*2.5);
      path(c,'#363253',-1.6,-wing,-.58,-.53*wing,0,.02,.43,-wing*.68,1.72,-wing*1.1,
        .64,.22-.47*wing,0,.5,-.8,.15-.47*wing);
    } else if (chapter===3) {
      path(c,'#a3ccff',0,0,6,-3.12,.3,.26);
      beam(c,0,0,1,'#d9ecff');
    } else if (chapter===4) {
      c.rotate(a*.46);
      c.strokeStyle = c.fillStyle = '#ffbf6e';
      c.lineWidth = .26;
      c.beginPath();
      c.arc(0,0,.72,0,tau);
      c.stroke();
      for (let tooth=0;tooth<8;tooth++) {
        c.rotate(tau/8);
        c.fillRect(.78,-.15,.34,.3);
      }
    } else if (chapter===5) {
      c.rotate(a);
      path(c,gold,0,-.93,.4,0,0,.93,-.4,0);
      path(c,ivory,0,-.93,.4,0,0,.79);
    } else {
      c.rotate(a);
      c.fillStyle = ivory;
      for (let arm=0;arm<3;arm++) {
        c.rotate(PI/3);
        c.fillRect(-.54,-.065,1.08,.13);
      }
    }
    c.restore();
  }
}

// Acceleration falls smoothly into the landing. The integral of the
// braking velocity (1-land)^3 over 290ms gives .0725 of a stride track.
export function trackingShot(w,h,ms,index) {
  const top = frameInset(w,h);
  const height = h-2*top;
  const size = min(height*.455,w*.33);
  const floor = top + height*.868;
  const distance = span(ms,910,1910);
  const land = span(ms,1910,2200), slash = span(ms,2200,2640);
  const impact = span(ms,2410,2780);
  const travel = distance + .0725*(1-(1-land)**4);
  const runWidth = w*.39-size*.14;
  const cycles = max(2,Math.ceil(runWidth/(1.08*size)))+.5;
  const x = size*.16+runWidth*travel;
  const progress = span(ms,865,2680);
  const target = w*.416 + size*.95 + (1-smooth(distance))*w*(w<h ? .38 : .55);
  const cy = floor-size*.54;
  const jump = [0,.24,.12,.32][index%4];
  const air = span(ms,1340,1910);
  const lift = size*4*jump*air*(1-air);
  // A short push as the hero plants their feet. The recoil follows the
  // seal breaking and damps before the new level is exposed.
  const zoom = 1+.035*smooth(distance)+.11*smooth(span(ms,1850,2410))
    -.077*ease(span(ms,2410,2550));
  return {top,height,size,floor,distance,land,slash,impact,travel,runWidth,cycles,
    x,progress,target,cy,jump,air,lift,zoom};
}

// Trace the leap in reverse to avoid retaining earlier frames. At the
// landing, the loose ends of each trail catch up with the hero.
function wake(c,hero,shot) {
  const {x,size,floor,jump,distance,land,progress} = shot;
  if (land===1 || !distance) return;
  const fade = 1-smooth(land);
  c.save();
  c.translate(x,floor);
  c.scale(size,size);
  c.globalAlpha = fade*.91;
  const spell = hero.id==='arcanist', bow = hero.id==='ranger';
  const width = spell ? .012 : bow ? .019 : .032;
  const length = min(1,distance*3)*(.06+1.37*fade);
  const phase = progress*tau*3.4;
  for (let i=-1;i<=1;i++) {
    c.beginPath();
    for (let side=-1;side<=1;side+=2) {
      for (let j=0;j<=18;j++) {
        const t = side===-1 ? j/18 : 1-j/18;
        const air = span(910+1000*distance-365*t*fade,1340,1910);
        const offset = spell ? sin(phase-6*t+i*tau/3)*.135 :
          bow ? i*.21*sin(t*4-.5)+.09*sin(phase-4*t) : i*.097+.04*sin(phase*1.4-10*t+i);
        const py = -.53-4*jump*air*(1-air)+offset+t*.07;
        c.lineTo(-t*length,py+side*width*(1-t));
      }
    }
    const tint = c.createLinearGradient(0,0,-length,0);
    tint.addColorStop(0,ivory);
    tint.addColorStop(.47,i ? hero.deep : hero.color);
    tint.addColorStop(1,hero.deep+'00');
    c.fillStyle = tint;
    c.fill();
  }
  c.restore();
}

function release(c,hero,x,y,size,t) {
  const r = ease(t)*size;
  c.save();
  c.translate(x,y);
  c.globalAlpha = 1-t;
  c.scale(r,r);
  c.rotate(t*.32);
  if (hero.id==='vanguard') {
    for(let i=0;i<2;i++) {
      c.rotate(i ? 1.16 : -.58);
      path(c,hero.deep,0,-1.38,.075,-.09,0,1.42,-.075,.09);
      path(c,ivory,0,-1.68,.035,-.13,0,1.53,-.035,.09);
    }
  } else if (hero.id==='arcanist') {
    c.strokeStyle = hero.color;
    c.lineWidth = .018;
    c.beginPath();
    for(let i=0;i<=8;i++) c.lineTo(.87*sin(i*tau*3/8),.87*cos(i*tau*3/8));
    c.stroke();
    for(let i=0;i<8;i++) {
      c.rotate(tau/8);
      path(c,ivory,0,.68,.07,.87,0,1.12,-.07,.87);
    }
  } else {
    for(let i=-2;i<=2;i++) projectile(c,hero.id,hero.color,t,.32,i*.48);
  }
  c.restore();
}

// An eight-stop chapter path occupies the negative space between the
// lobby and skip buttons. It follows the destination, even on replays.
function waypoint(c,w,h,bar,index,ms,hero) {
  const stop = index%8;
  const gap = min(w*.043,bar*.63,max(6,(w-226)/9));
  const r = gap*.119;
  const arrive = smooth(span(ms,1270,2360));
  const glow = sin(PI*span(ms,2320,2720));
  const x = (stop-1+arrive)*gap;
  c.save();
  c.translate(w*.5-gap*3.5,h-bar*.225);
  c.globalAlpha = smooth(span(ms,1050,1340));
  c.fillStyle = '#5a4254';
  c.fillRect(-gap,-1,gap*9,2);
  c.fillStyle = gold;
  c.fillRect(-gap,-1,gap+x,2);
  for (let i=0;i<8;i++) {
    const mark = i*gap;
    const near = i===stop;
    const d = near ? r*1.5 : r;
    path(c,near ? ivory : i<stop ? gold : '#7d667d',
      mark-d,0,mark,-d,mark+d,0,mark,d);
    path(c,i<stop ? '#ffc23c' : night,mark-d*.66,0,mark,-d*.66,mark+d*.66,0,mark,d*.66);
  }
  c.globalAlpha *= .72+.28*glow;
  beam(c,x,0,r*(3+3*glow),hero.color);
  const d = r*(1.1+.6*glow);
  path(c,ivory,x-d*1.6,0,x-d*.36,-d*.36,x,-d*1.6,x+d*.36,-d*.36,
    x+d*1.6,0,x+d*.36,d*.36,x,d*1.6,x-d*.36,d*.36);
  c.restore();
}

function travel(c,w,h,ms,scene) {
  const {index,magic} = scene;
  const hero = heroFor(scene.hero);
  const shot = trackingShot(w,h,ms,index);
  const {top,height,size,floor,distance,land,slash,impact,travel,runWidth,cycles,
    x,progress,target,cy,lift,zoom} = shot;
  c.fillStyle = night;
  c.fillRect(0,0,w,h);
  c.save();
  c.beginPath();
  c.rect(0,top,w,height);
  c.clip();
  c.translate(w*.5*(1-zoom),(floor-size*.43)*(1-zoom));
  c.scale(zoom,zoom);
  if (scene.image === undefined) {
    scene.image = route?.loaded && route.key===sceneKey(index) ? route.image : null;
  }
  horizon(c,w,top,height,index,travel*.8+progress*.2,scene.image,magic.color);
  procession(c,w,floor,size,index,progress,travel);
  landmarks(c,w,top,height,index,progress,travel);
  bridge(c,w,floor,size,travel*(cycles*size*1.08-runWidth),magic.accent,Math.floor(index/8));
  c.globalAlpha = .58;
  c.fillStyle = '#010101';
  c.beginPath();
  c.ellipse(x,floor+size*.02,size*.36-lift*.28,size*.054,0,0,tau);
  c.fill();
  c.globalAlpha = 1;
  // Near motes streak past the camera, slowing as the boots plant.
  for (let i=0;i<59;i++) {
    const px = w*frac(i*.741+index*.67-travel*(.41+frac(i*.689)*1.7)-progress*.25);
    const py = floor-height*frac(i*.384+progress*.08);
    const d = size*(.005+.007*frac(i*.445));
    path(c,i%3 ? ivory : magic.color,px,py,px+d*(2+(1-land)*(i%10)),py-d*.4,px,py-d,px-d*1.5,py-d*.5);
  }
  if (distance > .23 && !impact) crest(c,target,cy,size*.323,progress,magic,smooth(span(distance,.23,.42)));
  const feet = floor-lift;
  if (!land && lift<size*.04) {
    for (let j=1;j<=12;j++) {
      const t = frac(progress*5+j*.437);
      const fx = x-size*(.03+t*.47);
      const fy = floor-size*t*(1-t)*.65*frac(j*.937);
      c.fillStyle = j%3===0?magic.accent:ivory;
      c.fillRect(fx,fy,(1-t)*size*.067,(1-t)*size*.016);
    }
  }
  delivery(c,shot,ms,index,magic.accent);
  sparks(c,x,floor,size*.35,land,magic.color);
  wake(c,hero,shot);
  c.imageSmoothingEnabled = true;
  // The companion runs or flies a little behind the traveller, catching
  // up before the camera settles on the destination seal.
  const companion = min(1,distance*4)*(1-smooth(span(distance,.68,1)));
  if (scene.companion && companion>0) {
    const airborne=hero.id!=='ranger';
    const y=airborne ? floor-size*(.84+.086*sin(ms*.009)) : floor-size*.25-lift*.36;
    spiritSprite(c,hero,ms*.001,x-size*(.96-.21*distance),y,size*.93,.94*companion);
  }
  drawHero(c,hero.id,{x,y:feet,height:size,stride:distance*cycles,
    pose: lift>size*.105 ? 'leap' : distance<1 ? 'run' : land<1 ? 'land' : 'slash', t:land<1 ? land : slash});
  if (hero.id==='vanguard' && slash>.29 && slash<.82) {
    c.save();
    c.translate(x+size*.14,floor-size*.57);
    c.scale(size,size);
    const a = span(slash,.29,.82);
    c.rotate(-1.22+a*2.75);
    c.globalAlpha = sin(a*PI);
    path(c,hero.deep+'c0',.16,-.08,.69,-.48,1,-.31,1.23,0,.7,.03);
    path(c,ivory,.17,-.02,.89,-.17,1.5,0,.88,.035);
    c.restore();
  }
  if (hero.id!=='vanguard' && slash>.35 && slash<.64) {
    const a = span(slash,.35,.5);
    const start = x+size*(hero.id==='ranger' ? .46 : .55);
    const d = target-start;
    c.save();
    c.translate(start+d*a,cy-size*.16*(1-a));
    c.rotate(Math.atan2(.16*size,d));
    beam(c,0,0,size*.39,hero.deep);
    projectile(c,hero.id,hero.color,a,size*.15,0);
    c.restore();
  }
  if (impact) {
    release(c,hero,target,cy,size,impact);
    sparks(c,target,cy,size*1.24,impact,magic.color);
    c.globalAlpha = (1-impact)**2;
    beam(c,target,cy,size*1.6,ivory);
    c.globalAlpha = 1;
  }
  roadside(c,w,floor,size,travel,Math.floor(index/8));
  c.restore();
  const bar = min(h*.095,w*.12);
  if (roomForRoute(w,h,top)) waypoint(c,w,h,top,index,ms,hero);
  c.fillStyle = gold;
  c.fillRect(0,top-1,w,1);
  c.fillRect(0,h-top,w,1);
  const inc = ease(span(ms,995,1280));
  c.globalAlpha = inc;
  const middle = w*(.5+.32*(1-inc));
  const chapter = index%8===0;
  const tag = chapter ? 'CHAPTER  ' + String(1+index/8).padStart(2,'0') + '    /    ' + scene.chapter.toUpperCase() :
    'LEVEL  ' + String(index+1).padStart(2,'0') + '    /    ' + scene.world.toUpperCase();
  lineOfType(c,tag,min(w*.036,bar*.34),middle,top*.53,w*.9,gold);
  c.shadowColor = '#000000';
  c.shadowBlur = 9;
  c.shadowOffsetY = 3;
  lineOfType(c,scene.author,min(w*.093,bar*.92),middle,top+height*.119,w*.9,'#fffae9','700','Vollkorn');
  c.shadowColor = 'transparent';
  c.shadowBlur = c.shadowOffsetY = 0;
  c.globalAlpha = 1;
}

export const cutAt = 1190;
export const revealAt = 2450;
export const duration = 2780;
export const cues = [[810,'slash'],[1085,'step'],[1285,'step'],[1485,'step'],[1685,'step'],
  [1900,'arrival'],[2320,'slash'],[2390,'break']];

export function drawJourney(canvas,ms,scene) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = min(devicePixelRatio || 1,2.5,Math.sqrt(4_200_000/(w*h)));
  if (canvas.width !== Math.round(w*ratio)) canvas.width = Math.round(w*ratio);
  if (canvas.height !== Math.round(h*ratio)) canvas.height = Math.round(h*ratio);
  const c = canvas.getContext('2d');
  c.setTransform(ratio,0,0,ratio,0,0);
  c.clearRect(0,0,w,h);
  if (ms<cutAt) victory(c,w,h,ms,scene);
  if (scene.receipt) return;
  if (ms<860) return subtitle(c,w,h,ms,scene.index);
  // The stage changes only while the travelling shot covers every pixel.
  const slice = min(w*.23,h*.65);
  const edge = (w+slice+8)*span(ms,860,cutAt)-3;
  const exit = (w+slice+8)*span(ms,revealAt,duration)-slice-4;
  c.save();
  c.beginPath();
  c.moveTo(exit+slice,0);
  c.lineTo(edge,0);
  c.lineTo(edge-slice,h);
  c.lineTo(exit,h);
  c.closePath();
  c.clip();
  travel(c,w,h,ms,scene);
  c.restore();
  if (ms<cutAt || ms>revealAt) {
    const x = ms<cutAt?edge:exit+slice;
    const d = w*.006;
    path(c,ivory,x-d,0,x+d,0,x-slice+d,h,x-slice-d,h);
    path(c,gold,x+d*2,0,x+d*2.5,0,x-slice+d*3.4,h,x-slice+d*2.6,h);
  }
  subtitle(c,w,h,ms,scene.index);
}
