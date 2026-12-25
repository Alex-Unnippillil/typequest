// Impacts share the projectile's timestamp and the arena's CSS coordinates.
// No particles are integrated from one frame to the next. A slow frame can
// land anywhere in a fan without extending the life of the previous hit.
const { PI, cos, sin, min, max } = Math;
const white = '#fffbef';

// Distribute large and small facets on alternate sides of the incoming
// trajectory. Prefixes of the same table serve ordinary and charged blows.
const facets = Array.from({length:14},(_,i)=>({
  angle:(i%2 ? -1 : 1)*(.22+(i*8%13)*.135),
  distance:.62+(i*11%13)*.039,
  width:.7+(i*3%7)*.096,
  delay:(i*5%11)*.012,
}));

// Shards fly back along the terminal tangent of the actual shot. The taper
// follows the motion, even when the mage's orbits curve away from the bolt.
// All shapes of one color are batched into one path.
export function splinters(c,shot,age,scale,rich) {
  const heavy=shot.power>=2;
  const life=heavy ? .49 : .225;
  if (age<0 || age>=life) return;
  const {hero,hand}=shot;
  const mage=hero.id==='arcanist', bow=hero.id==='ranger';
  const t=age/life, out=t*(2-t);
  const count=rich ? heavy ? 14 : shot.hot ? 8 : 6 : 4;
  const radius=scale*(heavy ? 2.58 : 1.95);
  c.save();
  c.translate(shot.endX,shot.endY);
  c.rotate(Math.atan2(shot.endY-shot.y+shot.lift,shot.endX-shot.x));
  c.scale(radius,radius);
  c.globalAlpha=1-out*.36-t**3*.64;
  for (let layer=0;layer<3;layer++) {
    c.fillStyle=layer===0 ? hero.deep : layer===1 ? hero.color : white;
    c.beginPath();
    for (let i=0;i<count;i++) {
      const seed=facets[i];
      const v=(t-seed.delay)/(1-seed.delay);
      if (v<0) continue;
      const turn=seed.angle*hand;
      const angle=mage ? turn+hand*v*.95 : bow ? turn*.68 : turn;
      const dx=-cos(angle), dy=sin(angle);
      const d=seed.distance*(.07+.93*v*(2-v));
      const x=d*dx, y=d*dy+(mage ? -.17*v : .29*v*v);
      const width=seed.width*(1-v*.75)*(mage ? .064 : bow ? .034 : .042);
      const length=width*(mage ? 1.65 : bow ? 5.3 : 3.7);
      if (mage) {
        const r=length*(layer===0 ? 1.15 : layer===1 ? 1 : .49);
        c.moveTo(x,y-r);
        c.lineTo(x+r*.24,y-r*.24);
        c.lineTo(x+r*.79,y);
        c.lineTo(x+r*.24,y+r*.24);
        c.lineTo(x,y+r);
        c.lineTo(x-r*.24,y+r*.24);
        c.lineTo(x-r*.79,y);
        c.lineTo(x-r*.24,y-r*.24);
      } else {
        // Cut steel catches a broad bevel. Wind arrows have a forked tail.
        const a=layer===0 ? 1.18 : layer===1 ? 1 : .64;
        const side=width*a;
        const reach=length*a;
        c.moveTo(x+dx*reach,y+dy*reach);
        c.lineTo(x-side*dy,y+side*dx);
        c.lineTo(x-reach*dx,y-reach*dy);
        if (bow) c.lineTo(x-.35*reach*dx,y-.35*reach*dy);
        if (layer!==2) c.lineTo(x+side*dy,y-side*dx);
      }
      c.closePath();
    }
    c.fill();
  }
  c.restore();
}

// A steel crescent, a winged arrow or an orbiting star leads each wave.
// Local +X points along the ring in the direction of travel.
function crest(c,id,x,y,a,r) {
  c.save();
  c.translate(x,y);
  c.rotate(a);
  c.scale(r,r);
  c.beginPath();
  if (id==='ranger') {
    c.moveTo(1.5,0);
    c.lineTo(-1.3,-.84);
    c.lineTo(-.68,-.21);
    c.lineTo(-1.7,0);
    c.lineTo(-.68,.21);
    c.lineTo(-1.3,.84);
  } else if (id==='arcanist') {
    for(let i=0;i<8;i++){
      const d=i%2 ? .34 : 1.15;
      c.lineTo(d*cos(i*PI/4),d*sin(i*PI/4));
    }
  } else {
    c.moveTo(1.5,-1.24);
    c.quadraticCurveTo(-.67,.57,-1.69,.94);
    c.lineTo(-.8,.02);
    c.lineTo(-1.09,-.08);
    c.quadraticCurveTo(.35,-.29,1.5,-1.24);
  }
  c.closePath();
  c.lineWidth=.48;
  c.stroke();
  c.fill();
  c.restore();
}

export const wardSpan=shot=>shot.power>=2 ? .565 : .235;

// Split a hit along the *remaining* engraved circle. It is under the
// guardian and clear of the face and passage. Large hits travel farther,
// ordinary hits dissipate before reaching the top of the seal.
export function wardWave(c,shot,age,w,h,phase,rich) {
  const {hero,power,hand}=shot;
  const heavy=power>=2;
  const duration=wardSpan(shot);
  if (age<0 || age>=duration || !w || !h) return;
  const compact=w<=700;
  const radius=min(h*(compact ? .237 : .286),w*.164)*(phase===0 ? 1 : phase===1 ? .945 : .86);
  const y=h*(compact ? .488 : .44);
  const t=age/duration;
  const a=PI+max(-.32,min(.32,(y-shot.endY)/radius));
  const arc=(heavy ? 2.86 : shot.hot ? 1.36 : 1.02)*t*(2-t);
  const tail=max(0,arc-(heavy ? 1.34 : .75)*(1-t*.72));
  const size=min(13,radius*(heavy ? .092 : .066));
  c.save();
  c.translate(.8*w,y);
  c.lineJoin='round';
  c.lineCap='round';
  c.beginPath();
  for(let sign=-1;sign<=1;sign+=2){
    const start=a+sign*tail;
    c.moveTo(cos(start)*radius,sin(start)*radius);
    c.arc(0,0,radius,start,a+sign*arc,sign<0);
  }
  const light=1-t*t;
  c.globalAlpha=.34*light;
  c.strokeStyle=hero.deep;
  c.lineWidth=size*1.34;
  c.stroke();
  c.globalAlpha=.97*light;
  c.strokeStyle=hero.color;
  c.lineWidth=size*.58;
  c.stroke();
  c.strokeStyle=white;
  c.lineWidth=max(.75,size*.18);
  c.stroke();
  if (rich) {
    c.fillStyle=white;
    c.strokeStyle=hero.deep;
    for(let sign=-1;sign<=1;sign+=2){
      const theta=a+sign*arc;
      const angle=hero.id==='arcanist' ? theta+hand*t*PI : theta+sign*PI/2;
      crest(c,hero.id,radius*cos(theta),radius*sin(theta),angle,size*(1-.45*t));
    }
  }
  c.restore();
}
