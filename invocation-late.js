// Chapters V–VIII. Each engraving assembles around a different moving relic.
// Sample directly from the shot clock so the same joints can unwind on impact.
const {PI,cos,sin,abs,min,max} = Math;
const turn = PI*2;
const dark = '#100f28', gold = '#ffda78', ivory = '#fffbe3', brass = '#99502f';
const contours = new Map();

function smooth(t,a=0,b=1) {
  const v=min(1,max(0,(t-a)/(b-a)));
  return v*v*(3-2*v);
}

function at(c,x,y,a,sx,sy,draw) {
  c.save();
  c.translate(x,y);
  c.rotate(a);
  c.scale(sx,sy);
  draw();
  c.restore();
}

function around(c,n,a,draw) {
  c.save();
  c.rotate(a);
  for (let i=0;i<n;i++) {
    draw(i);
    c.rotate(turn/n);
  }
  c.restore();
}

function mirror(c,draw) {
  c.save();
  draw(1);
  c.scale(-1,1);
  draw(-1);
  c.restore();
}

// Only literal paths are cached. Moving vertices use the immediate pen.
function cut(c,d,fill,edge=gold,width=1.2) {
  let p=contours.get(d);
  if (!p) {
    p=new Path2D(d);
    contours.set(d,p);
  }
  if (fill) { c.fillStyle=fill; c.fill(p); }
  if (edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(p); }
}
function pen(c,pts,width=1.3,color=ivory,fill) {
  c.beginPath();
  c.moveTo(...pts[0]);
  for(let k=1;k<pts.length;k++) c.lineTo(...pts[k]);
  if (fill) { c.fillStyle=fill; c.fill(); c.closePath(); }
  c.strokeStyle=color;
  c.lineWidth=width;
  c.stroke();
}
function oval(c,x,y,r,h,paint,edge=gold,w=1) {
  c.beginPath();
  c.ellipse(x,y,r,h,0,0,turn);
  if (paint) { c.fillStyle=paint; c.fill(); }
  if (edge) { c.strokeStyle=edge; c.lineWidth=w; c.stroke(); }
}
function enamel(c,a,b) {
  const g=c.createLinearGradient(-11,-19,10,18);
  g.addColorStop(0,a);
  g.addColorStop(.33,b);
  g.addColorStop(.39,a);
  g.addColorStop(.45,b);
  g.addColorStop(1,dark);
  return g;
}
function jewel(c,x,y,r,color) {
  oval(c,x,y,r,r,dark,ivory,1.3);
  oval(c,x,y,r*.74,r*.74,color,null);
  oval(c,x-r*.28,y-r*.3,r*.24,r*.19,ivory,null);
}
function scroll(c,t,y,r,color) {
  at(c,0,y,0,.05+.95*t,r,()=>{
    cut(c,'M-35 -8 Q0 -4 35 -8 L35 8 Q0 12 -35 8Z',dark,color,1.5);
    mirror(c,()=>{
      cut(c,'M32 -11 H37 V11 H32Z',brass,gold);
      cut(c,'M-1 -2 H27 M4 3 H23',null,ivory,.95);
    });
  });
}
function rays(c,n,a,h,color) {
  around(c,n,a,i=>{
    pen(c,[[0,-28],[-1.6,-34],[0,-34-h*(i%2?.55:1)],[1.6,-34]],.8,gold,color);
  });
}
function leaf(c,x,y,angle,length,paint) {
  at(c,x,y,angle,length,length,()=>{
    cut(c,'M0 0 Q-12 -8 0 -24 Q12 -8 0 0Z',paint,ivory,1);
    cut(c,'M0 -1 V-18 M0 -7 L4 -11 M0 -10 L-3 -14',null,dark,1);
  });
}
function rite(line,draw) {
  return { line, paint(c,t,f) {
    c.save();
    c.lineJoin=c.lineCap='round';
    const growth=smooth(t,.02,.69);
    const flare=smooth(t,.36,.88);
    const glass=enamel(c,f.accent,f.color);
    const steel=enamel(c,gold,brass);
    draw(c,t,f,growth,flare,glass,steel);
    c.restore();
  } };
}

export const lateRites = [
  // 33. The shutters open before the sanctuary birds take flight.
  rite('Can you breach my sanctuary?',(c,t,f,u,v,g,m)=>{
    cut(c,'M-21 30 V-13 L0 -36 21 -13 V30Z',dark,gold,2);
    cut(c,'M-14 29 V-8 Q0 -34 14 -8 V29Z',g,ivory,1.4);
    cut(c,'M0 -19 V26 M-12 -4 H12 M-22 30 H22',null,gold,2);
    cut(c,'M-25 34 H25 M-29 38 H29',null,ivory,1.5);
    cut(c,'M-13 4 L0 19 13 4 M-12 -7 L0 7 12 -7',null,dark,1);
    mirror(c,()=>{
      at(c,15,7,0,1-.86*v,1,()=>cut(c,'M0 22 H-15 V-27 L0 -16Z',m,ivory));
      at(c,8+22*u,17-31*u-4*sin(t*9),-.5*u,.85,.85,()=>{
        cut(c,'M-8 0 L-18 -17 Q-2 -14 4 -2 L12 -3 19 0 10 2 Q3 11 -6 7 L-15 12Z',ivory,dark,1.5);
        at(c,-1,3,-.64*sin(t*15),1,1,()=>cut(c,'M-4 2 Q-16 -2 -10 -22 L-6 -15 -3 -18 3 -1Z',g,ivory,2));
      });
    });
    f.star(0,-29,5+v*3,f.white);
  }),
  // 34. The tree cracks a sheet of blue ice.
  rite('Even ice must yield.',(c,t,f,u,v,g,m)=>{
    cut(c,'M-42 18 L-18 13 -4 18 20 12 41 18 19 37 0 45 -18 39Z',g,ivory);
    mirror(c,s=>{
      at(c,0,17,0,.14+v*.86,.4+.6*v,()=>{
        cut(c,'M0 0 L13 8 20 6 34 12 M14 8 L10 15 14 20 M0 2 L3 24',null,dark,2);
      });
      at(c,0,19,.13*s*sin(t*6),1,.2+.8*u,()=>{
        cut(c,'M-1 3 L1 -59 9 -45 16 -48 12 -29 24 -38 24 -31 38 -33 32 -20 36 -18 16 -7 18 -1 1 -6Z',g,gold);
        cut(c,'M0 -5 L0 -46 M0 -9 L26 -25 M9 -15 L12 -35',null,dark,1.6);
      });
    });
    jewel(c,0,16,5,gold);
  }),
  // 35. A flame blinks open and its reflections follow.
  rite('Which fear follows you?',(c,t,f,u,v,g,m)=>{
    around(c,7,t*.42,i=>{
      const blink=.08+.92*smooth(t,.045*i,.36+i*.06);
      at(c,0,-38,0,1,blink,()=>{
        cut(c,'M-12 0 Q0 -12 12 0 Q0 12 -12 0Z',dark,gold);
        jewel(c,3*sin(t*7+i),0,4,f.color);
      });
    });
    cut(c,'M-16 -18 H16 L20 13 11 23 H-11 L-20 13Z',dark,gold,2);
    cut(c,'M-20 -18 L-9 -26 H9 L20 -18Z M-15 24 H15 L20 28 H-20Z',m);
    at(c,0,13,.16*sin(19*t),1,.5+.5*u,()=>cut(c,'M0 5 Q-18 3 -10 -22 L-5 -16 1 -39 Q20 -12 12 0Z',g,ivory));
    at(c,0,0,0,1,.07+.93*v,()=>{
      cut(c,'M-16 0 Q0 -17 16 0 Q0 17 -16 0Z',ivory,brass);
      jewel(c,4*sin(t*6),0,7,dark);
    });
  }),
  // 36. Three pennants wind around a vibrating instrument.
  rite('Bring these voices into tune.',(c,t,f,u,v,g,m)=>{
    around(c,3,t*.55,i=>{
      at(c,0,-27,.8*(1-u),1,1,()=>{
        cut(c,'M-24 -3 Q-10 -18 21 -11 L12 -5 21 -1 Q-6 -4 -22 12Z',[g,m,f.accent][i],ivory);
        cut(c,'M-18 -3 Q0 -12 9 -8',null,dark);
      });
    });
    cut(c,'M-18 -21 Q-36 -14 -9 16 L-14 24 H14 L9 16 Q36 -14 18 -21 L10 -16 Q19 -1 5 12 H-5 Q-19 -1 -10 -16Z',m);
    cut(c,'M-19 -14 H19',null,ivory,2.5);
    for(let i=-2;i<=2;i++) pen(c,[[i*5,-13],[i*4+2*sin(27*t+i)*(1-v),0],[i*3,13]],1.2,f.accent);
    jewel(c,0,18,5,f.color);
  }),
  // 37. Stage curtains draw back on a midnight crown.
  rite('Take the stage at midnight.',(c,t,f,u,v,g,m)=>{
    oval(c,0,-6,35,35,dark,gold,1.5);
    oval(c,0,-9,25,25,g,ivory);
    oval(c,11*u,-14,23,23,dark,null);
    at(c,0,18-22*v,.13*sin(7*t),1,1,()=>{
      cut(c,'M-18 11 L-24 -12 -10 -3 0 -20 10 -3 24 -12 18 11Z',m,ivory,1.8);
      cut(c,'M-19 6 H19 M-15 15 H15',null,gold,2);
      jewel(c,0,0,5,f.color);
    });
    mirror(c,()=>{
      at(c,17*u,0,0,1-.4*u,1,()=>{
        cut(c,'M-2 -34 H25 Q45 -10 29 13 L32 30 12 33 18 8 Q-2 2 -2 -34Z','#632450',gold,1.5);
        cut(c,'M6 -34 Q6 0 22 6 M14 -32 Q13 -3 27 4 M17 9 H31',null,'#ffac8b',1.5);
      });
    });
    f.star(0,28,4+4*v,ivory);
  }),
  // 38. A pressurized ampoule crystallizes from the inside out.
  rite('Watch the dark ignite.',(c,t,f,u,v,g,m)=>{
    around(c,9,-t*.38,i=>{
      at(c,0,-20,0,1,.2+v*(i%2?.62:.9),()=>{
        cut(c,'M-5 0 L-6 -13 0 -26 6 -13 5 0Z',g,ivory);
        cut(c,'M0 -24 L-2 -12 3 -2',null,dark,1.1);
      });
    });
    cut(c,'M-7 -26 H7 V-11 L24 16 Q27 26 18 26 H-18 Q-27 26 -24 16 L-7 -11Z',dark,f.accent,2);
    at(c,0,22,0,1,.32+.68*u,()=>{
      cut(c,'M-19 -6 L-9 -22 Q2 -18 10 -22 L20 -5 18 0 H-17Z',g,ivory);
    });
    cut(c,'M-10 -26 H10 M-10 -21 H10',null,gold,3);
    for(let i=0;i<5;i++) oval(c,sin(8*t+i*4)*5,16-((i*9+35*t)%38),2,2,ivory,f.color);
    f.star(1,8,4+v*7,ivory,1,t);
  }),
  // 39. The card advances one row each time the shuttle changes direction.
  rite('Find the missing thread.',(c,t,f,u,v,g,m)=>{
    at(c,0,0,-t*.92,1,1,()=>{
      around(c,16,0,()=>cut(c,'M-6 -34 L-4 -45 H4 L6 -34Z',m,ivory));
      oval(c,0,0,38,38,dark,gold,2);
      oval(c,0,0,34,34,null,f.accent,1.2);
    });
    for(let i=-3;i<=3;i++) pen(c,[[i*6,-32],[i*6+sin(i+24*t),22],[i*6,32]],1,f.accent);
    at(c,0,11-16*u,0,1,1,()=>{
      cut(c,'M-21 -22 H14 L21 -15 V23 H-21Z','#63295a',gold,1.8);
      for(let i=0;i<5;i++) for(let j=-2;j<=2;j++) {
        const x=7*j, y=i*8-16;
        if ((i*7+j*j+4*j)%3) oval(c,x,y,2,2.4,y<24*u-8?ivory:dark,f.color,.7);
      }
    });
    at(c,sin(t*15)*14,18-24*u,.05,1,1,()=>{
      cut(c,'M-29 0 L-16 -6 H16 L29 0 16 6 H-16Z',g,ivory);
      cut(c,'M-11 0 H11',null,dark,3);
    });
  }),
  // 40. A condor banks over the rising Cordillera.
  rite('Can you outrun the sky?',(c,t,f,u,v,g,m)=>{
    oval(c,0,-7,29,29,m,ivory);
    mirror(c,()=>{
      at(c,0,28,0,1,.4+.6*u,()=>{
        cut(c,'M-2 8 L-14 5 14 -41 43 0 22 7Z',dark,f.color,2);
        cut(c,'M1 -19 L14 -41 28 -21 18 -25 14 -18 12 -24Z',g,ivory);
        cut(c,'M10 1 L17 -16 27 1',null,f.accent);
      });
    });
    at(c,0,-8+sin(t*9)*5,.22*cos(t*7),1,1,()=>{
      mirror(c,()=>{
        at(c,4,0,.42*cos(t*10)-.35,1,1,()=>{
          cut(c,'M-5 -2 Q11 -18 38 -13 L27 -8 39 -8 27 -3 36 0 21 2 29 7 Q9 9 -5 4Z',dark,ivory,1.6);
          cut(c,'M0 0 Q14 -9 25 -9 M5 3 L19 0',null,gold);
        });
      });
      cut(c,'M-10 18 L-3 4 -6 -8 0 -14 7 -9 4 5 10 18Z',g,ivory);
      jewel(c,0,-5,3,gold);
    });
  }),
  // 41. The cuneiform stele weighs the two pans.
  rite('Let the scales decide.',(c,t,f,u,v,g,m)=>{
    cut(c,'M-14 35 V-27 Q0 -54 14 -27 V35Z',dark,gold,2);
    for(let i=0;i<5;i++) for(let j=-1;j<=1;j++) {
      at(c,7*j,7*i-2,(i+j)%2*1.57,1,1,()=>cut(c,'M-2 -2 H2 L0 3Z',i<v*6?f.accent:brass,null));
    }
    at(c,0,-14,.39*sin(t*8)*(1-v),1,1,()=>{
      cut(c,'M-37 0 L0 -4 37 0 0 3Z',m,ivory);
      mirror(c,s=>at(c,31,0,-s*.39*sin(t*8)*(1-v),1,1,()=>{
        cut(c,'M-12 21 L0 0 12 21 Q0 37 -12 21Z',null,gold,1.5);
        cut(c,'M-12 21 H12 Q0 37 -12 21Z',m,ivory);
        jewel(c,0,0,3,f.color);
      }));
    });
    jewel(c,0,-13,6,f.accent);
  }),
  // 42. The scarab spreads its enamel wings as the sand runs out.
  rite('Beat the falling sands.',(c,t,f,u,v,g,m)=>{
    mirror(c,()=>{
      at(c,9,5,-u*.94+.14*sin(t*14),1,1,()=>{
        for(let i=0;i<6;i++) at(c,0,0,i*.22,1,1-i*.056,()=>{
          cut(c,'M0 0 Q8 -14 37 -5 Q14 7 0 3Z',i%2?g:m,gold,1.1);
        });
      });
    });
    oval(c,0,8,18,23,dark,gold,2);
    oval(c,0,-30,11,11,brass,ivory);
    mirror(c,()=>cut(c,'M10 24 L18 29 23 21 M17 12 L28 12 31 6 M7 -13 L15 -22 13 -27',null,f.accent,1.6));
    cut(c,'M-11 -9 Q-9 1 0 6 Q9 12 11 23 H-11 Q-9 12 0 6 Q9 1 11 -9Z',g,ivory);
    oval(c,0,-4+7*u,7-6*u,3,gold,null);
    pen(c,[[0,3],[0,21]],1.3,ivory);
    pen(c,[[-9,21],[0,20-v*9],[9,21]],1,gold,gold);
    cut(c,'M-13 -10 H13 M-13 24 H13',null,gold,3);
    f.star(0,-30,7,ivory,1,t);
  }),
  // 43. Four lion masks surface around a spinning chakra.
  rite('Hear the fourfold roar.',(c,t,f,u,v,g,m)=>{
    oval(c,0,0,30,30,dark,gold,2);
    around(c,24,u*1.5,()=>cut(c,'M0 -4 L-1 -17 0 -28 1 -17Z',f.color,ivory,.6));
    around(c,4,0,()=>{
      at(c,0,-26-8*u,0,1,1,()=>{
        cut(c,'M-13 -7 L-9 -12 -3 -9 0 -13 4 -9 12 -11 14 -6 11 8 0 18 -11 8Z',m,gold);
        cut(c,'M-9 -5 L-3 -3 0 -6 8 -5 6 5 0 10 -6 5Z',dark,ivory);
        cut(c,'M-6 -2 L-2 0 M6 -2 L2 0',null,f.color,1.8);
        oval(c,0,6,4,1+v*4,dark,gold);
      });
    });
    jewel(c,0,0,9,f.accent);
    f.star(0,0,5+4*v,ivory);
  }),
  // 44. Two koi trade places without breaking the outer current.
  rite('Return each ripple in kind.',(c,t,f,u,v,g,m)=>{
    around(c,2,t*2.8,i=>{
      cut(c,'M-40 15 Q-53 -24 -15 -39 Q0 -45 19 -41',null,i?f.color:f.accent,1.8);
      at(c,-21,-6,0,1,1,()=>{
        at(c,0,17,.6*sin(t*16),1,1,()=>cut(c,'M0 -5 Q24 0 21 21 L9 14 2 22 Q-5 7 0 -5Z',i?g:m,ivory));
        cut(c,'M0 17 Q-18 2 -8 -16 Q5 -34 15 -19 Q18 -12 10 -7 L17 6 5 2Z',i?f.color:f.accent,ivory,1.4);
        cut(c,'M-8 -7 Q0 2 11 -6 M-6 1 Q0 6 5 3',null,dark,1.2);
        jewel(c,6,-16,3,dark);
      });
    });
    jewel(c,0,0,6+3*v,ivory);
  }),
  // 45. A brass compass swings open while a construction is inscribed.
  rite('Prove your shortest path.',(c,t,f,u,v,g,m)=>{
    const x=6+22*u;
    mirror(c,()=>{
      oval(c,x,20,19,19,null,f.color);
      pen(c,[[0,-31],[x,20],[0,20]],1.4,f.accent);
      pen(c,[[0,-28],[x-6,14],[x,20],[x+2,12]],1.2,gold,m);
      pen(c,[[0,1],[x*.7,1]],2.3,ivory);
      jewel(c,x*.65,1,3,dark);
      f.star(x,20,3+v*3,f.white);
    });
    cut(c,'M-3 -40 H3 V-30 H-3Z',m);
    jewel(c,0,-28,8,f.color);
    f.ring(0,2,37,f.accent,1.1,.8);
  }),
  // 46. The rete turns and a quill follows the trail of stars.
  rite('Outwrite the turning heavens.',(c,t,f,u,v,g,m)=>{
    oval(c,0,0,39,39,dark,gold,2);
    around(c,32,t*.3,i=>pen(c,[[0,-39],[0,i%4?-35:-31]],1.3,ivory));
    at(c,0,0,-t*.75,1,1,()=>{
      oval(c,0,-9,20,20,null,f.color,2);
      oval(c,0,9,20,20,null,f.color,2);
      cut(c,'M0 -32 V32 M-32 0 H32',null,gold,1.3);
    });
    for(let i=0;i<8;i++) {
      const a=i*.49;
      f.star(-25*cos(a),-24*sin(a),3*smooth(t,i*.08,i*.08+.21),ivory);
    }
    at(c,16*cos(u*2.4),-5+22*u,.19,.82,.84,()=>{
      cut(c,'M0 6 Q-12 -27 16 -39 L15 -23 8 -18 15 -18 Q13 -5 0 6Z',g,ivory);
      cut(c,'M0 8 L11 -30',null,dark,1.3);
    });
    jewel(c,0,0,4,gold);
  }),
  // 47. A fountain opens into concentric petals.
  rite('Follow the final drop.',(c,t,f,u,v,g,m)=>{
    mirror(c,()=>{
      cut(c,'M0 33 Q10 -20 31 -5 Q46 4 30 18 M0 30 Q17 0 39 11',null,f.accent,2);
      oval(c,31,9+11*((t*3)%1),3,4.3,g,ivory);
      leaf(c,0,15,1.8,1.14,'#409878');
    });
    at(c,0,-13,0,.46+.54*u,.46+.54*u,()=>{
      around(c,7,-t,i=>at(c,0,0,0,1,.42+.58*u,()=>cut(c,'M0 0 Q-28 -19 -6 -27 Q15 -35 13 -15 Q2 -18 0 0Z',i%2?g:'#9c274d',gold)));
      around(c,5,t,()=>cut(c,'M0 0 Q-17 -4 -7 -15 Q3 -23 11 -10 Q0 -9 0 0Z',f.color,ivory));
      jewel(c,0,0,6,gold);
    });
    cut(c,'M-26 21 H26 Q21 34 5 34 L12 41 H-12 L-5 34 Q-21 34 -26 21Z',m);
  }),
  // 48. A bow of living cedar draws a single fletched arrow.
  rite('Do you see the target?',(c,t,f,u,v,g,m)=>{
    oval(c,0,-22,21,21,null,gold);
    oval(c,0,-22,16,16,null,f.color);
    mirror(c,()=>{
      at(c,0,-9,.25*u-.12*v,1,1,()=>{
        cut(c,'M0 -3 Q29 -12 42 13 Q24 -1 0 3Z',m,ivory,1.5);
        for(let i=0;i<5;i++) {
          const x=i*6+4;
          pen(c,[[x,0],[x+10,6+i],[x+2,5+i]],1,gold,g);
        }
      });
      pen(c,[[42-5*u,4+10*u-5*v],[0,16+19*u-8*v]],1.2,ivory);
    });
    at(c,0,19*u-8*v,0,1,1,()=>{
      cut(c,'M0 -38 V16',null,gold,2.4);
      cut(c,'M0 -45 L-8 -28 0 -32 8 -28Z M0 16 L-6 21 -6 11 0 6 6 11 6 21Z',g,ivory);
      f.star(0,-38,3+4*v,ivory);
    });
  }),
  // 49. A folding fan rises between two trailing wisteria vines.
  rite('Find the moon behind silk.',(c,t,f,u,v,g,m)=>{
    oval(c,0,-12,26,26,g,ivory);
    oval(c,14*u,-14,23,23,dark,null);
    mirror(c,()=>{
      for(let i=0;i<7;i++) {
        const x=30+3*sin(i+t*9);
        oval(c,x,i*6-29,5-i*.35,5,g,ivory,.8);
      }
    });
    at(c,0,28,0,1,1,()=>{
      for(let i=-7;i<=7;i++) at(c,0,0,i*.165*u,1,1,()=>{
        cut(c,'M0 6 L-4 -38 -1 -42 4 -38Z',i%2?'#66357b':g,gold,.8);
        cut(c,'M0 5 V-21 M-3 -34 H3',null,gold,1);
      });
      jewel(c,0,0,5,f.color);
    });
  }),
  // 50. A tea pavilion materializes as mist pours from the rim.
  rite('The smallest cup holds everything.',(c,t,f,u,v,g,m)=>{
    mirror(c,()=>{
      leaf(c,27,3,.58,.97,g);
      leaf(c,27,3,-.42,.7,g);
      at(c,7,5,.12*sin(17*t),1,.15+.85*u,()=>{
        cut(c,'M0 0 Q19 -8 4 -18 Q-10 -26 2 -42',null,f.accent,2.2);
      });
    });
    at(c,0,-11,0,v*.75+.25,v*.75+.25,()=>{
      cut(c,'M-13 -3 H13 V10 H-13Z',dark,gold);
      cut(c,'M-21 -10 Q0 -13 0 -28 Q4 -15 21 -10 L15 -5 H-15Z',m,ivory);
      cut(c,'M-6 -4 V10 M6 -4 V10',null,gold,1.7);
    });
    cut(c,'M-31 7 H31 Q26 29 11 31 L12 36 H-12 L-11 31 Q-26 29 -31 7Z',g,ivory);
    oval(c,0,7,31,5,dark,gold,1.4);
    oval(c,0,7,22*u,3*u,null,f.color);
    leaf(c,-4,28,.55,.62,dark);
  }),
  // 51. Two palm leaves unroll beneath a chambered conch.
  rite('Can you answer both tides?',(c,t,f,u,v,g,m)=>{
    at(c,-3,-11,.28*sin(t*7),1,1,()=>{
      cut(c,'M-27 8 Q-28 -28 0 -26 Q23 -25 21 -5 L36 8 25 19 14 13 Q-5 29 -27 8Z',m,ivory,1.7);
      const helix=Array.from({length:49},(_,k)=>{
        const a=k*.27*u, r=2+a*1.65;
        return [-4+r*cos(a),-2-r*.8*sin(a)];
      });
      pen(c,helix,1.7,dark);
      pen(c,helix.slice(27),1.2,f.accent);
      cut(c,'M18 0 L29 9 25 12 13 6',null,ivory,1.2);
    });
    scroll(c,u,15,.75,f.color);
    scroll(c,v,30,.74,f.accent);
  }),
  // 52. The bars swing apart as dawn breaks across a book.
  rite('Read beyond the bars.',(c,t,f,u,v,g,m)=>{
    at(c,0,8-16*u,t*.32,1,1,()=>{
      rays(c,16,t*.47,7,f.color);
      oval(c,0,0,24,24,m,ivory,2);
      f.star(0,0,9+10*v,ivory);
    });
    mirror(c,()=>{
      cut(c,'M0 35 V13 Q19 3 34 12 V30 Q14 26 0 35Z',dark,gold,1.6);
      cut(c,'M4 17 Q17 10 29 16 M4 23 Q17 16 29 22',null,f.accent);
      for(let i=0;i<2;i++) {
        at(c,6+i*10+10*u,24,.26*v,.8,.93,()=>{
          cut(c,'M-3 0 V-51 L0 -57 3 -51 V0Z',dark,f.accent);
          cut(c,'M-2 -43 H2 M-2 -3 H2',null,ivory,2);
        });
      }
    });
  }),
  // 53. Two separate pairs of wings emerge as the cocoon splits.
  rite('Which dream are you in?',(c,t,f,u,v,g,m)=>{
    around(c,8,t*.25,()=>cut(c,'M0 -11 Q-26 -22 0 -44 Q24 -23 0 -11Z',null,f.accent,.7));
    mirror(c,()=>{
      at(c,0,0,-.17*sin(14*t),.07+u*(.48+.43*abs(sin(t*13))),1,()=>{
        cut(c,'M2 -2 Q11 -33 38 -31 Q46 -18 23 3 Q42 12 19 36 Q6 32 2 -2Z',g,ivory,1.8);
        cut(c,'M5 -2 L31 -24 M6 0 L32 -11 M7 5 L18 28 M5 6 L24 12',null,dark,1.4);
        jewel(c,23,-15,7,dark);
        jewel(c,18,15,4,f.accent);
      });
      at(c,0,0,.4,.25+.27*v,.47,()=>{
        cut(c,'M1 0 Q21 -35 37 -17 Q32 0 8 5Z',m,ivory,1.8);
      });
      cut(c,'M0 -6 Q3 -16 9 -17',null,gold,1.3);
    });
    oval(c,0,3,3,15,dark,ivory);
  }),
  // 54. A hinged stylus amplifies the movement of the leaves.
  rite('Listen for the hidden pulse.',(c,t,f,u,v,g,m)=>{
    cut(c,'M-37 5 V-14 H37 V5Z',dark,gold,1.4);
    const trace=Array.from({length:49},(_,k)=>{
      const a=k*.13;
      return [k*1.46-35,-4+3*cos(a*4-t*23)*(1+sin(a+t*3))];
    });
    pen(c,trace,1.3,f.accent);
    cut(c,'M-3 34 V-17 M-19 34 H20',null,gold,3);
    at(c,-3,-16,.15*cos(t*14),.45+.55*u,.38+.62*u,()=>{
      leaf(c,0,0,-1.05,1.25,g);
      leaf(c,0,0,.93,1.15,g);
      leaf(c,0,-4,0,.95,g);
    });
    at(c,-4,23,-.78+.44*sin(t*14),1,1,()=>{
      cut(c,'M-18 -2 L35 0 -18 3Z',m,ivory);
    });
    jewel(c,-4,23,7,f.accent);
  }),
  // 55. The horizon rolls under the caravan compass.
  rite('Track me past the horizon.',(c,t,f,u,v,g,m)=>{
    oval(c,0,0,40,40,dark,gold,2);
    around(c,16,t*.62,i=>pen(c,[[0,-38],[0,i%4?-34:-28]],1.4,i%4?f.accent:gold));
    at(c,0,0,-1.4+u*1.83,1,1,()=>{
      cut(c,'M0 -41 L9 1 0 42 -9 0Z',g,ivory);
    });
    at(c,0,1,.26*cos(t*8),1,1,()=>{
      cut(c,'M-18 -13 L0 -26 18 -13 11 19 0 26 -11 19Z',m,ivory);
      cut(c,'M-12 -11 H12 L7 15 H-7Z',dark,gold);
      f.star(0,1,6+7*v,ivory,1,.18*sin(t*10));
      jewel(c,0,-19,3,f.color);
    });
    cut(c,'M-37 17 Q-15 13 0 24 T36 17 M-32 24 Q-11 16 21 33',null,gold,1.5);
  }),
  // 56. Separate pulses settle into a single beat as the eclipse closes.
  rite('Keep time with my heart.',(c,t,f,u,v,g,m)=>{
    rays(c,18,t*.49,9,f.accent);
    oval(c,0,0,31,31,g,ivory,1.5);
    oval(c,19*(1-u),-4,25,25,dark,gold);
    const pulse=1+.1*sin(18*t);
    at(c,0,0,0,pulse,pulse,()=>{
      cut(c,'M0 21 Q-34 -4 -19 -16 Q-8 -23 0 -10 Q8 -23 19 -16 Q34 -4 0 21Z','#bc2552',ivory,1.7);
    });
    mirror(c,s=>{
      const y=s*14*(1-u);
      pen(c,[[0,1],[5,8],[10,-9],[14,0],[20,0],[24,y-8],[30,y+4],[38,y],[45,y]],1.9,ivory);
    });
  }),
  // 57. The portcullis lifts and both halves of the chain fall.
  rite('Try to hold these gates.',(c,t,f,u,v,g,m)=>{
    oval(c,0,-23,18,18,m,gold);
    cut(c,'M0 -42 V-16 M-15 -23 H15',null,ivory,1.7);
    f.star(0,-25,8,f.accent,1,u);
    mirror(c,()=>{
      cut(c,'M0 -16 H14 V-33 H20 V-28 H26 V-33 H32 V22 H14 V-4 H0Z',g,ivory,1.5);
      cut(c,'M19 -19 H27 V-4 H19Z M19 3 H27 V13 H19Z',dark,gold);
      at(c,0,-u*23,0,1,1,()=>{
        cut(c,'M4 16 V-8 M10 16 V-8 M0 2 H14 M0 9 H14',null,gold,2);
      });
      for(let i=0;i<4;i++) {
        const d=6+i*9;
        at(c,d+4*v,9+(26-i*7)*v,i%2?.25+v:-.18,1,1,()=>{
          oval(c,0,0,7,i%2?3:5,null,dark,4);
          oval(c,0,0,7,i%2?3:5,null,ivory,2);
        });
      }
    });
    f.star(0,8,3+12*v,f.accent,1,t*.6);
  }),
  // 58. Steam condenses into an alchemical diagram above the pot.
  rite('What will the flame reveal?',(c,t,f,u,v,g,m)=>{
    at(c,0,-16,t*.59,.35+.65*u,.35+.65*u,()=>{
      oval(c,0,0,24,24,null,gold);
      around(c,3,0,()=>{
        cut(c,'M0 -23 L20 12',null,f.color,1.8);
        jewel(c,0,-23,4,f.accent);
      });
      f.glyph(0,0,14,-t*.59);
    });
    mirror(c,()=>{
      at(c,15,31,.3*sin(18*t),1,.8+.18*sin(t*27),()=>{
        cut(c,'M-9 0 Q-12 -10 0 -21 Q0 -9 10 -4 Q7 7 -9 0Z',m,ivory);
      });
      oval(c,25,15,9,6,null,gold,2);
    });
    cut(c,'M-25 7 H25 Q29 31 0 31 Q-29 31 -25 7Z',g,ivory,1.6);
    oval(c,0,7,26,4,dark,gold);
    for(let i=0;i<4;i++) oval(c,12*sin(i*7+9*t),6-(i*5+t*24)%17,2,2,f.accent,ivory);
  }),
  // 59. Six constellations converge on a faceted southern star.
  rite('Bind the southern sky.',(c,t,f,u,v,g,m)=>{
    around(c,6,.93*u,i=>{
      at(c,0,-37+u*10,0,1,1,()=>{
        cut(c,'M0 0 L8 -7 16 -2 24 8',null,ivory,.9);
        jewel(c,8,-7,2,f.accent);
        jewel(c,16,-2,2,f.color);
        cut(c,'M0 -11 L3 -3 9 -2 4 3 6 10 0 6 -6 10 -4 3 -9 -2 -3 -3Z',i%2?g:m,ivory);
      });
    });
    around(c,7,-.7*u,()=>{
      const r=10+13*v;
      pen(c,[[-4,0],[0,-r],[4,0]],1,ivory,f.color);
      pen(c,[[0,0],[0,-r]],1,dark);
    });
    jewel(c,0,0,7,gold);
  }),
  // 60. The petition unfurls as a white camellia blossoms.
  rite('Can you contain the bloom?',(c,t,f,u,v,g,m)=>{
    at(c,0,0,-.41,1,1,()=>{
      scroll(c,u,-14,1.5,f.accent);
      scroll(c,u,12,1.5,f.accent);
    });
    mirror(c,()=>leaf(c,4,9,2.1,1.52,'#28917e'));
    for(let j=0;j<3;j++) {
      const r=(.2+.82*smooth(t,.11*j,.48+.12*j))*(1.12-j*.22);
      around(c,8,j*.52+t*.39,()=>{
        at(c,0,0,0,r,r,()=>cut(c,'M0 0 C-15 -13 -17 -31 -1 -28 Q20 -30 0 0Z',j===2?ivory:g,'#7d5694',1.1));
      });
    }
    jewel(c,0,0,7,gold);
  }),
  // 61. The wind fills the sail and pulls the anchor out of the swell.
  rite('Catch the homeward wind.',(c,t,f,u,v,g,m)=>{
    at(c,0,5-9*u,.14*sin(11*t),1,1,()=>{
      cut(c,'M-35 9 H34 L19 22 H-21Z',m,ivory,1.7);
      cut(c,'M0 10 V-34 M-23 -25 H25',null,gold,2.5);
      at(c,0,0,0,.22+.78*u,1,()=>{
        cut(c,'M-22 -25 H25 Q12 -12 29 3 Q6 -3 -25 3 Q-13 -9 -22 -25Z',g,ivory);
        f.star(1,-12,9,gold);
      });
      cut(c,'M0 -37 Q15 -40 26 -31 L0 -30Z',f.accent,ivory);
    });
    for(let i=0;i<3;i++) pen(c,Array.from({length:33},(_,k)=>[2.3*k-37,19+i*6+2.8*sin(k*.6+i-12*t)]),1.5,f.accent);
    f.glyph(-19,28-16*v,13,-.4+.48*u);
  }),
  // 62. The two halves of the same watch disagree.
  rite('Can you trust your clock?',(c,t,f,u,v,g,m)=>{
    mirror(c,s=>{
      at(c,7*u,0,.28*u,1,1,()=>{
        cut(c,'M0 -36 A36 36 0 0 1 0 36 L9 14 2 2 13 -11 0 -12Z',dark,s>0?f.color:f.accent,2);
        for(let i=0;i<8;i++) {
          const a=PI*(i+.5)/8;
          pen(c,[[32*sin(a),32*cos(a)],[27*sin(a),27*cos(a)]],1.7,gold);
        }
        const angle=.4+(s>0?.89:.19)*PI*u;
        pen(c,[[1,0],[24*sin(angle),24*cos(angle)]],2.5,s>0?f.accent:f.color);
      });
    });
    cut(c,'M-1 -40 L-11 -5 0 -8 -5 34 11 -18 0 -14Z',g,ivory);
    f.star(-1,0,3+5*v,ivory,1,16*t);
  }),
  // 63. Landing struts deploy over lunar craters.
  rite('Steady for final descent.',(c,t,f,u,v,g,m)=>{
    at(c,22,-27,0,1,1,()=>{
      oval(c,0,0,13,13,'#3579d6',f.accent,1.2);
      cut(c,'M-8 -8 L2 -10 -2 -4 4 0 1 8 -7 3Z M7 -5 L11 -2 8 4Z',f.accent,ivory,.65);
      cut(c,'M-9 -2 Q-3 -7 7 -5 M-7 5 Q0 2 8 5',null,ivory,.9);
    });
    for (let i=0;i<5;i++) f.star(-38+10*i,-9-i*7,1.7+sin(t*11+i),f.accent);
    cut(c,'M-40 19 Q0 -3 40 19 Q0 66 -40 19Z','#526389',ivory);
    oval(c,-16,21,8,3,dark,f.accent);
    oval(c,4,30,10,4,dark,f.accent);
    oval(c,22,18,5,2,dark,f.accent);
    at(c,-13+13*u,-20+19*u,-.45*(1-u),1,1,()=>{
      mirror(c,()=>{
        pen(c,[[6,2],[13+9*v,13],[19+9*v,13]],2,gold);
        pen(c,[[12,1],[13+9*v,13]],1,ivory);
      });
      const plume=23-12*u+4*sin(31*t);
      pen(c,[[-4,6],[0,plume],[4,6]],1,ivory,f.color);
      cut(c,'M-11 -16 L-4 -21 H6 L11 -13 V-4 H-11Z',g,ivory);
      cut(c,'M-14 -6 H14 V6 H-14Z',m,gold);
      cut(c,'M-9 -4 L-5 4 1 -4 6 4 10 -4',null,dark,1.2);
      cut(c,'M-8 -15 L-3 -13 -8 -10Z M8 -15 L3 -13 8 -10Z',dark,ivory);
    });
  }),
  // 64. Seven bracts open in succession around a luminous seed.
  rite('Stand before the rising dawn.',(c,t,f,u,v,g,m)=>{
    const colors=['#ff5376','#ff9853','#ffde5b','#80ff9c','#64d7ed','#9187ff','#f381fb'];
    for(let j=0;j<2;j++) around(c,7,j*PI/7+(j?1:-1)*.38*u,i=>{
      const spread=.18+.82*smooth(t,.04*i+.06*j,.44+.06*i+.04*j);
      at(c,0,0,0,spread,spread*(j?.69:1),()=>{
        cut(c,'M0 0 Q-21 -16 0 -46 Q21 -17 0 0Z',colors[i],ivory,1.2);
        cut(c,'M0 -4 L-5 -20 0 -39 4 -19Z',dark,gold,1.1);
        cut(c,'M0 -6 V-28',null,colors[i],2);
      });
    });
    jewel(c,0,0,12,f.color);
    f.star(0,0,6+10*v,ivory,1,-t);
  }),
];
