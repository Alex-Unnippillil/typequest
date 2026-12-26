import {arrow,bow,ring,ribbon} from './finisher-art.js';

// One clock for both heroes. All paths are sampled at the current instant,
// so losing a frame can't leave sparks behind or delay the hit.
const {PI,cos,sin,min,max} = Math;
const tau=2*PI, ivory='#fffbe1', ink='#190f23', gold='#ffc773';
const clamp=t=>min(1,max(0,t));

function star(c,x,y,size,color) {
  c.fillStyle=color;
  c.beginPath();
  c.moveTo(x,y-size);
  c.quadraticCurveTo(x+.09*size,y-.14*size,x+.72*size,y);
  c.quadraticCurveTo(x+.09*size,y+.14*size,x,y+size);
  c.quadraticCurveTo(x-.09*size,y+.14*size,x-.72*size,y);
  c.quadraticCurveTo(x-.09*size,y-.14*size,x,y-size);
  c.fill();
}

function trim(c,fill,edge=ivory,width=.021) {
  c.fillStyle=fill;
  c.fill();
  c.strokeStyle=edge;
  c.lineWidth=width;
  c.stroke();
}

// Draw from the moving head back along the flight curve. The tail closes
// to a point instead of fading the center of the spell over the scenery.
function streamer(c,x,y,length,bend,width,color) {
  c.beginPath();
  c.moveTo(x,y);
  c.quadraticCurveTo(x-length*.47,y+bend-width,x-length,y+.27*bend);
  c.quadraticCurveTo(x-length*.47,y+bend+width,x,y);
  c.fillStyle=color;
  c.fill();
}

// Local light only. The translucent ink edge separates a bright spell from
// a bright sky, without an expensive shadow or full-screen blending pass.
function light(c,x,r,color) {
  const g=c.createRadialGradient(x,0,0,x,0,r);
  g.addColorStop(0,ivory);
  g.addColorStop(.19,color+'d9');
  g.addColorStop(.47,color+'78');
  g.addColorStop(.76,ink+'5c');
  g.addColorStop(1,ink+'00');
  c.fillStyle=g;
  c.fillRect(x-r,-r,2*r,2*r);
}

// A dark sun and a pair of blades rising from a single hilt.
function eclipse(c,fire,arcane,u) {
  c.save();
  c.translate(-1.18,0);
  c.rotate(2.7*u);
  c.beginPath();
  c.arc(0,0,.585,0,tau);
  trim(c,ink,fire.deep,.12);
  c.strokeStyle=gold;
  c.lineWidth=.025;
  c.stroke();
  for (let i=0;i<8;i++) {
    c.rotate(PI/4);
    c.beginPath();
    c.moveTo(.6,-.114);
    c.quadraticCurveTo(.72,-.1,i%2 ? .79 : .93,-.36);
    c.quadraticCurveTo(.73,-.01,.6,.093);
    trim(c,i%2 ? arcane.deep : fire.deep,i%2 ? arcane.color : fire.color);
  }
  c.restore();
  for (let side=-1;side<=1;side+=2) {
    const gem=side<0 ? fire : arcane;
    c.beginPath();
    c.moveTo(-2,.56*side);
    c.quadraticCurveTo(-.82,.46*side,0,0);
    c.lineTo(-1.24,0);
    c.lineTo(-.89,.16*side);
    c.closePath();
    trim(c,gem.deep,gem.color,.045);
    streamer(c,0,0,1.52,.13*side,.062,ivory);
  }
  star(c,-1.19,0,.41,gold);
  star(c,-1.19,0,.25,ivory);
}


const phase=(x,a,b)=>clamp((x-a)/(b-a));
function ease(x,a=0,b=1) {
  const t=phase(x,a,b);
  return t*t*(3-2*t);
}

// Project a rotating engraved seal almost edge-on to the travelling blade.
function lens(c,hero,x,r,turn,full) {
  if (r<=0) return;
  c.save();
  c.translate(x,0);
  c.rotate(-.19+.09*sin(turn));
  c.scale(r*.45,r);
  c.rotate(turn);
  c.beginPath();
  c.arc(0,0,.91,0,tau);
  trim(c,ink+'99',hero.deep,.083);
  ring(c,.94,hero.color,.029);
  ring(c,.74,ivory,.024);
  c.beginPath();
  for (let j=0;j<=8;j++) {
    const a=j*3*PI/4;
    c.lineTo(.74*cos(a),.74*sin(a));
  }
  c.strokeStyle=hero.color;
  c.lineWidth=.026;
  c.stroke();
  for (let i=0;i<8;i++) {
    c.rotate(PI/4);
    star(c,.93,0,i%2 ? .085 : .144,i%2 ? gold : ivory);
    if (full) ring(c,1.05,gold,.027,.065,.72);
  }
  c.restore();
}

function crescent(c,color,edge) {
  c.beginPath();
  c.moveTo(-.73,-1.07);
  c.bezierCurveTo(.46,-.54,.46,.54,-.73,1.07);
  c.bezierCurveTo(-.04,.39,-.04,-.39,-.73,-1.07);
  trim(c,color,edge,.05);
  c.beginPath();
  c.moveTo(-.54,-.9);
  c.quadraticCurveTo(.53,0,-.54,.9);
  c.quadraticCurveTo(.37,0,-.54,-.9);
  c.fillStyle=ivory;
  c.fill();
}

// Vanguard → Arcanist. The red edge crosses the lens at 19% travel.
// Compress it in the lens plane before extending the celestial blade.
function forge(c,fire,mage,p,u,d,full) {
  const gate=ease(p,.35,.94)*(1-ease(u,.22,.52));
  lens(c,mage,d*.19,1.12*gate,p*3+u*7,full);
  const x=-d*.34*(1-ease(p))+u*d;
  const y=.42*sin(PI*p);
  const drawn=ease(u,.135,.285);
  const span=min(6,d*.34*p+u*d);
  c.save();
  c.translate(x,y);
  c.rotate(-.71*(1-p));
  const size=.24+.76*p-.45*sin(PI*drawn);
  c.scale(size,size);
  for (let j=-1;j<=1;j+=2) {
    const tint=j<0 || u<.19 ? fire : mage;
    const bend=j*(.65+.12*sin(11*u));
    streamer(c,0,0,span,bend,.35,ink+'b0');
    streamer(c,0,0,span,bend,.26,tint.deep);
    streamer(c,0,0,span,bend,.12,tint.color);
    streamer(c,0,0,span*.89,bend,.033,ivory);
  }
  if (full) light(c,-.56,1.23,drawn ? mage.color : fire.color);
  if (drawn<1) {
    c.save();
    c.globalAlpha*=1-drawn;
    crescent(c,fire.deep,gold);
    c.restore();
  }
  if (drawn>0) {
    c.globalAlpha*=drawn;
    eclipse(c,fire,mage,u);
  }
  star(c,0,0,.18,ivory);
  c.restore();
}

// Arcanist → Vanguard. Two semicircles make one eclipsed sun at the
// socket. The vertical cleave splits them into opposed, spinning arcs.
function divide(c,mage,fire,p,u,d,full) {
  const x=d*u, split=sin(PI*u);
  const size=.13+.75*ease(p);
  c.save();
  c.translate(x,0);
  if (full) light(c,0,1.48*size,mage.color);
  for (let side=-1;side<=1;side+=2) {
    const dy=side*.93*split;
    const length=min(x,5.6);
    if (length>0) {
      ribbon(c,0,dy,-length,-dy,-dy,.29,ink+'ba');
      ribbon(c,0,dy,-length,-dy,-dy,.21,mage.deep);
      ribbon(c,0,dy,-length,-dy,-dy,.072,ivory);
      ribbon(c,0,dy,-length,-dy,-dy*1.53,.093,fire.color);
    }
    c.save();
    c.translate(0,dy);
    c.rotate((side>0 ? 0 : PI)-1.1*(1-u)+.62*split);
    c.scale(size,size);
    c.beginPath();
    c.arc(0,0,.83,0,PI);
    c.closePath();
    trim(c,ink,fire.color,.082);
    ring(c,.83,ivory,.032,0,PI);
    ring(c,.68,mage.color,.034,.06,PI-.06);
    // The split reveals two halves of a gold corona. These remain
    // part of the moving silhouette at the lowest detail setting.
    for (let j=0;j<7;j++) {
      const a=(j+.5)*PI/7;
      const r=j%2 ? .66 : .48;
      c.beginPath();
      c.moveTo(.23*cos(a-.27),.23*sin(a-.27));
      c.lineTo(r*cos(a),r*sin(a));
      c.lineTo(.23*cos(a+.27),.23*sin(a+.27));
      trim(c,j%2 ? mage.deep : fire.deep,gold,.019);
    }
    ring(c,.21,gold,.027,0,PI);
    for (let i=0;i<5;i++) {
      const angle=PI*((i*.2+.28*p+.66*u)%1);
      const r=.91+.21*sin(angle);
      star(c,r*cos(angle),r*sin(angle),.11,mage.color);
      if (full) star(c,.51*cos(angle),.51*sin(angle),.059,gold);
    }
    streamer(c,.95,0,1.9,0,.12,mage.deep);
    streamer(c,.95,0,1.9,0,.037,ivory);
    c.restore();
  }
  c.restore();
  if (p>.61 && u<.29) {
    c.save();
    c.rotate(-1.1);
    const length=1.7*ease(p,.61,1);
    c.globalAlpha*=1-ease(u,0,.29);
    streamer(c,1.48,0,2*length,.04,.34,fire.deep);
    streamer(c,1.48,0,2*length,.04,.096,ivory);
    c.restore();
  }
}

// A blade scrape sends hot filings up through the arrow path. Their
// heights sample the same ballistic curves irrespective of frame rate.
function kindle(c,fire,p,u,d,full) {
  if (u>=.47) return;
  c.save();
  c.globalAlpha*=1-ease(u,.19,.47);
  const x=-.35*d*(1-ease(p));
  const n=full ? 20 : 5;
  streamer(c,x+.25,1.19,2.1,-.15,.29,fire.deep);
  streamer(c,x+.25,1.19,2.1,-.15,.078,gold);
  for (let i=0;i<n;i++) {
    const f=(i*.618+p+u*.65)%1;
    const y=1.21-(1.8+(i%4)*.28)*f+.34*f*f;
    const dx=x+.72*f+.18*sin(i*7)+1.6*u;
    ribbon(c,dx,y,-.18,.52,-.21,.14,i%2 ? fire.color : gold);
  }
  c.restore();
}

function dart(c,wind,fire,span,heat,full) {
  if (full) light(c,-.63,.85,heat>.5 ? gold : wind.color);
  streamer(c,0,0,span,.01,.23,wind.deep);
  streamer(c,0,0,span,.01,.092,wind.color);
  if (heat) {
    c.save();
    c.globalAlpha*=heat;
    for (let j=-1;j<=1;j+=2) {
      ribbon(c,-.12,0,-span,j*.09,j*.61,.34,ink+'b0');
      ribbon(c,-.12,0,-span,j*.09,j*.61,.27,fire.deep);
      ribbon(c,-.12,0,-span*.89,j*.09,j*.61,.14,j<0 ? fire.color : gold);
      ribbon(c,-.12,0,-span*.73,j*.09,j*.61,.051,ivory);
      ribbon(c,-.56,0,-1.54,j*.42,j*.27,.1,gold);
    }
    c.restore();
  }
  arrow(c);
}

// Vanguard → Ranger. Burn from the shaft to the arrowheads, then
// converge all three arrow tips in the same paint.
function volley(c,fire,wind,p,u,d,full) {
  kindle(c,fire,p,u,d,full);
  const fan=sin(PI*u);
  for (let j=-1;j<=1;j++) {
    c.save();
    const size=j ? .76 : 1.07;
    c.translate(u*d-.55*fan*j*j-.52*(1-p),j*(.93*fan+.21*(1-p)));
    c.rotate(j*.44*cos(PI*u));
    c.scale(size,size);
    dart(c,wind,fire,1.1+min(4.4,u*d),ease(u,.03,.26),full);
    c.restore();
  }
}

// Ranger → Vanguard. A spiral wake traces the slipstream, then a second
// wave of flame accelerates along the tunnel and overtakes it on contact.
function slipstream(c,wind,fire,p,u,d,full) {
  const x=d*u;
  const length=min(d,x+d*.36*p);
  const heat=d*u*u;
  const amp=.21+.54*ease(p);
  c.save();
  c.translate(x,0);
  const n=full ? 7 : 4;
  for (let i=0;i<n;i++) {
    c.save();
    const f=(i/n+.84*(1-u)+.39*(1-p))%1;
    c.translate(-length*f,0);
    c.scale(.32,1);
    c.rotate(i+u*5);
    ring(c,amp*(1-.41*f),wind.color,.07,.12,4.31);
    ring(c,amp*(1-.41*f),ivory,.032,4.51,5.61);
    c.restore();
  }
  for (let j=-1;j<=1;j+=2) {
    const bend=j*amp*cos(13*u+4*p);
    ribbon(c,0,0,-length,bend,bend,.16,wind.deep);
    ribbon(c,0,0,-length,bend,bend,.054,wind.color);
  }
  dart(c,wind,fire,1.8+length*.56,0,full);
  c.restore();
  if (p<.66) return;
  c.save();
  const gather=ease(p,.66,1);
  c.translate(heat,.94*(1-gather));
  c.rotate(-.6*(1-gather));
  const size=.13+.69*gather+.44*u;
  c.scale(size,size);
  if (full) light(c,0,1.05,fire.color);
  for (let i=-1;i<=1;i++) {
    const length=min(4,1.7+heat);
    ribbon(c,0,0,-length,.45*i,-i*.31,.33,fire.deep);
    ribbon(c,0,0,-length*.91,.56*i,-i*.31,.14,gold);
    ribbon(c,0,0,-length*.78,.56*i,-i*.31,.05,ivory);
  }
  crescent(c,fire.color,gold);
  c.restore();
  // Draw the near edge of the tunnel over the flame. The rear edge
  // is obscured when the accelerating front crosses it.
  for (let i=0;i<n;i++) {
    const f=(i/n+.84*(1-u)+.39*(1-p))%1;
    c.save();
    c.translate(x-length*f,0);
    c.scale(.32,1);
    ring(c,amp*(1-.41*f),wind.color,.064,-1.25,1.12);
    ring(c,amp*(1-.41*f),ivory,.026,-1.12,.78);
    c.restore();
  }
}
// A hand-set seven-star asterism folds into the drawn bowstring.
const constellation=[[-1.38,-.23],[-.86,-.7],[-.18,-.51],[.24,-.95],[.91,-.37],[.43,.29],[1.13,.69]];
function stars(c,hero,p) {
  c.beginPath();
  for (let i=0;i<constellation.length;i++) {
    const pos=constellation[i];
    c.lineTo(pos[0],pos[1]);
  }
  c.lineWidth=.034;
  c.strokeStyle=hero.color;
  c.stroke();
  for (let i=0;i<constellation.length;i++) {
    const pos=constellation[i];
    const size=.12+.06*sin(14*p+i);
    star(c,pos[0],pos[1],size*1.55,hero.deep);
    star(c,pos[0],pos[1],size,ivory);
  }
}

// Arcanist → Ranger. Draw the asterism down onto the bow, then sample
// the tapered wake along the same parabola as the crescent.
function moonbow(c,mage,wind,p,u,d,full) {
  if (p<1) {
    const pull=ease(p,.38,.99);
    c.save();
    c.translate(-.83,-1.18*(1-pull));
    c.scale(1-.93*pull,1-.93*pull);
    stars(c,mage,p);
    c.restore();
  }
  c.save();
  if (p>.31 && u<.52) {
    c.globalAlpha*=ease(p,.31,.8)*(1-ease(u,.08,.52));
    bow(c,ease(p,.46,1)*(1-ease(u,0,.18)));
  }
  c.restore();
  if (p<=.7) return;
  const x=d*u, y=-3.84*u*(1-u);
  for (let j=-1;j<=1;j+=2) {
    const f=max(0,u-.62), a=d*f-x, b=-3.84*f*(1-f)-y;
    const bend=3.84*(u-f)**2+j*.54;
    c.beginPath();
    c.moveTo(x,y);
    c.quadraticCurveTo(x+a*.5,y+(b-bend)*.5-.13,x+a,y+b);
    c.quadraticCurveTo(x+a*.5,y+(b-bend)*.5+.13,x,y);
    trim(c,j<0 ? mage.deep : wind.deep,j<0 ? mage.color : wind.color,.034);
  }
  if (full) for (let i=0;i<12;i++) {
    const f=u-i*.049;
    if (f<=0) break;
    star(c,d*f,-3.84*f*(1-f)+.28*sin(i*4+u*6),.1*(1-i/12),i%2 ? gold : ivory);
  }
  c.save();
  c.translate(x,y);
  c.rotate(Math.atan2(-3.84*(1-2*u),d));
  const radius=ease(p,.7,1);
  c.scale(radius,radius);
  if (full) light(c,-.21,1.24,mage.color);
  crescent(c,mage.deep,mage.color);
  streamer(c,.26,0,1.86,0,.14,wind.color);
  streamer(c,.26,0,1.86,0,.05,ivory);
  for (let j=-1;j<=1;j+=2) star(c,-.73,j*1.07,.19,ivory);
  for (let j=0;j<3;j++) {
    const a=j*tau/3+6*u;
    star(c,-.48+.31*cos(a),.56*sin(a),.118,gold);
  }
  star(c,-.13,0,.32,ivory);
  c.restore();
}

// Ranger → Arcanist. Open successive lunar gates, splitting at the
// first gate and recombining every refracted path at the target.
function refract(c,wind,mage,p,u,d,full) {
  for (let i=0;i<3;i++) {
    const f=.15+i*.26;
    const size=ease(p+u,.36+.24*i,.76+.24*i)*(1-ease(u,f+.05,f+.49));
    lens(c,mage,d*f,(.74+i*.23)*size,4*p-5*u+i,full);
  }
  const x=u*d-(1-p)*d*.34;
  const split=phase(u,.15,1), arc=sin(PI*split);
  const bend=cos(PI*split);
  for (let j=-2;j<=2;j++) {
    if (j && split===0) continue;
    const offset=j*.54*arc;
    const head=x-.31*arc*Math.abs(j);
    const length=min(d*.58,j ? d*(u-.15) : d*(u+p*.34));
    const tint=j ? mage : wind;
    ribbon(c,head,offset,-length,-offset,-offset*bend-.018,.135,tint.deep);
    ribbon(c,head,offset,-length,-offset,-offset*bend-.018,.049,tint.color);
    c.save();
    c.translate(head,offset);
    c.rotate(j*.25*bend);
    if (j) {
      const k=.55*ease(split,0,.18);
      c.scale(k,k);
    }
    if (full) light(c,-.12,.71,tint.color);
    arrow(c);
    c.restore();
  }
}

// Contact profiles stay visible with particles disabled. With full
// detail, scatter shavings along the cut or ash along the wind.
function impact(c,lead,ally,u,full) {
  const blade=lead.id==='vanguard', mage=lead.id==='arcanist';
  const eclipse=ally.id!=='ranger' && lead.id!=='ranger';
  const ember=ally.id!=='arcanist' && !mage;
  const push=1-(1-u)**3;
  c.globalAlpha=1-u*u;
  if (full) light(c,0,1.45*(1-u),lead.color);
  if (eclipse) {
    const span=.72+push*1.71;
    c.save();
    c.rotate(blade ? -.66 : 1.13);
    streamer(c,span,0,2*span,.04,.51*(1-u),lead.deep);
    streamer(c,span,0,2*span,.04,.21*(1-u),ally.color);
    streamer(c,span,0,2*span,.04,.081,blade ? ivory : lead.color);
    if (full) for (let i=0;i<22;i++) {
      const x=span*((i*13%23)/12-1),y=(i%2 ? 1 : -1)*push*(.16+.67*sin(i*4.2));
      star(c,x,y,.105*(1-u),i%2 ? lead.color : ally.color);
    }
    c.restore();
  } else if (ember) {
    const fire=blade ? lead : ally;
    const wind=blade ? ally : lead;
    for (let j=-1;j<=1;j++) {
      c.save();
      c.rotate(j*(blade ? .83 : .39));
      const span=(blade ? 1.42 : 1.76)*push;
      streamer(c,span,0,span+1.08,-.11,.46,fire.deep);
      streamer(c,span,0,span+.68,-.11,.23,gold);
      streamer(c,span,-.02,span+.38,-.11,.074,ivory);
      c.restore();
    }
    ring(c,.33+push,wind.color,.041,-1.29,1.29);
    if (full) for (let i=0;i<18;i++) {
      const x=(i*.618%1-.5)*2.36*push+(blade ? 0 : .65*push);
      const y=-push*(.18+i*.077)+u*u*1.82;
      streamer(c,x,y,.24*(1-u),.01,.09*(1-u),i%2 ? fire.color : gold);
    }
  } else if (mage) {
    c.save();
    c.rotate(-.19+.36*u);
    c.scale(.33+1.04*push,.33+1.04*push);
    stars(c,lead,u);
    c.restore();
    ring(c,.31+push,ally.color,.042,.05,2.32);
  } else {
    c.rotate(-1.31*u);
    const r=1.42*(1-ease(u,0,.94));
    ring(c,r,ally.color,.092*(1-u));
    ring(c,r*.84,ivory,.03);
    for (let i=0;i<6;i++) {
      c.rotate(PI/3);
      star(c,r,0,.18,lead.color);
    }
  }
  if (!ember && !eclipse && full) for (let i=0;i<17;i++) {
    const a=i*2.4+u*.72, r=.32+push*(.87+i*.053);
    star(c,r*cos(a),r*sin(a),.13*(1-u),i%2 ? lead.color : ally.color);
  }
  star(c,0,0,.96*(1-u)**3,gold);
  star(c,0,0,.67*(1-u)**3,ivory);
}

const choreography={
  vanguard:{arcanist:forge,ranger:volley},
  arcanist:{vanguard:divide,ranger:moonbow},
  ranger:{vanguard:slipstream,arcanist:refract},
};

export function drawAssistSpell(c,lead,ally,t,w,h,full) {
  if (!(t>.1 && t<1 && w>0 && h>0)) return;
  const r=min(w*.057,h*.111);
  const dx=w*.385, dy=h*(w<=700 ? .073 : .025);
  const reach=Math.hypot(dx,dy)/r;
  const prep=phase(t,.1,.4), u=phase(t,.4,.72);
  c.save();
  c.globalAlpha=ease(prep,0,.24);
  c.globalCompositeOperation='source-over';
  c.lineJoin='round';
  // Match the ally's sampled weapon tip at release. Contact lands on
  // the centre of the ward, including its lower position on phones.
  c.translate(w*.415,h*.415);
  c.rotate(Math.atan2(dy,dx));
  c.scale(r,r);
  if (t<.72) choreography[lead.id][ally.id](c,lead,ally,prep,u,reach,full);
  else {
    c.translate(reach,0);
    impact(c,lead,ally,phase(t,.72,1),full);
  }
  c.restore();
}
