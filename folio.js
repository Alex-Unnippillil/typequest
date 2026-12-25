// The book lives in the same 224-unit frame as the opening astrolabe.
// Its spine is the origin. The outside face of each board is 176 × 232.
const brass='#edc780', binding='#101010', ink='#030303';
const {cos,sin,PI}=Math;

function wash(c,w,h,...stops) {
  const g=c.createLinearGradient(0,0,w,h);
  for (const [at,color] of stops) g.addColorStop(at,color);
  return g;
}

function cover(c,compass,hero) {
  c.save();
  c.fillStyle=wash(c,176,232,[0,'#292929'],[.48,'#101010'],[1,ink]);
  c.fillRect(0,0,176,232);
  c.strokeStyle=brass;
  c.lineWidth=1.7;
  c.strokeRect(1,1,174,230);
  c.strokeRect(19,8,149,216);
  c.lineWidth=.8;
  c.strokeRect(23,12,141,208);
  c.fillStyle=wash(c,15,0,[0,ink],[.4,'#474643'],[1,ink]);
  c.fillRect(0,2,15,228);
  for(const y of [11,20,205,214]) {
    c.fillStyle=brass; c.fillRect(0,y,15,6);
    c.fillStyle='#955d30'; c.fillRect(0,y+4,15,2);
  }
  c.translate(93.5,116);
  for(const sx of [1,-1]) for(const sy of [1,-1]) {
    c.save();
    c.scale(sx,sy);
    c.beginPath();
    c.moveTo(74,107);c.lineTo(74,77);c.lineTo(67,88);
    c.lineTo(67,92);c.lineTo(59,100);c.lineTo(55,100);c.lineTo(44,107);
    c.fillStyle=brass;c.fill();
    c.beginPath();c.moveTo(70,62);c.lineTo(48,84);c.lineTo(35,84);c.lineTo(15,104);c.stroke();
    c.translate(55,89);c.rotate(PI/4);
    c.fillRect(-3,-3,6,6);
    c.restore();
  }
  c.strokeStyle='#bb9052';
  c.beginPath();c.moveTo(0,-94);c.lineTo(66,0);c.lineTo(0,94);c.lineTo(-66,0);c.closePath();c.stroke();
  for (let i=0;i<48;i++) {
    c.fillStyle=i%6 ? '#cb9d59' : hero.color;
    c.fillRect(-.65,-54,1.3,i%6 ? 3 : 7);
    c.rotate(PI/24);
  }
  c.fillStyle=ink;
  c.beginPath();c.arc(0,0,51,0,2*PI);c.fill();c.stroke();
  if (compass?.naturalWidth) c.drawImage(compass,-61,-61,122,122);
  else {
    for(let i=0;i<8;i++){
      c.rotate(PI/4);
      c.beginPath();c.moveTo(-8,0);c.lineTo(0,i%2?-56:-39);c.lineTo(8,0);
      c.fillStyle=brass;c.fill();
    }
  }
  c.rotate(PI/4);c.fillStyle=hero.color;c.fillRect(-8,-8,16,16);
  c.fillStyle='#fff8db';c.fillRect(-8,-8,7,7);
  c.restore();
}

// Draw in spine-to-fore-edge order. Only the binding is mirrored. The map
// is one continuous plate, so the ship and its course meet across the fold.
function spread(c,plate,left) {
  c.fillStyle=binding;c.fillRect(0,0,176,232);
  c.strokeStyle=brass;c.lineWidth=2;c.strokeRect(1,1,174,230);
  for(let n=6;n>=0;n-=2) {
    c.fillStyle=n?'#d4a160':'#ffedc2';
    c.fillRect(0,6+n,166+n*.6,219);
    c.strokeStyle='#7c4829';c.lineWidth=.9;
    c.strokeRect(0,6+n,166+n*.6,219);
  }
  if (plate) {
    c.save();
    if (left) c.transform(-1,0,0,1,166,0);
    c.drawImage(plate,left?0:768,0,768,1024,0,6,166,219);
    c.restore();
  } else {
    c.fillStyle='#8b6649';
    for(let i=0;i<15;i++) c.fillRect(20,31+i*12,i%5===4?65:125,1.3);
  }
  c.fillStyle=wash(c,166,0,[0,'#44250ec7'],[.05,'#8b542951'],[.18,'#f6d58400'],
    [.89,'#ebc07600'],[1,'#97663540']);
  c.fillRect(0,6,166,219);
}

// The loose guard sheet follows the front board. Its tip trails the spine,
// bending the ruling and the two edges together as the vellum lifts.
function flyleaf(c,t) {
  if(t>=1)return;
  c.save();
  // Thin vellum transmits more of the ink below it as it settles.
  const opacity=Math.min(1,(1-t)*3.3);
  c.globalAlpha*=opacity*opacity*(3-2*opacity);
  const bend=sin(PI*t);
  const point=(u,y)=>{
    const a=PI*t-.62*u*bend;
    c.lineTo(164*u*cos(a),y-74*u*sin(a)-bend*15*u*(1-u));
  };
  c.beginPath();
  for(let i=0;i<=16;i++)point(i/16,8);
  for(let i=16;i>=0;i--)point(i/16,224);
  c.closePath();
  c.fillStyle=wash(c,164*cos(PI*t),-74*bend,[0,'#d7ae70'],[.2,'#ffeac0'],[.78,'#ffefcd'],[1,'#dbaf77']);c.fill();
  c.lineWidth=1.6;c.strokeStyle='#af783b';c.stroke();
  c.lineWidth=1;c.strokeStyle='#97643286';
  for(let i=0;i<15;i++) {
    c.beginPath();
    for(let j=1;j<=(i%5===4?7:11);j++)point(j/13,32+i*12);
    c.stroke();
  }
  c.restore();
}

export function drawFolio(c,hero,plate,compass,{hinge,leaf,release}) {
  // Oblique projection about the spine. A turning board rises toward the
  // reader, passes edge-on, then exposes the inside of its front cover.
  const a=PI*hinge, width=cos(a), lift=sin(a);
  c.save();
  c.translate(-88*(1-hinge),-236+10*lift);
  c.transform(1,0,-.052*(1-hinge),1,0,0);
  c.lineJoin='round';
  c.fillStyle=hero.deep;c.strokeStyle=ink;c.lineWidth=1.5;
  c.beginPath();c.moveTo(16,222);c.lineTo(34,222);
  c.lineTo(38+lift*18,261+release*13);c.lineTo(27+lift*15,253+release*9);
  c.lineTo(18+lift*12,265+release*12);c.closePath();c.fill();c.stroke();
  spread(c,plate,false);
  if (width>0) flyleaf(c,leaf);
  if (Math.abs(width)>.002) {
    c.save();
    c.transform(width,-.35*lift,0,1,0,-8*(1-hinge));
    if(width>0)cover(c,compass,hero);
    else spread(c,plate,true);
    c.restore();
  }
  if (width<=0) flyleaf(c,leaf);
  c.restore();
}
