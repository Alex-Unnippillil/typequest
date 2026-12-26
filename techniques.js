// Class flourishes surround the boss-specific glyph on every shot. The
// charged version adds separate arcs, orbiting meteors or homing arrows.
// All drawing is in arena pixels and never feeds back into the score.
const {PI,sin,cos,min,max} = Math;
const clamp = t => min(1,max(0,t));
const tau = 2*PI;
const white = '#fffdf2';

function shape(c,fill,...points) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.closePath();
  c.fill();
}

function arrow(c,size,color) {
  c.save();
  c.scale(size,size);
  shape(c,color,1.36,0,.47,-.44,.69,-.09,-1.7,-.06,-2.1,-.34,-2.45,-.27,-2.14,0,
    -2.45,.27,-2.1,.34,-1.7,.06,.69,.09,.47,.44);
  shape(c,white,1.18,0,.65,-.23,.82,-.03,-2,0,.82,.03,.65,.23);
  c.restore();
}

function crystal(c,r,color) {
  shape(c,color,-r,0,-r*.16,-r*.22,0,-r*1.33,r*.21,-r*.2,r,0,r*.18,r*.16,0,r*1.33,-r*.22,r*.2);
  shape(c,white,-r*.34,0,0,-r*.84,r*.34,0,0,r*.84);
}

function crescent(c,r,color) {
  c.beginPath();
  c.moveTo(-r*.6,-r);
  c.quadraticCurveTo(r*2.54,-r*.35, -r*.38,r);
  c.quadraticCurveTo(r*1.74,-r*.22, -r*.6,-r);
  c.fillStyle = color;
  c.fill();
}

export function projectile(c,id,color,t,r,angle) {
  c.save();
  c.rotate(angle);
  if (id==='vanguard') {
    crescent(c,r*1.42,color);
    crescent(c,r*1.23,white);
  } else if (id==='arcanist') {
    c.rotate(t*tau);
    for (let i=0;i<3;i++) {
      c.rotate(tau/3);
      c.translate(0,r);
      crystal(c,r*.39,color);
      c.translate(0,-r);
    }
  } else {
    c.translate(r*.54,0);
    arrow(c,r,color);
  }
  c.restore();
}

// A narrow core over a translucent penumbra keeps the slash readable in
// dark and light settings without a full-canvas shadow filter.
function streak(c,x0,y0,x,y,r,color) {
  const gradient = c.createLinearGradient(x0,y0,x,y);
  gradient.addColorStop(0,color+'00');
  gradient.addColorStop(.72,color);
  gradient.addColorStop(1,white);
  c.strokeStyle = gradient;
  c.beginPath();
  c.moveTo(x0,y0);
  c.lineTo(x,y);
  const a = c.globalAlpha;
  c.lineWidth = r*.55;
  c.globalAlpha = a*.3;
  c.stroke();
  c.lineWidth = r*.17;
  c.globalAlpha = a;
  c.stroke();
}

// Follow the actual flight path, including the second turn of a crosscut.
// The strip buffer is shared by all shots. Its width follows the local
// normal, so a plunging arrow has the same ink weight as a level one.
const segments=12;
const strip=new Float32Array((segments+1)*4);
function flight(c,at,lift,tail,head,r,color,steps) {
  const x0=at(tail), y0=lift(tail);
  let px=x0, py=y0, dx=0, dy=0;
  for (let i=1;i<=steps;i++) {
    const u=i/steps;
    const t=tail+u*(head-tail);
    const x=at(t),y=lift(t);
    dx=x-px; dy=y-py;
    const scale=r*u*(1.5-.5*u)/max(1,Math.hypot(dx,dy));
    const j=i*4;
    strip[j]=x; strip[j+1]=y;
    strip[j+2]=-dy*scale; strip[j+3]=dx*scale;
    px=x; py=y;
  }
  const a=c.globalAlpha;
  for (let pass=0;pass<3;pass++) {
    const width=pass===0 ? .46 : pass===1 ? .19 : .067;
    c.globalAlpha=a*(pass===0 ? .19 : pass===1 ? .83 : .96);
    c.fillStyle=pass===2 ? white : color;
    c.beginPath();
    c.moveTo(x0,y0);
    for (let i=4;i<=steps*4;i+=4) c.lineTo(strip[i]+strip[i+2]*width,strip[i+1]+strip[i+3]*width);
    for (let i=steps*4;i>=4;i-=4) c.lineTo(strip[i]-strip[i+2]*width,strip[i+1]-strip[i+3]*width);
    c.closePath();
    c.fill();
  }
  c.globalAlpha=a;
  return Math.atan2(dy,dx);
}

export function signature(c,e,t,w,h) {
  const {hero,magic,x,y,endX:target,endY:ground,phase,variant=0,overdrive} = e;
  const s = min(h*.31,w*.113)*(overdrive ? 1.13 : 1);
  const fade = clamp((1-t)*4);
  c.save();
  c.lineCap = 'round';
  c.globalAlpha = fade;
  if (hero.id==='vanguard') {
    // Twin crescents, a converging crosscut, then a rising three-cut wave.
    const wave=variant===2;
    for (let i=0;i<(wave ? 3 : 2);i++) {
      const u = clamp((t-(wave ? .085 : .13)*i)*1.52);
      if (u===0 || u===1) continue;
      const v = max(0,u-.52);
      const at = a => x+(target-x)*a;
      const sign=i===0 ? 1 : -1;
      const lift = a => y+(ground-y)*a+s*(wave ? .38*(i-1)*a-.39*sin(a*PI)
        : variant===1 ? sign*.51*sin(a*tau) : sign*.54*sin(a*PI));
      c.globalAlpha = sin(PI*u);
      flight(c,at,lift,v,u,s*.27,i===0 ? hero.color : hero.deep,segments);
      c.save();
      c.translate(at(u),lift(u));
      c.rotate(wave ? -.72+u*.93 : sign*(.65-u*1.45));
      if (wave) c.scale(.67,.58);
      // Seat the bright center of the crescent on the ribbon's tip.
      c.translate(-s*(.38+u*.38)*.78,0);
      crescent(c,s*(.44+u*.49),hero.deep);
      crescent(c,s*(.4+u*.44),hero.color);
      crescent(c,s*(.38+u*.38),white);
      c.restore();
    }
  } else if (hero.id==='arcanist') {
    // Meteor shower, an expanding spiral, then a pair of braided orbits.
    const count = 5+phase;
    for (let i=0;i<count;i++) {
      const a = i*tau/count+t*1.7;
      const u = clamp((t-i*.041)*1.54);
      if (u===0 || u===1) continue;
      const at = v => x+(target-x)*v+s*(variant===1 ? .49*sin(a+v*tau)*sin(PI*v)
        : variant===2 ? .21*cos(a)*sin(PI*v) : sin(a)*min(v*5,1)*.56);
      const lift = v => y+(ground-y)*v+(variant===1 ? s*.79*cos(a+v*tau)*sin(PI*v)
        : variant===2 ? s*(i%2 ? 1 : -1)*.53*sin(v*tau)
          : -4*v*(1-v)*(y-h*.125+s*.25*sin(a)));
      const tail = max(0,u-.15);
      c.globalAlpha = sin(u*PI);
      flight(c,at,lift,tail,u,s*.15,i%2?hero.deep:hero.color,5);
      c.save();
      c.translate(at(u),lift(u));
      c.rotate(a+t*4);
      crystal(c,s*.16,hero.color);
      c.restore();
    }
  } else {
    // Open fan, plunging rain, then a horizontal spread closing on one point.
    const half = 2+phase;
    for (let i=-half;i<=half;i++) {
      const u = clamp((t-Math.abs(i)*.043)*1.56);
      if (u===0 || u===1) continue;
      const depth = i/half;
      const at = v => x+(target-x)*v;
      const lift = v => y+(ground-y)*v+s*(variant===1 ? depth*.37*v-(.86+.34*depth)*sin(PI*v)
        : variant===2 ? depth*.82*sin(v*PI) : depth*.48*v+(depth*.85-.21)*sin(v*PI));
      const tail = max(0,u-.12);
      c.globalAlpha = sin(u*PI)**.5;
      const heading=flight(c,at,lift,tail,u,s*.105,hero.color,4);
      c.save();
      c.translate(at(u),lift(u));
      c.rotate(heading);
      arrow(c,s*.145,i%2 ? hero.color : hero.deep);
      c.restore();
    }
  }
  // Imprint the actual encounter emblem on the ward at the point of contact.
  const hit = clamp((t-.5)*2);
  if (hit>0) {
    c.globalAlpha = sin(hit*PI);
    c.translate(target,ground);
    const d = s*(.54+.41*hit);
    c.strokeStyle = hero.color;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0,0,d*.75,0,tau);
    c.stroke();
    c.scale(d/100,d/100);
    c.strokeStyle = c.fillStyle = hero.color;
    c.lineJoin = 'round';
    magic.draw(c,hit,false,phase,hero);
  }
  c.restore();
}

// Close-range strokes live on the hero layer. Unit coordinates use the
// standing actor height, independent of viewport and display density.
function glint(c,x,y,r,color) {
  c.save();
  c.translate(x,y);
  c.scale(r,r);
  shape(c,color,-1,0,-.17,-.15,0,-1.35,.17,-.15,1,0,.17,.15,0,1.35,-.17,.15);
  shape(c,white,-.53,0,0,-.48,.53,0,0,.48);
  c.restore();
}

const idleTips = {
  vanguard: [[.29,-.14],[.29,-.175],[.31,-.18],[.285,-.14]],
  arcanist: [[.202,-.8],[.194,-.798],[.184,-.8],[.185,-.798]],
  ranger: [[.222,-.49],[.221,-.49],[.222,-.48],[.223,-.48]],
};

function ready(c,hero,body,now) {
  const [x,y] = idleTips[hero.id][body.frame];
  const t = now/460, p = .5+.5*cos(t*1.75);
  c.translate(x,y-body.lift);
  if (hero.id==='vanguard') {
    // A bright edge runs down the unsheathed steel.
    const travel = (now%3150)/3150;
    if (travel>.6) return;
    const u=travel/.6;
    c.globalAlpha=sin(u*PI);
    glint(c,-.34*(1-u),(-.37-y)*(1-u),.045+.014*p,hero.color);
  } else {
    const mage = hero.id==='arcanist';
    c.globalAlpha=.43+p*.46;
    glint(c,0,0,.031+.031*p,hero.color);
    for(let i=0;i<3;i++) {
      const a=t+i*tau/3;
      if (mage) glint(c,.09*cos(a),.04*sin(a),.009+.008*(1+sin(a)),hero.color);
      else {
        const lift=(now/2000+i/3)%1;
        c.globalAlpha=.72*sin(PI*lift);
        glint(c,.1*sin(a)-.02,.19-.41*lift,.024,hero.color);
      }
    }
  }
}

// A trailing edge sweeps through a short arc. Each stroke tapers to
// zero at the tail, preserving the silhouette when gestures overlap.
function ribbon(c,x,y,r,start,end,width,color) {
  c.fillStyle=color;
  c.beginPath();
  c.arc(x,y,r,start,end);
  c.lineTo(x+(r-width)*cos(end),y+(r-width)*sin(end));
  for(let i=1;i<=10;i++){
    const d=r-width*(1-i/10), a=end+(start-end)*i/10;
    c.lineTo(x+d*cos(a),y+d*sin(a));
  }
  c.closePath();
  c.fill();
}

function edge(c,hero,t,reverse,weight,variant) {
  if (variant===2) {
    // A thrust narrows to a point just above the platform.
    const reach=.68*(1-(1-t)**3);
    c.translate(.15,-.56);
    c.rotate(.79);
    for (let i=0;i<3;i++) {
      const width=(.078-i*.029)*weight;
      shape(c,i===0 ? hero.deep : i===1 ? hero.color : white,-.05,0,reach*.61,-width,reach+.12-i*.023,0,reach*.61,width);
    }
    glint(c,reach,0,.094*weight,hero.color);
    return;
  }
  c.translate(.2,-.528);
  if (variant===1 || reverse) c.scale(1,-.77);
  const pivot=-1.43+2.46*(1-(1-t)**(variant===1 ? 3.6 : 2));
  const tail=max(-1.675,pivot-.4-1.83*sin(PI*t));
  const r=.58+.067*weight;
  ribbon(c,0,0,r,tail,pivot,.122*weight,hero.deep);
  ribbon(c,0,0,r-.012,tail,pivot,.074*weight,hero.color);
  ribbon(c,0,0,r-.023,tail,pivot,.046*weight,white);
  if(pivot-tail>.33) ribbon(c,0,0,r+.018,tail-.09,pivot-.42,.015,hero.color);
  glint(c,r*cos(pivot),r*sin(pivot),.063,hero.color);
}

function vortex(c,hero,t,reverse,weight,variant) {
  const r=(.085+.125*t)*weight;
  if (variant===1) {
    // The crystal lifts out of its socket and opens a five-point star.
    c.translate(.28+.19*t,-.56-.54*(1-(1-t)**3));
    c.rotate(t*1.45);
    c.strokeStyle=hero.color;
    c.lineWidth=.018;
    c.beginPath();
    for(let i=0;i<5;i++) {
      const angle=i*tau*2/5;
      c.lineTo(r*cos(angle),r*sin(angle));
    }
    c.closePath();
    c.stroke();
    crystal(c,r*.64,hero.color);
    return;
  }
  if (variant===2) {
    // An eclipse ring leaves the staff with a pair of orbiting satellites.
    c.translate(.32+.42*t,-.57);
    c.scale(.6,1);
    c.rotate(t*3.8);
    crystal(c,r*.34,hero.color);
    for(let i=0;i<2;i++) {
      c.rotate(PI);
      ribbon(c,0,0,r,-2.78,0,r*.41,hero.deep);
      ribbon(c,0,0,r,-2.09,0,r*.19,hero.color);
      glint(c,r,0,.053*weight,hero.color);
    }
    return;
  }
  c.translate(.32+.41*t,-.726-.08*sin(t*PI));
  c.rotate((reverse ? -1 : 1)*t*3.5);
  for (let i=0;i<3;i++) {
    c.rotate(tau/3);
    ribbon(c,0,0,r,-1.92,0,r*.25,hero.deep);
    ribbon(c,0,0,r,-1.33,0,r*.119,white);
    glint(c,r,0,.048*weight,hero.color);
  }
  glint(c,0,0,.125*weight*(1-t),hero.color);
}

function volley(c,hero,t,reverse,weight,variant) {
  if (variant) {
    const rising=variant===1;
    c.translate(.26,rising ? -.55 : -.72);
    c.rotate(rising ? -.29 : .23);
    c.translate(.13+.45*t,0);
    // A green wind vane unrolls on the rising shot. The retreat releases
    // two fletched points that peel apart just past the bow.
    if (rising) {
      const spread=.17*weight*sin(t*PI);
      for(const side of [-1,1]) {
        shape(c,hero.deep,-.32,side*spread,-.14,0,.035,0,-.15,side*spread*.31);
        shape(c,hero.color,-.29,side*spread*.92,-.11,0,.035,0);
      }
      arrow(c,.105*weight,hero.color);
    } else {
      for (const side of [-1,1]) {
        c.save();
        c.translate(0,side*.14*t);
        c.rotate(side*.23);
        arrow(c,.084*weight,hero.color);
        c.restore();
      }
    }
    return;
  }
  c.translate(.35+t*.415,-.732);
  const r=(.092+.149*t)*weight;
  // Wind coils from the string, then tightens behind each arrow.
  c.rotate(reverse ? .13 : -.11);
  c.scale(.45,1);
  for(let i=0;i<2;i++) {
    const a=PI*i+t*3;
    ribbon(c,0,0,r,a,a+2.5,r*.31,hero.deep);
    ribbon(c,0,0,r,a,a+2.5,r*.162,hero.color);
    glint(c,r*cos(a+2.5),r*sin(a+2.5),.049,white);
  }
  c.scale(1/.45,1);
  shape(c,hero.color,-.38,0,.055,-.016,.157,0,.055,.016);
  shape(c,white,-.17,0,.05,-.01,.12,0,.05,.01);
}

function block(c,t) {
  c.translate(.01,-.59);
  const r=.41+t*.077;
  for(const side of [-1,1]) {
    c.save();
    c.scale(1,side);
    c.rotate(t*.57);
    ribbon(c,0,0,r,0,1.14,.074,'#ea4260');
    ribbon(c,0,0,r,.04,1.05,.036,'#ffcea6');
    glint(c,r,0,.065,'#ff7854');
    c.restore();
  }
}

// Five flecks share a draw call. Follow the boot on the platform, with
// a weight-specific bounce for hot steel, crystal dust or loose leaves.
function footfall(c,id,t,color,variant) {
  const push=1-(1-t)**3;
  const rise=sin(PI*t);
  c.fillStyle=color;
  c.globalAlpha=.86*(1-t);
  c.beginPath();
  for(let i=0;i<5;i++) {
    const lane=(i+variant)%3;
    const x=-(.11+push*(.12+i*.071));
    const y=-.014-(.04+.086*lane)*rise;
    const r=.023*(1-.66*t);
    if (id==='ranger') {
      const tilt=(lane-1)*rise;
      c.moveTo(x-r,y-r*tilt);
      c.quadraticCurveTo(x-r*.5,y-r,x+r,y+r*tilt);
      c.quadraticCurveTo(x+r*.5,y+r,x-r,y-r*tilt);
    } else if (id==='arcanist') {
      c.moveTo(x,y-r*1.4);
      c.lineTo(x+r*.61,y);
      c.lineTo(x,y+r*1.4);
      c.lineTo(x-r*.61,y);
    } else {
      c.moveTo(x-r,y);
      c.lineTo(x+r*2.7,y+r*(1-2*t)*(1+lane));
      c.lineTo(x,y+r*.61);
    }
    c.closePath();
  }
  c.fill();
}

export function weaponEffects(c,hero,rig,state,contacts,now,full=true) {
  c.save();
  c.translate(rig.x,rig.y);
  c.scale(rig.height,rig.height);
  if (state.pose==='idle') {
    c.save();
    ready(c,hero,state.body,now);
    c.restore();
  }
  for (const contact of contacts) {
    const age=max(0,now-contact.start);
    if (contact.start===-Infinity || age>=contact.duration) continue;
    const {energy,flow,special,miss,reverse,variant,hot} = contact;
    const weight=.85+.13*energy+.1*flow+(special ? .16 : 0)+(hot ? .12 : 0);
    const progress=age/contact.duration;
    const t=contact.recall ? 1-progress : progress;
    c.save();
    if (contact.technique) {
      c.translate(.24,-.56);
      c.rotate(contact.technique.angle);
      c.translate(-.24,.56);
    }
    c.globalAlpha=clamp((1-progress)*1.5)*(.74+flow*.16);
    if (miss) block(c,t);
    else if (hero.id==='vanguard') edge(c,hero,t,reverse,weight,variant);
    else if (hero.id==='arcanist') vortex(c,hero,t,reverse,weight,variant);
    else volley(c,hero,t,reverse,weight,variant);
    c.restore();

    if (full && !contact.recall) footfall(c,hero.id,t,miss ? '#ff856f' : hero.color,variant);
  }
  c.restore();
}

// The entrance shares the leap's actual pivot. The first key interrupts
// the gesture and its wake together, with nothing left on a timer.
export function arrivalEffects(c,hero,rig,{arrival,body,t}) {
  const {color,deep,id}=hero;
  const x=body.dx, y=-.5-body.lift;
  const land=clamp((t-.69)/.31);
  c.save();
  c.translate(rig.x,rig.y);
  c.scale(rig.height,rig.height);
  c.globalAlpha=clamp(t*7)*(1-land)*.92;
  if (id==='vanguard') {
    const end=PI*(1.08+arrival*.95);
    for (let j=0;j<3;j++) {
      const r=.47+j*.08;
      ribbon(c,x,y,r,end-2.51,end,.072-j*.015,j===1 ? white : j===2 ? color : deep);
      glint(c,x+r*cos(end),y+r*sin(end),.047,color);
    }
  } else if(id==='arcanist') {
    for(let j=0;j<7;j++) {
      const a=arrival*PI+j*tau/7;
      c.save();
      c.translate(x+.51*cos(a),y+.51*sin(a));
      c.rotate(a+PI*.5);
      crystal(c,.072,j%2 ? color : white);
      c.restore();
    }
    ribbon(c,x,y,.5,arrival*PI-5,arrival*PI,.027,color);
  } else {
    for(let j=-1;j<=1;j++) {
      const tx=x+.27+.23*arrival-.15*Math.abs(j);
      const ty=y+j*(.31+.27*arrival);
      streak(c,x-.85,ty+.14,tx,ty,.042,color);
      c.save();
      c.translate(tx,ty);
      projectile(c,id,color,t,.048,-.116);
      c.restore();
    }
  }
  if (land>0) {
    c.globalAlpha=1-land;
    const r=.22+.47*Math.sqrt(land);
    c.scale(1,.21);
    ribbon(c,0,0,r,-PI,PI,.072,color);
    ribbon(c,0,0,r*.86,0,tau,.042,white);
    c.scale(1,1/.21);
    for(let i=0;i<14;i++) {
      const angle=i*2.4;
      glint(c,r*cos(angle),-.41*land*(1+.4*sin(angle)),.025,i%2 ? color : white);
    }
  }
  c.restore();
}
