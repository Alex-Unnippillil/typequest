// Illuminated invocations for chapters I–IV. The short challenges belong
// to the fantasy encounters. They're separate from the historical passages.
// All motion is sampled from t so the contact scene can run in reverse.
const { PI, sin, cos, abs, min, max } = Math;
const turn = 2 * PI;
const both = [-1, 1];
const red = '#d3374d', jade = '#128477', navy = '#142746', gold = '#ffca58';
const cuts = new Map();
function cut(d) {
  if (!cuts.has(d)) cuts.set(d,new Path2D(d));
  return cuts.get(d);
}

function rite(line,paint) {
  return {line, paint(c,t,f) {
    c.save();
    c.lineCap = c.lineJoin = 'round';
    const {color:b,accent:a,white:w,ink:k} = f;
    function ease(from=0,to=.72) {
      const v=min(1,max(0,(t-from)/(to-from)));
      return v*v*(3-2*v);
    }
    // Paint the metallic reflection across the whole object, keeping
    // contour shadows and a thin line of reflected light on each edge.
    function glaze(hue,low) {
      const g=c.createLinearGradient(-20,-30,21,29);
      for (const [offset,color] of [[0,hue],[.26,low],[.51,k],[.68,low],[1,hue]]) g.addColorStop(offset,color);
      return g;
    }
    const enamel=glaze(b,navy), brass=glaze(a,'#914624');
    function finish(path,fill,edge,width) {
      if (fill) {
        c.fillStyle=fill;
        if (path) c.fill(path); else c.fill();
      }
      if (!edge || !width) return;
      c.strokeStyle=k;
      c.lineWidth=width+1.45;
      if (path) c.stroke(path); else c.stroke();
      c.strokeStyle=edge;
      c.lineWidth=width;
      if (path) c.stroke(path); else c.stroke();
    }
    function p(d,fill=enamel,edge=a,width=1.5) { finish(cut(d),fill,edge,width); }
    function o(x,y,rx,ry,fill=enamel,edge=a,width=1.4) {
      c.beginPath();
      c.ellipse(x,y,rx,ry,0,0,turn);
      finish(null,fill,edge,width);
    }
    function l(color,width,...xy) {
      c.beginPath();
      c.moveTo(xy[0],xy[1]);
      for (let i=2;i<xy.length;i+=2) c.lineTo(xy[i],xy[i+1]);
      c.strokeStyle=color;
      c.lineWidth=width;
      c.stroke();
    }
    function at(x,y,angle,draw,sx=1,sy=sx) {
      if (!sx || !sy) return;
      c.save();
      c.translate(x,y);
      c.rotate(angle);
      c.scale(sx,sy);
      draw();
      c.restore();
    }
    function radial(n,angle,draw) {
      for (let i=0;i<n;i++) at(0,0,angle+i*turn/n,()=>draw(i));
    }
    function mirror(draw) {
      for (const s of both) at(0,0,0,()=>draw(s),s,1);
    }
    function gem(x,y,r,color=b) {
      at(x,y,0,()=>{
        p('M0 -10L8 0 0 10 -8 0Z',color,w,1.5);
        p('M-8 0H8L0 10Z',k,null);
        p('M0 -9V0H-7Z',w,null);
      },r/10);
    }
    function leaf(x,y,r,angle,color=jade) {
      at(x,y,angle,()=>{
        p('M0 0Q-13 -6 0 -24Q12 -6 0 0Z',color,a,1.3);
        p('M0 0Q5 -6 0 -22Z',a,null);
      },r/24);
    }
    function flare(x,y,r,angle=0) {
      at(x,y,angle,()=>p('M0 -10L2 -2 8 0 2 2 0 10 -2 2 -8 0 -2 -2Z',w,null),r/10);
    }
    paint({t,b,a,w,k,brass,p,o,l,at,radial,mirror,gem,leaf,flare,ease});
    c.restore();
  }};
}

export const earlyRites = [
  // 1. A Roman shield locks under a pair of crossing blades.
  rite('Stand against my legion.',({t,b,a,w,p,l,at,mirror,leaf,gem,ease,brass,flare})=>{
    const u=ease();
    mirror(()=>{
      at(0,5,.08+u*.73,()=>{
        p('M-4 -41L0 -52 4 -41 3 12H-3Z','#b7e7ff',w);
        p('M0 -49L4 -41 3 12H0Z','#467599',null);
        p('M-11 10H11L8 15H3V35H-3V15H-8Z',brass);
        gem(0,36,5);
      });
    });
    at(0,13*(1-u),0,()=>{
      p('M-25 -26Q0 -38 25 -26V22L0 39 -25 22Z','#a82531');
      p('M-20 -22Q0 -31 20 -22V19L0 33 -20 19Z',brass,b,1);
      mirror(()=>{
        l(a,2,2,9,9,12,7,17,15,18);
        for(let j=0;j<4;j++) leaf(5,-3-j,11+j*2,.26+j*.33+.14*u,b);
      });
      p('M-6 -12L0 -20 6 -12 1 0Z',b,w);
      gem(0,2,10,'#4bd8ff');
      flare(-16+32*t,-27,4);
    });
  }),

  // 2. A moon gate opens on receding ridgelines.
  rite('Find the hidden path.',({t,b,a,w,k,o,p,l,at,ease,mirror})=>{
    const u=ease(.05,.9);
    o(0,0,39,39,'#124960',a,2);
    o(0,5-23*u,12,12,'#ff8970',w);
    at(0,9*(1-u),0,()=>{
      p('M-37 8L-18 -23 -11 -13 -3 -18 24 19H-28Z','#176b7e',b);
      p('M-18 -23L-25 -2 -18 -6 -13 0 -14 -11 -11 -13Z',w,null);
      p('M-28 19L7 -13 13 -6 20 -19 37 11 26 26 0 34Z','#1a968e',b);
      p('M20 -19L16 2 22 -3 31 10Z',k,null);
    });
    p('M-40 12Q-11 22 -2 13Q16 6 38 11Q31 35 0 39Q-28 36 -40 12Z',navy,a);
    for(let j=0;j<5;j++) {
      const x=9*sin(t*4-j*.6);
      l(b,1.5,x-12+j,17+j*3,x+13-j*3,17+j*3);
    }
    mirror(()=>at(14+18*u,-20+6*sin(t*5),0,()=>p('M-12 -3Q-3 -4 0 1Q6 -5 12 -6Q3 -1 0 6Z',w,null)));
  }),

  // 3. The spindle winds an illuminated thread into an opening seed.
  rite('Follow the finest thread.',({t,b,a,w,p,l,o,at,radial,mirror,leaf,ease,brass})=>{
    const u=ease(.15,.86);
    at(0,-5,t*2,()=>{
      o(0,0,34,34,brass);
      o(0,0,29,29,navy,w);
      radial(12,0,()=>{ l(a,1.7,0,-29,0,-4); o(0,-31,1.2,1.2,w,null); });
      o(0,0,11,11,brass);
    });
    for(let j=0;j<3;j++) at(0,0,t*3+j*.21,()=>o(0,-2,39-j*3,18,null,b,1));
    mirror(()=>{
      at(0,30,.68+u*.51,()=>leaf(0,0,38,0));
      leaf(8,29,34*u,.61);
    });
    p('M0 17Q-21 13 0 -25Q21 13 0 17Z','#1b7d58',a,2);
    leaf(0,13,29,0,b);
  }),

  // 4. The lock opens into a sail crossing a storm.
  rite('Break through my blockade.',({t,b,a,w,p,l,o,mirror,at,ease,brass})=>{
    const u=ease(.2,.64);
    p('M-31 15Q-18 35 12 30L34 13Z',brass);
    l(a,2,0,12,0,-37);
    p('M-4 -34Q-25 -21 -27 9L-3 6Z',w,a);
    p('M4 -29Q24 -16 28 5L4 9Z','#ff9651',w);
    p('M0 -37L19 -34 0 -30Z',red,a,1);
    mirror(()=>{
      at(19*u,1,-.37*u,()=>{
        p('M0 -20Q15 -20 15 -6V1H10V-6Q10 -15 0 -15Z',brass);
        p('M1 -1H18V24H0L5 12 2 7Z',brass);
        for(let j=0;j<2;j++) o(19+9*j,8+sin(t*10)*2,5,4,null,w,1.65);
      });
    });
    for(let j=0;j<3;j++) at(sin(7*t+j)*5,23+6*j,0,()=>{
      p('M-27 0Q-17 -7 -9 0T9 0T27 0',null,j===1?b:'#9ff3ff',2.4);
    },1-j*.15);
  }),

  // 5. A voltaic heart pulses between porcelain insulators.
  rite('Wake the storm within.',({t,b,a,w,p,l,o,at,mirror,ease,brass,flare})=>{
    const u=ease(0,.45);
    mirror(()=>{
      at(29*u,0,0,()=>{
        p('M-3 25V-23H3V25Z',brass);
        for(let j=0;j<5;j++) o(0,-13+7*j,7,2,navy,a,1);
        o(0,-25,5,5,b,w);
        const x=4*sin(t*41);
        l(b,4,0,-25,-14+x,-18,-8,-11+x,-29*u,0);
        l(w,1.5,0,-25,-14+x,-18,-8,-11+x,-29*u,0);
      });
    });
    p('M-36 22H36L30 30H-30Z',brass);
    at(0,0,0,()=>{
      p('M0 -10C-10 -25 -33 -8 0 20C33 -8 10 -25 0 -10Z','#a0277d',a,2);
      l(w,1.7,-12,0,-6,0,-3,-9,1,8,5,0,12,0);
    },1+.14*sin(17*t));
    flare(0,-30,12*u,PI*t);
  }),

  // 6. A brass orrery turns about a falling apple.
  rite('Escape my orbit.',({t,a,b,w,p,o,l,at,radial,gem,leaf,ease})=>{
    const u=ease(.05,.85);
    o(0,0,41,41,navy,a,1.7);
    radial(24,t*.4,i=>l(i%3?b:a,i%3?1:2,0,-40,0,i%3?-36:-32));
    for(let j=0;j<3;j++) at(0,0,j*PI/3-t,()=>{
      const y=12+4*cos(t*6+j), angle=t*5+j*2;
      o(0,0,39,y,null,j===1?a:b);
      gem(39*cos(angle),y*sin(angle),4,j===1?gold:b);
    });
    at(0,-20*(1-u),.3*(u-1),()=>{
      p('M0 -11C-22 -22 -22 8 -5 17L0 15 5 17C22 8 22 -22 0 -11Z',red,w);
      p('M-10 -7Q-14 -2 -10 3',null,w,1.6);
      l(a,2,0,-10,-4,-20);
      leaf(0,-11,14,.8);
    });
  }),

  // 7. A quill writes on a breaking scroll.
  rite('Defend your argument.',({t,b,w,p,l,at,leaf,mirror,ease,brass})=>{
    const u=ease(0,.78);
    at(0,1,-.14,()=>{
      p('M-28 -27H25V29H-28Z','#f8dc94',w);
      mirror(()=>at(27*u,0,0,()=>p('M-3 -31H3V32H-3Z',brass)));
      for(let i=0;i<5;i++) {
        const x=-17+min(1,max(0,u*5-i))*(i===4?21:33);
        l('#5c3249',1.6,-17,-17+i*8,x,-17+i*8);
      }
    },.15+.85*u,1);
    at(-17+30*u,-12+30*u,.53+.26*sin(16*t),()=>{
      p('M0 2L-9 -17 -6 -16 -11 -28Q-9 -49 1 -58Q18 -38 6 -28L10 -29Q9 -16 0 2Z',jade,b);
      l(w,1.5,1,-48,0,6);
    },.66+.23*u);
    mirror(()=>{ for(let i=0;i<3;i++) leaf(28,19-i*11,15*u,.97+.1*i); });
  }),

  // 8. Two flanks converge on the last square.
  rite('Which flank will you guard?',({t,a,w,p,l,o,at,mirror,ease,gem})=>{
    const u=ease(.08,.84);
    at(0,0,PI/4+.29*(1-u),()=>{
      p('M-31 -31H31V31H-31Z');
      for(let j=-2;j<=2;j++) {
        l(a,1,-27,10*j,27,10*j);
        l(a,1,10*j,-27,10*j,27);
      }
      mirror(()=>{for(let j=-1;j<=1;j++) o(24-u*14,j*10,4,4,red,w,1);});
      gem(0,0,8,'#7df3ff');
    });
    mirror(()=>at(30,2,-.25+.15*sin(6*t),()=>{
      l(a,2,0,-29,0,15);
      p('M1 -24L19 -18 12 -12 16 -7 1 -10Z',red,a);
      gem(0,-29,3);
    }));
  }),

  // 9. A dawn bird unfurls its pinions around a captive sun.
  rite('Rise before the dawn.',({t,a,b,w,p,l,o,at,mirror,radial,flare,ease,brass})=>{
    const u=ease(0,.78);
    at(0,-18*u,0,()=>{
      radial(12,t*.7,()=>p('M-3 -14L0 -27 3 -14Z',gold,null));
      o(0,0,16,16,'#ff8041',w,2);
    });
    mirror(()=>{
      for(let j=0;j<6;j++) at(0,8,.1+u*(.74+j*.23),()=>{
        p('M0 0Q-13 -18 0 -49Q9 -32 6 -25L3 -22 6 -23Q8 -11 0 0Z',j%2?brass:navy,b,1.4);
        l(a,1,0,-9,0,-40);
      },1,1-j*.08);
    });
    p('M0 36L-8 11 0 -8 8 11Z',brass,a);
    flare(0,9,9);
  }),

  // 10. A swinging bronze temple bell disturbs a thicket of bamboo.
  rite('Answer the second chime.',({t,a,b,w,p,l,o,at,leaf,mirror,brass})=>{
    const v=sin(10*t);
    mirror(()=>at(32,0,.14*v,()=>{
      for(let i=0;i<4;i++) {
        const y=22-i*13;
        l(jade,6,0,y,0,y-12);
        l(b,1.6,-4,y,4,y);
        leaf(0,y,13,i%2?.78:-.86);
      }
    }));
    at(0,-29,v*.32,()=>{
      o(0,-3,6,8,null,a,2.5);
      p('M-22 44Q-15 40 -16 18Q-16 -2 0 1Q16 -2 16 18Q15 40 22 44Z',brass,a,2);
      l(a,2,-15,18,15,18);
      o(0,44,22,5,navy,a);
      o(-8*v,44,5,5,gold,w);
      o(0,27,7,7,jade,b);
    });
    for(let i=0;i<3;i++) o(0,25+i*6,17+15*abs(sin(t*8-i*.7)),4,null,b,1);
  }),

  // 11. A locomotive bursts through an opening indigo curtain.
  rite('See beyond the veil.',({t,a,b,p,l,o,mirror,at,brass,flare,ease})=>{
    const u=ease(0,.8);
    mirror(()=>at(25*u,0,0,()=>{
      p('M0 -32Q15 -8 2 34L12 27 18 35 20 -30Z','#523883',b);
      p('M7 -23Q14 -4 10 20',null,a,1);
    },1-.47*u,1));
    at(0,2,0,()=>{
      p('M-24 -19H24V17H-24Z');
      p('M-12 -36H12L7 -18H-7Z',brass);
      p('M-21 12H21L30 28H-30Z',brass);
      for(let j=-3;j<=3;j++) l(a,1.3,5*j,12,8*j,27);
      o(0,-3,19,19,navy,b,2.2);
      o(0,-3,12,12,brass);
      flare(0,-3,10+7*u,t*.7);
      mirror(()=>l(b,2,18,30,26,39));
    },.18+.82*u);
  }),

  // 12. Two counter-rotating corollas shelter a lantern flame.
  rite('Quiet the two echoes.',({t,b,a,w,p,l,o,at,radial,gem,ease,flare})=>{
    const u=ease(0,.83);
    for(let j=0;j<2;j++) radial(8,(j?1:-1)*(.55*u+t*.22),i=>{
      at(0,0,0,()=>{
        p('M0 -4Q-21 -17 0 -46Q21 -17 0 -4Z',j?'#982f73':'#532657',j?b:a,1.6);
        p('M0 -11Q-10 -23 0 -37Q8 -23 0 -11Z',j?b:gold,null);
        l(w,1.2,0,-10,0,-29);
      },(.36+.64*u)*(j ? .7 : 1));
    });
    o(0,0,13,13,navy,w);
    gem(0,0,10,gold);
    flare(0,-6,6);
  }),

  // 13. A double window opens on a single fire in the snow.
  rite('Weather my longest winter.',({t,b,a,w,p,l,at,mirror,radial,ease,brass})=>{
    const u=ease(0,.78);
    p('M-24 28V-11L0 -33 24 -11V28Z','#732f34');
    p('M-34 -10L0 -41 34 -10 26 -8 0 -31 -26 -8Z',w,b);
    p('M-16 20V-7Q0 -22 16 -7V20Z',navy,a);
    at(0,4,.15*sin(t*16),()=>{
      p('M0 14Q-16 8 -6 -8L-3 -3 2 -19Q17 4 6 11Z','#ff7335',a);
      p('M0 11Q-9 8 2 -3Q9 11 0 11Z',w,null);
    });
    mirror(()=>at(16*u,1,0,()=>{
      p('M0 -10H15V20H0Z',brass);
      for(let i=0;i<3;i++) l(b,1,2,-3+i*8,13,-3+i*8);
    },1-.4*u,1));
    for(let j=0;j<6;j++) {
      const r=35+6*sin(t*5+j);
      at(r*cos(j*turn/6),r*sin(j*turn/6),t,()=>radial(6,0,()=>l(b,1.45,0,0,0,-7)));
    }
  }),

  // 14. The five Braille cells of WATER, top to bottom in each column.
  rite('Read the moving water.',({t,a,b,w,p,o,at,mirror,ease})=>{
    const word=[58,1,30,17,23], pos=min(4,Math.floor(t*5));
    const u=ease(0,.7);
    p('M0 -45C-7 -24 -27 -14 -27 3A27 27 0 0 0 27 3C27 -14 7 -24 0 -45Z','#0f6573',b,2.4);
    p('M-21 0Q-20 -7 -15 -12',null,w,2.5);
    for(let j=0;j<6;j++) {
      const on=word[pos]&(1<<j);
      o(j<3?-7:7,j%3*12-14,4,4,on?w:navy,on?a:b,1);
    }
    for(let j=0;j<5;j++) o((j-2)*9,40-abs(j-2),2.1,2.1,pos===j?w:navy,b,1);
    mirror(()=>at(26,16,-.73*u,()=>p('M0 0Q19 -1 15 -32Q26 9 0 0Z',jade,b)));
  }),

  // 15. A Pascaline carries from one brass wheel to the next.
  rite('Predict my next turn.',({b,a,w,p,l,o,at,radial,gem,brass,ease})=>{
    for(let j=0;j<3;j++) at((j-1)*23,j===1?-21:12,(j===1?-1:1)*ease(j*.15,.6+j*.15)*PI,()=>{
      radial(10,0,()=>p('M-3 -15V-21H3V-15Z',brass,a,1));
      o(0,0,16,16,brass);
      o(0,0,11,11,navy);
      radial(5,0,()=>l(b,1.5,0,-4,0,-10));
      gem(0,0,5,b);
    });
    p('M0 -17L24 26H-24Z',navy,b,2);
    for(let i=0;i<4;i++) for(let j=0;j<=i;j++) {
      const r=ease(.12*i,.36+.12*i)*2.35;
      if(r) o((j-i/2)*9,-7+i*9,r,r,i===3?w:a,null);
    }
  }),

  // 16. A ney draws a whorl of rose and turquoise paisleys.
  rite('Turn with my melody.',({t,b,a,w,p,l,o,at,radial,ease,brass})=>{
    const u=ease(.02,.8);
    radial(6,t*1.5,()=>at(0,-15*u,.57*u,()=>{
      p('M0 0Q-24 -9 -5 -32Q-10 -21 3 -16Q19 -8 0 0Z','#7a2663',b);
      o(0,-8,4,4,jade,a);
    },.46+u*.54));
    at(0,0,.94-.35*u,()=>{
      p('M-5 -40H5V40H-5Z',brass,a,2);
      for(let j=-3;j<=3;j++) {
        if(abs(j)===3) l(w,1.5,-5,11*j,5,11*j);
        else o(0,10*j,2.4,2.4,navy,null);
      }
    });
  }),

  // 17. Two ribbons snap out beneath a descending crown seal.
  rite('Challenge the royal seal.',({a,b,w,p,o,l,at,mirror,radial,brass,gem,ease})=>{
    const u=ease(.1,.66);
    mirror(()=>at(0,-4,-.52*u,()=>{
      p('M-7 0H7V48L0 41 -7 48Z','#9e2440',b);
      l(a,1,3,19,3,40);
    }));
    at(0,-8,turn*(1-u)*.22,()=>{
      radial(16,0,()=>o(0,-26,5,5,red,null));
      o(0,0,27,27,'#9b2232',a,2.5);
      o(0,0,22,22,'#7b1c29',gold,1.2);
      p('M-16 -10L-6 -4 0 -16 6 -4 16 -10 12 9H-12Z',brass,b);
      l(w,2,-11,13,11,13);
      gem(0,1,5,'#61e6eb');
    },.28+.72*u+.12*sin(u*PI));
  }),

  // 18. Earthrise over a crater as two boot prints cross the regolith.
  rite('Land on your feet.',({t,b,a,w,p,o,l,at,mirror,ease,flare})=>{
    const u=ease(0,.8);
    at(0,1-20*u,0,()=>{
      o(0,0,21,21,'#175dae',b,2);
      p('M-17 -8L-7 -16 5 -9 -2 0 4 5 -6 17 -9 3 -14 1Z','#44ad9b',w,1);
      p('M9 -16Q28 0 8 17L13 1Z',navy,null);
    });
    p('M-43 10Q-6 -12 43 10Q0 65 -43 10Z','#647594',w,2);
    for(const [x,y,r] of [[-26,13,6],[19,12,9],[11,25,5]]) o(x,y,r,r*.48,navy,b,1);
    mirror(s=>at(7,18+7*s,.22*s,()=>{
      p('M-4 9V-7Q0 -12 4 -7V9Z',navy,a,1);
      for(let j=-2;j<=2;j++) l(w,1,-3,3*j,3,3*j);
    },s<0?u:ease(.45,.83)));
    flare(30-8*u,-17,7,t*3);
  }),

  // 19. Seven bars of light fan out around a copper beacon.
  rite('Hold fast in the tide.',({t,a,b,w,p,l,o,at,brass,flare,ease})=>{
    const u=ease(.08,.83);
    for(let i=-3;i<=3;i++) at(0,1,i*.46*u,()=>{
      p('M0 -48L4 -20 0 -13 -4 -20Z',brass,a);
      flare(0,-42,2+2*abs(cos(t*9+i)));
    });
    p('M-19 1H19L12 11 6 14 4 38H-4L-6 14 -12 11Z',jade,b,2);
    for(let i=0;i<3;i++) l(b,2,-7,16+8*i,7,16+8*i);
    at(0,0,.11*cos(t*15),()=>{
      p('M-13 0Q-22 -13 -7 -28L-6 -17Q4 -23 4 -38Q26 -17 13 0Z','#ff7035',a,2);
      p('M-6 0Q-9 -6 2 -20Q10 -8 5 0Z',w,null);
    });
    o(0,2,20,3,brass);
  }),

  // 20. A waterwheel brings the ends of two banners into alignment.
  rite('Bring the scales level.',({t,b,a,w,p,l,o,at,radial,mirror,ease,brass})=>{
    const u=ease(.05,.79);
    at(0,0,t*2.4,()=>{
      radial(12,0,i=>{
        p('M-7 -40L5 -45 9 -26 -2 -27Z',i%2?jade:brass,b);
        l(a,2.4,0,-28,0,-12);
      });
      o(0,0,31,31,null,a,2.5);
    });
    o(0,0,22,22,navy,w,2);
    for(const s of both) at(s*11*(1-u),s*7,s*(1-u)*.48,()=>{
      p('M-16 -3H16V3H-16Z',b,w,1.2);
    });
    mirror(()=>at(26,10,.3+u*.8,()=>p('M0 0Q-8 -20 4 -26Q-1 -15 0 0Z','#64caff',w,1)));
  }),

  // 21. The bow is drawn against a turning sun wheel.
  rite('Choose your true target.',({t,b,a,w,p,l,o,at,radial,mirror,brass,ease})=>{
    const u=ease(.03,.86);
    o(0,0,31,31,navy,b);
    radial(12,t,()=>{
      l(a,1.6,0,-7,0,-31);
      p('M-3 -33L0 -43 3 -33Z',brass,b,1);
    });
    o(0,0,8,8,brass);
    mirror(()=>{
      l(w,1.4,36,12,0,10+19*u);
      p('M0 -15Q20 -20 37 14L42 10Q41 24 28 12Q22 -4 0 -8Z',brass,b,1.5);
    });
    for(const i of [-1,0,1]) at(0,-9+15*u,i*(.51-.29*u),()=>{
      l(w,2,0,-28,0,26);
      p('M0 -39L7 -22 0 -26 -7 -22Z',a,w);
      p('M0 15L6 24 0 21 -6 24Z',b,a);
    },i ? .73 : 1);
  }),

  // 22. Thunder breaks above the prairie as the sun sinks.
  rite('Face the rolling thunder.',({t,b,a,w,p,l,o,at,mirror,radial,ease})=>{
    const u=ease(.1,.9);
    o(0,0,38,38,'#474482',a,2);
    at(0,-12+20*u,0,()=>{
      radial(12,t*.7,()=>l(b,2,0,-23,0,-29));
      o(0,0,20,20,'#ff7047',b,2);
    });
    p('M-41 5L-21 -5 -8 7 22 -1 40 4Q36 36 0 39Q-31 34 -41 5Z',navy,a);
    for(let j=0;j<3;j++) at(sin(t*8-j)*4,11+7*j,0,()=>{
      p('M-30 1Q-21 -8 -5 0T30 -1',null,b,1.5);
    },1-.13*j);
    mirror(s=>at(22+sin(t*8)*4,-17,0,()=>{
      p('M-17 0Q-21 -14 -10 -11Q-8 -23 4 -18L10 -12Q21 -15 20 0Z','#32394f',a);
      if(s*sin(14*t)>-.28) l(w,2.8,4,1,-4,12,2,11,-4,22);
    }));
  }),

  // 23. A velvet heart disappears behind two gilded carnival masks.
  rite('Which face do you trust?',({t,b,a,w,p,o,at,mirror,gem,ease,brass})=>{
    const u=ease(.14,.79);
    p('M0 -15C-19 -42 -48 -5 0 30C48 -5 19 -42 0 -15Z',red,b,2.3);
    mirror(s=>at(7*(1-u),-5+s*5*(1-u),-.27*(1-u),()=>{
      p('M0 0Q9 -22 35 -18L29 5Q19 20 4 12L0 18Z',s>0?brass:navy,a,2);
      p('M5 6Q11 -7 26 -6Q21 5 5 6Z','#12152b',w);
      p('M8 -3Q19 -17 31 -15',null,b,2);
      gem(12,1,3,b);
      for(let i=0;i<3;i++) o(12+6*i,11-i,1.5,1.5,a,null);
    }));
    gem(0,-8,8+1.2*sin(10*t),b);
  }),

  // 24. Cherry petals catch the ripples of a broadcast.
  rite('Answer the call.',({t,b,a,w,p,l,o,at,mirror,radial,brass,ease})=>{
    const u=ease(.03,.77);
    mirror(()=>{
      for(let j=0;j<3;j++) at(22+7*j+2*cos(14*t+j),0,0,()=>{
        p('M0 -14Q11 0 0 14',null,a,2);
      },.8,1+j*.3);
    });
    p('M-13 33H13L6 25 4 11H-4L-6 25Z',brass);
    p('M-19 -6V4Q0 31 19 4V-6',null,w,3);
    at(0,-7,-.43*(1-u),()=>{
      p('M-13 5V-11Q-13 -29 0 -28Q13 -29 13 -11V5Q0 20 -13 5Z');
      for(let i=0;i<5;i++) l(a,1.3,-9,-16+i*4,9,-16+i*4);
    });
    for(let i=0;i<3;i++) {
      const v=turn*i/3+t*.91;
      at(34*cos(v),34*sin(v),t*2,()=>radial(5,0,()=>o(0,-5,3,5,b,w,.7)));
    }
  }),

  // 25. Meridians snap into place as two olive sprays rise.
  rite('Unite the scattered lights.',({t,b,a,w,p,o,l,at,mirror,leaf,ease,gem})=>{
    const u=ease();
    at(0,-3,.26*sin(t*4),()=>{
      o(0,0,29,29,'#0a528c',w,2);
      for(let j=0;j<3;j++) o(0,0,29*abs(cos(t*3+j*PI/3)),29,null,b,1);
      for(const s of both) o(0,s*11,26,6,null,a,1);
      p('M-23 -8L-13 -18 1 -12 -4 -4 3 4 -5 18 -13 6 -13 -1Z',b,w,1);
      gem(13,-6,7,gold);
    });
    mirror(()=>{
      for(let i=0;i<8;i++) {
        const v=(i*.29+.14)*u;
        leaf(37*sin(v),37*cos(v),12,2-v,jade);
      }
      l(a,1.5,-9,43,8,34);
    });
  }),

  // 26. Blue and red folds meet under three engraved stars.
  rite('Hold your line.',({t,b,w,p,at,radial,ease,brass,mirror})=>{
    const u=ease(.02,.84);
    mirror(s=>at(15,-5,s*.75*(1-u),()=>{
      for(let j=0;j<5;j++) at(0,j*6,0,()=>{
        p('M-17 0Q-5 -7 16 0L23 8Q0 0 -17 6Z',j%2?w:red,null);
      },1,.85);
    }));
    for(const i of [-1,1,0]) at(i*26,1-10*u+abs(i)*3,i*(1-u)*2,()=>{
      radial(5,t*.7,()=>{
        p('M0 -30L10 -4 0 5 -10 -4Z',brass,b);
        p('M0 -27V0L8 -5Z',w,null);
      });
    },i ? .49 : 1);
  }),

  // 27. The chalice overflows into a stained-glass rose.
  rite('Fill the cup to overflowing.',({t,b,a,w,p,o,radial,at,mirror,ease,brass,gem})=>{
    const u=ease(.04,.88);
    radial(12,t*.46,i=>at(0,0,0,()=>{
      p('M0 -42Q16 -31 0 -9Q-16 -31 0 -42Z',[red,'#287698',jade][i%3],b);
      gem(0,-32,4,i%2?b:a);
    },.53+.47*u));
    p('M-17 -13H17Q14 5 4 8V18L14 25H-14L-4 18V8Q-14 5 -17 -13Z',brass,w,2);
    o(0,-13,17,4,jade,a);
    gem(0,-3,5,b);
    mirror(()=>at(0,-12,0,()=>p('M0 0Q21 -23 24 19Q19 -10 0 0Z',a,w,1),u));
  }),

  // 28. The fan parts like a pair of doors to reveal a red sun.
  rite('Step through my gate.',({t,b,a,w,p,l,o,at,mirror,brass,ease,flare})=>{
    const u=ease(0,.78);
    o(0,-8,29,29,red,a,2);
    mirror(()=>{
      l(w,5,14,-12,14,16);
      for(let j=0;j<6;j++) at(0,19,.15+u*(.51+j*.19),()=>{
        p('M0 0L-7 -44 0 -49 7 -44Z',j%2?brass:navy,a,1.1);
        l(b,1.4,0,-2,0,-39);
      });
    });
    p('M-25 -20Q0 -15 25 -20L22 -14H-22Z',brass,a);
    o(0,20,6,6,b,w);
    flare(0,-2,6+3*sin(9*t));
  }),

  // 29. A tessellated owl blinks above the honeycomb.
  rite('Can you see the pattern?',({t,a,b,w,p,o,at,mirror,ease,brass,gem})=>{
    const u=ease(.05,.74);
    for(let j=-1;j<=1;j++) at(j*15,31-abs(j)*5,0,()=>p('M0 -10L8 -5 8 5 0 10 -8 5 -8 -5Z',brass));
    mirror(()=>at(3*(1-u),0,-.29*(1-u),()=>{
      p('M0 12L5 -13 35 -29 28 -5Q39 14 9 19Z',brass,a);
      o(14,1,13,13,navy,w);
      o(14,1,8,1+7*u,b,a);
      o(14+2*cos(8*t),1,3,6,navy,null);
      p('M0 0L11 -16 34 -23 28 -14 10 -10Z',navy,a);
    }));
    gem(0,11,9,gold);
  }),

  // 30. A split shell reveals a morpho butterfly.
  rite('Adapt to this change.',({t,b,a,w,p,l,o,at,mirror,ease,brass})=>{
    const u=ease(.18,.82);
    mirror(()=>at(0,0,-.7*(1-u),()=>{
      p('M0 4Q7 -28 36 -31Q49 -4 19 2Q44 13 22 29Q10 34 0 4Z','#126474',b,2);
      p('M0 4L30 -24Q32 -5 0 4L24 13Q20 26 0 4Z',b,null);
      o(25,-12,6,6,navy,a);
      l(a,1,0,-5,6,-24,12,-31);
    },.23+u*.68+.09*cos(17*t),1));
    at(0,1,-turn*u,()=>{
      o(0,0,16,16,brass);
      p('M-16 0C-13 -22 18 -18 15 1S-11 18 -10 1Q-9 -9 1 -7Q9 -4 4 2L0 0',null,w,1.7);
    },1.8-1.13*u);
  }),

  // 31. An amber tuning needle sweeps a Bakelite radio dial.
  rite('Find my frequency.',({t,b,a,w,p,l,o,at,ease,brass,mirror})=>{
    const u=ease(.04,.83);
    p('M-28 30V-8C-28 -47 28 -47 28 -8V30Z','#672f23',a,2.5);
    o(0,-9,19,19,navy,b,2);
    for(let i=-4;i<=4;i++) at(0,-9,i*.34,()=>l(a,1,0,-17,0,-13));
    at(0,-9,-1.1+1.85*u+.17*sin(17*t),()=>l(w,2,0,0,0,-15));
    o(0,-9,4,4,gold,w);
    for(let j=0;j<3;j++) l(a,2,-12,13+5*j,12,13+5*j);
    mirror(()=>{
      o(19,18,5,5,brass,b);
      for(let j=0;j<3;j++) at(31+6*j+2*sin(t*15-j),-4,0,()=>p('M0 -14Q10 0 0 14',null,b,1.4),1,.5+.3*j);
    });
  }),

  // 32. The flap lifts and a rose unfurls at the seal.
  rite('Read between the lines.',({t,b,w,p,l,o,at,radial,brass,ease,gem})=>{
    const u=ease(.03,.83);
    p('M-33 19V-8L0 -36 33 -8V19Z',brass);
    for(const s of both) at(s*8*u,1-12*u,s*.43*u,()=>{
      p('M-18 -22H18V22H-18Z','#ffdca7',w);
      for(let j=0;j<4;j++) l('#79343d',1.4,-11,-14+6*j,8+2*sin(j),-14+6*j);
    });
    p('M-33 -8L0 10 33 -8V27H-33Z','#ffe6ae',gold);
    p('M-33 27L0 4 33 27',null,'#c07650',1.8);
    at(0,10,-u,()=>{
      radial(6,t*.38,()=>o(0,-9,7,9,'#b72154',b,1.3));
      radial(5,-t,()=>o(0,-5,4,5,red,b,1));
      gem(0,0,4,gold);
    },.38+.62*u);
  }),
];
