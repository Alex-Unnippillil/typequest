// A second depth plane between each panorama and the travelled path.
// One unit is 1% of a standing hero. All movement is a function of shot
// time, so late frames, skipping ahead and portrait resizes need no replay.
const {sin,cos,PI} = Math;
const tau = 2*PI;
const ink = '#201329', brass = '#a35727', gold = '#ffbb51', light = '#fff2ab';

function fill(c,color,...xy) {
  c.beginPath();
  c.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2) c.lineTo(xy[i],xy[i+1]);
  c.fillStyle = color;
  c.fill();
}

function disc(c,x,y,r,color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x,y,r,0,tau);
  c.fill();
}

function ring(c,r,width,color) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(0,0,r,0,tau);
  c.stroke();
}

function glow(c,r,color) {
  const g = c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,light);
  g.addColorStop(.31,color+'b8');
  g.addColorStop(1,color+'00');
  c.fillStyle = g;
  c.fillRect(-r,-r,r*2,r*2);
}

function pole(c,width,h,color) {
  c.fillStyle = ink;
  c.fillRect(-width/2,-h,width,h);
  c.fillStyle = color;
  c.fillRect(-width*.3,-h,width*.59,h);
  c.fillStyle = gold;
  c.fillRect(width*.27,-h,width*.09,h);
  c.translate(0,-h);
}

// The cloth falls behind the pole. Folds propagate from the seam to the hem.
function standard(c,a) {
  pole(c,6,104,'#853728');
  fill(c,brass,0,-20,-6,-5,0,3,6,-5);
  fill(c,light,0,-20,0,1,5,-5);
  for (let i=0;i<14;i++) {
    const t = i/14, wave = a*2-t*7;
    const x = -3-i*3.5, y = t*(5+5*sin(wave));
    const y2 = (t+1/14)*(5+5*sin(wave-.5));
    const r = cos(wave);
    fill(c,r<-.23?'#811733':r>.56?'#ea3934':'#b31f36',
      x+.5,y+2,x-3.5,y2+2,x-3.5,y2+40,x+.5,y+40);
    fill(c,gold,x+.4,y+3,x-3.5,y2+3,x-3.5,y2+4.5,x+.4,y+4.5);
    fill(c,gold,x+.4,y+35,x-3.5,y2+35,x-3.5,y2+37,x+.4,y+37);
  }
  c.translate(-21,22+2*sin(a*2-2.6));
  ring(c,7,1.45,gold);
  fill(c,light,0,-11,2,-2,10,0,2,2,0,11,-2,2,-10,0,-2,-2);
}

// Ribbed silk lanterns on a swaying bronze bracket.
function lantern(c,a) {
  pole(c,8,99,'#722f29');
  fill(c,ink,-38,-6,-19,-3,6,-6,8,3,-28,6);
  fill(c,gold,-38,-6,-23,-4,8,-6,6,-4,-22,-2);
  fill(c,'#622636',-24,4,-3,20,-3,14,-15,4);
  c.translate(-27,3);
  c.rotate(.17+.19*sin(a*1.5));
  pole(c,1.7,-12,brass);
  c.translate(0,15);
  glow(c,39,'#ff9b28');
  disc(c,0,0,16,'#a82e28');
  disc(c,0,0,14,'#ff5a25');
  c.save();
  c.scale(.61,1);
  disc(c,0,0,15,'#ffb93c');
  disc(c,0,0,11,light);
  c.restore();
  for (let i=-3;i<=3;i++) {
    const w = i*i<7?14:10;
    c.fillStyle = '#b83c2b88';
    c.fillRect(-w,i*4,w*2,1);
  }
  c.fillStyle = ink;
  c.fillRect(-8,-17,16,4);
  c.fillRect(-8,13,16,4);
  c.fillStyle = gold;
  c.fillRect(-7,16,14,2);
  c.translate(0,18);
  c.rotate(.24*sin(a*2));
  fill(c,'#ec3724',0,0,-5,17,3,17);
  disc(c,0,4,2.5,light);
}

function airship(c,a) {
  c.translate(0,-93+4*sin(a));
  c.scale(.82,.82);
  c.rotate(.053*sin(a*1.75));
  fill(c,'#7eb3cf',-48,10,-82,14,-38,8,-109,4,-32,2);
  fill(c,'#d4e3ef',-57,-4,-73,-17,-58,8,-52,9);
  fill(c,brass,-57,-4,-22,2,13,3,58,-7,38,13,21,18,-36,17);
  fill(c,ink,-52,0,-27,5,25,6,50,-1,32,13,18,16,-31,14);
  for(let i=-3;i<=3;i++) disc(c,i*9,9,1.6,light);
  fill(c,gold,-48,4,-32,13,21,14,42,6,31,14,22,16,-32,15);
  fill(c,brass,-32,15,12,17,-15,22,-32,20);
  fill(c,light,35,1,42,-12,64,-17,49,-7);
  c.lineWidth = .8;
  c.strokeStyle = '#4d4673';
  c.beginPath();
  c.moveTo(-54,0);
  c.lineTo(0,-59);
  c.lineTo(53,-4);
  c.stroke();
  for (let i=-1;i<=1;i++) {
    c.save();
    c.translate(i*29,2);
    if (i) c.scale(.64,.69);
    pole(c,3,67,brass);
    fill(c,'#ee542f',1,-3,26,3*sin(a*3),1,5);
    for(let j=0;j<2;j++) {
      const billow = 15+sin(a*2+j-i)*2;
      const y = j*26+7;
      fill(c,gold,-17,y,14,y-3,billow+5,y+8,15,y+19,-17,y+23,-11,y+10);
      fill(c,'#fff8db',-16,y+1,13,y-2,billow+4,y+8,13,y+17,-12,y+19,-9,y+10);
      fill(c,'#bed8e8',-9,y+10,billow+4,y+8,13,y+17,-12,y+19);
      fill(c,'#eaa43e',1,y+2,4,y+8,11,y+9,4,y+11,1,y+17,-1,y+11,-7,y+10,-1,y+8);
      fill(c,light,1,y+5,3,y+9,1,y+14,-1,y+9);
      fill(c,'#916444',-18,y+1,16,y-4,17,y-2,-18,y+2);
    }
    c.restore();
  }
  fill(c,gold,-57,-4,-15,1,24,0,58,-7,25,3,-17,4);
}

function orrery(c,a) {
  pole(c,10,62,'#664785');
  c.rotate(-.43);
  disc(c,0,0,46,'#2516439c');
  ring(c,46,3,brass);
  ring(c,44,1.3,gold);
  for (let i=0;i<3;i++) {
    c.save();
    c.rotate(i*PI/3+a*.34);
    const angle = a*(1+i*.53);
    c.scale(1,.38);
    ring(c,41,2,light);
    c.translate(41*cos(angle),41*sin(angle));
    c.scale(1,1/.38);
    glow(c,12,'#44caff');
    disc(c,0,0,4,'#fffadb');
    c.restore();
  }
  glow(c,30,'#ae5fb6');
  disc(c,0,0,9,light);
}

function gear(c,x,y,r,teeth,angle) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(r/36,r/36);
  ring(c,30,9,'#58232d');
  ring(c,30,5,brass);
  ring(c,33,1.3,gold);
  for(let i=0;i<teeth;i++) {
    c.rotate(tau/teeth);
    c.fillStyle=brass;
    c.fillRect(32,-3,7,6);
    c.fillStyle=gold;
    c.fillRect(33,-3,6,1);
    if(i%3===0) {
      fill(c,'#672c29',0,-5,27,-2,27,2,0,5);
      c.fillRect(0,-3,26,1);
    }
  }
  disc(c,0,0,11,ink);
  ring(c,10,2,gold);
  disc(c,0,0,4,brass);
  c.restore();
}

function clockwork(c,a) {
  pole(c,12,58,'#724332');
  gear(c,0,0,45,18,a*.34);
  gear(c,-59,35,24,9,-a*.68);
  gear(c,55,41,30,12,-a*.51);
}

function sunGate(c,a) {
  pole(c,23,81,'#244572');
  for(let i=0;i<5;i++) {
    const y = i*14+15;
    fill(c,gold,-4,y,0,y-5,4,y,0,y+5);
    fill(c,ink,-2,y,0,y-3,2,y,0,y+3);
  }
  for(const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    c.rotate(-.04+.07*sin(a*1.4));
    for(let i=0;i<9;i++){
      const x = i*5+12;
      fill(c,brass,x,-2,x+7,-4,x+13,18-i*2,x,12-i);
      fill(c,gold,x,-2,x+5,-4,x+11,16-i*2,x,12-i);
    }
    fill(c,ink,10,-5,38,-7,62,-22,54,-6,37,0,10,5);
    fill(c,light,10,-6,38,-8,62,-22,56,-15,38,-6);
    c.restore();
  }
  glow(c,42+3*sin(2*a),'#ff8327');
  disc(c,0,0,16,'#de5224');
  ring(c,17,2,gold);
  disc(c,0,0,12,light);
}

function shrine(c,a) {
  for(const x of [-30,30]) {
    c.fillStyle = '#612135';
    c.fillRect(x-5,-93,10,94);
    c.fillStyle = '#d63a2c';
    c.fillRect(x-3,-93,5,94);
    c.fillStyle = ink;
    c.fillRect(x-7,-19,14,20);
  }
  fill(c,ink,-56,-108,0,-102,56,-108,47,-98,0,-93,-47,-98);
  fill(c,'#f85333',-50,-100,0,-96,50,-100,45,-91,0,-88,-45,-91);
  c.fillStyle = '#9f2830';
  c.fillRect(-45,-79,90,6);
  c.fillStyle = brass;
  c.fillRect(-8,-95,16,19);
  c.fillStyle = ink;
  c.fillRect(-6,-94,12,16);
  c.strokeStyle = gold;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-32,-71);
  c.quadraticCurveTo(0,-51,32,-71);
  c.stroke();
  for(let i=-2;i<=2;i++) {
    c.save();
    c.translate(i*10,-61-i*i);
    c.rotate(.25+.38*sin(a*2+i));
    fill(c,'#fff6e5',-2,0,2,0,2,8,-1,9,3,10,3,17,-1,15,-1,10,-4,8);
    c.restore();
  }
}

// Snowy spires refract a travelling shaft of light.
function prisms(c,a) {
  for(let i=-2;i<=2;i++) {
    c.save();
    c.translate(i*14,6);
    c.rotate(i*.13);
    const h = 119-Math.abs(i)*31;
    fill(c,'#493b95',-15,0,-14,-h+24,0,-h,15,-h+28,13,0);
    fill(c,'#989fff',-13,-h+24,0,-h,4,-h+31,-10,-2);
    fill(c,'#c8faff',0,-h,15,-h+28,4,-h+31);
    fill(c,'#7a75e6',4,-h+31,15,-h+28,13,0);
    fill(c,'#fffaf6',-16,-h+26,0,-h,16,-h+28,0,-h+15);
    c.translate(0,-h+9);
    glow(c,13+10*sin(a*1.5+i),'#96f3ff');
    c.restore();
  }
}

const features = [standard,lantern,airship,orrery,clockwork,sunGate,shrine,prisms];
export function procession(c,w,floor,size,index,progress,travel) {
  const feature = features[Math.floor(index/8)];
  const speed = .83*travel+.17*progress;
  for(let j=0;j<2;j++) {
    const x = w*(.82+j*.73-speed*.655+.02*sin(index*3));
    const height = size*(j ? .66 : .96);
    if (x>w+height || x < -height) continue;
    c.save();
    c.translate(x,floor);
    c.scale(height*.01,height*.01);
    c.globalAlpha = j ? .72 : .86;
    feature(c,progress*tau+index+2*j);
    c.restore();
  }
}
