// A second pass on the actual projectile spline. Two tapered ribbons
// cross at the moving projectile, leaving its level glyph in the foreground.
const {sin,cos,PI,min,max} = Math;
export function spellTrails(c,e,t,unit) {
  const knight=e.hero.id==='vanguard', mage=e.hero.id==='arcanist';
  const reach=knight ? .246 : mage ? .312 : .369;
  const span=min(t,reach);
  const scale=unit*(1+.22*e.power+(e.hot ? .27 : 0));
  const height=scale*(mage ? 12 : knight ? 8 : 5.5);
  const run=e.endX-e.x, rise=e.endY-e.y;
  const magnitude=scale*(knight ? 3.9 : mage ? 2.2 : 1.4);
  const tail=t-span;
  c.save();
  c.globalCompositeOperation='lighter';
  for(let strand=0;strand<2;strand++) {
    const sign=(strand===0 ? -1 : 1)*e.hand;
    c.beginPath();
    for(let j=0;j<=24;j++){
      const f=j<=12 ? j/12 : (24-j)/12;
      const u=t-f*span;
      const amp=sin(PI*f);
      const phase=e.turn+f*PI*2.9-t*6;
      const ribbon=knight ? f*(1-f)*4*(1+f) : mage ? sin(phase)*amp : amp*(.44+1.4*f);
      const offset=height*sign*ribbon;
      const edge=(j<=12 ? -1 : 1)*amp*magnitude*(1-f*.56);
      const x=e.x+u*run;
      const y=e.y+u*rise-e.lift*u*(1-u)+offset+edge;
      if(j===0)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.closePath();
    c.globalAlpha=min(.72,(.45+.11*e.power)*span/reach);
    c.fillStyle=strand ? e.hero.deep : e.hero.color;
    c.fill();
    if(e.power || e.hot) {
      c.strokeStyle=strand ? e.hero.color : '#fffae1';
      c.lineWidth=scale*.65;
      c.globalAlpha*=.82;
      c.stroke();
    }
  }
  // Flying cinders, paired orbiting pearls, or the receding fletching
  // of the arrow. Use a single path for all the small detached lights.
  const sparks=4+e.power*2+Number(e.hot)*2;
  c.fillStyle=e.hero.color;
  c.globalAlpha=min(1,t*8)*.84;
  c.beginPath();
  for(let j=0;j<sparks;j++){
    const f=(j+.4)/sparks;
    const u=tail+span*f;
    const phase=e.turn+j*4.69+t*6;
    const dx=height*(1-f*.62);
    const x=e.x+u*run;
    const y=e.y+u*rise-e.lift*u*(1-u)+sin(phase)*dx*(knight ? 2.37 : 1.52);
    const r=scale*(.6+f*1.62);
    if(mage){
      c.moveTo(x+r,y); c.arc(x,y,r,0,2*PI);
    } else {
      const s=j%2 ? 1 : -1;
      c.moveTo(x+r,y);
      c.lineTo(x-r,y-r);
      c.lineTo(x-r*(knight ? 2 : 5),y+r*(knight ? 3*cos(phase) : 2*s));
      c.lineTo(x-r,y+r);
      c.closePath();
    }
  }
  c.fill();
  c.restore();
}
