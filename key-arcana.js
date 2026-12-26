// The Arcanist's spellbook. Geometry is in staff-crystal units, facing
// right. Each attack samples the shot's own clock, including after a stall.
const {sin,cos,PI}=Math;
const turn=2*PI;
const ink='#281349', dusk='#673ab2', iris='#ae70ff', lilac='#e3c2ff';
const ivory='#fffff2', gold='#ffd477';

// Compile the engraved plates only on first use. One silhouette, an ink
// edge, a lit bevel and a core. Multiple parts can share a single plate.
function plate(outline,bevel,core,base=iris,edge=dusk) {
  let shape,shade,light;
  return (c,x,y,angle=0,sx=1,sy=sx)=>{
    if (!shape) {
      shape=new Path2D(outline);
      shade=bevel && new Path2D(bevel);
      light=core && new Path2D(core);
    }
    c.save();
    c.translate(x,y);
    if (angle) c.rotate(angle);
    if (sx!==1 || sy!==1) c.scale(sx,sy);
    c.strokeStyle=ink;
    c.lineWidth=2.8;
    c.stroke(shape);
    c.fillStyle=base;
    c.fill(shape);
    if (shade) {c.fillStyle=edge;c.fill(shade);}
    if (light) {c.fillStyle=ivory;c.fill(light);}
    c.restore();
  };
}

const star=plate('M-16 0L-4-4 0-20 4-4 16 0 4 4 0 20-4 4Z',
  'M0 0V-20L4-4ZM0 0V20L-4 4ZM0 0H16L4 4ZM0 0H-16L-4-4Z',
  'M-10 0L-2-2 0-11 2-2 10 0 2 2 0 11-2 2Z',lilac);
const ray=plate('M-40 0L-6-5 26 0-6 5Z','M-40 0H26L-6 5Z','M-28 0L-5-2 21 0-5 2Z');
const jewel=plate('M-12 0L0-19 12 0 0 19Z','M-12 0H12L0 19ZM0-19L12 0 0-4Z',
  'M-9 0L0-14 6 0 0 9Z',lilac);
const butterfly=plate('M4 0Q7-18-21-25Q-30-13-15-9Q-26-1-15-1L-19-5Q-6-1 4 0Z',
  'M-22-22Q-19-10-4-5Q-13-9-22-22ZM-17-16L-9-13-6-9Z',
  'M-18-21Q-4-18 2-3Q-5-13-18-21Z');
const moon=plate('M-14-19Q26 0-14 19Q5 0-14-19Z','M-11-16Q9 0-10 16Q17 0-11-16Z',
  'M-7-15Q23 0-7 15Q15 0-7-15Z',lilac);
const dragon=plate('M-38-20L-12-16-24-25 2-16 14-4 25 1 17 8 4 5 13 10 6 15-9 11-24 15-15 4-33 1-21-8Z',
  'M-34-17L-7-11 5-4 17 0 0 5-16 9-7 2-27 0-10-5ZM-20-22L3-10 11-5Z',
  'M-11-8L6-2-2 0ZM3 5L16 7 17 4 23 2 17 10ZM-16 7L-7 3-1 5Z');
const frost=plate('M-2 1V-10L-9-18-3-16 0-25 3-16 9-18 2-10V1Z',
  'M0-25L3-16 9-18 2-10V1H0Z','M-1-2V-10L-6-16 0-13 6-16 1-10V-2Z',lilac);
const swirl=plate('M-27-3Q-4-30 15-9Q0-15-7 0Q-12 11 3 11Q-17 16-14 0L-11-7Z',
  'M-27-3Q-6-24 5-14Q-12-12-14 1Z','M-23-5Q-7-24 12-11Q-3-17-11-6Z');
const glass=plate('M-17-19H17L13-12 4 0 13 12 17 19H-17L-13 12-4 0-13-12Z',
  'M-13-14H13L1 0 13 14H-13L-1 0Z','M-9-11H9L0 0ZM-10 14L0 8 10 14ZM0 1L1 6H-1Z',gold,iris);
const icicle=plate('M-38-5L-29-11-17-5 25 0-27 9-40 3Z','M-40 3L-28 0 25 0-27 9ZM-28 0L-29-11-38-5Z',
  'M-32-8L-18-4 21 0-25 0Z',lilac,iris);
const wardKey=plate('M-20-13L-5-11 0-3H24V8H18V3H14V7H9V3H0L-5 11-20 13-30 0Z',
  'M-18-10L-9-8-4 0-9 8-18 10-26 0Z','M-20 0L-14-7-8 0-14 7ZM0-1H22V1H0Z',lilac,dusk);
const flash=plate('M-49 5L-15-15-19-4 10-8 3-2 29 4-8 6-1 0-29 10-26-1Z',
  'M-29 10L-1 0-8 6 29 4 2-4-14-1Z','M-39 2L-18-10-23 0 6-6 0 0 22 3-5 4 0-1-26 5-23-3Z');
const comet=plate('M-43-15L-10-12-15-17 6-12 17-2 12 11 2 15-10 10-27 3-19 2Z',
  'M-25-9L-6-9 8-6 11 5-1 12-9 7-3 3Z','M-9-4L1-9 10-3 8 7 1 10-10 3-1 1ZM-32-12L-12-9-8-5Z');
const petal=plate('M0 1Q-14-6-7-16L0-23 7-16Q14-6 0 1Z',
  'M0 1L-3-14 0-23 7-16Q14-6 0 1Z','M0 1L-3-11 0-18 3-11Z');
const prism=plate('M-20-14L18-6-10 22Z','M-20-14L0 0-10 22ZM-20-14L18-6 0 0Z',
  'M-12-8L11-5-6 11Z',lilac,iris);
const quill=plate('M-39-13Q-12-24 1-3L8 9 23 16 1 13-22 9-11 6-33 3-24-1-36-3Z',
  'M-39-13L9 11-22 9-11 6-33 3-24-1-36-3Z','M-36-12L-9-8-14-6 22 16Z');
const codex=plate('M-23-16Q-11-18 0-11Q11-18 23-16L20 16Q9 12 0 18Q-9 12-20 16Z',
  'M-20-14L-3-10-1 14-18 12ZM20-14L3-10 1 14 18 12Z',
  'M-16-8L-5-5-5-2-16-5ZM-16 0L-5 3-5 6-16 3ZM7 0L12-8 16 0 12 8Z',gold,dusk);
const feather=plate('M14 0Q7-26-35-22L-19-13-29-11-10-5-23-4-8 0Z',
  'M-30-19L10-3-8 0-23-4-10-5-29-11-19-13Z','M-25-20Q-6-20 10-3L-10-14Z',lilac,iris);
const twig=plate('M-33 0L-13-6-10-17-18-25-7-20-4-10 8-21 12-32 14-21 21-23 12-16-2-1Z',
  'M-32 0L-9-5 12-19 2-1Z','M-24-1L-7-7 14-21-3-4Z');
const mask=plate('M-26-19L-5-11 0-16 5-11 26-19 15-8 14 4 0 17-14 4-15-8Z',
  'M0-12L12-5 9 6 0 16-9 6-12-5Z','M-15-6L-2 0-7 3ZM15-6L2 0 7 3ZM0 0L3 7 0 14-3 7Z');
const crown=plate('M-17-11L-5-3 0-18 6-4 18-11 12 10H-12Z','M-12-4L-4 1 0-10 4 1 12-4 9 6H-9Z',
  'M-3 1L0-5 3 1 0 6ZM-12 7H12V9H-12Z',gold,dusk);

// Keep high-contrast outlines on both the sunlit and night scenes.
function line(c,tint,width) {
  c.strokeStyle=ink;
  c.lineWidth=width+2;
  c.stroke();
  c.strokeStyle=tint;
  c.lineWidth=width;
  c.stroke();
}
function orbit(c,x,y,w,h,angle,tint=gold,width=1.7) {
  c.beginPath();
  c.ellipse(x,y,w,h,angle,0,turn);
  line(c,tint,width);
}
function sphere(c,x,y,r,tint=ivory) {
  c.beginPath();
  c.arc(x,y,r,0,turn);
  c.fillStyle=tint;
  c.fill();
}
function sparks(c,x,y,n,r,a,size,tint=gold) {
  c.save();
  c.translate(x,y);
  c.rotate(a);
  c.beginPath();
  for (let i=0;i<n;i++) {
    c.moveTo(r-size,0);
    c.lineTo(r,-size*.54);
    c.lineTo(r+size,0);
    c.lineTo(r,size*.54);
    c.closePath();
    c.rotate(turn/n);
  }
  c.fillStyle=tint;
  c.fill();
  c.restore();
}
function ribbons(c,y,phase,twins=false) {
  const h=y*cos(phase);
  c.beginPath();
  c.moveTo(-58,h);
  c.bezierCurveTo(-32,-3*y,-23,3*y,0,0);
  if (twins) {
    c.moveTo(-58,-h);
    c.bezierCurveTo(-32,3*y,-23,-3*y,0,0);
  }
  line(c,twins?lilac:gold,2);
}

function letters(c,key,t,a,full) {
  const p=sin(PI*t);
  switch (key) {
    case 'a': // Astrolabe. The nested dial overtakes its compass needle.
      orbit(c,0,0,19,19,0);
      if(full) sparks(c,0,0,8,19,-a,4);
      star(c,0,0,a,1.52,1.36);
      break;
    case 'b': { // Butterfly, folding at the spine.
      const lift=.38+.65*Math.abs(sin(1.7*a));
      butterfly(c,0,0,.24,lift,1);
      butterfly(c,0,0,-.24,lift,-1);
      jewel(c,0,0,PI/2,.43,.92);
      break;
    }
    case 'c': // Two moons chasing a solitary star.
      moon(c,-20+11*t,0,.32*sin(a),.9,1.42);
      moon(c,3+10*t,0,-.24*sin(a),1.12,1);
      star(c,-3,0,a,.48);
      break;
    case 'd': // Breathing dragon.
      dragon(c,-5,1,.22*cos(a));
      ray(c,19,5+3*cos(a),.07,.48,.55+p);
      if(full) sparks(c,-17,0,4,18,-a,3);
      break;
    case 'e': { // Corona emerges as the moon passes over it.
      const size=13+3*p;
      sphere(c,1,0,size+2,ivory);
      sphere(c,1,0,size,iris);
      sphere(c,10-16*t,0,size-2,ink);
      sparks(c,1,0,10,size+4,a*.45,3+3*p,lilac);
      star(c,11-17*t,-11,0,.5);
      break;
    }
    case 'f':
      c.rotate(a*.54);
      for(let i=0;i<6;i++) {frost(c,0,0,0,.65+.31*p);c.rotate(PI/3);}
      jewel(c,0,0,a,.52);
      break;
    case 'g': // Gravity well.
      c.rotate(-a);
      swirl(c,0,0);
      swirl(c,0,0,PI);
      sphere(c,0,0,8,ivory);
      sphere(c,0,0,6,ink);
      if(full) sparks(c,0,0,3,16+9*cos(a),a*2,4);
      break;
    case 'h':
      glass(c,0,0,PI*t);
      if(full) sparks(c,0,0,4,24,-a,4);
      break;
    case 'i': {
      const gap=6+12*p;
      icicle(c,-6,gap,.24-.5*t,.64,.56);
      icicle(c,-6,-gap,-.24+.5*t,.64,.56);
      icicle(c,1,0,.08*sin(a));
      break;
    }
    case 'j':
      ribbons(c,12,a);
      jewel(c,2,0,.4*sin(a),1.17,.94);
      if(full) orbit(c,2,0,19,9,-a);
      break;
    case 'k':
      wardKey(c,0,0,-.58+1.16*t);
      if(full) orbit(c,10,0,7,18,-a,iris,2.4);
      break;
    case 'l':
      flash(c,0,0,.18*sin(3*a),1,.65+.56*p);
      if(full) star(c,2,-3,-a,.54);
      break;
    case 'm': // Meteor swarm, pulled into a single impact.
      comet(c,-18,-14*p,.18+.26*t,.45);
      comet(c,-27,19*p,-.21,.55);
      comet(c,4,0,.21*sin(a));
      break;
    case 'n': // Night bloom.
      c.rotate(-a*.45);
      for(let i=0;i<5;i++) {petal(c,0,0,.23,.63+.42*p,.92);c.rotate(turn/5);}
      star(c,0,0,a,.66);
      break;
    case 'o': // Orrery.
      orbit(c,0,0,25,7,.5*a,lilac,2);
      orbit(c,0,0,25,7,.5*a+PI/2);
      sphere(c,21*cos(a),21*sin(a),3.7,gold);
      jewel(c,0,0,a,.7);
      break;
    case 'p': // Light refracting through a triangular lens.
      c.beginPath();
      c.moveTo(-57,0);c.lineTo(0,0);
      for(let i=-1;i<=1;i++){c.moveTo(0,0);c.lineTo(24,i*20*p);}
      line(c,lilac,2);
      prism(c,0,0,-a*.5);
      break;
    case 'q':
      ribbons(c,10*sin(a),a);
      quill(c,-4,0,.36*cos(a));
      star(c,17,14+7*cos(a),a,.44);
      break;
    case 'r': // Unsealed grimoire.
      codex(c,0,4*p,.18*sin(a),.64+.4*p,1);
      sparks(c,0,-9,4,10+10*t,-a,3,lilac);
      break;
    case 's': { // Serpent undulates up the path of the wand.
      c.beginPath();
      for(let i=0;i<=16;i++) c.lineTo(-54+i*4,12*sin(i*.58-a));
      line(c,iris,6);
      c.lineWidth=1.7;c.strokeStyle=ivory;c.stroke();
      const y=12*sin(16*.58-a);
      jewel(c,12,y,PI/2+.5*cos(16*.58-a),.59,.83);
      break;
    }
    case 't': // Tempest, one circulating front on each plane.
      for(let i=0;i<4;i++){
        const phase=a+i*1.37;
        orbit(c,-12+i*7,4*sin(phase),5+i,10+4*i,.32*cos(phase),i===3?ivory:iris,2.6);
      }
      break;
    case 'u':
      icicle(c,0,0,0,1.19,1.45);
      for(let i=0;i<3;i++) orbit(c,-19+i*11,0,4,16-4*i,.48*sin(2*a+i),gold,2);
      break;
    case 'v':
      orbit(c,-10,0,7+8*p,27,-.28,lilac,3);
      ray(c,-5+13*t,9*p,-.24+.33*t,.77,1);
      ray(c,-5+13*t,-9*p,.24-.33*t,.77,1);
      break;
    case 'w': // Wingbeats.
      feather(c,1,0,.11*sin(a),1,.48+.53*p);
      feather(c,1,0,-.11*sin(a),1,-.48-.53*p);
      star(c,3,0,0,1.29,.65);
      break;
    case 'x':
      ray(c,0,0,-1.05+.85*t,.98,1.23);
      ray(c,0,0,1.05-.85*t,.98,1.23);
      star(c,0,0,-a,.52);
      break;
    case 'y':
      twig(c,-1,0,.09*cos(a),1,.6+.4*p);
      twig(c,-1,0,-.09*cos(a),1,-.6-.4*p);
      star(c,-4,0,-a,.8);
      if(full) sparks(c,0,0,6,25,a*.23,4);
      break;
    case 'z':
      c.rotate(a);
      for(let i=0;i<3;i++){flash(c,0,0,.54,.58,.62);c.rotate(turn/3);}
      sphere(c,0,0,5);
      break;
  }
}

// The number row binds a family of constellations. The outer stones
// alternate between convergence and expansion, tracing a different orbit.
function numbers(c,k,t,a,full) {
  const p=sin(PI*t);
  switch(k) {
    case 0:
      orbit(c,0,0,15+8*p,19-7*p,0,iris,5);
      orbit(c,0,0,12+8*p,16-7*p,0,ivory);
      sparks(c,0,0,4,17,a,4);
      break;
    case 1:
      ray(c,0,0,0,1,1+1.5*p);
      star(c,-21+24*t,0,a,.67);
      break;
    case 2:
      ribbons(c,17*cos(a),a,true);
      jewel(c,4,13*sin(a),-a*.31,.66);
      jewel(c,4,-13*sin(a),a*.31,.66);
      break;
    case 3:
      c.rotate(-a);
      for(let i=0;i<3;i++){prism(c,0,-12,a,.54);c.rotate(turn/3);}
      break;
    case 4:
      star(c,0,0,0,1.44,1.25);
      sparks(c,0,0,4,12+11*p,a+PI/4,7);
      break;
    case 5:
      c.rotate(a);
      c.beginPath();
      for(let i=0;i<5;i++){c.lineTo(0,-24);c.rotate(2*turn/5);}
      c.closePath();
      line(c,lilac,2.7);
      star(c,0,0,-a,.57);
      break;
    case 6:
      c.rotate(a*.47);
      for(let i=0;i<6;i++){jewel(c,0,-17,.32,.48,.44);c.rotate(PI/3);}
      sphere(c,0,0,5+3*p);
      break;
    case 7:
      comet(c,5,0,.61*(.5-t),.75);
      sparks(c,-10,0,7,14+8*p,a*.73,5,lilac);
      break;
    case 8:
      orbit(c,-10,0,14,9,.51*cos(a),iris,3);
      orbit(c,10,0,14,9,-.51*cos(a),lilac,3);
      star(c,21*sin(a),7*sin(a*2),a,.51);
      break;
    case 9:
      c.beginPath();
      for(let i=-4;i<=4;i++) {
        c.moveTo(0,0);
        c.quadraticCurveTo(-30,9*sin(a)+i*3,-48+3*Math.abs(i),i*(4+2*p));
      }
      line(c,iris,1.6);
      star(c,1,0,-.43*a,1.43,1);
      break;
  }
  if(full) sphere(c,-8-19*p,-7*cos(a),2.5,gold);
}

function marks(c,base,t,a,full) {
  const p=sin(PI*t);
  switch(base) {
    case '`':
      quill(c,-5,-6,1.1*t-.32,.82);
      jewel(c,8,10*p,-a,.48);
      break;
    case '-':
      ray(c,-1,0,0,1.18,.48+p);
      ray(c,-15,-9*p,0,.72,.56);
      if(full) ray(c,-17,9*p,0,.5,.52);
      break;
    case '=':
      ray(c,0,13-8*p,.14*sin(a));
      ray(c,0,-13+8*p,-.14*sin(a));
      jewel(c,-6,0,-a,.5);
      break;
    case '[':
      moon(c,-14,0,PI-.58*cos(a),1.15,1.28);
      jewel(c,6*t,0,.34*a,.79);
      break;
    case ']':
      moon(c,7,0,.51*cos(a),1.16,1.3);
      star(c,-13,0,-a,.75);
      break;
    case '\\':
      ray(c,0,0,.39+.5*p,.98,1.6);
      sparks(c,0,0,3,22,a,5);
      break;
    case ';':
      comet(c,-18,9*p,-.93*t,.76);
      star(c,5,-10*p,a,.58);
      break;
    case "'":
      jewel(c,0,-7*p,.5-.95*t,1,1.22);
      if(full) sparks(c,0,0,3,20,-a,4);
      break;
    case ',':
      moon(c,-3,0,-1.8+p,1.2,.94);
      star(c,9,-6,-a,.64);
      break;
    case '.':
      sphere(c,0,0,19,ink);
      sphere(c,0,0,16,iris);
      sphere(c,0,0,10+4*p,lilac);
      star(c,0,0,.26*a,.8+.31*p);
      break;
    case '/':
      icicle(c,-4,2,-.46-.33*t,.95,1.31);
      star(c,10,-13*p,a,.69);
      break;
    case ' ': // The pause between words opens the archmage's diadem.
      orbit(c,-2,0,24,8,.27*sin(a),lilac,2);
      crown(c,0,1-6*p,0,1.21,1);
      star(c,0,13,a,.48);
      break;
  }
}

// Shifted punctuation and numerals have their own silhouettes. Use the
// actual sign here so an accent on the number row can change the spell.
function symbols(c,ch,t,a,full) {
  const p=sin(PI*t);
  switch(ch) {
    case '~':
      ribbons(c,22*cos(a),a,true);
      petal(c,8,1,PI/2+.48*sin(a),1.35,1);
      break;
    case '!':
      flash(c,-7,14*p,-.54+.6*t,.81,.73);
      flash(c,-7,-14*p,.54-.6*t,.81,-.73);
      star(c,10,0,.3*a,.94);
      break;
    case '@':
      orbit(c,0,0,24,9+7*p,.2*sin(a),lilac,2.7);
      sphere(c,8*sin(a),0,11,ink);
      jewel(c,8*sin(a),0,0,.58,.5);
      break;
    case '#':
      c.rotate(a*.41);
      for(let i=0;i<4;i++){
        ray(c,0,7+3*p,0,.68,.68);
        c.rotate(PI/2);
      }
      sphere(c,0,0,4);
      break;
    case '$':
      swirl(c,0,-4,.17*sin(a));
      swirl(c,0,4,PI+.17*sin(a));
      jewel(c,0,0,-.2*cos(a),.56,1.51);
      break;
    case '%':
      c.rotate(a*.5);
      for(let i=0;i<2;i++) {
        sphere(c,13,0,11,dusk);
        orbit(c,13,0,11,11,0,lilac);
        star(c,13,0,-a,.56);
        c.rotate(PI);
      }
      break;
    case '^':
      for(let i=-1;i<=1;i++)icicle(c,-3,0,i*(.16+.58*p),.92,.75);
      break;
    case '&':
      orbit(c,0,0,10,24,.65+.34*sin(a),iris,3);
      orbit(c,0,0,10,24,-.65-.34*sin(a),gold,2);
      star(c,0,0,a,.69);
      break;
    case '*':
      star(c,0,0,a,1.44);
      star(c,0,0,PI/4-a*.44,1.1);
      sparks(c,0,0,8,24+2*p,a,4);
      break;
    case '(':
      moon(c,0,4*p,PI-.5*t,1.53,1.18);
      jewel(c,11,-6*p,PI*t,.77);
      break;
    case ')':
      moon(c,4,-7*p,.43*t,1.21,1);
      moon(c,4,7*p,-.43*t,1.21,-1);
      sphere(c,-4,0,6);
      break;
    case '_':
      ray(c,-11,11,0,1.2,.9);
      icicle(c,-18,3,1.41,.45+p*.29,.6);
      icicle(c,4,3,1.32,.42+.16*p,.79);
      break;
    case '+':
      ray(c,0,0,0,1,1.1);
      ray(c,0,0,PI/2,.75,1.1);
      jewel(c,0,0,a,.83);
      break;
    case '{':
      codex(c,-13,0,.28*sin(a),.83);
      petal(c,-3,0,PI/2+.24*sin(a),.9,1.24);
      break;
    case '}':
      crown(c,-8,6,-.25,.94);
      butterfly(c,10,0,1.05*t,1,-1);
      butterfly(c,10,0,-1.05*t,1,1);
      break;
    case '|':
      wardKey(c,0,0,PI/2+.2*sin(a),1,.81);
      star(c,0,-14,-a,.68);
      break;
    case ':':
      jewel(c,0,14*p,a,.74);
      jewel(c,0,-14*p,-a,.74);
      sparks(c,0,0,4,23,-a,6);
      break;
    case '"':
      prism(c,-13,-5*p,a,.81);
      prism(c,11,5*p,PI-a,.81);
      break;
    case '<':
      feather(c,5,0,-.22*p,.88,1);
      icicle(c,3,10,-.52*t,.9,.85);
      break;
    case '>':
      feather(c,3,0,.22*p,.88,-1);
      flash(c,-3,-7,.32*t,.93,.76);
      break;
    case '?':
      mask(c,0,2,.21*sin(a));
      star(c,-3,-14*p,-a,.55);
      break;
  }
  if(full) sparks(c,-4,0,3,24+3*p,a*.45,3,gold);
}

// Shifted keys cast through a second, gilded plane. Let each seal bank
// through the gate from the reverse side. Mirroring is local to the shot.
export function drawArcana(c,m,t,full) {
  const a=t*turn;
  const hand=m.hand;
  c.save();
  c.lineJoin='round';
  c.lineCap='round';
  c.scale(1,hand);
  c.translate(0,2*sin(a));
  if (m.shift && m.index>=26) {
    symbols(c,m.char,t,a,full);
  } else if (m.shift) {
    const tilt=.35*cos(a+m.index*.47);
    orbit(c,-22+11*t,0,8,26,tilt,gold,2.4);
    if(full) sparks(c,-22+11*t,0,6,23,-a*.64,5,gold);
    c.rotate(.15*sin(a+m.index));
    letters(c,m.base,t,-a,full);
  } else if (m.index<26) letters(c,m.base,t,a,full);
  else if (m.index<36) numbers(c,m.index-26,t,a,full);
  else marks(c,m.base,t,a,full);
  c.restore();
}
