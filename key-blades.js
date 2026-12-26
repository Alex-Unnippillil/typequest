// Vanguard • the edges, split fuller and ruby in the crossguard echo
// Phoenix Requiem. Positions are relative to the moving sword, in units
// of 1/20 of the shot radius. All the small cuts share the flight clock.
const {PI,sin,cos}=Math;
const tau=PI*2;
const ink='#560f24', ruby='#fa183c', coral='#ff674e', gold='#ffce68', ivory='#fffdea';

// Static inlays. No gradients, bitmaps or per-frame path objects.
const sword=[
  [ink,-41,0,-36,-4,-24,-3,-25,-12,-13,-5,10,-5,30,0,10,5,-13,5,-25,12,-24,3,-36,4],
  [ruby,-39,0,-35,-2,-18,-2,-12,-4,10,-4,28,0,8,4,-13,4,-18,2,-35,2],
  [ivory,-17,0,-11,-3.3,11,-3.3,29,0,9,1.8,-10,2.2],
  [gold,-37,0,-34,-2,-32,0,-34,2,-37,0,-22,0,-23,-10,-15,-3,-12,0,-15,3,-23,10,-22,0],
  [ink,-22,0,-18,-4,-13,0,-18,4],
  [ivory,-20,0,-18,-2,-16,0,-18,2],
  [coral,-10,0,9,-1,22,0,9,.5],
];
const dagger=[
  [ink,-20,0,-12,-3,-11,-7,-6,-4,7,-3,21,0,7,3,-6,4,-11,7,-12,3],
  [ruby,-18,0,-5,-3,8,-2,20,0,6,2.5,-6,3],
  [gold,-16,0,-11,-5,-6,0,-11,5],
  [ivory,-10,0,-5,-2,18,0,-5,1],
];
const buckler=[
  [ink,-17,-17,-3,-14,6,-19,16,-8,11,10,-4,20,-18,9,-14,-1],
  [gold,-15,-15,-3,-12,6,-17,14,-8,9,9,-4,18,-16,8,-12,-1],
  [ruby,-12,-12,-3,-10,6,-14,12,-7,7,8,-4,15,-13,7,-10,-1],
  [ink,-8,0,-2,-10,7,0,-2,11],
  [ivory,-12,-1,-3,-3,-2,-9,0,-3,8,0,0,2,-2,9,-4,2],
];
const feather=[
  [ink,-32,-14,-14,-12,1,-1,-10,2,-22,-1,-16,-4,-27,-6,-21,-8],
  [ruby,-30,-13,-14,-11,0,-1,-10,1,-19,-1,-14,-5,-24,-6,-18,-8],
  [gold,-26,-11,-15,-10,-2,-1,-16,-7],
  [ivory,-24,-11,-15,-9,-7,-4],
];
const thunder=[
  [ink,-52,-13,-13,-13,-18,-3,22,-1,-30,15,-24,3,-44,3,-39,-4],
  [ruby,-49,-12,-15,-12,-20,-2,20,-1,-28,13,-22,2,-42,2,-37,-4],
  [ivory,-44,-10,-19,-10,-24,0,16,-1,-25,10,-19,2,0,0,-32,2,-27,-6],
];
const hammer=[
  [ink,-41,-2,-13,-3,-11,-19,-1,-15,9,-21,13,-12,11,11,8,20,-2,15,-13,18,-13,3,-41,2],
  [ruby,-39,-1,-11,-2,-10,-16,0,-13,8,-18,11,-12,9,10,7,17,-2,13,-11,16,-11,2,-39,1],
  [ivory,8,-18,10,-11,8,11,7,17,3,10,4,-11],
  [gold,-13,0,-2,-10,4,0,-2,10],
  [ink,-9,0,-2,-6,2,0,-2,6],
  [ivory,-6,0,-2,-3,0,0,-2,3],
];

function metal(c,art,x,y,angle,s=1,sy=s) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(s,sy);
  for (let j=0;j<art.length;j++) {
    const p=art[j];
    c.fillStyle=p[0];
    c.beginPath();
    c.moveTo(p[1],p[2]);
    for (let i=3;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
    c.closePath();
    c.fill();
  }
  c.restore();
}

function flash(c,x,y,r,color=ivory) {
  c.fillStyle=color;
  c.beginPath();
  c.moveTo(x-r,y);
  c.lineTo(x-r*.16,y-r*.19);
  c.lineTo(x,y-r*1.32);
  c.lineTo(x+r*.16,y-r*.19);
  c.lineTo(x+r,y);
  c.lineTo(x+r*.16,y+r*.19);
  c.lineTo(x,y+r*1.32);
  c.lineTo(x-r*.16,y+r*.19);
  c.fill();
}

// Each slash tapers to hairline tips. Flip its bevel on a return stroke.
function cut(c,x,y,a,sx=1,sy=sx) {
  c.save();
  c.translate(x,y);
  c.rotate(a);
  c.scale(sx,sy);
  c.beginPath();
  c.moveTo(-21,-31);
  c.quadraticCurveTo(52,-1,-14,31);
  c.quadraticCurveTo(24,-2,-21,-31);
  c.fillStyle=ruby;
  c.fill();
  c.strokeStyle=ink;
  c.lineWidth=1.6;
  c.stroke();
  c.beginPath();
  c.moveTo(-15,-28);
  c.quadraticCurveTo(41,-1,-10,28);
  c.quadraticCurveTo(30,-1,-15,-28);
  c.fillStyle=ivory;
  c.fill();
  c.restore();
}

// A double-edged fire trail between a fixed tang and a moving flame.
function flame(c,x,y,dx,dy,heat,size=1) {
  for (let i=0;i<2;i++) {
    const s=(i?3:7)*size;
    c.fillStyle=i?gold:ruby;
    c.beginPath();
    c.moveTo(x,y);
    c.bezierCurveTo(x+dx*.24,y-heat-s,x+dx*.7,y+dy+heat-s,x+dx,y+dy);
    c.bezierCurveTo(x+dx*.7,y+dy+heat+s,x+dx*.24,y-heat+s,x,y);
    c.fill();
  }
}

function fan(c,x,y,angle,spread,count,size) {
  for(let i=0;i<count;i++) {
    const a=angle+spread*(i-(count-1)*.5);
    metal(c,dagger,x+cos(a)*size*13,y+sin(a)*size*13,a,size);
  }
}
function wing(c,x,y,a,s) {
  metal(c,feather,x,y,a,1,s);
  metal(c,feather,x+3,y,a+.51*s,.8,.87*s);
}
function wheel(c,x,y,a,s) {
  for(let j=0;j<3;j++) cut(c,x,y,a+tau*j/3,s,s*.66);
}
function pair(c,x,y,a,s=1) {
  metal(c,dagger,x,y,a,s);
  metal(c,dagger,x,-y,-a,s);
}

// The half-beat b opens the guard. The return u extends on approach.
// Letters are authored independently so common words have a recognizable
// order of strikes, even when a new volley starts before this one lands.
function letter(c,key,t,b,u,w) {
  switch(key) {
    case 'a': // Rising sun
      cut(c,0,0,.74-1.36*u,1,.89);
      metal(c,dagger,2,10-19*u,.6-1.23*u,.86); break;
    case 'b': // Backswing
      metal(c,sword,-6,0,tau*t-.47,.84);
      cut(c,-6,0,tau*t-1.6,.77,.64); break;
    case 'c': // Counter-cut
      cut(c,-18,0,-.53+.79*u,.81,.84);
      cut(c,4,0,.4-.59*u,1.03,.91); break;
    case 'd': // Dawn shield
      metal(c,dagger,6+4*u,0,0);
      metal(c,buckler,-10+7*b,0,-.5+.62*u,1.07); break;
    case 'e': // Eagle
      wing(c,-7,1,.57*b,1); wing(c,-7,-1,-.57*b,-1);
      metal(c,sword,-3,0,0,.9); break;
    case 'f': // Fork
      fan(c,-16,0,.14*w,.13+.64*b,3,1.05); break;
    case 'g': // Golden guard
      metal(c,sword,-8,0,-1.23+.45*u,.85);
      metal(c,dagger,-5,0,.38-.3*u,1.28); break;
    case 'h': // Forge hammer
      cut(c,-4,0,-.28+.76*u,.67,.8);
      metal(c,hammer,0,7-14*b,-.54+.74*u,1.08); break;
    case 'i': // Incision
      flame(c,-60,0,60,0,6*w,.8);
      metal(c,sword,-8+6*u,0,0,1.14,.7+u*.5); break;
    case 'j': // Closing jaws
      pair(c,-2,14*(1-u),-.86+.79*u,1.16); break;
    case 'k': // Kingfisher
      metal(c,feather,-9,6,1.15-.62*u,.96);
      metal(c,sword,-7,5,.56-.82*u,1.05);
      cut(c,0,5,-.87+.39*u,.83,.59); break;
    case 'l': // Lightning
      metal(c,thunder,0,0,.3*w);
      flash(c,18,5*w,6+4*b); break;
    case 'm': // Meteor
      flame(c,-50,-23+7*w,54,28,15*w,1.38);
      metal(c,hammer,2,b*11,.62-.36*u,.82);
      flash(c,8,b*11,7); break;
    case 'n': // Helix
      pair(c,-6,14*w,.45*cos(t*tau),1.12);
      metal(c,dagger,10,0,0,.82); break;
    case 'o': // Wheel of fire
      wheel(c,-4,0,t*tau,.91);
      flash(c,-4,0,10+4*b); break;
    case 'p': // Plumed lance
      wing(c,-11,0,.32+.39*b,1);
      metal(c,feather,-6,0,-.32,.68,-.64);
      metal(c,sword,-3,0,-.15*w,1,1.3); break;
    case 'q': // Quickstep
      cut(c,-10,0,PI+.66*w,.86,.88);
      metal(c,sword,-1,0,.8*(1-u)-.27,.93); break;
    case 'r': // Red tide
      flame(c,-50,-18,55,18,21*w);
      flame(c,-52,18,57,-18,-21*w);
      cut(c,0,0,.3*w,1.23,.82); break;
    case 's': // Serpent
      flame(c,-54,0,61,9*w,28*cos(t*tau),1.25);
      metal(c,dagger,8,9*w,.66*cos(t*tau)); break;
    case 't': // Trident
      pair(c,-6,8+10*b,-.28*u,.87);
      metal(c,sword,0,0,0,.98); break;
    case 'u': // Undercut
      cut(c,-7,2,1.22-.63*u,.77,.93);
      metal(c,dagger,-1,11-12*u,-1.15+.65*u); break;
    case 'v': // Flying wedge
      pair(c,-4,8+6*b,-.32-.39*b,1.17);
      flash(c,14,0,5+3*b); break;
    case 'w': // Windmill
      fan(c,-6,0,t*tau,tau/4,4,1.03);
      flash(c,-6,0,6); break;
    case 'x': // Crosscut
      pair(c,-1,0,.86-.35*u,1.36);
      flash(c,0,0,11*b); break;
    case 'y': // Rising fork
      metal(c,hammer,-13,0,.24*w,.86);
      fan(c,-1,0,0,.6+.83*b,2,.88); break;
    case 'z': // Thunderclap
      metal(c,thunder,-16,-8,.22*u,.78);
      metal(c,thunder,6,7,-.26*u,.9,-.81); break;
  }
}

// Numerals march in formations. A shifted symbol is its own technique,
// e.g. 3 is a fan of swords while # is a tightening portcullis.
function mark(c,key,t,b,u,w) {
  switch(key) {
    case '0':
      cut(c,-5,0,PI+.33*w,.97,.77);
      cut(c,4,0,.33*w,.97,.77);
      flash(c,0,0,9*b); break;
    case '1':
      metal(c,sword,-3,0,-1.22*(1-u),.96,1.42);
      flash(c,20*u,-18*(1-u),5); break;
    case '2':
      pair(c,-11,13-5*u,.13*w,1.16);
      cut(c,6,0,0,.97,.78); break;
    case '3':
      fan(c,-14,0,.46*w,.98,3,.95); break;
    case '4':
      cut(c,-11,0,.45-.85*u,.74,.89);
      fan(c,-6,0,.16*w,.49,4,.96); break;
    case '5':
      fan(c,-6,0,t*PI,tau/5,5,.93);
      metal(c,buckler,-6,0,-t*PI,.44); break;
    case '6':
      wheel(c,-11,0,-t*PI,.81);
      metal(c,dagger,7,0,-w*.25,1.09); break;
    case '7':
      cut(c,1,-5,-1+.85*u,.87,.72);
      metal(c,hammer,1,8,1.16-.57*u,.72); break;
    case '8':
      wheel(c,-2,-13,t*PI,.59);
      wheel(c,-2,13,-t*PI,.59); break;
    case '9':
      flame(c,-48,22,53,-26,-30*b);
      wheel(c,2,-4,t*PI,.8); break;
    case '!':
      metal(c,sword,-12,-2,-.52+.8*u,.95);
      flash(c,19,0,9+4*b); break;
    case '@':
      cut(c,-3,0,t*tau,.95,.88);
      cut(c,-1,0,PI-t*tau,.61,.55);
      metal(c,dagger,3,0,0,.8); break;
    case '#':
      pair(c,-6,9+9*(1-u),0,1.16);
      metal(c,dagger,-16,0,1.2+.5*u);
      metal(c,dagger,4,0,-1.2-.5*u); break;
    case '$':
      flame(c,-39,19,51,-32,25*w);
      metal(c,sword,-4,-4,1.24+.33*w,.75); break;
    case '%':
      metal(c,sword,-2,0,-1.14+.76*u,.97);
      wheel(c,-17,-12,PI*t,.34);
      wheel(c,11,11,-PI*t,.36); break;
    case '^':
      cut(c,-4,-1,-PI*.5+.36*w,.91,.93);
      fan(c,-3,8,-1.48,.8*b,2,.94); break;
    case '&':
      metal(c,thunder,0,-3,.32-.63*u,.9);
      cut(c,-12,0,t*PI,.78,.8); break;
    case '*':
      fan(c,-3,0,-PI*t,tau/6,6,.84);
      flash(c,-3,0,8+6*b); break;
    case '(':
      cut(c,-4,0,PI+.31*w,1,.93);
      metal(c,buckler,3,0,-.35*w,.75); break;
    case ')':
      cut(c,6,0,-.49*w,1,.91);
      metal(c,buckler,-6,0,.24*w,.74); break;
    case '-':
      metal(c,sword,-6,0,0,1.1,.72);
      flash(c,-19+41*u,-2,7); break;
    case '_':
      flame(c,-60,9,70,-2,8*w);
      metal(c,sword,-2,5,.19-.29*u,1.1,.9); break;
    case '=':
      pair(c,-4,14-6*u,0,1.41); break;
    case '+':
      metal(c,hammer,-4,0,.4*w,1.04);
      metal(c,sword,-4,0,PI/2+.4*w,.81); break;
    case '[':
      pair(c,-8,20-9*b,-.14,.9);
      metal(c,buckler,-17,0,.45*w); break;
    case ']':
      pair(c,-10,15+5*w,.19,.92);
      metal(c,buckler,5,0,-.23*w); break;
    case '{':
      wing(c,-12,1,-.23+.58*b,1);
      metal(c,hammer,0,0,-.2+.45*u); break;
    case '}':
      wing(c,-14,-1,.27-.63*b,-1);
      cut(c,2,0,.56-u,.92,.83); break;
    case '/':
      cut(c,-6,0,-.89+.72*u,1.27,.61);
      metal(c,dagger,-5,0,-.83,1.34); break;
    case '\\':
      cut(c,0,0,.31+u*.59,.93,.77);
      metal(c,sword,-3,0,.68,.93); break;
    case '|':
      metal(c,sword,-4,0,1.6+w*.18,.83);
      cut(c,-5,1,0,1.06,.91); break;
    case ';':
      metal(c,buckler,-8,-8,.3*w,.85);
      cut(c,3,10,1.05-.86*u,.69,.59); break;
    case ':':
      pair(c,-5,14+6*w,.46*u);
      flash(c,13,0,8*b); break;
    case "'":
      metal(c,feather,7,0,.55*w,1.35,1.18);
      metal(c,dagger,4,-2,-.68+.59*u,.98); break;
    case '"':
      pair(c,-3,9+6*b,-.38,.92);
      pair(c,-28,6+6*b,-.2,.64); break;
    case ',':
      flame(c,-44,19,53,-21,-22*b,1.13);
      metal(c,dagger,7,0,.21-.85*u,1.03); break;
    case '<':
      fan(c,1,0,PI+.33*w,.56+.66*b,2,1.09);
      flash(c,8,0,8); break;
    case '.':
      wheel(c,0,0,PI*t,.64+.23*b);
      metal(c,buckler,2,0,.38*w,.67); break;
    case '>':
      cut(c,1,0,.08*w,.92,.82);
      fan(c,-17,0,0,.83*(1-u),2,.88); break;
    case '?':
      cut(c,-4,-1,-.49+1.46*u,1,.79);
      metal(c,feather,4,8,-.6*u,1,-1); break;
    case '`':
      metal(c,dagger,-11,12*b,-1.23+.74*u);
      cut(c,2,1,1.7*t,.74,.72); break;
    case '~':
      flame(c,-57,-10,72,19,27*w);
      flame(c,-57,10,72,-19,-27*w);
      metal(c,dagger,9,0,.46*cos(t*tau)); break;
    default: // Space closes a word with the Vanguard's winged greatsword.
      wing(c,-12,0,.76-.43*b,1);
      wing(c,-12,0,-.76+.43*b,-1);
      cut(c,9,0,.26*w,.88,.93);
      metal(c,sword,-2,0,0,1.1,1.23);
  }
}

export function drawBlade(c,m,t,full) {
  const b=sin(t*PI), u=t*t*(3-2*t), w=sin(t*tau);
  c.save();
  c.lineJoin='round';
  c.scale(1,m.hand);
  // A short draw before the tip extends helps repeated, symmetric cuts
  // read as a second stroke on the opposite hand.
  c.translate(-4*(1-u),1.8*b);
  if (m.index<26) {
    // Capital letters add a second set of blades. Their initial orbit
    // unwinds into a narrow escort as the main weapon approaches impact.
    if (m.shift) {
      const a=(m.index%7-3)*.18*(1-u);
      pair(c,-30+10*w,13+12*b,.27*w+a,.69);
      c.rotate(.1*w);
    }
    letter(c,m.base,t,b,u,w);
  } else mark(c,m.char,t,b,u,w);
  if (full) {
    const phase=m.index*.72;
    flash(c,-39-14*t,12*sin(phase+9*t),2.8*b,gold);
    flash(c,13+7*u,8*cos(phase+6*t),3.6*b);
  }
  c.restore();
}
