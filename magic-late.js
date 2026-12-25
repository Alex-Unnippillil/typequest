// Chapters V–VIII. Each spell is a tiny vector illustration in a 100-unit square.
// Keep fixed contours in the browser's path cache. Only transforms, light and
// a few moving lines change per frame. No text, fonts or bitmap frame swaps.
const { PI, sin, cos } = Math;
const turn = 2 * PI;
const ivory = '#fffce5', ink = '#17132f', gold = '#ffda65';
const contours = new Map();

function shape(ctx, path, fill, edge = ivory, weight = 3) {
  let p = contours.get(path);
  if (!p) {
    p = new Path2D(path);
    contours.set(path, p);
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(p);
  }
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = weight;
    ctx.stroke(p);
  }
}

function oval(ctx, x, y, rx, ry, fill, edge = null, width = 3) {
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,0,0,turn);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function line(ctx, x, y, X, Y, color, width = 3) {
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.lineTo(X,Y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function place(c, x, y, angle, sx, sy, draw) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(sx,sy);
  draw();
  c.restore();
}

function wheel(c, n, angle, draw) {
  c.save();
  c.rotate(angle);
  for (let i = 0; i < n; i++) {
    draw(i);
    c.rotate(turn / n);
  }
  c.restore();
}

function pair(c, draw) {
  c.save();
  draw(1);
  c.scale(-1,1);
  draw(-1);
  c.restore();
}

function glint(c, x, y, r, color = ivory) {
  place(c,x,y,0,r/10,r/10,() => shape(c,'M0 -12L3 -3 11 0 3 3 0 12 -3 3 -11 0 -3 -3Z',color,null));
}

function seal(title, attack, counter, color, accent, render) {
  return {
    title, attack, counter, color, accent,
    draw(ctx, t, miss, phase = 0, hero) {
      const a = turn * t;
      ctx.lineJoin = ctx.lineCap = 'round';
      // The outer renderer supplies opacity and placement. Later phases add
      // a diamond and then an opposing pair of sparks to each signature.
      const tint = miss ? '#ff697a' : hero?.deep ?? color;
      const light = miss ? '#ffc186' : hero?.color ?? accent;
      if (phase) {
        for (let i=0; i<phase; i++) {
          const r = a + PI * i;
          glint(ctx,41*cos(r),37*sin(r),5,light);
        }
      }
      render(ctx, a, miss, tint, light);
    },
  };
}

export const magicLate = [
  // 33 · Haile Selassie. The dove climbs as the stone refuge closes.
  seal('The Peace Envoy','Dove Ascending','Stone Bastion','#61ffe8','#ffe485',(c,a,m,b,l) => {
    if (m) {
      for (let i=-1; i<=1; i++) {
        place(c,i*24,4 + sin(a+i)*8,0,1,1,() => {
          shape(c,'M-12 23V-23H-4V-15H4V-23H12V23Z',ink,b,4);
          shape(c,'M-11 -4H11M-11 10H11M0 -4V10',null,l,3);
        });
      }
      return;
    }
    pair(c,() => place(c,0,1,.35*sin(a),1,.8+.2*cos(a),() => {
      shape(c,'M0 9Q4 -16 33 -31L30 -17 40 -20Q34 -8 24 -5L36 -6Q25 11 0 9Z',b,ivory);
      shape(c,'M4 3L26 -18M10 5L27 -6',null,ink,2);
    }));
    shape(c,'M-10 30L-3 13Q-16 6 -6 -10Q-6 -24 6 -20L15 -13 7 -11Q14 1 3 13L10 30Z',ivory,l);
    oval(c,3,-15,2,2,ink);
  }),

  // 34 · Lord Sankey. The living tree and its natural limits.
  seal('Keeper of the Living Tree','Maple Radiance','Thornbound Roots','#45ffb7','#b6faff',(c,a,m,b,l) => {
    if (m) {
      wheel(c,3,-a/3,() => {
        shape(c,'M0 0Q-19 -9 -7 -23L-14 -36 -3 -29Q6 -39 23 -33Q5 -29 3 -17L14 -16 0 -11Z',b,l);
      });
      oval(c,0,0,8,8,ink,b);
      return;
    }
    c.rotate(.33*sin(a));
    shape(c,'M0 -41L8 -26 18 -31 14 -7 28 -20 29 -12 41 -13 35 1 40 4 18 20 20 26 2 24 2 39 -2 39 -2 24 -20 26 -18 20 -40 4 -35 1 -41 -13 -29 -12 -28 -20 -14 -7 -18 -31 -8 -26Z',b,ivory);
    shape(c,'M0 27V-22M-24 -3L0 15 24 -3',null,ink);
    glint(c,0,4+12*sin(a),7,l);
  }),

  // 35 · Seneca. A lamp of reason and the vigilant eye of fear.
  seal('The Lantern Stoic','Lucilius Flame','Eye of Dread','#ffbd4b','#ffeeb0',(c,a,m,b,l) => {
    if (m) {
      place(c,0,0,0,1,.26+.74*Math.abs(cos(a)),() => {
        shape(c,'M-42 0Q0 -46 42 0Q0 46 -42 0Z',ink,b,5);
        oval(c,10*sin(a),0,16,16,b,l);
        oval(c,10*sin(a),0,4,13,ink);
      });
      return;
    }
    oval(c,-25,10,11,9,null,gold,5);
    shape(c,'M-24 2H8L37 -5 20 18Q0 39 -21 19Z',ink,b,5);
    shape(c,'M-18 13Q0 21 18 10',null,l);
    place(c,20,-4,.23*sin(a),1,.91+.13*cos(a),() => {
      shape(c,'M-2 0Q-17 -7 -5 -22L-4 -12 5 -34Q21 -9 4 0Z',b,ivory);
      glint(c,1,-8,6);
    });
  }),

  // 36 · Swami Vivekananda. Three linked circles or a split banner.
  seal('The Voice of Harmony','Threefold Accord','Divided Banner','#ffbc55','#75f8ff',(c,a,m,b,l) => {
    if (m) {
      pair(c,() => place(c,6+5*cos(a),0,.17*sin(a),1,1,() => {
        shape(c,'M-3 -25H24V32L14 20 -5 31 3 13 -4 3 3 -7Z',b,ivory);
        shape(c,'M-5 -29H31M15 -20V8',null,l,5);
      }));
      return;
    }
    wheel(c,3,a/3,i => {
      oval(c,0,-14-4*cos(a),20,20,null,ink,8);
      oval(c,0,-14-4*cos(a),20,20,null,[b,l,ivory][i],5);
    });
    glint(c,0,0,10+2*sin(a));
  }),

  // 37 · Shakespeare. A quill writes against the crown of Elsinore.
  seal('The Bard of Elsinore','True Quill','Haunted Crown','#72efda','#ecffb3',(c,a,m,b,l) => {
    if (m) {
      c.translate(0,4*sin(a));
      shape(c,'M-27 22L-37 -16 -15 -2 0 -30 15 -2 37 -16 27 22Z',ink,l,4);
      shape(c,'M-25 13H25M0 -9L7 0 0 9 -7 0Z',b,b,4);
      for (let i=-1;i<=1;i++) glint(c,36*i,i?-18:-30,5+2*sin(a+i),ivory);
      return;
    }
    c.rotate(.67+.2*sin(a));
    shape(c,'M0 23Q-24 11 -15 -14L-9 -9 -13 -22 3 -43Q18 -34 14 -12L6 -4 14 -6Q13 10 0 23Z',b,ivory);
    shape(c,'M0 20L3 -29M1 9L-11 -3M1 -5L10 -16',null,ink);
    line(c,0,20,-1,41,l,5);
    glint(c,-1,39,5+2*cos(a));
  }),

  // 38 · Marie Curie. Charged facets grow as a glowing vial tips.
  seal('The Luminous Pioneer','Polonium Bloom','Volatile Flask','#a5ff53','#8fffe6',(c,a,m,b,l) => {
    if (m) {
      c.rotate(.32*sin(a));
      shape(c,'M-10 -30H10V-10L31 23Q34 32 24 32H-24Q-34 32 -31 23L-10 -10Z',ink,ivory);
      shape(c,'M-14 5Q0 -4 14 5L27 26H-27Z',b,l);
      line(c,-14,-30,14,-30,l,6);
      for(let i=0;i<3;i++) oval(c,7*sin(a+3*i),10-i*13+5*cos(a+i),4,4,ivory);
      return;
    }
    for (let i of [-1,1,0]) place(c,i*12,14,i*.54,.89,i?.7+.16*sin(a+i):1,() => {
      shape(c,'M-11 9L-13 -33 0 -52 13 -33 11 9 0 22Z',b,ivory);
      shape(c,'M-13 -33L0 -26 13 -33 10 7 0 20 0 -26Z','#208b80',l,2);
    });
    glint(c,0,-20+15*cos(a),9);
  }),

  // 39 · Ada Lovelace. Each pass weaves a diamond in the loom.
  seal('The Weaver of Numbers','Jacquard Shuttle','Engine Lock','#ff98e7','#75efff',(c,a,m,b,l) => {
    if (m) {
      oval(c,0,0,25,25,ink,b,8);
      wheel(c,8,.26*sin(2*a),() => {
        shape(c,'M-5 -24V-36H5V-24',b,l,3);
      });
      shape(c,'M4 -28L-12 1 0 1 -4 25 13 -5 0 -5Z',ivory,b);
      return;
    }
    c.rotate(PI/4);
    for(let i=-1;i<=1;i++) {
      line(c,i*16,-30,i*16,30,b,6);
      line(c,-30,i*16,30,i*16,l,6);
      line(c,i*16,-6,i*16,6,b,6);
    }
    place(c,sin(a)*21,0,0,1,1,() => shape(c,'M-7 0L0 -18 7 0 0 18Z',ivory,ink));
  }),

  // 40 · Simón Bolívar. Andean thermals and a tightening mountain pass.
  seal('The Andean Liberator','Condor Flight','Closing Pass','#60ecff','#ffe27d',(c,a,m,b,l) => {
    if (m) {
      for (let i of [-1,1,0]) place(c,i*21,19+7*sin(a+i),0,.72,i?.7:1,() => {
        shape(c,'M-28 8L0 -53 28 8Z',ink,b,4);
        shape(c,'M-12 -26L0 -53 12 -26 5 -30 0 -22 -7 -30Z',ivory,l);
      });
      return;
    }
    pair(c,() => place(c,0,0,.25*cos(a),1,1,() => {
      shape(c,'M0 5Q8 -22 26 -24L44 -15 30 -15 40 -7 26 -10 33 0 18 -5 6 13Z',ink,b,4);
      line(c,10,-5,23,-15,l);
    }));
    shape(c,'M0 -17L8 -9 5 11 14 24 -14 24 -5 11 -8 -9Z',ink,l);
    oval(c,0,-8,6,5,ivory);
  }),

  // 41 · Hammurabi. The beam tips and the tablet rises into place.
  seal('The Babylonian Lawgiver','Scales of Justice','Basalt Decree','#ffd765','#b8e9ff',(c,a,m,b,l) => {
    if (m) {
      c.translate(0,3*sin(a));
      shape(c,'M-23 35V-19Q-22 -36 0 -36Q22 -36 23 -19V35Z',ink,l,4);
      glint(c,0,-18,10,b);
      for(let i=0;i<4;i++) line(c,-14,8*i,10+4*cos(a-i),8*i,i%2?b:ivory,4);
      return;
    }
    shape(c,'M0 -34V31M-18 31H18',null,b,6);
    place(c,0,-14,.23*cos(a),1,1,() => {
      line(c,-30,0,30,0,ivory,5);
      pair(c,sign => place(c,26,0,-sign*.23*cos(a),1,1,() => {
        shape(c,'M-12 22L0 0 12 22',null,b);
        shape(c,'M-14 22H14Q0 46 -14 22Z',l,b);
      }));
    });
    glint(c,0,-14,10);
  }),

  // 42 · Ptahhotep. The scholar's scarab opens its gold wing cases.
  seal('The Vizier of Dusk','Scarab Wisdom','Falling Sands','#ffca4d','#71fff0',(c,a,m,b,l) => {
    if (m) {
      c.rotate(.4*sin(a));
      shape(c,'M-22 -30H22Q20 -10 2 0Q20 11 22 30H-22Q-20 10 -2 0Q-20 -11 -22 -30Z',ink,l);
      shape(c,'M-27 -34H27M-27 34H27',null,ivory,5);
      place(c,0,0,0,1,.85+.26*cos(a),() => shape(c,'M-12 -16H12L0 0Z',b,b));
      line(c,0,-2,0,23,ivory);
      shape(c,'M-16 26L0 14 16 26Z',b,l);
      return;
    }
    pair(c,() => place(c,8,-4,-.33+.35*cos(a),1,1,() => {
      shape(c,'M0 2Q14 -12 32 -24Q32 8 0 20Z',l,b);
      shape(c,'M3 7L23 -7M5 13L18 6',null,ink);
    }));
    oval(c,0,-23,11,11,b,ivory);
    oval(c,0,6,14,23,ink,b,4);
    shape(c,'M-12 0H12M0 0V25',null,l,4);
  }),

  // 43 · Ashoka. The wheel turns against three strokes of the lion.
  seal('The Emperor of Concord','Wheel of Concord','Lion Claws','#84d8ff','#ffdc58',(c,a,m,b,l) => {
    if (m) {
      c.rotate(.35);
      for(let i=-1;i<=1;i++) place(c,i*18,6*sin(a+2*i),0,.91,.92,() => {
        shape(c,'M6 -37Q-23 -5 -6 37Q-7 4 11 -14Z',b,l);
        glint(c,-4,27*sin(a+i),6);
      });
      return;
    }
    oval(c,0,0,32,32,ink,b,6);
    wheel(c,24,a/5,i => line(c,0,-7,0,-31,i%3?b:l,i%3?2:4));
    oval(c,0,0,9,9,l,ivory);
    wheel(c,4,-a/4,() => glint(c,0,-37,6));
  }),

  // 44 · Mencius. Two fish answer one another across the river.
  seal('The Sage of Reciprocity','Twin Koi','Dragon Tide','#ff92cc','#91ebff',(c,a,m,b,l) => {
    if (m) {
      c.rotate(.18*sin(a));
      shape(c,'M-38 16Q-31 -28 3 -29Q29 -32 37 -7L22 -12 21 -2Q4 -14 -2 3Q-1 20 35 12Q13 41 -38 27Z',b,ivory);
      shape(c,'M-27 17Q-19 -7 2 -16M-20 24Q0 19 15 27',null,ink);
      for(let i=0;i<3;i++) oval(c,13+10*i,3-10*sin(a+i),4,4,l);
      return;
    }
    wheel(c,2,a,i => {
      place(c,0,-20,.16*sin(a*2),1,1,() => {
        shape(c,'M-15 0L-30 -6 -26 10 -37 20Q-24 23 -12 8Q6 13 25 -3Q10 -18 -15 0Z',i?b:l,ivory);
        oval(c,14,-3,3,3,ink);
        shape(c,'M-2 0L3 -6 7 2',null,ink);
      });
    });
  }),

  // 45 · Euclid. Construct a changing triangle and then swing a compass.
  seal('Master of the Elements','Triangle Proof','Compass Sweep','#96fffb','#ffcb53',(c,a,m,b,l) => {
    if (m) {
      const span=.35+.21*cos(a);
      pair(c,() => place(c,0,-26,-span,1,1,() => {
        shape(c,'M-4 0H4V45L0 64 -4 45Z',b,ivory);
      }));
      line(c,-19,2,19,2,l,5);
      oval(c,0,-26,10,10,ink,l,5);
      return;
    }
    const x=14*sin(a);
    line(c,-34,24,x,-32,b,6);
    line(c,x,-32,34,24,l,6);
    line(c,-34,24,34,24,ivory,5);
    line(c,x,-32,x,24,b);
    for (const p of [-34,34,x]) oval(c,p,p===x?-32:24,6,6,ink,ivory);
  }),

  // 46 · Omar Khayyam. An astrolabe measures time, a nib spills ink.
  seal('The Astronomer Poet','Sidereal Hours','Indelible Ink','#ca9aff','#90f4ff',(c,a,m,b,l) => {
    if (m) {
      c.rotate(.6);
      shape(c,'M-14 -34H14L20 -13 0 22 -20 -13Z',l,ivory);
      line(c,0,-8,0,16,ink);
      oval(c,0,-8,5,5,ink);
      oval(c,0,29+7*sin(a),5,7,b,ivory);
      return;
    }
    oval(c,0,0,32,32,ink,b,4);
    oval(c,0,0,21,21,null,l,3);
    wheel(c,12,0,() => line(c,0,-27,0,-32,ivory));
    c.rotate(a);
    line(c,-32,17,32,-17,l,5);
    glint(c,24,-13,9);
    oval(c,-14,-4,7,7,ivory,b);
  }),

  // 47 · Saadi. A rose opens, a paired fountain falls out of step.
  seal('The Rose Garden Poet','Gulistan Rose','Tears of the Fountain','#ff6190','#ffed9e',(c,a,m,b,l) => {
    if (m) {
      pair(c,sign => {
        const rise=9*cos(a+sign);
        c.beginPath();
        c.moveTo(0,25);
        c.bezierCurveTo(0,-43+rise,47,-39+rise,31,5);
        c.lineWidth=6;
        c.strokeStyle=b;
        c.stroke();
        oval(c,30,12+rise,4,7,l,ivory);
      });
      shape(c,'M-34 19H34Q0 56 -34 19Z',ink,l);
      return;
    }
    wheel(c,6,.32*sin(a),() => {
      place(c,0,-5,0,1,.85+.15*cos(a),() =>
        shape(c,'M0 4Q-38 -31 -8 -35Q23 -32 0 4Z',b,ivory));
    });
    wheel(c,4,-.42*sin(a),() => shape(c,'M0 7Q-20 -13 0 -19Q15 -15 0 7Z',ink,l));
    glint(c,0,0,10);
  }),

  // 48 · Kahlil Gibran. A drawn bow sends the arrow beyond the cedars.
  seal('The Cedar Prophet','Living Arrow','Cedar Rampart','#98fa86','#ffdf7a',(c,a,m,b,l) => {
    if (m) {
      line(c,0,-25,0,38,l,6);
      for(let i=2;i>=0;i--) place(c,sin(a+i)*4,i*15-23,.09*sin(a+i),.65+i*.21,.81,() => {
        shape(c,'M0 -19L34 21 0 13 -34 21Z',ink,i===1?l:b,4);
      });
      return;
    }
    const n=-24+10*cos(a);
    shape(c,'M-7 -35Q44 0 -7 35',null,b,6);
    line(c,-7,-35,n,0,l);
    line(c,-7,35,n,0,l);
    line(c,n-5,0,n+56,0,ivory,5);
    place(c,n+56,0,PI/2,1,1,() => shape(c,'M0 -11L12 12 0 5 -12 12Z',l,ivory));
  }),

  // 49 · Murasaki Shikibu. Moonlight slips between the roof boards.
  seal('The Lady of Wisteria','Moonlit Veil','Court Fan','#daa3ff','#b7f7ff',(c,a,m,b,l) => {
    if (m) {
      c.translate(0,26);
      const spread=.2+.09*cos(a);
      for(let i=-4;i<=4;i++) place(c,0,0,spread*i,1,1,() => {
        shape(c,'M0 0L-9 -43Q0 -51 9 -43Z',i%2?b:ink,l,2);
        line(c,0,0,0,-22,ivory);
      });
      oval(c,0,0,6,6,l);
      return;
    }
    oval(c,0,-4,26,26,ivory,b,5);
    c.rotate(.31);
    for(let i=-1;i<=1;i++) {
      const x=18*i+5*sin(a);
      line(c,x,-30,x,30,l,6);
      glint(c,x,29*cos(a+i),6,b);
    }
  }),

  // 50 · Kakuzō Okakura. The bamboo bows and tea steam coils.
  seal('Master of the Tea Room','Bamboo Whisper','Boiling Mist','#bbfa59','#b0ffde',(c,a,m,b,l) => {
    if (m) {
      shape(c,'M-32 -3H32Q26 29 0 29Q-26 29 -32 -3Z',ink,b,4);
      shape(c,'M-14 31H14M-25 5H25',null,l,4);
      for(let i=-1;i<=1;i++) place(c,16*i,-17+6*cos(a+i),0,1,1,() => {
        shape(c,'M0 8Q10 2 0 -4Q-9 -11 1 -18',null,ivory,4);
      });
      return;
    }
    c.rotate(.25+.15*cos(a));
    line(c,0,33,0,-32,b,8);
    for(let i=-1;i<=1;i++) place(c,0,17*i,.23*sin(a+i),i===0?-1:1,1,() => {
      line(c,-6,0,6,0,ivory);
      shape(c,'M4 0Q28 -22 39 -10Q17 3 4 0Z',l,ivory,2);
    });
  }),

  // 51 · Thiruvalluvar. Paired palm leaves and the conch by the sea.
  seal('The Master of Couplets','Palm Leaf Verses','Tidal Conch','#ffcd6c','#93faff',(c,a,m,b,l) => {
    if (m) {
      c.rotate(.5*sin(a));
      shape(c,'M-36 24Q-29 12 -32 -2C-38 -30 5 -42 22 -23Q39 -7 27 12Q20 28 1 24L-22 35Z',b,ivory);
      shape(c,'M-23 24C-15 9 -25 -23 6 -21Q28 -19 22 2Q17 18 2 10Q-9 5 0 -6Q8 -13 12 -3',null,ink,4);
      return;
    }
    pair(c,sign => place(c,0,sign*12,.13*cos(a),1,1,() => {
      shape(c,'M-36 -9H32L38 0 32 9H-36Z',b,ivory);
      oval(c,-25,0,4,4,ink);
      line(c,-15,0,27,0,ink);
    }));
    place(c,11*cos(a)+8,-4,.54,1,1,() =>
      shape(c,'M-4 -36H4V14L0 30 -4 14Z',ink,l));
  }),

  // 52 · José Rizal. A sunrise above opening pages and a barred window.
  seal('The Scholar of Liberty','Dawn of Learning','Iron Censure','#ffd26d','#88e2ff',(c,a,m,b,l) => {
    if (m) {
      for(let i=-2;i<=2;i++) place(c,14*i,6*cos(a+i),0,1,1,() => {
        shape(c,'M0 -33V27',null,l,5);
        shape(c,'M0 34L-6 20H6Z',b,b);
      });
      line(c,-34,-14,34,-14,b,6);
      return;
    }
    oval(c,0,-10,13,13,b,ivory);
    wheel(c,10,a/5,() => line(c,0,-29,0,-39,b,4));
    pair(c,() => place(c,0,9,-.19*sin(a),1,1,() => {
      shape(c,'M0 0Q16 -16 36 -13V15Q16 13 0 25Z',l,ivory);
      shape(c,'M6 5L27 -4M6 14L27 6',null,ink);
    }));
  }),

  // 53 · Zhuangzi. Iridescent wings give way to a twisting chrysalis.
  seal('The Butterfly Dreamer','Dreamwing','Silken Sleep','#56dcff','#83ffbe',(c,a,m,b,l) => {
    if (m) {
      c.rotate(.34*sin(a));
      shape(c,'M0 -34C30 -23 16 13 0 33C-22 16 -23 -29 0 -34Z',ink,b,4);
      for(let i=-2;i<=2;i++) {
        const x=17-i*i;
        const y=9*i+3*cos(a+i);
        line(c,-x,y-6,x,y+6,l);
      }
      return;
    }
    pair(c,() => place(c,0,0,0,.75+.25*cos(a*2),1,() => {
      shape(c,'M0 2Q23 -35 40 -27Q42 -7 19 4C45 8 23 44 9 25Z',b,ivory);
      oval(c,26,-15,6,6,ink,l);
      oval(c,16,16,5,5,l);
    }));
    shape(c,'M0 18V-8L-9 -22M0 -8L9 -22',null,ink,4);
  }),

  // 54 · Jagadish Chandra Bose. The shoot and its amplified electric pulse.
  seal('The Garden Inventor','Crescograph','Pulse Overload','#7fffab','#ff97ff',(c,a,m,b,l) => {
    if (m) {
      oval(c,0,0,33,33,ink,b,4);
      wheel(c,12,0,() => line(c,0,-24,0,-30,l));
      place(c,0,8,.91*sin(a*2),1,1,() => line(c,0,0,0,-33,ivory,5));
      oval(c,0,8,7,7,b);
      return;
    }
    shape(c,'M-37 23H-25L-19 13 -12 32 -6 22H36',null,l,4);
    shape(c,'M0 23Q9 0 -2 -23',null,b,5);
    pair(c,sign => place(c,1,sign*9-7,.27*sin(a+sign),1,1,() => {
      shape(c,'M0 0Q6 -29 33 -24Q30 -2 0 0Z',b,ivory);
      line(c,4,-3,24,-17,ink);
    }));
  }),

  // 55 · Ibn Battuta. A compass finds north beneath a swinging lantern.
  seal('The Great Traveller','Caravan Compass','Desert Lantern','#ffcc67','#7ef5ea',(c,a,m,b,l) => {
    if (m) {
      c.rotate(.39*sin(a));
      shape(c,'M0 -38L22 -19 17 20 0 34 -17 20 -22 -19Z',ink,l,4);
      shape(c,'M-21 -17H21M-17 17H17M-12 -17L-8 16M12 -17L8 16',null,b);
      glint(c,0,-2,11+3*cos(a*2));
      return;
    }
    oval(c,0,0,26,26,ink,l,4);
    wheel(c,4,.45*sin(a),i => {
      shape(c,'M-9 -8L0 -40 9 -8 0 0Z',i===0?l:b,ivory,2);
      shape(c,'M0 -37L6 -9 0 -4Z',ink,null);
    });
    oval(c,0,0,6,6,ivory);
  }),

  // 56 · José Martí. A beating heart and the shadow of the blood moon.
  seal('The Heart of Our America','One Heart','Crimson Eclipse','#ff7d7e','#ffe77e',(c,a,m,b,l) => {
    if (m) {
      oval(c,0,0,32,32,b,l,4);
      oval(c,10*cos(a),-1,27,27,ink);
      glint(c,30*cos(a),30*sin(a),9);
      return;
    }
    const s=.89+.13*sin(a*2);
    c.scale(s,s);
    shape(c,'M0 31C-66 -12 -16 -46 0 -19C20 -50 64 -10 0 31Z',b,ivory);
    shape(c,'M-41 1H-18L-9 -8 0 13 9 -15 17 1H41',null,l,5);
  }),

  // 57 · Jean-Jacques Dessalines. The broken chain and the island fortress.
  seal('The Citadel Commander','Shattered Bonds','Citadel Gate','#7bfff0','#aff4ff',(c,a,m,b,l) => {
    if (m) {
      shape(c,'M-32 26L-27 -14H-35V-31H-23V-21H-7V-31H7V-21H23V-31H35V-14H27L32 26Z',ink,l);
      shape(c,'M-14 27V2A14 14 0 0 1 14 2V27',null,b,4);
      for(let i=-1;i<=1;i++) line(c,7*i,-6,7*i,11+11*sin(a),ivory,4);
      return;
    }
    c.rotate(-.45);
    pair(c,() => place(c,24+5*cos(a),0,.22*sin(a),1,1,() => {
      shape(c,'M-12 -6Q-10 -12 0 -12H8A12 12 0 0 1 8 12H0Q-10 12 -12 6',null,b,7);
      line(c,10,0,22,0,ivory,5);
    }));
    glint(c,0,0,10+3*cos(a),gold);
  }),

  // 58 · Sor Juana. Ideas spring out of the inkwell or the kitchen fire.
  seal('The Violet Scholar','Inkwell of Wonder','Kitchen Alchemy','#d890ff','#fff29e',(c,a,m,b,l) => {
    if (m) {
      place(c,-7,18,0,1,.85+.15*cos(a*2),() => {
        shape(c,'M-9 0Q-31 -20 -16 -40L-10 -23Q4 -37 0 -53Q35 -25 14 0Z',b,l);
        glint(c,3,-14,9);
      });
      shape(c,'M-33 13H18Q16 29 -7 29Q-27 29 -33 13Z',ink,ivory);
      line(c,18,13,39,4,l,6);
      return;
    }
    shape(c,'M-16 -3H16L25 11 22 30H-22L-25 11Z',ink,b,5);
    line(c,-17,-5,17,-5,ivory,5);
    glint(c,0,14,9,l);
    for(let i=-1;i<=1;i++) {
      const y=-23+10*sin(a+2*i);
      oval(c,17*i,y,5,7,b,ivory);
    }
  }),

  // 59 · Henry Parkes. Stars knit together and stream apart.
  seal('The Southern Starbinder','Federation Stars','Meteor Stream','#88daff','#ff9aec',(c,a,m,b,l) => {
    if (m) {
      c.rotate(-.7);
      for(let i=-1;i<=1;i++) place(c,i*20,10*sin(a+i),0,.89,.9,() => {
        shape(c,'M0 -35L10 11 -10 11Z',b,l);
        oval(c,0,15,9,9,ivory,l);
      });
      return;
    }
    c.rotate(.19*cos(a));
    shape(c,'M0 -32L-29 -5 1 31 14 7 29 -11Z',null,b,3);
    glint(c,0,-32,9,l);
    glint(c,-29,-5,10);
    glint(c,1,31,11,l);
    glint(c,14,7,7);
    glint(c,29,-11,10);
    glint(c,0,-20*sin(a),6);
  }),

  // 60 · Kate Sheppard. White camellias and a rolling suffrage petition.
  seal('Bearer of the Camellia','White Camellia','Petition Scroll','#e8ffff','#a688ff',(c,a,m,b,l) => {
    if (m) {
      const y=24+7*sin(a);
      c.fillStyle=l;
      c.fillRect(-20,-y,40,2*y);
      for(let i=-1;i<=1;i++) line(c,-13,i*8,i===1?4:13,i*8,ink);
      for(const s of [-1,1]) {
        line(c,-24,s*y,24,s*y,b,10);
        oval(c,24,s*y,5,6,ink,ivory);
      }
      return;
    }
    wheel(c,5,a/5,() => oval(c,0,-23,13,15,b,l));
    wheel(c,5,-a/5,() => oval(c,0,-11,9,10,ivory,l,2));
    oval(c,0,0,8,8,gold,ivory);
  }),

  // 61 · Olaudah Equiano. A returning sail and an anchor catching the tide.
  seal('The Atlantic Voyager','Homeward Sail','Anchor of the Deep','#ffe576','#7deaff',(c,a,m,b,l) => {
    if (m) {
      c.rotate(.44*cos(a));
      oval(c,0,-28,9,9,ink,l,4);
      shape(c,'M0 -18V33M-17 -8H17M-30 5Q0 59 30 5',null,b,6);
      pair(c,() => shape(c,'M33 0V18L17 8Z',l,ivory));
      return;
    }
    c.rotate(.17*sin(a));
    shape(c,'M-37 14H35L20 29H-20Z',ink,b,4);
    line(c,-5,-34,-5,12,l,4);
    shape(c,'M-2 -33Q31 -19 30 8H-2ZM-12 -22L-31 8H-12Z',ivory,b,3);
    line(c,-27,35,27,35,l);
  }),

  // 62 · Einstein. Two clocks diverge as lightning strikes the tracks.
  seal('The Keeper of Relativity','Time Dilation','Twin Lightning','#ffc95c','#98e6ff',(c,a,m,b,l) => {
    if (m) {
      for(let i=-1;i<=1;i+=2) place(c,i*17,4*sin(a+i),0,i,.92,() => {
        shape(c,'M12 -43L-12 0H-2L-12 33 16 -9H5Z',ivory,b,4);
      });
      line(c,-34,32,34,32,l,5);
      return;
    }
    for (const i of [-1,1]) place(c,i*17,i*11,0,1,1,() => {
      oval(c,0,0,21,21,ink,i===1?b:l,4);
      c.rotate(i===1?a:2*a);
      shape(c,'M0 -15V0H10',null,ivory,4);
      oval(c,0,0,3,3,b);
    });
  }),

  // 63 · Apollo 11. Ignition gives way to lunar orbit.
  seal('The Lunar Sentinel','Saturn Ascent','Lunar Capture','#ff9b4e','#9deeff',(c,a,m,b,l) => {
    if (m) {
      oval(c,0,0,25,25,l,ivory,3);
      oval(c,-8,-9,7,7,b);
      oval(c,9,10,5,5,b);
      c.rotate(-.42);
      oval(c,0,0,40,14,null,b,3);
      glint(c,40*cos(a),14*sin(a),8);
      return;
    }
    c.rotate(.61);
    place(c,0,19,0,1,.78+.22*sin(a*3),() => shape(c,'M-9 0H9L0 26Z',b,ivory));
    shape(c,'M-10 0V-22L0 -42 10 -22V0L20 22 9 16H-9L-20 22Z',ivory,l);
    shape(c,'M-9 -16H9M-8 8H8',null,ink,6);
    oval(c,0,-3,4,4,ink);
  }),

  // 64 · Nelson Mandela. The Cape's rainbow and a great king protea.
  seal('The Dawn of Unity','Rainbow Covenant','Protea Shield','#ffcf48','#ff83ae',(c,a,m,b,l) => {
    if (m) {
      for(let i=-2;i<=2;i++) place(c,0,26,i*(.42+.1*cos(a)),.94,.95,() => {
        shape(c,'M0 0Q-23 -16 0 -60Q20 -22 0 0Z',i%2?b:ink,l,3);
        line(c,0,-10,0,-34,ivory,2);
      });
      oval(c,0,20,13,12,b,ivory);
      return;
    }
    c.translate(0,13);
    c.rotate(.15*sin(a));
    ['#ff6479',b,'#76ffbd','#7ad5ff',l].forEach((color,i) => {
      c.beginPath();
      c.arc(0,0,40-i*6,PI,turn);
      c.strokeStyle=color;
      c.lineWidth=5;
      c.stroke();
    });
    glint(c,0,0,12+3*sin(a));
    glint(c,39*cos(a),-38*Math.abs(sin(a)),7);
  }),
];
