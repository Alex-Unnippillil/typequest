import {heroPlacement} from './heroes.js';
import {sunblade,orrery,bow,arrow,star,ring,bloom,ribbon} from './finisher-art.js';

// One compact, actor-sized version of each victory technique. Draw directly
// in the arena with no overlay, delayed callbacks or saved input state.
const {PI,sin,cos,min,max}=Math;
const ivory='#fffbe9', gold='#ffcc6d', ruby='#ff3c32', jade='#36e898', lilac='#d5a8ff';
const phase=(t,a,b)=>min(1,max(0,(t-a)/(b-a)));
const ease=t=>t*t*(3-2*t);
const fade=t=>1-ease(t);
const tau=2*PI;

function requiem(c,t,u,d,full) {
  const draw=ease(phase(t,0,.32));
  const f=u*u*(1.85-.85*u);
  const size=.58+.4*draw;
  const x=(d-1.4*size)*f, y=-.46*sin(PI*f);
  c.save();
  c.translate(x,y);
  c.rotate(-.71*(1-draw)+.16*sin(PI*f));
  c.scale(size,size);
  if (full) bloom(c,-.46,0,1.71,1.24,ruby);
  for (let side=-1;side<=1;side+=2) {
    const flare=side*(.87+.17*cos(21*t));
    const tail=1+min(4.4,x/size);
    ribbon(c,.03,0,-tail,flare,-flare*.63,.31,ruby);
    ribbon(c,.03,0,-tail,flare,-flare*.63,.102,gold);
    if (full) ribbon(c,-.47,0,-tail*.81,flare*1.37,flare*.32,.059,ivory);
  }
  sunblade(c,t,full);
  c.restore();
}

function collapse(c,t,u,d,full) {
  const draw=ease(phase(t,0,.23));
  const f=u**1.5;
  const r=.22+draw*.61-.32*ease(phase(t,.26,.43));
  const x=d*f,y=-.64*sin(PI*f);
  c.save();
  c.translate(x,y);
  if (full) bloom(c,0,0,r*1.75,r*1.75,'#803bfe');
  for (let i=0;i<3;i++) {
    const a=i*tau/3+t*9;
    const spiral=(1-f)*draw;
    const dx=cos(a)*spiral, dy=sin(a)*spiral;
    const span=min(x,4);
    ribbon(c,dx,dy,-span,-dy,sin(a)*1.24,.12,lilac);
    star(c,dx,dy,.16,ivory);
  }
  c.scale(r,r);
  orrery(c,t,full);
  c.restore();
  // The destination contracts just as the travelling core reaches it.
  if (u>.25) {
    c.save();
    c.translate(d,0);
    c.globalAlpha*=ease(phase(u,.25,.48));
    c.rotate(2.7*u);
    for (let i=0;i<6;i++) {
      c.rotate(PI/3);
      const r=1.42-1.19*ease(phase(u,.47,1));
      ring(c,r,lilac,.028,0,.94);
      star(c,r,0,.18,i%2 ? gold : ivory);
    }
    c.restore();
  }
}

function tempest(c,t,u,d,full) {
  const draw=ease(phase(t,.01,.32)), pull=draw*(1-ease(phase(u,0,.18)));
  const f=u*(1.53-.53*u);
  const x=1.82-.98*draw+(d-.84)*f;
  if (u<.65) {
    c.save();
    c.globalAlpha*=fade(phase(u,.08,.65));
    if (full) bloom(c,0,0,.89,1.23,jade);
    bow(c,pull);
    c.restore();
  }
  // A pair of outriders corkscrew round the leading arrow, always
  // converging exactly at the centre of the ward regardless of aspect.
  if (u>0) {
    c.save();
    c.translate(x,0);
    for (let sign=-1;sign<=1;sign+=2) {
      const twist=sign*(.5+.26*sin(12*u));
      const length=min(d*f+.83,6.31);
      ribbon(c,0,0,-length,twist,twist,.21,'#004f37');
      ribbon(c,0,0,-length,twist,twist,.16,jade);
      ribbon(c,0,0,-length,twist,twist,.061,ivory);
      if (full) {
        for (let i=0;i<4;i++) {
          const a=(i*.25+u)%1;
          star(c,-a*length,twist*sin(PI*a),.11*(1-a),ivory);
        }
      }
    }
    c.restore();
  }
  for (let i=-1;i<=1;i++) {
    const offset=i*(.36+.61*sin(PI*f))*cos(tau*f)*(1-f**4)*draw;
    c.save();
    c.translate(x,offset);
    c.rotate(-i*.24*sin(tau*f));
    if (i) c.scale(.72,.72);
    if (f>0) {
      const length=.53+min(5.4,d*f);
      ribbon(c,0,0,-length,-offset,-offset-.14,.15,jade);
      ribbon(c,0,0,-length*.98,-offset,-offset-.14,.046,ivory);
    }
    arrow(c);
    c.restore();
  }
}

function contact(c,id,p,full) {
  const sun=id==='vanguard', moon=id==='arcanist';
  const color=sun ? ruby : moon ? lilac : jade;
  const burst=1-(1-p)**3;
  if (full) bloom(c,0,0,1.54,.94,color);
  if (sun) {
    // Flaming pinions fan open along a single descending cut.
    c.rotate(.51);
    for (let side=-1;side<=1;side+=2) {
      const span=side*(.5+1.7*burst);
      for (let j=0;j<4;j++) {
        const end=j*.32*side*burst;
        ribbon(c,0,0,span*(1-j*.13),end,-end,.35,ruby);
        ribbon(c,0,0,span*(1-j*.13),end,-end,.14,j%2 ? gold : ivory);
      }
    }
  } else if (moon) {
    c.rotate(-.34);
    c.scale(1,.48);
    ring(c,.28+1.36*burst,lilac,.097*(1-p));
    ring(c,.31+1.36*burst,ivory,.034);
    c.scale(1,1/.48);
    c.beginPath();
    c.arc(0,0,.62*fade(p),0,tau);
    c.fillStyle='#1a0a32';
    c.fill();
    ring(c,.62*fade(p),gold,.028);
    for (let i=0;i<8;i++) {
      c.rotate(PI/4);
      const x=(.43+1.32*burst);
      star(c,x*cos(2*p),x*sin(2*p),.18,lilac);
    }
  } else {
    c.rotate(p*3.1);
    const r=.38+burst;
    ring(c,r*.77,'#025737',.078);
    ring(c,r*.77,gold,.024);
    for (let i=0;i<5;i++) {
      c.rotate(tau/5);
      // The broad arrowheads break into a pinwheel of bevelled leaves.
      c.beginPath();
      c.moveTo(.11,0);
      c.quadraticCurveTo(.39*r,-.87*r,1.32*r,-.46*r);
      c.quadraticCurveTo(.57*r,-.43*r,.11,0);
      c.fillStyle='#03724b';
      c.fill();
      c.strokeStyle=jade;
      c.lineWidth=.042;
      c.stroke();
      c.beginPath();
      c.moveTo(.11,0);
      c.quadraticCurveTo(.39*r,-.87*r,1.32*r,-.46*r);
      c.quadraticCurveTo(.52*r,-.65*r,.11,0);
      c.fillStyle=ivory;
      c.fill();
      star(c,1.32*r,-.46*r,.11,gold);
    }
  }
  star(c,0,0,.95*(1-p)**3,ivory);
}

export function drawComboSpell(c,hero,t,w,h,full=true) {
  if (!(t>0 && t<1 && w>0 && h>0)) return;
  const {originX:x,originY:y}=heroPlacement(w,h,hero.id);
  const dx=.8*w-x, dy=(w<=700 ? .488 : .44)*h-y;
  const radius=min(.067*w,.12*h), reach=Math.hypot(dx,dy)/radius;
  c.save();
  c.globalCompositeOperation='source-over';
  c.globalAlpha=ease(phase(t,0,.084))*fade(phase(t,.79,1));
  c.lineJoin='round';
  c.translate(x,y);
  c.rotate(Math.atan2(dy,dx));
  c.scale(radius,radius);
  if (t<.66) {
    const u=phase(t,.32,.66);
    if (hero.id==='vanguard') requiem(c,t,u,reach,full);
    else if (hero.id==='arcanist') collapse(c,t,u,reach,full);
    else tempest(c,t,u,reach,full);
  } else {
    c.translate(reach,0);
    contact(c,hero.id,phase(t,.66,1),full);
  }
  c.restore();
}
