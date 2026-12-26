// Ranger fletching, shown in the shot's moving frame. The trailing hand
// reverses the flight plane, never the direction of the broadhead.
const {PI,sin,cos}=Math;
const turn=2*PI;
const ink='#012e24', pine='#008752', jade='#37f184', mint='#bcffb7';
const white='#fffde7', gold='#ffcf6b';

function fill(c,color,edge=false) {
  c.fillStyle=color;
  c.fill();
  if (edge) {
    c.lineWidth=1.5;
    c.strokeStyle=ink;
    c.stroke();
  }
}

function star(c,x,y,r,color=white) {
  c.beginPath();
  c.moveTo(x-r,y);
  c.lineTo(x-r*.22,y-r*.24);
  c.lineTo(x,y-r*1.27);
  c.lineTo(x+r*.22,y-r*.24);
  c.lineTo(x+r,y);
  c.lineTo(x+r*.22,y+r*.24);
  c.lineTo(x,y+r*1.27);
  c.lineTo(x-r*.22,y+r*.24);
  c.closePath();
  fill(c,color);
}

// A pointed ribbon with one control point. Varying the two control
// ordinates unfurls each blade of grass or feather from its own pivot.
function vane(c,x,y,u,v,tip,end,width,color=jade,edge=true) {
  c.beginPath();
  c.moveTo(x,y);
  c.quadraticCurveTo(u,v-width,tip,end);
  c.quadraticCurveTo(u,v+width,x,y);
  c.closePath();
  fill(c,color,edge);
}

function ring(c,x,y,rx,ry,a,color=jade,start=0,end=turn) {
  c.beginPath();
  c.ellipse(x,y,rx,ry,a,start,end);
  c.strokeStyle=ink;
  c.lineWidth=3.5;
  c.stroke();
  c.strokeStyle=color;
  c.lineWidth=1.8;
  c.stroke();
}

function thorn(c,x,y,length,spread,color=jade) {
  c.beginPath();
  c.moveTo(x,y);
  c.lineTo(x-length,y-spread);
  c.lineTo(x-length*.72,y);
  c.lineTo(x-length,y+spread);
  c.closePath();
  fill(c,color,true);
  c.beginPath();
  c.moveTo(x-2,y);
  c.lineTo(x-length*.82,y-spread*.66);
  c.lineTo(x-length*.64,y);
  fill(c,white);
}

function bolt(c,x=0,y=0,r=1,angle=0) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(r,r);
  // Twin barbs, a gold ferrule and split vanes share one keyline.
  c.beginPath();
  c.moveTo(26,0);
  c.lineTo(3,-10);
  c.lineTo(8,-2);
  c.lineTo(-25,-2);
  c.lineTo(-35,-8);
  c.lineTo(-49,-7);
  c.lineTo(-42,0);
  c.lineTo(-49,7);
  c.lineTo(-35,8);
  c.lineTo(-25,2);
  c.lineTo(8,2);
  c.lineTo(3,10);
  c.closePath();
  fill(c,jade,true);
  c.fillStyle=white;
  c.fillRect(-40,-1,51,1.9);
  c.fillStyle=gold;
  c.fillRect(1,-3.3,3.1,6.6);
  c.beginPath();
  c.moveTo(-28,-1);
  c.lineTo(-45,-6);
  c.lineTo(-34,-6);
  c.moveTo(7,-7);
  c.lineTo(24,0);
  c.lineTo(11,0);
  fill(c,white);
  c.beginPath();
  c.moveTo(-28,1);
  c.lineTo(-45,6);
  c.lineTo(-35,7);
  c.moveTo(7,7);
  c.lineTo(24,0);
  c.lineTo(11,0);
  fill(c,pine);
  c.restore();
}

// Short independent shafts for the volleys. Draw at the same scale as
// the main tip so narrow arrows keep a pale spine on phone screens.
function dart(c,x,y,angle=0,r=1) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(r,r);
  c.fillStyle=ink;
  c.fillRect(-25,-1.85,19,3.7);
  c.fillStyle=mint;
  c.fillRect(-25,-.8,19,1.6);
  thorn(c,0,0,13,5);
  c.restore();
}

function leaves(c,x,y,count,angle,r) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  for (let i=0;i<count;i++) {
    vane(c,0,0,r*.64,-r*.25,r,0,r*.38,i%2?mint:jade);
    c.rotate(turn/count);
  }
  c.restore();
}

function wing(c,x,y,a,r) {
  c.save();
  c.translate(x,y);
  c.rotate(a);
  c.scale(Math.abs(r),r);
  c.beginPath();
  c.moveTo(1,0);
  c.quadraticCurveTo(-4,-17,-31,-20);
  c.lineTo(-19,-12);
  c.lineTo(-29,-13);
  c.lineTo(-15,-6);
  c.lineTo(-23,-6);
  c.quadraticCurveTo(-10,3,1,0);
  c.closePath();
  fill(c,jade,true);
  vane(c,-3,-2,-9,-13,-28,-18,3,mint,false);
  vane(c,-5,-2,-10,-7,-22,-10,2.6,gold,false);
  c.restore();
}

function broadside(c,gap,tilt,r) {
  for (let s=-1;s<=1;s+=2) bolt(c,-8,gap*s,r,tilt*s);
}

// The uppercase volley doubles down on the key's own motif. Different
// formations run ahead, close from above or orbit the leading edge.
function escort(c,index,t,p) {
  const a=t*turn;
  for (let s=-1;s<=1;s+=2) {
    switch(index%4) {
      case 0: thorn(c,25-16*p,s*(8+16*p),13+5*p,5,gold); break;
      case 1: vane(c,-50,s*7,-7,s*(30+18*p),25,s*6,5,gold); break;
      case 2: dart(c,23-7*cos(a),s*16*sin(a),s*.34*cos(a),.78); break;
      case 3: thorn(c,-7+16*t,s*(28-12*t),12,6,gold); break;
    }
  }
}

function alphabet(c,k,t,p,w,full) {
  const a=t*turn;
  switch (k) {
    case 0: // Alder fork. Two broadheads break apart, then close.
      broadside(c,3+p*15,.41*cos(PI*t),.9);
      break;
    case 1: // Bramble. Thorns open in succession down the spine.
      for (let i=0;i<4;i++) {
        const x=8-i*12, r=16+6*sin(a*1.5+i);
        for (let s=-1;s<=1;s+=2) vane(c,x,0,x-12,s*r*.3,x-19,s*r,8);
      }
      bolt(c,3,0,.92);
      break;
    case 2: // Crescent. Paired wind shears curl ahead of the shaft.
      for (let i=0;i<2;i++) {
        const u=10-i*19+7*w;
        ring(c,u-15,0,22,22+i*7,0,i?mint:jade,-1.34,1.34);
      }
      bolt(c,-17,0,.84);
      break;
    case 3: // Dragonfly. The leading and trailing wings beat out of phase.
      for (let s=-1;s<=1;s+=2) {
        vane(c,1,0,-18,s*(27+9*w),-37,s*(19+11*w),13,mint);
        vane(c,-10,0,-28,s*18,-52,s*(7-8*w),9);
      }
      bolt(c);
      break;
    case 4: // Eagle. Fold both primaries close to the point before impact.
      for (let s=-1;s<=1;s+=2) wing(c,5,0,.53*p-.19,1.03*s);
      bolt(c,0,0,.97);
      break;
    case 5: // Foxfire. Three tapered emerald tails ripple separately.
      for (let i=-1;i<=1;i++) {
        const v=sin(a*1.6+i)*11;
        vane(c,8,0,-26,27*i-v,-58,13*i+v,13,i?jade:mint);
      }
      thorn(c,24,0,27,14,gold);
      break;
    case 6: // Gale. Wind hoops accelerate along the shaft.
      bolt(c,2,0,.93);
      for (let i=0;i<3;i++) ring(c,-31+18*i+9*t,0,6,17+5*sin(a+i),-.25,i===1?gold:mint);
      break;
    case 7: // Harpoon. A taut cord snaps back into the wide curved hooks.
      vane(c,-61,0,-30,w*20,14,0,5,gold);
      for (let s=-1;s<=1;s+=2) vane(c,22,0,6,27*s,-16,s*(15-8*p),10);
      thorn(c,27,0,26,12);
      break;
    case 8: // Ice reed. A slender glass point with independent shards.
      vane(c,-62,0,-4,0,31,0,9,mint);
      for (let i=-1;i<=1;i+=2) {
        thorn(c,14+8*w,i*11,28,5);
        thorn(c,-13-5*w,i*18,17,4,mint);
      }
      break;
    case 9: // Jay. One long flight feather curls beneath a rising shaft.
      for (let i=0;i<3;i++) vane(c,15,0,-5-i*9,54-8*i,-47-i*7,8*w-i*7,8,i===1?gold:jade);
      bolt(c,0,-p*7,.86,-.34*p);
      break;
    case 10: // Kingfisher. Dive through the flight plane, lifting at the end.
      wing(c,-9,9*w,.38*w,.99);
      bolt(c,0,9*w,1.08,.44*cos(a));
      if (full) star(c,-38,13*w,4);
      break;
    case 11: // Laurel. Unfurl small leaves outward from the central stem.
      for (let s=-1;s<=1;s+=2) for (let i=0;i<4;i++) {
        const x=7-14*i;
        vane(c,x,0,x+4,s*15,x-11,s*(13+7*sin(a+i)),10,i%2?jade:mint);
      }
      bolt(c);
      break;
    case 12: // Mantis. Hinged blades snap closed around the point.
      for (let s=-1;s<=1;s+=2) {
        const y=s*(13+16*p);
        vane(c,-45,0,-28,y,-4,y,9);
        vane(c,-4,y,18,y,28,s*(2+15*p),10,mint);
      }
      bolt(c,-4,0,.82);
      break;
    case 13: // Needle rain. A stepped front of swift narrow darts.
      for (let i=-2;i<=2;i++) dart(c,20-12*Math.abs(i)+7*sin(a+i),i*11,.14*cos(a+i),1.22);
      break;
    case 14: // Owl's eye. A round pupil closes into an almond.
      ring(c,-4,0,25,21-10*p,0,gold);
      ring(c,-4,0,15,10+5*w,0,mint);
      bolt(c,2,0,.88);
      break;
    case 15: // Peregrine. A golden beak, beating wing and forked tail.
      wing(c,-3,0,w*.4,1.08);
      wing(c,-1,2,.24-w*.32,-.77);
      vane(c,13,0,-22,-4,-56,9,12);
      vane(c,5,0,-23,5,-48,-9,9,mint);
      thorn(c,25,0,19,9,gold);
      star(c,11,-1,4);
      break;
    case 16: // Quiver. Two smaller arrows fan out from a longbow shot.
      broadside(c,6+14*p,.28*p,.56);
      bolt(c);
      break;
    case 17: // Reed storm. Oblique barbs fall away from the leading dart.
      for (let i=0;i<4;i++) {
        const f=(t*1.5+i*.25)%1;
        dart(c,1-32*f,50*f-18,.97,.84);
      }
      bolt(c,3,-5,.94);
      break;
    case 18: // Sidewinder. A two-lobed vine twists into a bifurcated tip.
      c.beginPath();
      c.moveTo(-61,0);
      c.bezierCurveTo(-44,-35*w-15,-13,39*w+12,15,0);
      c.bezierCurveTo(-12,24*w-6,-45,-29*w-20,-61,0);
      fill(c,jade,true);
      thorn(c,28,0,24,12);
      if (full) star(c,13,0,4,gold);
      break;
    case 19: // Trident. Barbs extend and retract beside the center point.
      for (let s=-1;s<=1;s+=2) {
        vane(c,-30,0,-13,15*s,9,15*s,5);
        dart(c,12+13*p,15*s);
      }
      bolt(c);
      break;
    case 20: // Updraft. The point rides a rolling curl of air.
      ring(c,-14,1,30,23,-.25,jade,a*.4-1.15,a*.4+2.5);
      ring(c,-25,0,26,14,-.3,mint,a*.4+.5,a*.4+4.2);
      bolt(c,0,-5*w,.89,.22*w);
      break;
    case 21: // Viper. Two fangs turn inward from opposing sides.
      for (let s=-1;s<=1;s+=2) {
        vane(c,19,s*5,-5,s*(42-16*p),-53,s*8,11);
        dart(c,19+6*p,s*(4+4*p),-.63*s,1.2);
      }
      break;
    case 22: // Windmill. Four leaf blades spin around the nock.
      leaves(c,-21,0,4,a*1.28,27);
      bolt(c,5,0,.84);
      break;
    case 23: // Crosswind. Two full shafts scissor about their centers.
      broadside(c,0,.39+.35*w,.94);
      break;
    case 24: // Yew. An ethereal bow releases a second string.
      for (let s=-1;s<=1;s+=2) {
        vane(c,4,0,-25,13*s,-17,31*s,8);
        vane(c,-17,31*s,-19-12*p,15*s,-21-24*p,0,3,gold,false);
      }
      bolt(c,5-10*p,0,.93);
      break;
    case 25: // Lightning root. Charge jumps between the tips of a zigzag.
      c.beginPath();
      c.moveTo(-62,3);
      c.lineTo(-20,-22-6*w);
      c.lineTo(-29,1);
      c.lineTo(7,-15+7*w);
      c.lineTo(-6,5);
      c.lineTo(12,0);
      c.lineTo(-24,21-4*w);
      c.lineTo(-12,-1);
      c.lineTo(-43,15);
      c.lineTo(-36,-8);
      c.closePath();
      fill(c,jade,true);
      thorn(c,27,0,23,12,mint);
  }
}

// The number row counts the formation around a central shot. Its shifted
// partners exchange the solid broadhead for a smaller, faster escort.
function numberRow(c,n,t,p,w,shift) {
  const a=t*turn;
  if (n===0) {
    ring(c,-20,0,16+10*p,17+6*w,a,gold);
    star(c,-20,0,14-5*w,mint);
  } else if (n===1) {
    // Silver lance.
    vane(c,-63,0,-6,0,30,0,16,mint);
    thorn(c,29,0,28,11);
  } else if (n===2) {
    for (let s=-1;s<=1;s+=2) {
      dart(c,19+8*s*cos(a),s*17*w,.26*s*cos(a),1.36);
      vane(c,-61,0,-23,-31*s*w,10,s*16*w,6);
    }
  } else if (n===3) {
    for (let i=0;i<3;i++) thorn(c,24-22*i,0,20,12+7*cos(a+i*2),i===1?gold:jade);
  } else if (n===4) {
    for (let i=0;i<4;i++) {
      const f=a+i*PI/2;
      dart(c,-12+28*cos(f),21*sin(f),.45*sin(f));
    }
  } else if (n===5) {
    leaves(c,-7,0,5,-a,20+8*p);
    star(c,-7,0,9,gold);
  } else if (n===6) {
    for (let i=0;i<6;i++) {
      const f=a+i*PI/3;
      thorn(c,-7+22*cos(f),20*sin(f),13,6,i%2?gold:jade);
    }
  } else if (n===7) {
    for (let i=0;i<7;i++) star(c,10-i*10,19*sin(a+i*.78),4+i%2,i%2?gold:mint);
  } else if (n===8) {
    for (let s=-1;s<=1;s+=2) ring(c,-9+15*s,0,18,9+6*p,s*.43*w,s>0?jade:gold);
  } else {
    for (let i=-4;i<=4;i++) dart(c,26-Math.abs(i)*(8+4*p),i*7,.08*i,.71);
  }
  if (shift) {
    for (let s=-1;s<=1;s+=2) dart(c,23-16*p,s*(21+8*w),.38*s,.83);
    if (n===1 || n===5) ring(c,-21,0,7,20+5*w,0,gold);
    else bolt(c,-21,0,.61);
  } else if (n===1) {
    for (let s=-1;s<=1;s+=2) vane(c,0,0,-32,s*3,-58,s*(8+8*p),6,gold);
  } else if (n===2 || n===3 || n===9) {
    star(c,9,0,4+3*p,gold);
  } else bolt(c,4,0,.8);
}

function punctuation(c,k,t,p,w,shift) {
  const a=t*turn;
  switch (k) {
    case 36: // Backtick and tilde. A twisting pennant.
      vane(c,16,0,-22,-34*w,-58,-17,10);
      if (shift) vane(c,16,0,-22,34*w,-58,17,10,mint);
      break;
    case 37: // Hyphen and underscore. Low skimming arrows.
      vane(c,3,0,-29,0,-63,0,9,mint);
      if (shift) dart(c,8,19-7*p,.13);
      for (let s=-1;s<=1;s+=2) vane(c,6,s*6,-12,s*11,-46,s*(8+6*w),4,gold);
      break;
    case 38: // Equal and plus. Twin rails or a forward burst.
      if (shift) {
        leaves(c,-10,0,4,w*.34,29);
        star(c,-10,0,13+p*7);
        dart(c,28,0,0,1.4);
      } else broadside(c,10+4*p,0,.82);
      return;
    case 39: case 40: { // Brackets. Opening and closing leaf gates.
      const s=k===39?1:-1;
      const x=-16+s*p*12;
      ring(c,x,0,23,26,.23*w,shift?gold:mint,s>0?1.24:-1.9,s>0?5.04:1.9);
      if (shift) ring(c,x-s*10,0,14,17,.5*w,jade,s>0?1.43:-1.7,s>0?4.85:1.7);
      for (let d=-1;d<=1;d+=2) thorn(c,x+8*s,23*d,17,6);
      break;
    }
    case 41: // Backslash and vertical bar. A long scythe sweeps across.
      vane(c,-44,-24,14,0,8,33,10,mint);
      if (shift) vane(c,-8,-36,27,0,-8,36,12,gold);
      bolt(c,-7,0,.93,.32+.24*w);
      return;
    case 42: // Semicolon and colon. Two orbiting seed pods.
      for (let s=-1;s<=1;s+=2) {
        const x=-10+s*10*w;
        ring(c,x,s*15,8,8,0,gold);
        star(c,x,s*15,7);
      }
      if (!shift) vane(c,-10+10*w,20,-28,32,-49,28,8);
      break;
    case 43: // Apostrophe and quotes. Comet plumes.
      vane(c,6,0,-4,-36,-37,-24+9*w,13);
      if (shift) vane(c,-16,0,-21,-29,-62,-16+7*w,10,mint);
      break;
    case 44: // Comma and less-than. A deep hooked return.
      ring(c,-21,4,24,19,a*.24,jade,.4,4.79);
      vane(c,-45,-6,-46,-24,-61,-16*w,12,mint);
      if (shift) thorn(c,-18,0,23,27,gold);
      break;
    case 45: // Period and greater-than. A single closing sun.
      ring(c,0,0,14+10*p,14+10*p,0,mint);
      star(c,0,0,16+7*w,gold);
      if (shift) thorn(c,31,0,21,29);
      dart(c,26,0,0,1.34);
      return;
    case 46: // Slash and question mark. A low sweep or a curling eddy.
      if (shift) {
        ring(c,-6,-4,24,24,-.7+w*.45,mint,-PI,1.2);
        star(c,-11,19,8,gold);
      } else vane(c,-50,27,-12,-24,12,-30,12);
      bolt(c,-6,0,.96,-.34*p);
      return;
    case 47: // Space. A word-ending gust breaks the formation into a fan.
      for (let s=-1;s<=1;s+=2) {
        vane(c,20,0,-18,46*s,-56,s*(14+11*p),13);
        dart(c,-3+12*w,s*21,.16*s,1.14);
      }
      bolt(c,1,0,1.11);
      return;
  }
  bolt(c,2,0,shift ? .79 : .98);
}

export function drawArrow(c,m,t,full) {
  const p=sin(PI*t), w=sin(turn*t), k=m.index;
  c.save();
  c.lineJoin='round';
  c.lineCap='round';
  if (m.hand<0) c.scale(1,-1);
  if (k<26) {
    if (m.shift) escort(c,k,t,p);
    alphabet(c,k,t,p,w,full);
  } else if (k<36) numberRow(c,k-26,t,p,w,m.shift);
  else punctuation(c,k,t,p,w,m.shift);
  if (full) star(c,11+7*sin(t*turn*1.5),0,2.2+2.7*p);
  c.restore();
}
