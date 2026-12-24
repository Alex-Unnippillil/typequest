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
