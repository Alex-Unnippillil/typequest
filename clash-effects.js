import { heroFor, heroPlacement } from './heroes.js';

// All times here are performance.now() milliseconds, including for the
// local bolts, whose regular lifetime on the weather clock is in seconds.
const {min,max,sin,cos,PI}=Math;
const clamp=t=>min(1,max(0,t));
const ease=t=>t*t*(3-2*t);
const ivory='#fffbda', gold='#ffdb7e', shadow='#28172b';
const foil={color:gold,deep:'#ef8d33'};
const approach=154, recoil=410, collect=964;
const altitude=h=>h<180 ? .348 : h<320 ? .37 : .392;

// Truncate the existing parabola at the time of contact. Blend its new
// end toward the meeting point only after the other player fires, so the
// first weapon never jumps back to its owner's hand on a delayed packet.
export function interception(shot,now,w,h) {
  const {start,span,at,x,ink}=shot.intercept;
  const t=clamp((now-start)/(at-start));
  const f=(at-start)/span;
  const mix=ease(clamp(1-(at-now)/approach));
  const oldX=shot.x+(shot.endX-shot.x)*f;
  const oldY=shot.y+(shot.endY-shot.y-shot.lift*(1-f))*f;
  return {...shot,t,color:ink.color,hero:ink,
    endX:oldX+(x*w-oldX)*mix,endY:oldY+(altitude(h)*h-oldY)*mix,
    lift:shot.lift*f*f*(1-mix)+Math.sign(shot.lift)*h*.135*mix};
}

function facet(c,color,...vertices) {
  c.fillStyle=color;
  c.beginPath();
  c.moveTo(vertices[0],vertices[1]);
  for (let i=2;i<vertices.length;i+=2) c.lineTo(vertices[i],vertices[i+1]);
  c.closePath();
  c.fill();
}

function glint(c,x,y,r,color) {
  facet(c,color,x,y-r,x+r*.16,y-r*.15,x+r*.77,y,x+r*.16,y+r*.15,
    x,y+r,x-r*.16,y+r*.15,x-r*.77,y,x-r*.16,y-r*.15);
}

// A narrow stroke held over the bright end of the taper catches the
// light. Transparent stops retain the original hue in the outer falloff.
function trail(c,tail,head,ink) {
  const g=c.createLinearGradient(tail,0,head,0);
  g.addColorStop(0,ink.deep+'00');
  g.addColorStop(.62,ink.color);
  g.addColorStop(1,ivory);
  return g;
}

function blade(c,ink) {
  c.save();
  c.rotate(.77);
  facet(c,shadow,0,-.97,.16,-.64,.13,.29,.34,.35,.29,.5,.095,.5,.12,.91,
    -.12,.91,-.095,.5,-.29,.5,-.34,.35,-.13,.29,-.16,-.64);
  facet(c,ivory,0,-.87,.1,-.62,.075,.36,-.075,.36,-.1,-.62);
  facet(c,ink.color,0,-.87,.1,-.62,.075,.36,0,.36);
  facet(c,ink.deep,-.05,.36,.05,.36,.06,.78,-.06,.78);
  facet(c,gold,-.27,.35,0,.29,.27,.35,.24,.43,-.24,.43);
  glint(c,0,.78,.12,ivory);
  c.restore();
}

// Two opposing ribbons pull away from the intersection. The embossed
// swords outlast the bright edge by a few beats for contrast on light skies.
function collision(c,clash,age,w,h,r,rich) {
  const t=clamp(age/recoil);
  const charge=clamp(1+age/90);
  const fade=charge*(1-ease(clamp((t-.36)/.64)));
  const swell=1-(1-t)**3;
  c.translate(clash.x*w,altitude(h)*h);
  c.scale(r,r);
  if (rich && clash.light) {
    c.globalAlpha=fade*.82;
    c.drawImage(clash.light,-3.4,-1.9,6.8,3.8);
  }
  for (const sign of [-1,1]) {
    const ink=sign<0 ? clash.left : clash.right;
    c.save();
    c.scale(sign,sign);
    c.globalAlpha=fade*(1-t);
    const length=1.5+charge*2.9-swell*1.3;
    c.beginPath();
    c.moveTo(0,0);
    c.bezierCurveTo(1.35,-.42,2.1,.83,length,.06);
    c.bezierCurveTo(2.2,.49,1.18,-.83,0,0);
    c.fillStyle=rich ? trail(c,length,0,ink) : ink.color;
    c.fill();
    facet(c,ink.color,0,-.075,.13,-.098,length*.91,.015,.13,.075,0,.06);
    facet(c,ivory,0,-.035,.13,-.043,length*.73,.015,.13,.04,0,.035);
    if (age>=0) {
      c.strokeStyle=ink.color;
      c.lineWidth=.063;
      c.beginPath();
      c.arc(0,0,.44+.93*swell,-1.18,1.18);
      c.stroke();
      if (rich) for (let i=0;i<4;i++) {
        const a=-.92+.56*i;
        const d=.19+swell*(i%2 ? 2.4 : 1.8);
        c.save();
        c.translate(d*cos(a),d*.68*sin(a)+t*t*.48);
        c.rotate(a+t*.6);
        facet(c,i%2 ? ink.color : ivory,-.34*(1-t),0,0,-.043,.16,0,0,.043);
        c.restore();
      }
      c.globalAlpha=fade;
      const s=.68+.52*swell;
      c.scale(s,sign*s);
      blade(c,ink);
    }
    c.restore();
  }
  c.globalAlpha=fade;
  glint(c,0,0,.16+.92*charge*(1-clamp(t*3)),ivory);
}

function jewel(c,hero,slot,age) {
  // Gold setting, four enamel bevels, and a glint moving across the crown.
  facet(c,shadow,0,-1,.76,0,0,1,-.76,0);
  facet(c,gold,0,-.9,.68,0,0,.9,-.68,0);
  facet(c,hero.deep,0,-.78,.56,0,0,.78,-.56,0);
  facet(c,hero.color,0,-.78,-.56,0,0,.78,.26,0);
  facet(c,ivory,0,-.78,-.56,0,-.24,-.09);
  facet(c,'#ffffff80',0,.78,.56,0,.33,.02);
  glint(c,0,0,.32,ivory);
  glint(c,.44*sin(age*.009),-.56,.19,gold);
  for(let i=0;i<=slot;i++) glint(c,(i-slot/2)*.29,1.14,.115,ivory);
}

function collection(c,event,age,w,h,r,rich) {
  const {side,hero,slot}=event;
  const rig=heroPlacement(w,h,hero.id);
  const sign=side==='left' ? -1 : 1;
  const reach=.5*w-rig.x-rig.height*.19;
  const top=h*altitude(h);
  const travel=ease(clamp((age-167)/504));
  const arrival=clamp((age-671)/(collect-671));
  const open=1-(1-clamp(age/144))**3;
  const alpha=open*(1-arrival);
  const y=t=>(rig.y-rig.height*.61-top)*t-4*t*(1-t)*min(r,h<180 ? 0 : h*.052);
  c.translate(.5*w,top);
  c.scale(sign,1);
  c.globalAlpha=alpha;
  // Exact quadratic sub-arcs track the jewel. Draw one broad band and
  // a pair of finer threads that fold around it as the rune accelerates.
  const tail=clamp(travel-.54+arrival*.68);
  const span=travel-tail;
  if (span>0) {
    const mid=(travel+tail)*.5;
    const cy=2*y(mid)-(y(travel)+y(tail))*.5;
    const light=rich ? trail(c,reach*tail,reach*travel,hero) : hero.color;
    for (const strand of rich ? [0,1,-1] : [0]) {
      c.beginPath();
      c.moveTo(reach*tail,y(tail));
      c.quadraticCurveTo(reach*mid,cy+strand*r*span*1.64,reach*travel,y(travel));
      c.lineWidth=r*span*(strand ? .15 : .49);
      c.strokeStyle=strand===1 ? ivory : strand ? gold : light;
      c.globalAlpha=alpha*(strand ? .9 : .74);
      c.stroke();
    }
  }
  c.translate(reach*travel,y(travel));
  c.scale(r,r);
  c.globalAlpha=alpha;
  if (rich && event.light) c.drawImage(event.light,-2.46,-2.46,4.92,4.92);
  const pulse=arrival ? 1-(1-arrival)**2 : open;
  for (const direction of [-1,1]) {
    c.save();
    c.scale(direction,1);
    c.strokeStyle=gold;
    c.lineWidth=.056;
    c.beginPath();
    c.arc(0,0,.65+pulse*(arrival ? 1.43 : .52),-.79,.79);
    c.stroke();
    if (rich) for (let i=0;i<3;i++) {
      const d=1.24+pulse*.45+arrival*1.16;
      const a=i*.96-.96+.35*sin(.006*age);
      glint(c,d*cos(a),d*.73*sin(a),.105+.05*sin(7*a),i===1 ? hero.color : ivory);
    }
    c.restore();
  }
  const scale=open*(1+.12*sin(travel*PI))*(1-arrival);
  c.scale(scale,scale);
  jewel(c,hero,slot,age);
}

// Only the latest unpaired shot is eligible. A capture takes priority
// over a clash and a late frame cannot replay either effect.
export function clashTrack() {
  const prizes=[];
  let previous,clash,ready=-Infinity;
  function reset() {
    prizes.length=0;
    previous=clash=null;
    ready=-Infinity;
  }
  function fire(side,shot,now,span) {
    if (!shot.hero || shot.power===3 || now<ready) return;
    const next={side,shot,start:now,span};
    if (!previous || previous.side===side || now-previous.start>105) {
      previous=next;
      return;
    }
    const left=side==='left' ? next : previous;
    const right=side==='right' ? next : previous;
    const at=now+approach;
    const x=.5+(right.start-left.start)*.00039;
    const a=left.shot.hero, b=right.shot.hero;
    const ink=a.id===b.id ? {...b,...foil} : b;
    left.shot.intercept={at,x,start:left.start,span:left.span,ink:a};
    right.shot.intercept={at,x:1-x,start:right.start,span:right.span,ink};
    clash={at,x,left:a,right:ink,light:left.shot.texture};
    previous=null;
    ready=at+620;
  }
  function capture(side,id,slot,now,light) {
    // Both seats may earn a jewel on the same snapshot. A later ownership
    // correction for the same rune replaces the earlier flight.
    for (let i=prizes.length-1;i>=0;i--) {
      const p=prizes[i];
      if (p.side===side || (p.slot===slot && p.start!==now)) prizes.splice(i,1);
    }
    prizes.push({side,slot,hero:heroFor(id),start:now,light});
    previous=clash=null;
    ready=now+collect;
  }
  function paint(c,now,w,h,rich) {
    if (clash && now-clash.at>=recoil) clash=null;
    if (!prizes.length && !clash) return;
    const r=min(w*.045,h*(h<180 ? .047 : h<320 ? .07 : .079));
    for (let i=prizes.length-1;i>=0;i--) {
      const prize=prizes[i];
      const age=max(0,now-prize.start);
      if (age>=collect) { prizes.splice(i,1); continue; }
      c.save();
      collection(c,prize,age,w,h,r,rich);
      c.restore();
    }
    if (clash) {
      c.save();
      collision(c,clash,now-clash.at,w,h,r,rich);
      c.restore();
    }
  }
  return {fire,capture,paint,reset,get active(){return !!(clash || prizes.length);}};
}
