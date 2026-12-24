import { stageArts } from './stage-arts.js';

// A single seal hangs between hero and ward, then collapses into three
// streams. Its centre uses the stage's own illustrated spell, its filigree
// the hero's palette. Only the arena is painted, never the passage.
const {PI,min,max,sin,cos,abs} = Math;
const tau = 2*PI;
const white = '#fffde4';
const clamp = value => min(1,max(0,value));
const smooth = value => value*value*(3-2*value);

function jewel(c,x,y,r,color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x,y-r);
  c.lineTo(x+r*.46,y);
  c.lineTo(x,y+r);
  c.lineTo(x-r*.46,y);
  c.closePath();
  c.fill();
}

function shine(c,color,width) {
  const a = c.globalAlpha;
  c.globalAlpha = a*.27;
  c.strokeStyle = color;
  c.lineWidth = width*4;
  c.stroke();
  c.globalAlpha = a;
  c.lineWidth = width;
  c.strokeStyle = white;
  c.stroke();
}

// These paths are in units of seal radius. Family-specific motion is
// independent of the hero's weapon, so changing heroes preserves the art.
function filigree(c,pattern,t,color,secondary) {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = .032;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.fillStyle = secondary;
  if (pattern==='crown') {
    for (let i=-3;i<=3;i++) {
      const y = -1.4+.082*abs(i)+.1*sin(t*10-i);
      c.save();
      c.rotate(i*.41);
      c.beginPath();
      c.moveTo(-.18,-.86);
      c.lineTo(0,y);
      c.lineTo(.18,-.86);
      c.fill();
      shine(c,color,.025);
      jewel(c,0,y-.08,.105,white);
      c.restore();
    }
  } else if (pattern==='plume') {
    for (const direction of [-1,1]) {
      c.save();
      c.scale(direction,1);
      c.rotate(-.22*sin(8*t));
      for (let i=0;i<6;i++) {
        c.rotate(.2);
        c.beginPath();
        c.moveTo(.53,-.42);
        c.quadraticCurveTo(1.05,-.5,1.46-i*.08,-1.42+i*.052);
        c.quadraticCurveTo(1.46,-.51,.53,-.42);
        c.fillStyle = i%2 ? color : secondary;
        c.fill();
        shine(c,color,.024);
      }
      c.restore();
    }
  } else if (pattern==='bloom') {
    c.rotate(t*1.36);
    for (let i=0;i<10;i++) {
      const d=1.27+.17*sin(t*8+i*PI);
      c.rotate(tau/10);
      c.beginPath();
      c.moveTo(0,-.56);
      c.quadraticCurveTo(-.51,-1,0,-d);
      c.quadraticCurveTo(.51,-1,0,-.56);
      c.fillStyle=i%2 ? color : secondary;
      c.fill();
      shine(c,color,.026);
    }
  } else if (pattern==='cleave') {
    c.rotate(2.8*t);
    for (let i=0;i<4;i++) {
      c.rotate(PI*.5);
      c.beginPath();
      c.moveTo(.54,-.64);
      c.quadraticCurveTo(1.82,-.49,.86,1.62);
      c.quadraticCurveTo(1.17,.14,.54,-.64);
      c.fill();
      shine(c,color,.03);
    }
  } else if (pattern==='storm') {
    for (let i=0;i<7;i++) {
      c.rotate(tau/7);
      const bend=.32*sin(15*t+i);
      c.beginPath();
      c.moveTo(.6,0);
      c.lineTo(.94,bend);
      c.lineTo(1.11,-.14+bend);
      c.lineTo(1.42,bend+.16);
      c.lineTo(1.86+.35*cos(10*t+i),bend*.22);
      shine(c,color,.045);
    }
  } else if (pattern==='orbit') {
    c.rotate(t*1.36);
    for (let i=0;i<3;i++) {
      c.rotate(PI/3);
      c.beginPath();
      c.ellipse(0,0,1.66,.72,0,0,tau);
      shine(c,color,.025);
      const a=t*8+tau*i/3;
      jewel(c,1.66*cos(a),.72*sin(a),.15,secondary);
      jewel(c,1.66*cos(a),.72*sin(a),.08,white);
    }
  } else if (pattern==='tide') {
    for (let i=-2;i<=2;i++) {
      c.beginPath();
      for (let j=-15;j<=15;j++) {
        const x=j*.14;
        c.lineTo(x,.22*i+sin(x*3-t*9+i*.67)*.23);
      }
      shine(c,i%2 ? color : secondary,.032);
    }
  } else if (pattern==='prism') {
    for (const direction of [-1,1]) {
      c.save();
      c.rotate(direction*(.54+1.41*t));
      c.beginPath();
      for (let i=0;i<3;i++) {
        const a=tau*i/3;
        c.lineTo(1.49*cos(a),1.49*sin(a));
      }
      c.closePath();
      shine(c,direction>0 ? color : secondary,.048);
      c.restore();
    }
  }
  c.restore();
}

export function drawStageCast(c,fx,t,w,h) {
  const {hero,magic,index,phase,texture} = fx;
  const {pattern} = stageArts[index];
  const x=w*.466, y=h*(w<=700 ? .315 : .306);
  const size=min(w*.069,h*.113);
  const appear=1-(1-clamp(t/.24))**3;
  const release=smooth(clamp((t-.47)/.33));
  const r=size*(appear*(1-release)+.11*sin(PI*clamp(t/.59)));
  const alpha=clamp((1-t)*5);
  c.save();
  c.lineCap='round';
  c.lineJoin='round';

  // Travelling trails converge on the airborne seal, break away in
  // staggered order, then meet at the *outside* of the ward.
  const spread=pattern==='tide' || pattern==='storm' ? 2:1;
  for (let i=-1;i<=1;i++) {
    const start=.41+abs(i)*.091;
    const u=clamp((t-start)/.34);
    const cast=t<.3;
    if (!cast && (t<=start || u===1)) continue;
    const head=cast ? clamp(t/.24):u;
    const X=a=>cast ? fx.x+(x-fx.x)*a : x+(fx.endX-x)*a;
    const Y=a=>cast ? fx.y+(y-fx.y)*a+i*size*.61*sin(a*PI) :
      y+(fx.endY-y)*a+i*size*.92*sin(a*PI*spread)-size*.23*sin(a*PI);
    const color=i===0 ? magic.accent:hero.color;
    const sx=X(head), sy=Y(head);
    c.globalAlpha=alpha*(cast?clamp((.3-t)*11):clamp((1-u)*6));
    const tail=max(0,head-.51);
    const fade=c.createLinearGradient(X(tail),Y(tail),sx,sy);
    fade.addColorStop(0,color+'00');
    fade.addColorStop(.62,color);
    fade.addColorStop(1,white);
    c.beginPath();
    for (let j=0;j<=12;j++) {
      const a=tail+(head-tail)*j/12;
      c.lineTo(X(a),Y(a));
    }
    c.strokeStyle=fade;
    c.lineWidth=max(1.4,size*(i===0 ? .077 : .045));
    c.stroke();
    c.drawImage(texture,sx-size*.6,sy-size*.6,size*1.2,size*1.2);
    jewel(c,sx,sy,size*.19,white);
  }
  if (r>.2) {
    c.save();
    c.translate(x,y);
    c.scale(r,r);
    c.globalAlpha=.76;
    c.drawImage(texture,-2,-2,4,4);
    c.globalAlpha=.94;
    filigree(c,pattern,t,hero.deep,magic.accent);
    c.fillStyle='#141028';
    c.beginPath();
    c.arc(0,0,.78,0,tau);
    c.fill();
    shine(c,hero.color,.039);
    c.strokeStyle=magic.accent;
    c.lineWidth=.016;
    c.beginPath();
    c.arc(0,0,.683,0,tau);
    c.stroke();
    c.scale(.0128,.0128);
    magic.draw(c,clamp(t*1.3),false,phase);
    c.restore();
  }
  // Hand the palette from the stage back to the hero as the ward erupts.
  const impact=clamp((t-.69)/.31);
  if (impact>0) {
    const radius=(1-(1-impact)**3)*size*1.7;
    c.translate(fx.endX,fx.endY);
    c.globalAlpha=sin(impact*PI);
    c.beginPath();
    c.ellipse(0,0,radius*.42,radius,.18,0,tau);
    shine(c,magic.color,max(1,size*.043)*(1-.88*impact));
    for(let i=0;i<16;i++) {
      c.rotate(tau/16);
      jewel(c,0,radius*(i%2 ? .66 : 1.12),size*.16,i%2?white:hero.color);
    }
  }
  c.restore();
}
