// One normalized clock for both sides of the duel. Draw from the victor's
// point of view. The caller reflects the canvas for a right-hand victory.
export const finisherNames = {
  vanguard:'Phoenix Requiem',
  arcanist:'Astral Collapse',
  ranger:'Jade Tempest',
};

const {sin,cos,min,max,PI}=Math;
const tau=PI*2, hit=.62;
const ivory='#fffdeb', gold='#ffdc80', ink='#241324';
const ruby='#ff263d', flame='#ff8e3e', violet='#b574ff', lilac='#edc8ff', jade='#37f184', mint='#bcffb7';
const phase=(v,a,b)=>min(1,max(0,(v-a)/(b-a)));
const smooth=v=>v*v*(3-2*v);
const rise=(t,a,b)=>smooth(phase(t,a,b));
const fade=(t,a,b)=>1-rise(t,a,b);

function facet(c,color,...p) {
  c.fillStyle=color;
  c.beginPath();
  c.moveTo(p[0],p[1]);
  for (let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
  c.closePath();
  c.fill();
}

function star(c,x,y,r,color) {
  facet(c,color,x,y-r,x+r*.14,y-r*.15,x+r*.83,y,x+r*.14,y+r*.15,
    x,y+r,x-r*.14,y+r*.15,x-r*.83,y,x-r*.14,y-r*.15);
}

function ring(c,r,color,width,from=0,to=tau) {
  c.beginPath();
  c.arc(0,0,r,from,to);
  c.strokeStyle=color;
  c.lineWidth=width;
  c.stroke();
}

// Narrow coloured halos preserve the dark contours without shadow blurs.
function bloom(c,x,y,rx,ry,color) {
  c.save();
  c.translate(x,y);
  c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color+'f0');
  g.addColorStop(.48,color+'73');
  g.addColorStop(1,color+'00');
  c.fillStyle=g;
  c.fillRect(-1,-1,2,2);
  c.restore();
}

function streak(c,len,width,color) {
  const g=c.createLinearGradient(-len,0,0,0);
  g.addColorStop(0,color+'00');
  g.addColorStop(.72,color+'a8');
  g.addColorStop(.93,color);
  g.addColorStop(1,ivory);
  c.fillStyle=g;
  c.beginPath();
  c.moveTo(-len,0);
  c.bezierCurveTo(-len*.58,0,-.23,-width*1.76,0,0);
  c.bezierCurveTo(-.23,width*1.76,-len*.58,0,-len,0);
  c.fill();
}

// A tapered, offset double curve. The bright edge leads the wake.
function ribbon(c,x,y,dx,dy,lift,breadth,color) {
  c.beginPath();
  c.moveTo(x,y);
  c.bezierCurveTo(x+dx*.34,y+dy*.34-lift,x+dx*.7,y+dy*.7+lift*.3,x+dx,y+dy);
  c.bezierCurveTo(x+dx*.7,y+dy*.7+lift*.3+breadth,x+dx*.34,y+dy*.34-lift+breadth,x,y);
  c.fillStyle=color;
  c.fill();
}

// The hilt becomes a pair of wings. Each primary has its own flame tip,
// gold leading edge and dark cleft. The sword points along local +X.
function sunblade(c,t,rich) {
  for (const sign of [-1,1]) {
    c.save();
    c.scale(1,sign);
    const opening=rise(t,.03,.31)*(1-.63*rise(t,.42,.59));
    c.rotate(-.37*opening+.1*sin(23*t));
    for (let i=0; i<5; i++) {
      const x=-1.46+.20*i, y=.06+i*.18+.067*sin(31*t-i*.48);
      c.beginPath();
      c.moveTo(-.12,.02);
      c.bezierCurveTo(-.44,.04,x*.8,y-.31,x,y);
      c.quadraticCurveTo(x*.76,y*.64+.32,-.12,.08);
      c.fillStyle=i%2?'#c60b27':ruby;
      c.fill();
      c.strokeStyle='#720e28';
      c.lineWidth=.019;
      c.stroke();
      ribbon(c,x,y,-.11-x,.06-y,.14,.119,i%2?flame:gold);
      if (rich) {
        ribbon(c,x,y,-.11-x,.06-y,.14,.048,ivory);
        star(c,x-.01,y,.069*(1+sin(i*5+23*t)),gold);
      }
    }
    c.restore();
  }
  facet(c,ink,-.97,-.045,-.21,-.063,-.17,-.32,.02,-.19,.13,-.15,1.4,0,
    .13,.15,.02,.19,-.17,.32,-.21,.063,-.97,.045);
  facet(c,gold,-1,0,-.83,-.06,-.27,-.038,-.27,.038,-.83,.06);
  facet(c,ruby,-.87,0,-.53,-.05,-.33,0,-.53,.05);
  facet(c,ivory,-.06,-.12,.15,-.127,1.38,0,.15,.127,-.06,.12);
  facet(c,'#fe6447',-.03,0,.18,.09,1.22,0);
  facet(c,'#ffc281',-.03,0,.18,-.09,1.22,0);
  facet(c,'#9c1727',-.12,0,.22,-.033,.95,0,.22,.033);
  for (const s of [-1,1]) {
    facet(c,gold,-.37,0,-.22,s*.16,-.06,s*.42,-.04,s*.24,.19,s*.15,.015,s*.055);
    facet(c,flame,-.31,0,-.14,s*.17,-.04,s*.15,-.01,s*.05);
    facet(c,ivory,-.22,s*.16,-.06,s*.42,-.07,s*.22);
  }
  facet(c,ink,-.3,0,-.13,-.14,.09,0,-.13,.14);
  facet(c,ruby,-.24,0,-.13,-.11,.04,0,-.13,.11);
  star(c,-.13,0,.104,ivory);
  star(c,.29+.83*rise(t,.19,.46),-.05,.16,ivory);
}

function requiem(c,t,w,h,r,rich) {
  const draw=rise(t,0,.28), dash=phase(t,.38,hit), slash=phase(t,hit,.77);
  const swing=rise(t,.28,.59);
  const angle=-.38+.61*swing;
  const x=w*(.32+.12*draw)+(.38*w-1.38*r*cos(.23))*dash**2;
  const y=h*.46-r*(.19*sin(PI*dash)+.18*draw+.084*swing);
  if (t<.77) {
    c.save();
    c.globalAlpha*=fade(t,.645,.77);
    c.translate(x+slash*r,y+slash*r*.43);
    c.scale(r*(.55+.45*draw),r*(.51+.33*draw));
    if (rich) bloom(c,0,0,2.45,1.15,ruby);
    c.rotate(angle);
    if (dash) {
      streak(c,1.7+dash*2.6,.34,ruby);
      for (const s of [-1,1]) {
        ribbon(c,-2.8,s*.34,3,-s*.34,s*.62,.086,ruby);
        ribbon(c,-2.8,s*.34,3,-s*.34,s*.62,.027,gold);
      }
    }
    sunblade(c,t,rich);
    c.restore();
  }
  // Two scything cuts arrive on successive beats.
  for (let i=0;i<2;i++) {
    const p=phase(t,.581+.078*i,.85+.09*i);
    if (!p || p===1) continue;
    c.save();
    c.globalAlpha*=rise(p,0,.14)*fade(p,.46,1);
    c.translate(.82*w,.46*h);
    c.scale(r,r);
    c.rotate(i?-.72:.39);
    const span=(i?2.1:3.55)*(.10+.90*rise(p,0,.37));
    const curve=(i?-1:1)*(.38+.96*p)*rise(p,0,.32);
    for (const [width,color] of [[.46,'#ff234599'],[.28,ruby],[.15,flame],[.073,ivory]]) {
      c.beginPath();
      c.moveTo(-span,curve);
      c.quadraticCurveTo(0,-curve-width,span,curve);
      c.quadraticCurveTo(0,-curve+width,-span,curve);
      c.fillStyle=color;
      c.fill();
    }
    c.restore();
  }
}

// An orrery with concentric gold orbits, engraved teeth, gems and a dark
// centre. The stars fall inward as the core compresses before the shot.
function orrery(c,t,rich) {
  c.fillStyle='#220c4bcd';
  c.beginPath();
  c.arc(0,0,.85,0,tau);
  c.fill();
  ring(c,.86,violet,.053);
  ring(c,.89,lilac,.015);
  ring(c,.71,gold,.014);
  ring(c,.63,violet,.024);
  const spin=t*2.6+rise(t,.25,.5)*2.35;
  c.save();
  c.rotate(spin);
  for (let i=0;i<8;i++) {
    c.rotate(PI/4);
    ring(c,.99,i%2?lilac:gold,.017,.06,.71);
    facet(c,i%2?lilac:gold,.67,0,.9,-.072,i%2?1.06:1.24,0,.9,.072);
    facet(c,ink,.75,0,.9,-.039,1.01,0,.9,.039);
    if (rich) {
      for (let j=0;j<4;j++) {
        c.rotate(PI/16);
        facet(c,lilac,.76,-.012,.835,0,.76,.012);
      }
      c.rotate(-PI/4);
    }
  }
  c.restore();
  for (let i=0;i<3;i++) {
    c.save();
    c.rotate(-spin*.62+i*tau/3);
    c.scale(1,.41);
    ring(c,.61,lilac,.026);
    c.restore();
  }
  bloom(c,0,0,.65,.65,violet);
  star(c,0,0,.52,gold);
  star(c,0,0,.37,ivory);
}

function collapse(c,t,w,h,r,rich) {
  const cast=rise(t,.02,.25), flight=phase(t,.364,hit)**1.64, release=rise(t,.3,.45);
  const x=w*(.34+.08*cast+.4*flight);
  const y=h*.46-r*(.21*cast*(1-flight)+.2*sin(flight*PI));
  if (t<.71) {
    c.save();
    c.translate(x,y);
    c.scale(r,r);
    c.globalAlpha*=fade(t,.62,.71);
    if (flight) {
      c.save();
      c.rotate(.18);
      streak(c,4,.42,violet);
      for (const s of [-1,1]) {
        ribbon(c,-2.62,-s*.27,2.62,s*.27,s*sin(t*27),.059,violet);
        ribbon(c,-1.91,-s*.24,1.91,s*.24,s*.89*cos(t*27),.027,lilac);
      }
      c.restore();
    }
    const radius=(.24+.43*cast)*(1-.45*release);
    c.scale(radius,radius);
    bloom(c,0,0,1.54,1.54,'#962bff');
    orrery(c,t,rich);
    c.restore();
  }
  // Satellite stars fan out before curving back into the singularity.
  if (t<.62) {
    const count=rich?7:4;
    for (let i=0;i<count;i++) {
      const a=t*5+i*tau/count;
      const arm=(.91*cast+.2*sin(PI*flight))*(1-flight**3);
      const dx=arm*cos(a), dy=arm*sin(a)*.72;
      const xx=x+dx*r, yy=y+dy*r;
      c.save();
      c.translate(xx,yy);
      c.scale(r,r);
      c.rotate(a+PI/2-.7*flight);
      ribbon(c,-.52,.18,.52,-.18,.1,.048,violet);
      star(c,0,0,.147,i%2?lilac:gold);
      star(c,0,0,.079,ivory);
      c.restore();
    }
  }
  if (t<.49 || t>=.91) return;
  const p=phase(t,.49,.91);
  c.save();
  c.translate(.82*w,.46*h);
  c.scale(r,r);
  c.globalAlpha*=rise(p,0,.19)*fade(p,.65,1);
  const opening=.58+.61*rise(p,.19,.47)+.19*p;
  c.scale(opening,opening);
  bloom(c,0,0,1.45,1.45,'#8037fa');
  c.rotate(-.29);
  for (const sign of [-1,1]) {
    c.save();
    c.scale(1,.36);
    ring(c,1.48,violet,.09,sign<0?PI:0,sign<0?tau:PI);
    ring(c,1.5,lilac,.033,sign<0?PI:0,sign<0?tau:PI);
    c.restore();
    if (sign<0) {
      c.beginPath();
      c.arc(0,0,.56,0,tau);
      c.fillStyle='#140a29';
      c.fill();
      ring(c,.56,lilac,.022);
      ring(c,.49,violet,.07);
      star(c,0,0,.32,ivory);
    }
  }
  for (let i=0;i<6;i++) {
    const a=tau*i/6+p*3, distance=.67+.28*(1-rise(p,0,.29));
    star(c,distance*cos(a),distance*sin(a),.085,i%2?lilac:gold);
  }
  c.restore();
}

// Laminated jade limbs with gold nocks. The arrow sits on the string
// until the instant of release, then its fletching follows its tangent.
function bow(c,pull) {
  for (const sign of [-1,1]) {
    c.save();
    c.scale(1,sign);
    const x=-.14-.2*pull;
    facet(c,ivory,-.98*pull,0,x-.012,.81,x+.012,.81,.024-.98*pull,0);
    c.beginPath();
    c.moveTo(0,0);
    c.bezierCurveTo(.38,.27,x-.18,.59,x+.14,1);
    c.bezierCurveTo(x-.31,.73,.16,.34,-.11,.02);
    c.closePath();
    c.fillStyle='#014937';
    c.fill();
    c.lineWidth=.024;
    c.strokeStyle=gold;
    c.stroke();
    ribbon(c,.027,.07,x-.041,.71,-.18,.05,jade);
    for (let i=0;i<3;i++) {
      const y=.25+i*.09, dx=.1+(x-.07)*i*.2;
      facet(c,i%2?gold:jade,dx,y,dx+.23,y+.1,dx+.31,y+.24,dx+.12,y+.19);
      facet(c,mint,dx,y,dx+.23,y+.1,dx+.31,y+.24);
    }
    star(c,x,.83,.12,ivory);
    c.restore();
  }
  facet(c,gold,-.12,0,0,-.21,.14,0,0,.21);
  facet(c,ink,-.08,0,0,-.14,.1,0,0,.14);
}

function arrow(c) {
  facet(c,ink,0,0,-.57,-.19,-.5,-.048,-1.45,-.045,-1.67,-.175,-1.97,-.16,-1.82,0,
    -1.97,.16,-1.67,.175,-1.45,.045,-.5,.048,-.57,.19);
  facet(c,gold,0,0,-.54,-.16,-.45,-.026,-1.8,-.023,-1.8,.023,-.45,.026,-.54,.16);
  facet(c,mint,-.04,0,-.48,-.11,-.41,0);
  facet(c,'#018450',-.04,0,-.48,.11,-.41,0);
  for (const sign of [-1,1]) {
    facet(c,jade,-1.46,0,-1.71,.15*sign,-1.92,.13*sign,-1.81,0);
    facet(c,mint,-1.46,0,-1.71,.15*sign,-1.92,.13*sign);
  }
  star(c,-.38,0,.088,ivory);
}

function tempest(c,t,w,h,r,rich) {
  const draw=rise(t,.04,.37), flight=phase(t,.37,hit)**1.44, loose=rise(t,.37,.44);
  const pull=draw*(1-loose);
  const x=.36*w,y=.413*h;
  const reach=.82*w-(x+.84*r);
  if (t<hit) {
    c.save();
    c.translate(x,y);
    c.scale(r,.83*r);
    c.globalAlpha*=fade(t,.43,hit);
    bloom(c,0,0,.77,1.09,'#00ab4a');
    if (rich) {
      for (let i=0;i<8;i++) {
        const a=i*tau/8+t*4;
        const d=(.41+.46*pull+.09*sin(t*20+i));
        star(c,(d*.8*cos(a))-.32*pull,d*sin(a),.049,i%2?gold:mint);
      }
    }
    bow(c,pull);
    c.restore();
  }
  if (t<.72) {
    for (const i of rich?[-2,2,-1,1,0]:[-1,1,0]) {
      const side=i!==0;
      const dx=side?reach*flight-.31*r*(1-flight):reach*flight;
      const dy=i*.33*r*(1-flight**3)*draw;
      const xx=x+dx+r*(1.82-.98*draw);
      const yy=y+.047*h*flight+dy;
      c.save();
      c.translate(xx,yy);
      c.rotate(Math.atan2(.047*h-i*r*flight**2,reach));
      const radius=r*(side ? .54 : 1);
      c.scale(radius,radius);
      c.globalAlpha*=fade(t,.62,.72)*(side?draw:1);
      if (flight) {
        streak(c,max(1,1.4+dx/radius*(side ? .63 : 1)),.18,jade);
        if (!side) for (const s of [-1,1]) {
          ribbon(c,-3.25,s*.13,3.08,-s*.13,s*.31,.077,jade);
          ribbon(c,-2.32,s*.26,2.2,-s*.26,s*.16,.033,mint);
        }
      }
      if (!side) bloom(c,-.37,0,.67,.39,jade);
      arrow(c);
      c.restore();
    }
  }
  if (t<.48 || t>=.99) return;
  const p=phase(t,.48,.99);
  c.save();
  c.translate(.82*w,.46*h);
  c.scale(r,r);
  c.globalAlpha*=rise(p,0,.15)*fade(p,.64,1);
  c.rotate(-1.4+3.2*p);
  const spread=(.9-.73*rise(p,.03,.28)+1.18*rise(p,.26,.65));
  if (p>.23) {
    ring(c,.41*spread,jade,.024);
    for (let i=0;i<3;i++) {
      c.rotate(tau/3);
      ring(c,spread*.9,mint,.014,.09,1.35);
    }
  }
  for (let i=0;i<6;i++) {
    c.rotate(PI/3);
    c.save();
    c.translate(.72*spread,0);
    c.rotate(p-1.2);
    c.beginPath();
    c.moveTo(0,0);
    c.quadraticCurveTo(.25,-.42,.77,-.29);
    c.quadraticCurveTo(.3,-.2,0,.03);
    c.fillStyle=i%2?jade:mint;
    c.fill();
    facet(c,'#0dac61',0,0,.34,-.21,.66,-.26,.31,-.13);
    star(c,.615,-.26,.071,ivory);
    c.restore();
  }
  c.restore();
}

// Deterministic particles make both spectators see the same burst.
// The three attacks shed hot cinders, starbursts or paired leaf facets.
function impact(c,id,t,w,h,r,rich) {
  const p=phase(t,hit,1);
  const push=1-(1-p)**3;
  const color=id==='vanguard'?ruby:id==='arcanist'?violet:jade;
  const edge=id==='vanguard'?gold:id==='arcanist'?lilac:mint;
  c.save();
  c.translate(.82*w,.46*h);
  c.scale(r,r);
  const count=rich?24:10;
  for (let i=0;i<count;i++) {
    const a=i*2.4, dist=push*(.92+(i*13%17)*.118);
    const x=cos(a)*dist, y=sin(a)*dist*.74+p*p*.43;
    const length=(1-p)*(.11+(i%5)*.05);
    c.save();
    c.translate(x,y);
    c.rotate(a);
    if (p<.36) facet(c,color+'b0',0,0,-.18,-.032,-.28-.6*(1-p*2.7),0,-.14,.027);
    c.rotate(p*(i%2?-3:3));
    if (id==='arcanist') star(c,0,0,length*.49,i%3?edge:ivory);
    else {
      facet(c,color,-length,0,0,-.045,length*.45,0,0,.045);
      facet(c,i%2?edge:ivory,-length,0,0,-.045,length*.45,0);
    }
    c.restore();
  }
  if (p<.74) {
    c.globalAlpha*=fade(p,.17,.74);
    ring(c,.07+1.24*push,edge,.014);
    ring(c,.07+1.31*push,color,.052*(1-p));
    const flash=fade(p,0,.45);
    bloom(c,0,0,1.71,.94,color);
    if (flash>0) {
      // Taper the blade's shock along the cut, send the bow's shock
      // forward in a fan, and let the orrery radiate an eight-point nova.
      const bowShot=id==='ranger', sword=id==='vanguard';
      c.rotate(sword ? .39 : bowShot ? .035 : p*.68);
      if (rich) {
        const rays=bowShot?7:sword?6:8;
        c.save();
        if (bowShot) c.rotate(-1.29);
        for (let i=0;i<rays;i++) {
          const span=flash*(1.27+.49*sin(11*i));
          facet(c,i%2?edge:ivory,0,0,.31,.051*flash,span,0,.31,-.051*flash);
          c.rotate(bowShot ? .43 : tau/rays);
        }
        c.restore();
      }
      c.scale(1+.48*flash,bowShot ? .66 : 1);
      star(c,0,0,flash,edge);
      star(c,0,0,.73*flash,ivory);
      facet(c,ivory,-2.47*flash,0,0,-.054,1.94*flash,0,0,.054);
    }
  }
  c.restore();
}

export function drawFinisher(c,heroId,t,w,h,rich=true) {
  if (!(t>0 && t<1 && w>0 && h>0)) return;
  const r=min(w*.105,h*.294);
  c.save();
  c.globalAlpha*=rise(t,0,.095)*fade(t,.8,1);
  if (heroId==='vanguard') requiem(c,t,w,h,r,rich);
  else if (heroId==='arcanist') collapse(c,t,w,h,r,rich);
  else tempest(c,t,w,h,r,rich);
  if (t>=hit) impact(c,heroId,t,w,h,r,rich);
  c.restore();
}

// The solo techniques reuse these weapon drawings on an independent
// battle clock. drawFinisher and its verdict timeline remain private to VS.
export {sunblade,orrery,bow,arrow,star,ring,bloom,ribbon};
