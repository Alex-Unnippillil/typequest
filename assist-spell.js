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

function wake(c,hero,u,span,sign,full) {
  const bow=hero.id==='ranger', mage=hero.id==='arcanist';
  const bend=sign*(.54+.061*cos(16*u+sign));
  streamer(c,0,0,span,bend,.33,ink+'86');
  streamer(c,0,0,span,bend,.26,hero.deep);
  streamer(c,0,0,span*.93,bend,.095,hero.color);
  streamer(c,0,0,span*.73,bend,.025,ivory);
  if (!full) return;
  for(let i=0;i<8;i++) {
    const f=(i*.125+u*.68)%1;
    const x=-f*span, y=bend*f*(2-1.73*f)+sign*.41*sin(f*PI)*sin(i*4.2+6*u);
    const r=(1-f)*.137;
    if (mage) star(c,x,y,r,i%2 ? ivory : hero.color);
    else streamer(c,x,y,r*(bow ? 5 : 2.2),sign*r,bow ? r*.26 : r*.51,i%2 ? gold : hero.color);
  }
}

function charge(c,lead,ally,t,w,h,r) {
  const u=clamp((t-.1)/.3);
  const x=w*(.26+.155*u), y=h*(.4+.015*u)-.34*r*sin(u*PI);
  c.save();
  c.globalAlpha=clamp((.5-t)*10)*clamp(u*5);
  c.translate(x,y);
  c.scale(r,r);
  const span=w*.155*u/r;
  for (const side of [-1,1]) {
    streamer(c,0,0,span,side*.26-.32,.079,side>0 ? ally.color : lead.color);
  }
  const pulse=.16+.84*u**3;
  c.rotate(t*5);
  for (let i=0;i<2;i++) {
    c.rotate(PI);
    c.beginPath();
    c.arc(0,0,.49*pulse,0,PI*.91);
    c.strokeStyle=i ? ally.color : lead.color;
    c.lineWidth=.052;
    c.stroke();
    star(c,.49*pulse,0,.12*pulse,ivory);
  }
  star(c,0,0,pulse*.72,ivory);
  c.restore();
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
  for (const side of [-1,1]) {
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

// The outriders peel away from the central arrow, then strike together.
function ember(c,fire,wind,u,span) {
  for (const side of [-1,1,0]) {
    c.save();
    if (side) {
      const fan=sin(PI*u);
      c.translate(-.79*fan,side*.91*fan);
      c.rotate(side*.377*cos(PI*u));
      streamer(c,0,0,span*.7,side*.23,.127,fire.deep);
      c.scale(.61,.61);
    }
    streamer(c,0,0,2.4,.03,.17,fire.deep);
    streamer(c,0,0,2,.01,.04,ivory);
    for (const sign of [-1,1]) {
      for(let j=0;j<3;j++) {
        const x=-.34-j*.31;
        c.beginPath();
        c.moveTo(x,0);
        c.lineTo(x-.57,sign*(.36-j*.034));
        c.lineTo(x-.51,sign*.10);
        c.lineTo(x-.26,0);
        trim(c,j===1 ? fire.deep : wind.deep,j===1 ? gold : wind.color);
      }
    }
    c.beginPath();
    c.moveTo(0,0);
    c.lineTo(-.91,-.352);
    c.lineTo(-.603,0);
    c.lineTo(-.91,.352);
    c.closePath();
    trim(c,side ? fire.deep : wind.deep,side ? gold : wind.color,.063);
    c.beginPath();
    c.moveTo(-.04,0);
    c.lineTo(-.79,-.27);
    c.lineTo(-.55,0);
    c.fillStyle=ivory;
    c.fill();
    c.restore();
  }
}

// A crescent bow and an arrow made from a three-star constellation.
function moon(c,arcane,wind,u) {
  c.beginPath();
  c.moveTo(-1.62,-1.02);
  c.bezierCurveTo(.015,-.62,.015,.62,-1.62,1.02);
  c.quadraticCurveTo(.15,0,-1.62,-1.02);
  trim(c,arcane.deep,arcane.color,.039);
  c.beginPath();
  c.moveTo(-1.62,-1.02);
  c.lineTo(-2.11,0);
  c.lineTo(-1.62,1.02);
  c.strokeStyle=wind.color;
  c.lineWidth=.025;
  c.stroke();
  for (const sign of [-1,1]) {
    const a=u*tau+sign*PI*.5;
    star(c,-1.62,sign*1.02,.15,ivory);
    star(c,-1.37+.76*cos(a),.72*sin(a),.17,wind.color);
  }
  streamer(c,0,0,2.46,0,.19,wind.deep);
  streamer(c,0,0,2.5,0,.048,ivory);
  for(let j=0;j<3;j++){
    const s=.41-j*.09;
    star(c,-.29-j*.89,0,s,wind.color);
    star(c,-.29-j*.89,0,s*.63,ivory);
  }
}

function impact(c,first,second,u,full) {
  const launch=1-(1-u)**3;
  c.globalAlpha=1-u*u;
  for (let i=0;i<2;i++) {
    const hero=i ? second : first;
    c.save();
    c.rotate(i ? -.79 : .79);
    // Each hero contributes their own shape to the shared impact.
    const radius=.34+1.34*launch;
    if (hero.id==='vanguard') {
      streamer(c,radius,0,2*radius,-.18,.64*(1-u),hero.deep);
      streamer(c,radius,0,2*radius,-.18,.24*(1-u),ivory);
    } else if (hero.id==='ranger') {
      for(let k=-1;k<=1;k++) {
        c.save();
        c.rotate(k*.54);
        streamer(c,radius,0,radius*1.5,0,.24,hero.color);
        streamer(c,radius,0,radius*1.18,0,.076,ivory);
        c.restore();
      }
    } else {
      c.beginPath();
      c.ellipse(0,0,radius,radius*.54,0,0,tau);
      c.strokeStyle=hero.deep;
      c.lineWidth=.125*(1-u);
      c.stroke();
      c.lineWidth=.042*(1-u);
      c.strokeStyle=ivory;
      c.stroke();
    }
    if(full) for(let n=0;n<11;n++){
      const a=n*2.4+u*.35;
      const d=radius*(.44+(n*7%11)*.09);
      const s=(1-u)*(.1+.13*(n%3));
      if (hero.id==='arcanist') star(c,d*cos(a),d*sin(a),s,hero.color);
      else {
        c.save();
        c.rotate(a);
        streamer(c,d,0,s*2,.055,s*.21,n%3 ? hero.color : ivory);
        c.restore();
      }
    }
    c.restore();
  }
  star(c,0,0,(1-u)**3*1.48,gold);
  star(c,0,0,(1-u)**3*1.11,ivory);
}

export function drawAssistSpell(c,lead,ally,t,w,h,full) {
  if (!(t>.1 && t<1 && w>0 && h>0)) return;
  const r=min(w*.057,h*.111);
  const dx=w*.385, dy=h*.025;
  const reach=Math.hypot(dx,dy)/r;
  const u=clamp((t-.4)/.32);
  c.save();
  // A fading particle may have drawn immediately before us on this canvas.
  c.globalAlpha=1;
  c.globalCompositeOperation='source-over';
  c.lineJoin='round';
  if (t<.5) charge(c,lead,ally,t,w,h,r);
  if (t>.4) {
    const fire=lead.id==='vanguard' ? lead : ally.id==='vanguard' ? ally : null;
    const wind=lead.id==='ranger' ? lead : ally.id==='ranger' ? ally : null;
    const arcane=lead.id==='arcanist' ? lead : ally;
    c.translate(w*.415,h*.415);
    c.rotate(Math.atan2(dy,dx));
    c.scale(r,r);
    c.translate(reach*u,0);
    // The tail catches up a beat after impact.
    const span=reach*min(.62,u)*clamp((.83-t)/.11);
    if (span>0) {
      wake(c,lead,u,span,1,full);
      wake(c,ally,u,span,-1,full);
    }
    if (t<.72) {
      const grow=clamp(u*6);
      c.scale(grow,grow);
      light(c,-.81,1.32,ally.color);
      if (!wind) eclipse(c,fire,arcane,u);
      else if (!fire) moon(c,arcane,wind,u);
      else ember(c,fire,wind,u,span);
      star(c,-.04,0,.18+.066*sin(PI*u),ivory);
    } else {
      const age=(t-.72)/.28;
      light(c,0,1.49*(1-age),lead.color);
      impact(c,lead,ally,age,full);
    }
  }
  c.restore();
}
