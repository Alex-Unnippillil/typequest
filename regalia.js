// Individually registered landmarks on the illustrated sheets, measured
// in 160 × 180 centred cells. Keep lighting on the object or fastening,
// away from faces, even when the silhouette is off-centre in the cell.
export const regalia = [
  // Gold fibula, staff, walking stick, document, folio, prism, book, belt.
  [77,36,5,'clasp'],[46,42,5,'glint'],[50,56,3,'glint'],[83,104,4,'seal'],
  [69,56,5,'seal'],[49,42,8,'glint'],[71,82,4,'seal'],[54,69,5,'clasp'],
  // Visva-Bharati volume, bamboo, watch chain, lotus, belt, diary, Pascaline, flute.
  [80,51,5,'seal'],[61,56,5,'glint'],[71,71,3.5,'clasp'],[80,42,10,'sun'],
  [70,73,4,'clasp'],[69,65,4,'seal'],[87,63,6,'glint'],[80,53,4,'glint'],
  [71,44,5,'clasp'],[69,49,6,'sun'],[52,70,4,'seal'],[44,39,6,'glint'],
  [66,98,11,'sun'],[69,59,5,'clasp'],[65,87,4,'seal'],[85,88,5,'seal'],
  [64,45,14,'sun'],[64,95,4,'glint'],[77,74,4,'glint'],[82,48,5,'clasp'],
  [85,35,5,'clasp'],[57,46,6,'glint'],[103,52,3.4,'clasp'],[70,67,6,'seal'],
  [72,48,5,'clasp'],[76,65,4,'seal'],[69,60,5,'glint'],[81,75,4,'clasp'],
  [63,60,4,'glint'],[48,36,5,'glint'],[47,48,7,'sun'],[70,68,4.5,'clasp'],
  [74,55,5,'seal'],[75,47,5,'clasp'],[70,70,5,'clasp'],[71,61,4,'seal'],
  [86,46,4,'clasp'],[87,58,11,'sun'],[55,40,5,'glint'],[88,78,5,'seal'],
  [60,53,6,'sun'],[54,54,7,'glint'],[68,69,5,'seal'],[61,58,5,'seal'],
  [38,31,6,'glint'],[62,52,6,'glint'],[74,66,6,'seal'],[71,59,5,'glint'],
  [76,48,5,'clasp'],[59,48,7,'sun'],[43,95,4,'glint'],[74,44,5,'sun'],
  [63,47,5,'glint'],[86,68,5,'seal'],[69,38,8,'glint'],[90,56,4,'clasp'],
];

// This pass is baked once into the existing high-resolution costume
// canvas. The same static model appears on stage and in the level book.
export function illuminate(c,index,magic,w,h) {
  const [x,y,r,kind]=regalia[index];
  const {color,accent}=magic;
  const scale=h/180;
  const gold='#f9c969', pale='#fff5ca', dark='#2a1623';
  c.save();
  c.globalCompositeOperation='source-atop';
  const cloth=c.createLinearGradient(0,0,w,h);
  cloth.addColorStop(0,accent+'36');
  cloth.addColorStop(.34,color+'08');
  cloth.addColorStop(.65,'#0f113110');
  cloth.addColorStop(.89,'#18204547');
  cloth.addColorStop(1,color+'62');
  c.fillStyle=cloth;
  c.fillRect(0,0,w,h);
  c.translate(w/2+(x-80)*scale,y*scale);
  c.scale(scale*r,scale*r);
  const light=c.createRadialGradient(0,0,0,0,0,5);
  light.addColorStop(0,accent+'bc');
  light.addColorStop(.24,color+'60');
  light.addColorStop(1,color+'00');
  c.fillStyle=light;
  c.fillRect(-5,-5,10,10);
  c.lineJoin='round';
  function cut(points,tint,outline,width) {
    c.beginPath();
    for(const pt of points) c.lineTo(...pt);
    c.closePath();
    c.fillStyle=tint;c.fill();
    if (outline) { c.lineWidth=width;c.strokeStyle=outline;c.stroke(); }
  }
  function circle(size,tint,weight) {
    c.beginPath();
    c.arc(0,0,size,0,Math.PI*2);
    c.strokeStyle=tint;c.lineWidth=weight;c.stroke();
  }
  if (kind==='clasp' || kind==='seal') {
    if (kind==='seal') c.rotate(-.22);
    else {
      // Two gold links under the shoulder pin.
      for (let i=0;i<2;i++) {
        c.beginPath();
        c.moveTo(-.35,.32);
        c.quadraticCurveTo(-1.84,1.89+i*.96,-3.9,.36+i*.34);
        c.lineWidth=.3;c.strokeStyle=dark;c.stroke();
        c.lineWidth=.155;c.strokeStyle=gold;c.stroke();
      }
    }
    const n=kind==='clasp'?8:4;
    for (let i=0;i<n;i++) {
      c.rotate(2*Math.PI/n);
      cut([[0,-.36],[.33,-.76],[0,-1.32],[-.33,-.76]],gold,dark,.13);
      cut([[0,-.52],[.25,-.77],[0,-1.06]],pale);
    }
    circle(.68,dark,.55);
    circle(.68,pale,.24);
    cut([[0,-.59],[.55,-.06],[0,.61],[-.53,-.06]],color,dark,.1);
    cut([[0,-.56],[.51,-.06],[0,.07],[-.51,-.06]],accent);
    cut([[0,.07],[.51,-.06],[0,.61]],'#1016368c');
  } else if (kind==='sun') {
    circle(1.2,dark,.2);
    circle(1.18,gold,.11);
    for(let i=0;i<12;i++) {
      c.rotate(Math.PI/6);
      cut([[.92,0],[1.13,-.12],[i%3===0 ? 1.59:1.29,0],[1.13,.12]],i%2?accent:pale);
    }
  }
  if (kind!=='glint') c.translate(-.26,-.31);
  const k=kind==='glint'?1.28:.61;
  c.scale(k,k);
  cut([[0,-1.18],[.13,-.16],[1,0],[.13,.13],[0,1.16],[-.14,.15],[-1,0],[-.14,-.16]],pale);
  c.restore();
}
