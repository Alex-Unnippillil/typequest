// Render each costume once at atlas resolution. Drawing in the animation
// loop then costs one blit, even when the display has a high pixel density.
const tau = 2*Math.PI;

// At 3840 x 2160 the actor and portrait panels still fit at native scale.
// Bound the two animated surfaces separately from the single still panel.
export function panelScale(width,height,density,animated=false) {
  return Math.min(density || 1,3,Math.sqrt((animated ? 1450000 : 2500000)/(width*height)));
}

function layer(w,h,pad) {
  if (typeof document==='undefined') return null;
  const canvas=document.createElement('canvas');
  canvas.width=w+2*pad;
  canvas.height=h+2*pad;
  return canvas.getContext('2d');
}

export function lightCostume(w,h,tint,facing,paint,detail,density=1) {
  w*=density; h*=density;
  // The ink rim, gem tips and their allowance scale with the plate.
  const pad=12*density;
  const c=layer(w,h,pad), mask=layer(w,h,pad);
  if (!c || !mask) return null;
  c.save();
  c.translate(pad,pad);
  c.scale(density,density);
  if (!paint(c)) return null;
  c.restore();
  const width=c.canvas.width, height=c.canvas.height;
  const edge=h*.006;

  // A dark ink edge faces away from the light. The opposite rim follows
  // the actual contour of hands, folds, weapons and hair in each cel.
  mask.drawImage(c.canvas,0,0);
  mask.globalCompositeOperation='source-in';
  mask.fillStyle='#100d21e6';
  mask.fillRect(0,0,width,height);
  const rim=mask.createLinearGradient(0,pad,0,h+pad);
  rim.addColorStop(0,'#fff4c8');
  rim.addColorStop(.33,tint);
  rim.addColorStop(.71,tint+'c6');
  rim.addColorStop(1,'#9572b54d');

  c.globalCompositeOperation='destination-over';
  c.drawImage(mask.canvas,-facing*edge,edge*.7);
  mask.fillStyle=rim;
  mask.fillRect(0,0,width,height);
  c.drawImage(mask.canvas,facing*edge,-edge*.77);

  // Recessed directional highlights are clipped to the artwork. Keep
  // a thin line of the original pen work along its outermost edge.
  mask.globalCompositeOperation='destination-out';
  mask.drawImage(c.canvas,-facing*edge*2.45,edge*1.85);
  c.globalCompositeOperation='source-atop';
  c.globalAlpha=.34;
  c.drawImage(mask.canvas,-facing*edge*.75,edge*.65);
  // Release the temporary backing store as soon as the composite is baked.
  mask.canvas.width=0;
  c.globalAlpha=1;
  c.globalCompositeOperation='source-over';
  if (detail) {
    c.translate(pad,pad);
    c.scale(density,density);
    detail(c);
  }
  return (ctx,x,y,scale)=>{
    const factor=scale/density;
    ctx.drawImage(c.canvas,x-pad*factor,y-pad*factor,width*factor,height*factor);
  };
}

// Matching metal inlay on both stone platforms, seen in perspective.
// The center stays dark for a clean contact shadow under the boots.
export function footSeal(c,x,y,r,tint,facets) {
  c.save();
  c.translate(x,y);
  const shade=c.createRadialGradient(0,0,0,0,0,r*1.28);
  shade.addColorStop(0,'#030203eb');
  shade.addColorStop(.41,'#0c080bfd');
  shade.addColorStop(.58,'#171414e8');
  shade.addColorStop(.68,tint+'89');
  shade.addColorStop(.8,tint+'51');
  shade.addColorStop(1,tint+'00');
  c.save();
  c.scale(1,.17);
  c.fillStyle=shade;
  c.fillRect(-r*1.3,-r*1.3,r*2.6,r*2.6);
  c.restore();

  const stroke=(radius,width,color,start=0,end=tau)=>{
    c.strokeStyle=color;
    c.lineWidth=width;
    c.beginPath();
    c.ellipse(0,0,r*radius,r*.133*radius,0,start,end);
    c.stroke();
  };
  // Foreshortened grooves and alternating enamel facets stay anchored
  // to the stone. Small plates use only the two silhouette lines.
  if (r>=59) {
    c.save();
    c.scale(r,r*.133);
    c.beginPath();
    for (let i=0;i<facets;i++) {
      c.rotate(tau/facets);
      c.moveTo(.72,0);
      c.lineTo(.85,.072);
      c.lineTo(.98,0);
      c.lineTo(.85,-.072);
      c.closePath();
    }
    c.fillStyle='#ffedb5';
    c.fill();
    c.restore();
    stroke(.56,Math.max(.75,r*.009),tint+'8f');
    stroke(.64,Math.max(1,r*.014),'#ffdda08c');
    stroke(.8,Math.max(1,r*.017),'#24151e');
  }
  stroke(.83,Math.max(.7,r*.011),tint+'bc');
  stroke(1,Math.max(.8,r*.012),'#ffdda0bc');
  for(let i=0;i<facets;i++) {
    const d=tau/facets;
    const a=i*d;
    stroke(.94,Math.max(1,r*.021),i%2 ? tint : '#ffeab6',a+d*.12,a+d*.88);
  }
  c.restore();
}

// The caster's crest opens toward the center of the field, keeping a
// clear channel between the weapon and its target. Draw on the static
// pedestal layer so fine lines remain sharp while the actor is moving.
export function heroCrest(c,x,y,r,hero) {
  const knight=hero.id==='vanguard', mage=hero.id==='arcanist';
  c.save();
  c.translate(x,y);
  c.scale(r,r);
  const color=hero.color;
  const ink=c.createLinearGradient(-1,0,.55,0);
  ink.addColorStop(0,color+'d6');
  ink.addColorStop(.45,'#fff0c191');
  ink.addColorStop(.95,color+'00');
  c.lineWidth=.012;
  c.strokeStyle=ink;
  c.beginPath();
  c.arc(0,0,.98,.48*Math.PI,1.69*Math.PI);
  c.stroke();
  c.lineWidth=.007;
  c.beginPath();
  c.arc(0,0,.904,.63*Math.PI,1.55*Math.PI);
  c.stroke();
  // Cut the same brass facets into the open edge as the platform.
  // The longer notches follow the arc of the class emblem.
  if (r>=88) {
    c.save();
    c.lineWidth=.007;
    c.strokeStyle=hero.color+'b9';
    c.beginPath();
    for (let i=-24;i<=24;i++) {
      c.save();
      c.rotate(i*.033);
      c.moveTo(-.885,0);
      c.lineTo(i%6 ? -.858 : -.79,0);
      c.restore();
    }
    c.stroke();
    c.rotate(-.94);
    for (let i=0;i<2;i++) {
      c.beginPath();
      c.moveTo(-1.075,0);
      c.lineTo(-.971,-.039);
      c.lineTo(-.818,0);
      c.lineTo(-.971,.039);
      c.closePath();
      c.fillStyle=hero.deep;
      c.fill();
      c.strokeStyle='#ffe3a9';
      c.stroke();
      c.rotate(1.88);
    }
    c.restore();
  }
  // Different silhouettes remain identifiable even in reduced motion.
  if (mage) {
    // An ivory crescent and two stars.
    c.beginPath();
    c.arc(0,0,.98,.89*Math.PI,1.4*Math.PI);
    c.quadraticCurveTo(-.96,-.53,-.922,.332);
    c.fillStyle=ink;
    c.fill();
    for(const [dx,dy,size] of [[-1.08,-.46,.086],[-.62,-.92,.047]]) {
      c.beginPath();
      c.moveTo(dx,dy-size*1.5);
      for(let i=1;i<=8;i++) {
        const a=i*Math.PI/4;
        const w=i%2 ? .22 : 1;
        c.lineTo(dx+size*w*Math.sin(a),dy-size*w*1.5*Math.cos(a));
      }
      c.fillStyle='#fff5d6';
      c.fill();
    }
  } else {
    // A ray of the rising sun or a curving feather.
    for(let i=-4;i<=4;i++) {
      c.save();
      c.rotate(i*.211+.16);
      const d=1.04+.16*(1-Math.abs(i)*.19)+(i%2 ? -.09 : .04);
      c.beginPath();
      if (knight) {
        c.moveTo(-.95,0);
        c.lineTo(-1.02,-.038);
        c.lineTo(-d,0);
        c.lineTo(-1.02,.038);
      } else {
        const mid=(-.98-d)/2;
        c.moveTo(-.98,0);
        c.quadraticCurveTo(mid+.052,-.118,-d,-.185);
        c.quadraticCurveTo(mid-.058,-.042,-.98,0);
      }
      c.closePath();
      c.fillStyle=color+'a6';
      c.fill();
      c.strokeStyle='#ffeaadac';
      c.stroke();
      c.restore();
    }
  }
  c.restore();
}
