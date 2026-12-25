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

export function signature(c,e,t,w,h) {
  const {hero,magic,x,y,endX:target,endY:ground,phase} = e;
  const s = min(h*.31,w*.113);
  const fade = clamp((1-t)*4);
  c.save();
  c.lineCap = 'round';
  c.globalAlpha = fade;
  if (hero.id==='vanguard') {
    for (let i=0;i<2;i++) {
      const u = clamp((t-.13*i)*1.52);
      const v = max(0,u-.52);
      const at = a => x+(target-x)*a;
      const lift = a => y+(ground-y)*a+(i===0?1:-1)*s*.54*sin(a*PI);
      c.globalAlpha = sin(PI*u);
      const color = i===0 ? hero.color : magic.accent;
      streak(c,at(v),lift(v),at(u),lift(u),s*.27,color);
      c.save();
      c.translate(at(u),lift(u));
      c.rotate((i===0?1:-1)*(.65-u*1.45));
      crescent(c,s*(.44+u*.49),hero.deep);
      crescent(c,s*(.4+u*.44),color);
      crescent(c,s*(.38+u*.38),white);
      c.restore();
    }
  } else if (hero.id==='arcanist') {
    const count = 5+phase;
    for (let i=0;i<count;i++) {
      const a = i*tau/count+t*1.7;
      const u = clamp((t-i*.041)*1.54);
      const at = v => x+(target-x)*v+sin(a)*s*min(v*5,1)*.56;
      const lift = v => y+(ground-y)*v-4*v*(1-v)*(y-h*.125+s*.25*sin(a));
      const tail = max(0,u-.15);
      c.globalAlpha = sin(u*PI);
      streak(c,at(tail),lift(tail),at(u),lift(u),s*.19,i%2?hero.deep:magic.color);
      c.save();
      c.translate(at(u),lift(u));
      c.rotate(a+t*4);
      crystal(c,s*.16,i%2?hero.color:magic.accent);
      c.restore();
    }
  } else {
    const half = 2+phase;
    for (let i=-half;i<=half;i++) {
      const u = clamp((t-Math.abs(i)*.043)*1.56);
      const depth = i/half;
      const at = v => x+(target-x)*v;
      const lift = v => y+(ground-y+depth*s*.48)*v+s*(depth*.85-.21)*sin(v*PI);
      const tail = max(0,u-.12);
      c.globalAlpha = sin(u*PI)**.5;
      streak(c,at(tail),lift(tail),at(u),lift(u),s*.14,hero.color);
      c.save();
      c.translate(at(u),lift(u));
      c.rotate(Math.atan2(lift(u)-lift(tail),at(u)-at(tail)));
      arrow(c,s*.145,i%2 ? hero.color : magic.accent);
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
    c.strokeStyle = c.fillStyle = magic.color;
    c.lineJoin = 'round';
    magic.draw(c,hit,false,phase);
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

function edge(c,hero,t,reverse,weight) {
  c.translate(.2,-.528);
  if (reverse) c.scale(1,-.77);
  const pivot=-1.43+2.46*(1-(1-t)**2);
  const tail=max(-1.675,pivot-.4-1.83*sin(PI*t));
  const r=.58+.067*weight;
  ribbon(c,0,0,r,tail,pivot,.122*weight,hero.deep);
  ribbon(c,0,0,r-.012,tail,pivot,.074*weight,hero.color);
  ribbon(c,0,0,r-.023,tail,pivot,.046*weight,white);
  ribbon(c,0,0,r+.018,tail-.09,pivot-.42,.015,hero.color);
  glint(c,r*cos(pivot),r*sin(pivot),.063,hero.color);
}

function vortex(c,hero,t,reverse,weight) {
  const r=(.085+.125*t)*weight;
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

function volley(c,hero,t,reverse,weight) {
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

export function weaponEffects(c,hero,rig,state,contacts,now) {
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
    const {energy,flow,special,miss,reverse} = contact;
    const weight=.85+.13*energy+.1*flow+(special ? .16 : 0);
    const t=age/contact.duration;
    c.save();
    c.globalAlpha=clamp((1-t)*1.5)*(.74+flow*.16);
    if (miss) block(c,t);
    else if (hero.id==='vanguard') edge(c,hero,t,reverse,weight);
    else if (hero.id==='arcanist') vortex(c,hero,t,reverse,weight);
    else volley(c,hero,t,reverse,weight);
    c.restore();

    // Dust fans back along the platform at impact. No glow filter or
    // per-particle timers are needed for the contact and rebound.
    const push=1-(1-t)**3;
    c.globalAlpha=.9*(1-t);
    c.fillStyle=miss ? '#ff856f' : hero.color;
    for(let i=0;i<5;i++){
      const x=-(.11+push*(.12+i*.06)), y=-.014-(.04+.094*(i%3))*sin(PI*t);
      c.fillRect(x,y,.048*(1-t),.011);
    }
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
