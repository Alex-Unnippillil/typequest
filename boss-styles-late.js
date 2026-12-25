// Chapters V–VIII. All distances are in hundredths of the arena duel span.
const { sin, cos, PI, min, max } = Math;
const turn = PI * 2;
const sides = [-1, 1];
const clamp = x => max(0, min(1, x));
const arch = u => 4 * u * (1 - u);
const points = (n, point) => Array.from({ length: n + 1 }, (_, k) => point(k / n));
const polar = (x, y, r, a) => [x + r * cos(a), y + r * sin(a)];

// A staggered procession. The last element arrives on the impact beat.
function procession(f, count, delay, draw) {
  for (let i = 0; i < count; i++) {
    const u = (f.u - delay * i) / (1 - delay * (count - 1));
    if (u >= 0) draw(min(1, u), i);
  }
}

function crest(f, x, y, size = 5, angle = 0) {
  f.glyph(x, y, size * (.55 + .45 * f.power) * (1 + .4 * f.hit), angle);
}

function petal(f, x, y, r, a, color, width = .46) {
  f.line([[x,y], polar(x,y,r*.65,a-.29), polar(x,y,r,a),
    polar(x,y,r*.65,a+.29), [x,y]], width, color);
}

function orbit(f, x, y, r, a, aspect, color) {
  f.ring(x,y,r,color,.32,.8,aspect);
  f.star(x+r*cos(a), y+r*aspect*sin(a), 1.6, f.white);
}

function quill(f,x,y,angle,size) {
  const tail = polar(x,y,-size,angle);
  f.line([tail,[x,y]],.48,f.white);
  for (const s of sides) {
    f.line([polar(x,y,-size*.33,angle+s*.45),[x,y]],.76,f.accent);
    f.line([polar(...tail,2,angle+s*.8),polar(...tail,4,angle)],.6,f.color);
  }
}

export const lateStyles = [
  { // 33 · The Stone Sanctuary
    name: 'Sanctuary of Wings', pattern: 'Volley',
    lore: 'The envoy’s doves carry the sanctuary stones aloft.',
    strike(c, t, f) {
      const x = f.u*100, y = -10*arch(f.u);
      f.bolt(0,0,x,y,-9*f.u,f.color);
      crest(f,x,y,5,f.side*.38*arch(f.u));
    },
    special(c, t, f) {
      procession(f,5,.082,(u,i) => {
        const x = u*100, y = -arch(u)*(12-i*4);
        const lift = 6*sin(19*t+i);
        for (const s of sides) {
          f.line([[x,y],[x+s*3,y-lift],[x+s*8,y-lift*.65],[x+s*4,y+1]],.6,f.white);
        }
        f.glyph(x,y,3.7);
      });
      for (let i=0;i<7;i++) {
        const x = 12+i*12, rise = clamp((100*f.u-x+12)/16);
        f.line([[x-4,14],[x-4,14-rise*15],[x,14-rise*17],[x+4,14-rise*15],[x+4,14]],.55,f.accent,.8*rise);
      }
    }
  },
  { // 34 · Northern Lights over Ottawa
    name: 'Living Constitution', pattern: 'Staircase',
    lore: 'The living tree sends maple roots through the ice.',
    strike(c, t, f) {
      const x = f.u*100, y = 7*arch(f.u);
      f.line(points(23,u => [x*u, y*u+2*sin(turn*u*4)]),.6,f.color);
      crest(f,x,y,4.8,turn*f.u*f.side);
    },
    special(c, t, f) {
      for (let i=0;i<9;i++) {
        const x = 8+i*10, h = clamp((f.u*100-x+8)/17)*(15+6*sin(i*4));
        if (!h) continue;
        f.line([[x-7,11],[x,9],[x-2,9-h*.6],[x+3,9-h]],1.1,f.color);
        for (const s of sides) {
          f.line([[x-2,9-h*.5],[x+s*5,9-h*.7],[x+s*6,9-h*.9]],.55,f.accent);
        }
        if (f.full) f.star(x+3,9-h,h*.13,f.white);
      }
      crest(f,100*f.u,9*arch(f.u),7,-1+f.u);
    }
  },
  { // 35 · The Roman Library
    name: 'Imagined Peril', pattern: 'Feint',
    lore: 'One anxious glance fills the library with watchful eyes.',
    strike(c, t, f) {
      const x = 100*f.u;
      for (const s of sides) f.bolt(0,0,x,0,s*7,f.accent);
      crest(f,x,0,5.5);
    },
    special(c, t, f) {
      for (let i=0;i<5;i++) {
        const x = 12+i*17, y = i%2 ? 7 : -8;
        const blink = clamp((t-.04*i)*12)*(1-f.hit);
        for (const s of sides) f.bolt(x-11,y,x+11,y,s*blink*13,f.color,.62);
        if (blink>0) f.glyph(x,y,5*blink);
        const u = clamp((f.u-.09*i)/(.64));
        if (u) f.bolt(x,y,x+(100-x)*u,y*(1-u),0,f.white,.32+u*.45);
      }
      f.ring(100,0,12*(1-f.u)+2,f.accent,.5,f.power);
    }
  },
  { // 36 · The White City
    name: 'Accord Restored', pattern: 'Waltz',
    lore: 'Three divided banners braid into one ribbon of light.',
    strike(c, t, f) {
      const x = 100*f.u, y = f.side*6*sin(turn*f.u);
      f.bolt(0,0,x,y,-y*2,f.color,.9);
      crest(f,x,y,5,.4*sin(turn*f.u));
    },
    special(c, t, f) {
      [f.color,f.accent,f.white].forEach((color,i) => {
        const braid = u => [100*u, 11*sin(u*turn*2+i*turn/3)*arch(u)];
        if (f.full) f.line(points(44,v => braid(v*f.u)),1.8,color,.4);
        f.line(points(44,v => braid(v*f.u)),.52,color);
        f.glyph(...braid(f.u),4,i*turn/3);
      });
      f.star(100*f.u,0,3+f.hit*10,f.white,1,turn*t);
    }
  },
  { // 37 · The Haunted Castle
    name: 'Midnight Soliloquy', pattern: 'Feint',
    lore: 'Elsinore’s ghost crowns the night as daylight fades.',
    strike(c, t, f) {
      const u = f.u, x = 100*u;
      f.bolt(0,0,x,-7*arch(u),-10*u*u,f.accent);
      crest(f,x,-7*arch(u),5,sin(PI*u)*f.side);
    },
    special(c, t, f) {
      // Crown points strike in the metre of five iambs.
      for (let i=0;i<5;i++) {
        const x = 10+i*20, u = clamp((f.u*5-i));
        if (!u) continue;
        const y = 8-18*min(1,u*2);
        f.line([[x-10,8],[x-6,0],[x-3,5],[x,y],[x+10,8]],.85,f.accent);
        f.line([[x-10,11],[x+10,11]],1.1,f.color);
        f.star(x,y,2.6,f.white);
      }
      crest(f,f.u*100,-arch(f.u)*8,7,sin(PI*10*f.u)*.15);
    }
  },
  { // 38 · The Paris Laboratory
    name: 'Polonium Cascade', pattern: 'Cascade',
    lore: 'A single flask sets off a cascade of luminous nuclei.',
    strike(c, t, f) {
      const x = 100*f.u;
      orbit(f,x,0,9,20*t,.48,f.color);
      crest(f,x,0,4,f.side*.6*sin(t*13));
    },
    special(c, t, f) {
      for (let i=0;i<6;i++) {
        const x = 8+i*16, age = clamp((100*f.u-x+6)/25);
        if (!age) continue;
        f.ring(x,0,14*age,f.accent,.75,1-age);
        for (let k=0;k<6;k += f.full ? 1 : 2) {
          const a = i+k*turn/6;
          f.line([polar(x,0,6*age,a),polar(x,0,14*age,a)],.62,f.white,1-age*.85);
        }
        // Crossed electron orbits stay lit after the wave passes.
        const orbitR=age*(7+1.5*sin(t*16+i));
        orbit(f,x,0,orbitR,i+18*t,.52,f.accent);
        if (f.full) {
          f.line(points(24,u=>[x+orbitR*.46*sin(u*turn+.73),orbitR*sin(u*turn)]),.46,f.color);
          f.star(x,0,2*age,f.white);
        }
      }
      crest(f,100*f.u,0,6,turn*f.u);
    }
  },
  { // 39 · The Clockwork Hall
    name: 'Jacquard Lock', pattern: 'Staircase',
    lore: 'The Analytical Engine weaves its punched cards into a trap.',
    strike(c, t, f) {
      const x = f.u*100, y = f.side*5*sin(f.u*PI*4);
      f.line([[0,0],[x*.5,0],[x*.5,y],[x,y]],.6,f.color);
      crest(f,x,y,5,Math.floor(f.u*8)*PI/4);
    },
    special(c, t, f) {
      for (let i=0;i<10;i++) {
        const x = i*10, h = clamp(f.u*10-i)*10;
        if (!h) continue;
        f.line([[x,-h],[x,h],[x+9,h],[x+9,-h],[x,-h]],.48,f.accent);
        for (let j=0;j<4;j++) {
          const y = (j-1.5)*h*.49;
          const hole = (i*7+3) & (1<<j);
          f.line([[x+(hole?2:5),y],[x+(hole?4:7),y]],1.45,f.white);
        }
      }
      for (const s of sides) f.bolt(0,s*10,f.u*100,0,-s*12,f.color,.7);
      crest(f,f.u*100,0,7,-turn*f.u);
    }
  },
  { // 40 · The Condor Pass
    name: 'Andean Skyfall', pattern: 'Gravity',
    lore: 'A condor’s dive brings the mountain pass down behind it.',
    strike(c, t, f) {
      const x = f.u*100, y = -12*arch(f.u);
      for (const s of sides) f.line([[x-9,y-4],[x-5,y+s*4],[x,y]],.7,f.white);
      crest(f,x,y,4.7,1.2*(f.u-.5));
    },
    special(c, t, f) {
      for (const s of sides) {
        for (let i=0;i<6;i++) {
          const x = i*16+4, h = clamp(f.u*7-i)*(9+4*cos(i*5));
          f.line([[x-5,s*16],[x+5,s*(16-h)],[x+14,s*16]],1,f.color);
        }
      }
      const x = f.u*100, y = -13*sin(f.u*PI);
      for (let i=0;i<5;i++) {
        f.bolt(x-14+i*2,y-4+i*4,x,y,7-i*4,f.accent,.7);
      }
      crest(f,x,y,6.5,1.6*(f.u-.5));
    }
  },
  { // 41 · The Gates of Babylon
    name: 'Verdict in Basalt', pattern: 'Echo',
    lore: 'The scales tip and a law carved in stone falls into place.',
    strike(c, t, f) {
      const x = f.u*100, y = -8*Math.abs(sin(3*PI*f.u));
      f.line([[x-4,y-6],[x-4,y+6],[x+4,y+6],[x+4,y-6],[x-4,y-6]],.68,f.accent);
      crest(f,x,y,4);
    },
    special(c, t, f) {
      const lean = cos(t*13)*5*(1-f.u);
      f.line([[50,-14],[50,12],[42,12],[58,12]],1.2,f.color);
      f.line([[9,-9-lean],[91,-9+lean]],.8,f.white);
      for (const s of sides) {
        const x = 50+41*s, y = 4+lean*s;
        f.line([[x-9,y],[x,y-13],[x+9,y],[x-9,y]],.52,f.accent);
        f.bolt(x-9,y,x+9,y,9,f.color,1);
      }
      procession(f,4,.15,(u,i) => f.glyph(9+91*u,-12*arch(u),4.5+i*.96));
    }
  },
  { // 42 · The Sphinx at Dusk
    name: 'Hourglass of Dusk', pattern: 'Gravity',
    lore: 'The vizier turns the desert into a rushing hourglass.',
    strike(c, t, f) {
      const x = 100*f.u;
      for (let i=0;i<8;i += f.full ? 1 : 2) f.star(x-i*1.45,(i%2?1:-1)*i*sin(t*20+i),.84,f.accent);
      crest(f,x,0,5,t*turn);
    },
    special(c, t, f) {
      const x = f.u*100;
      for (const s of sides) {
        f.line([[x-10,13*s],[x,0],[x+10,13*s],[x-10,13*s]],.58,f.white);
        for (let i=0;i<13;i += f.full ? 1 : 2) {
          const d = (i/13+t*2)%1;
          f.star(x+8*d*sin(i*9+t*13),13*s*d,1,f.accent);
        }
        f.line(points(26,u => [x*u,9*s*arch(u)+sin(18*u+t*13)*3]),.75,f.color);
      }
      crest(f,x,0,5);
    }
  },
  { // 43 · The Lion Pillar
    name: 'Roar of Concord', pattern: 'Pulse',
    lore: 'The four lions roar together and set the wheel spinning.',
    strike(c, t, f) {
      const x = 100*f.u;
      for (let i=-1;i<=1;i++) f.bolt(x-11,i*4,x,0,5*f.side,f.accent,.85);
      crest(f,x,0,5,-.7*f.side);
    },
    special(c, t, f) {
      const x = 100*f.u, r = f.power*12;
      f.ring(x,0,r,f.white,.8);
      f.ring(x,0,.76*r,f.accent,.5);
      for (let i=0;i<24;i++) {
        const a = i*turn/24+8*t;
        f.line([[x,0],polar(x,0,r,a)],.34,f.color);
        if (i%6===0) f.glyph(...polar(x,0,r*.75,a),4,a);
      }
      for (let i=1;i<=4;i++) {
        const p = x-i*7;
        f.line(points(16,v => [p+4*sin(PI*v),22*v-11]),.7,f.accent,clamp(f.u*6-i)*.6);
      }
    }
  },
  { // 44 · The Dragon River
    name: 'River of Reciprocity', pattern: 'Tide',
    lore: 'Two mirrored currents return every ripple in kind.',
    strike(c, t, f) {
      const x = f.u*100, y = 7*f.side*sin(turn*f.u);
      f.bolt(x-10,0,x,y,-8*f.side,f.color,.9);
      crest(f,x,y,5,cos(turn*f.u)*.5*f.side);
    },
    special(c, t, f) {
      for (const s of sides) {
        const tide = u => [100*u,12*s*sin(turn*u)];
        f.line(points(42,v => tide(v*f.u)),1.65,s<0?f.color:f.accent);
        if (f.full) f.line(points(42,v => [v*f.u*100,9*s*sin(turn*v*f.u)]),.42,f.white);
        crest(f,...tide(f.u),5.6,s*cos(turn*f.u));
      }
      for (const x of [0,50,100]) {
        const age = clamp((100*f.u-x)/45+f.hit);
        f.ring(x,0,15*age,f.white,.52,1-age,.43);
      }
    }
  },
  { // 45 · The Lighthouse of Alexandria
    name: 'Triangle Inequality', pattern: 'March',
    lore: 'A compass draws two paths around the shortest side.',
    strike(c, t, f) {
      const x = 100*f.u;
      f.line([[x,0],[x-11,-6],[x-11,6],[x,0]],.68,f.white);
      crest(f,x-3,0,4,turn*f.u);
    },
    special(c, t, f) {
      f.line([[0,0],[100*f.u,0]],.52,f.accent);
      for (const s of sides) {
        const apex = 50+16*s, x = 100*f.u;
        const y = s*13*min(x/apex,(100-x)/(100-apex));
        const path = [[0,0]];
        if (x>apex) path.push([apex,s*13]);
        f.line([...path,[x,y]],.86,f.white);
        f.ring(apex,0,13,f.color,.42,f.power);
        f.line([[apex,0],polar(apex,0,13,s*turn*f.u)],.7,f.accent);
        crest(f,x,y,4.7,s*turn*t);
      }
    }
  },
  { // 46 · The Desert Observatory
    name: 'Indelible Hours', pattern: 'March',
    lore: 'The moving finger writes a line of stars that cannot be erased.',
    strike(c, t, f) {
      const x = f.u*100;
      f.line(points(36,u => [u*x,4*sin(20*u*f.u)*sin(PI*u)]),.65,f.color);
      crest(f,x,0,5,.6);
    },
    special(c, t, f) {
      const x = 100*f.u;
      const stroke = u => [100*u+4*sin(u*turn*5), 7*(cos(u*turn*5)-1)];
      f.line(points(80,v => stroke(f.u*v)),.82,f.color);
      f.line([[0,5],[x,5]],.56,f.accent);
      for (let i=1;i<=12;i++) {
        if (f.u*12>=i) f.star(i*8,5,1.3+.7*cos(i+10*t),f.white);
      }
      crest(f,...stroke(f.u),5.6,-.45);
      quill(f,...stroke(f.u),.68,13);
    }
  },
  { // 47 · The Persian Fountains
    name: 'Garden of Tears', pattern: 'Cascade',
    lore: 'A drop from one fountain awakens every rose in the garden.',
    strike(c, t, f) {
      const x = f.u*100, y = -13*sin(PI*f.u);
      f.bolt(0,0,x,y,-18*f.u*f.u,f.accent,.56);
      crest(f,x,y,4.8,f.u*PI);
    },
    special(c, t, f) {
      for (let i=0;i<5;i++) {
        const x = i*20, bloom = clamp(f.u*5-i);
        if (!bloom) continue;
        f.bolt(x,8,x+20,8,-34*bloom,f.color,.74);
        f.ring(x+10,10,9*bloom,f.accent,.52,.85,.3);
        for (let j=0;j<6;j++) petal(f,x+10,8-17*bloom,6*bloom,j*turn/6+t,f.white);
      }
      crest(f,f.u*100,-8*Math.abs(sin(f.u*PI*5)),5.8);
    }
  },
  { // 48 · The Cedar Grove
    name: 'Living Arrows', pattern: 'Volley',
    lore: 'The cedar bends like a bow and sends its arrows onward.',
    strike(c, t, f) {
      const x = f.u*100, y = f.side*6*arch(f.u);
      quill(f,x,y,(.5-f.u)*f.side*.5,17);
      crest(f,x-5,y,3.8);
    },
    special(c, t, f) {
      const pull = 14*f.power*(1-f.u);
      f.line([[12,-14],[12-pull,0],[12,14]],.48,f.white);
      f.line(points(20,u => [12+8*sin(PI*u),28*u-14]),1.2,f.color);
      for (let i=-2;i<=2;i++) {
        const x = 12+88*f.u-pull, y = 6*i*arch(f.u);
        const a = i*(.5-f.u)*.48;
        if (f.full) f.bolt(12,0,x,y,i*10*f.u*f.u,f.accent,.46);
        quill(f,x,y,a,13);
      }
      crest(f,12+88*f.u-pull,0,5.5);
    }
  },
  { // 49 · The Wisteria Bridge
    name: 'Moon Through Silk', pattern: 'Waltz',
    lore: 'A court fan unfolds and moonlight slips between its ribs.',
    strike(c, t, f) {
      const x = 100*f.u, y = -8*arch(f.u);
      for (let i=-2;i<=2;i++) f.line([[x,y],polar(x,y,11,PI+i*.35)],.54,f.white);
      crest(f,x,y,5,f.side*.4);
    },
    special(c, t, f) {
      const x = 100*f.u, spread = .98*f.power*(1-.8*f.hit);
      f.ring(x,-5,9,f.white,.82);
      const fan = v => polar(x,9,21,(2*v-1)*spread-PI/2);
      f.line(points(24,fan),1,f.accent);
      f.line(points(24,v => polar(x,9,17,(2*v-1)*spread-PI/2)),.5,f.color);
      for (let i=0;i<=10;i++) f.line([[x,9],fan(i/10)],.47,f.white);
      for (let i=1;i<8;i++) {
        const beam = i*12, shine = clamp((x-beam+4)/9);
        f.line([[beam,-16],[beam-8,13]],1.2,f.accent,shine*.62);
      }
      crest(f,x,0,6);
    }
  },
  { // 50 · The Bamboo Pavilion
    name: 'Universe in Tea', pattern: 'Orbit',
    lore: 'A curl of tea steam grows to fill the entire pavilion.',
    strike(c, t, f) {
      const x = 100*f.u, y = 5*sin(f.u*4*PI);
      f.ring(x,y,7*f.power,f.white,.55,.9,.6);
      crest(f,x,y,4.2);
    },
    special(c, t, f) {
      const x = f.u*100, r = 1+11*f.u;
      for (let i=0;i<3;i++) {
        const coil = v => polar(x,0,r*v,turn*v*1.7+i*turn/3-8*t);
        f.line(points(42,coil),.66,f.white);
        f.star(...coil(1),2.2,f.accent);
      }
      for (const s of sides) {
        f.line(points(48,v => [x*v, v*(s*8+5*sin(v*21+8*t))]),.74,f.color);
      }
      crest(f,x,0,r*.62);
    }
  },
  { // 51 · The Temple by the Sea
    name: 'Couplet of Tides', pattern: 'Echo',
    lore: 'Two tides answer the conch like the two lines of a couplet.',
    strike(c, t, f) {
      for (const s of sides) {
        const y = s*5*arch(f.u);
        f.bolt(0,0,100*f.u,y,-s*6,f.color,.6);
        f.glyph(f.u*100,y,4,s*f.u*turn);
      }
    },
    special(c, t, f) {
      // The two lines of a kural have four and three metrical feet.
      for (const s of sides) {
        const feet = s<0 ? 4 : 3;
        const wave = u => [u*100,s*(5*arch(u)+8*Math.abs(sin(PI*u*feet)))];
        f.line(points(feet*14,v => wave(v*f.u)),.96,s<0?f.accent:f.color);
        for (let i=0;i<feet;i++) {
          const u = (i+.5)/feet;
          if (u<=f.u) f.star(...wave(u),2.1,f.white);
        }
        crest(f,...wave(f.u),5,s*turn*f.u);
      }
    }
  },
  { // 52 · Manila at Sunrise
    name: 'Unbound Dawn', pattern: 'Lightning',
    lore: 'The first rays of sunrise split the iron bars of censorship.',
    strike(c, t, f) {
      const x = 100*f.u;
      f.line([[x-12,3],[x+3,3],[x+3,-3],[x-12,-3]],.87,f.accent);
      crest(f,x,0,4);
    },
    special(c, t, f) {
      const x = 100*f.u;
      for (let i=1;i<10;i++) {
        const p = i*10, gap = clamp((x-p+6)/17)*13;
        for (const s of sides) {
          f.line([[p,14*s],[p+s*gap*.31,s*gap]],1.37,f.color);
          f.star(p+s*gap*.31,s*gap,1.5,f.white,gap/13);
        }
      }
      for (let i=-4;i<=4;i++) f.line([[x,0],polar(x,0,13,i*PI/8)],.76,f.accent);
      crest(f,x,0,7);
    }
  },
  { // 53 · The Butterfly Valley
    name: 'Dream Within Dreams', pattern: 'Feint',
    lore: 'A butterfly dreams a second pair of wings into existence.',
    strike(c, t, f) {
      const x = 100*f.u, y = -7*sin(turn*f.u);
      for (const s of sides) {
        const span=7+4*Math.abs(cos(19*t));
        petal(f,x,y,span,s*1.07,f.accent,.62);
        petal(f,x,y,span*.76,s*2.42,f.color,.56);
        f.bolt(x,y,x-13,y+s*3,-s*9,f.white,.34,.86);
      }
      crest(f,x,y,4.4);
    },
    special(c, t, f) {
      const x = f.u*100;
      for (const s of sides) {
        const y = s*7*sin(f.u*turn*1.5);
        const flap = .28+.72*Math.abs(cos(t*15+s*.55));
        for (const wing of sides) {
          for (const half of sides) {
            const size = half<0?11:7;
            f.line(points(20,v => [x+wing*flap*size*sin(PI*v)*(1+.6*cos(PI*v)),
              y+half*size*sin(PI*v)*(.54-.47*cos(PI*v))]),.65,s<0?f.white:f.color);
          }
        }
        f.glyph(x,y,4,s*.31);
        f.bolt(0,0,x,y,s*14,f.accent,.5);
      }
    }
  },
  { // 54 · The Glass Garden
    name: 'Crescograph Surge', pattern: 'Pulse',
    lore: 'The crescograph magnifies a plant’s tiny pulse into a shockwave.',
    strike(c, t, f) {
      const x = f.u*100;
      f.line([[x-16,0],[x-12,-4],[x-10,7],[x-7,-8],[x-4,0],[x,0]],.65,f.white);
      crest(f,x,0,4.8);
    },
    special(c, t, f) {
      const x = f.u*100;
      f.line(points(92,v => {
        const u = v*f.u;
        return [u*100,(1+12*u)*sin(u*turn*8)*cos(u*turn*4)];
      }),.75,f.white);
      for (let i=1;i<=8;i++) {
        const h = clamp(f.u*9-i)*i*1.55, p = i*11;
        if (!h) continue;
        f.line([[p,11],[p,8-h]],.55,f.accent);
        for (const s of sides) petal(f,p,8-h,h*.66,-PI/2+s,f.color);
      }
      f.ring(x,0,13*f.u,f.accent,.6);
      crest(f,x,0,6.6);
    }
  },
  { // 55 · The Caravan Gate
    name: 'Solitary Caravan', pattern: 'March',
    lore: 'A single lantern traces a route through the desert gates.',
    strike(c, t, f) {
      const x = f.u*100, y = 4*sin(turn*2*f.u);
      f.line([[x,y-8],[x,y]],.55,f.white);
      crest(f,x,y,5,.6*cos(13*t));
    },
    special(c, t, f) {
      const road = u => [u*100,7*sin(3*PI*u)];
      f.line(points(55,u => road(f.u*u)),.7,f.accent);
      for (let i=0;i<5;i++) {
        const [x,y] = road(.1+i*.2);
        const open = clamp(f.u*5.2-i);
        if (!open) continue;
        const h = 13*open;
        f.line([[x-6,14],[x-6,9-h],[x,3-h],[x+6,9-h],[x+6,14]],.8,f.color);
        f.star(x,3-h,2.2,f.white);
        f.ring(x,y,4,f.accent,.55);
      }
      crest(f,...road(f.u),6.3,sin(16*t)*.38);
    }
  },
  { // 56 · The Blood Moon
    name: 'One Heart Eclipse', pattern: 'Pulse',
    lore: 'Many pulses fall into step beneath a single crimson moon.',
    strike(c, t, f) {
      const x = 100*f.u;
      f.ring(x,0,6+3*sin(t*16),f.accent,.65);
      crest(f,x,0,5+sin(t*16));
    },
    special(c, t, f) {
      const x = 100*f.u, beat = .82+.18*cos(t*24);
      f.ring(x,0,13*beat,f.color,1.15);
      f.ring(x+12*(1-f.u),0,12*beat,f.white,.58);
      for (const s of sides) {
        f.line(points(45,v => [x*v,11*s*(1-f.u)*sin(turn*3*v)]),.62,f.accent);
        f.line([[x,10*beat],[x+s*10*beat,-1],[x+s*8*beat,-7],[x+s*4,-8],[x,-4]],.82,f.accent);
      }
      crest(f,x,0,5.2*beat);
    }
  },
  { // 57 · The Island Citadel
    name: 'Citadel Unchained', pattern: 'Volley',
    lore: 'The citadel gates open and every link breaks in succession.',
    strike(c, t, f) {
      const x = 100*f.u;
      for (let i=0;i<5;i++) f.ring(x-i*4,0,3,f.accent,.66,1,i%2?.34:.83);
      crest(f,x,0,5);
    },
    special(c, t, f) {
      const x = f.u*100;
      for (let i=0;i<14;i++) {
        const p = 5+i*7, split = clamp((x-p)/29);
        const y = (i%2?1:-1)*split*13;
        f.ring(p,y,4.8,f.color,.86,1-split*.53,i%2?.46:.75);
        if (split>0) f.star(p,-y*.6,3*(1-split),f.white);
      }
      for (const s of sides) {
        f.line([[x-9,s*13],[x-9,s*9],[x-3,s*9],[x-3,s*13],[x+4,s*13],[x+4,s*5]],1.2,f.accent);
      }
      crest(f,x,0,8);
    }
  },
  { // 58 · The Violet Courtyard
    name: 'Philosopher’s Crucible', pattern: 'Cascade',
    lore: 'A simmering pot turns small observations into alchemical sparks.',
    strike(c, t, f) {
      const x = f.u*100, y = 7*arch(f.u);
      for (let i=1;i<=3;i++) f.ring(x-3*i,y-3*i,1+i*.38,f.accent,.5);
      crest(f,x,y,5,sin(t*16)*.34);
    },
    special(c, t, f) {
      const x = f.u*100;
      for (let i=0;i<15;i += f.full ? 1 : 2) {
        const u = (i/15+1.7*t)%1;
        const p = x-(10+46*f.u)*u;
        const y = 6-20*u, r = 1+3*sin(u*PI);
        f.ring(p,y,r,f.color,.52,1-u*.7);
        if (f.full) f.star(p-r*.4,y-r*.4,r*.59,f.white);
      }
      f.bolt(x-11,3,x+11,3,18,f.accent,1.1);
      f.ring(x,3,11,f.white,.48,.95,.23);
      f.line([[x,3],[x+8*sin(t*14),-12]],.88,f.accent);
      crest(f,x,0,6);
    }
  },
  { // 59 · Under Southern Stars
    name: 'Federation of Stars', pattern: 'Orbit',
    lore: 'Six southern stars join into a single blazing constellation.',
    strike(c, t, f) {
      const x = 100*f.u, y = -11*arch(f.u);
      for (let i=-1;i<=1;i++) f.line([[x-13,y-4+i*3],[x,y]],.55,f.white);
      crest(f,x,y,5,turn*f.u);
    },
    special(c, t, f) {
      const join = clamp((f.u-.47)/.53);
      const stars = points(5,v => {
        const x = 10+v*78, y = 11*sin(v*PI*5+.94);
        return [x+(100-x)*join,y*(1-join)];
      });
      const count = min(6,1+Math.floor(f.u*13));
      for (let i=0;i<count;i++) {
        for (let j=f.full?0:max(0,i-1);j<i;j++) f.line([stars[i],stars[j]],.4,f.accent,.62);
        f.star(...stars[i],3+join*3,f.white,1,t*turn);
      }
      crest(f,100*f.u,-9*arch(f.u),5.7,t*turn);
    }
  },
  { // 60 · The Rainbow Fjord
    name: 'Unbounded Camellia', pattern: 'Waltz',
    lore: 'The petition unfurls and white camellias burst beyond their sphere.',
    strike(c, t, f) {
      const x = f.u*100;
      f.line([[0,-3],[x,-3],[x,3],[0,3]],.61,f.color);
      crest(f,x,0,5);
    },
    special(c, t, f) {
      const x = 100*f.u;
      for (const s of sides) f.bolt(0,s*5,x,s*5,s*4,f.accent,.7);
      for (let i=1;i<7;i++) {
        const p = 14*i, bloom = clamp((x-p+8)/19);
        if (!bloom) continue;
        f.ring(p,0,6,f.color,.65,1-bloom*.72);
        for (let k=0;k<5;k++) petal(f,p,0,8*bloom,k*turn/5+bloom,f.white);
        f.star(p,0,2*bloom,f.accent);
      }
      f.ring(x,0,9+7*f.hit,f.accent,.76);
      crest(f,x,0,7);
    }
  },
  { // 61 · The Baobab River
    name: 'Homeward Swell', pattern: 'Tide',
    lore: 'An Atlantic swell lifts the anchor and fills the homeward sail.',
    strike(c, t, f) {
      const x = 100*f.u, y = 9*arch(f.u);
      f.line([[x-8,-9],[x,y]],.74,f.accent);
      crest(f,x,y,5,f.side*sin(PI*f.u));
    },
    special(c, t, f) {
      const x = 100*f.u, y = 3*sin(turn*f.u*2);
      for (let j=0;j<3;j++) {
        f.line(points(50,v => [x*v,6+j*3+2.7*sin(28*v-12*t+j)]),.64,j===1?f.white:f.color);
      }
      f.line([[x-11,y+3],[x-6,y+8],[x+5,y+8],[x+11,y+3],[x-11,y+3]],.87,f.accent);
      f.line([[x,y+3],[x,y-13],[x+10,y],[x,y]],.69,f.white);
      f.line(points(16,v => [x+2*sin(PI*v),y-13+13*v]),.6,f.color);
      f.line([[x,y-12],[x-10,y],[x,y]],.61,f.color);
      crest(f,x,y,5);
    }
  },
  { // 62 · The Golden Eclipse
    name: 'Relative Lightning', pattern: 'Lightning',
    lore: 'Twin lightning strikes disagree on the time aboard a moving train.',
    strike(c, t, f) {
      const x = 100*f.u;
      f.line([[0,0],[x*.52,-4],[x*.47,4],[x,0]],.88,f.white);
      crest(f,x,0,5);
    },
    special(c, t, f) {
      for (const s of sides) {
        const u = s<0?f.u*f.u:1-(1-f.u)**2;
        const x = 100*u, y = s*8*(1-u);
        f.line([[0,s*8],[x,y]],.78,f.color);
        f.ring(x,y,6,f.white,.61);
        f.line([[x,y-4],[x,y],polar(x,y,5,u*turn*2)],.56,f.accent);
        f.line([[x-7,s*16],[x-2,s*11],[x-5,s*9],[x,y]],.9,f.accent);
      }
      for (let i=0;i<10;i++) {
        const x = (100*f.u+i*10)%100;
        f.line([[x,10],[x-2,14]],.6,f.color);
      }
      crest(f,f.u*100,0,5.1);
    }
  },
  { // 63 · The Launch at Dawn
    name: 'Tranquility Descent', pattern: 'Gravity',
    lore: 'A lunar orbit unwinds into a powered descent over the Sea of Tranquility.',
    strike(c, t, f) {
      const x = 100*f.u, y = -12*arch(f.u);
      orbit(f,x,y,8,t*13,.39,f.white);
      crest(f,x,y,4.6);
    },
    special(c, t, f) {
      const x = 100*f.u, y = -12*arch(f.u);
      f.bolt(0,0,x,y,-24*f.u*f.u,f.white,.52);
      for (const s of sides) {
        f.line([[x+s*3,y],[x+s*8,y+7],[x+s*11,y+7]],.76,f.accent);
        f.line([[x+s*2,y+4],[x,y+8+4*sin(39*t)]],.97,f.white);
      }
      // The terminator advances under the lander as the engine throttles down.
      f.bolt(0,14,100,13,-16,f.color,.65,.88);
      for (let i=0;i<7;i++) {
        const cx=6+i*13, cy=14-cx*.32*(1-cx/100);
        f.ring(cx,cy+3+i%2,2+i%3,f.accent,.4,.82,.36);
      }
      if (f.full) for (let i=0;i<10;i++) {
        const a=(t*7+i*.1)%1;
        f.star(x+(i%2?1:-1)*a*6,y+6+a*9,1.64*(1-a),f.white);
      }
      f.ring(100,13,14,f.color,.74,1,.25);
      for (let i=0;i<3;i += f.full ? 1 : 2) {
        f.ring(100,9+i*2,4+12*f.hit+i,f.accent,.44,f.u,.22);
      }
      crest(f,x,y,5.4);
    }
  },
  { // 64 · The Cape of Hope
    name: 'Protea of Unity', pattern: 'Waltz',
    lore: 'Seven colors converge as a single king protea opens over the Cape.',
    strike(c, t, f) {
      const x = 100*f.u;
      for (let i=0;i<5;i++) petal(f,x,0,8,i*turn/5+t*4,f.accent);
      crest(f,x,0,5.6,-t*4);
    },
    special(c, t, f) {
      const colors = ['#ff797d','#ffab6c','#ffe481','#8effae','#73e4ff','#93aaff','#e391ff'];
      const x = 100*f.u, open = clamp((f.u-.3)/.7);
      // Seven strands weave through the pass and unfurl as two whorls
      // of pointed bracts. The inner whorl turns against the outer one.
      colors.forEach((color,i) => {
        const arc = v => [100*v,12*sin(1.35*turn*v+i*turn/7+t*2)*arch(v)];
        f.line(points(36,v => arc(v*f.u)),.83,color);
        f.star(...arc(f.u),2.6,f.white,1,t*turn);
        if (f.full) f.star(...arc(.61*f.u),1.45,f.white,.89,-t*turn);
        for (const s of sides) {
          if (!open || (!f.full && s < 0)) continue;
          const a = i*turn/7+s*.22+s*(1-open);
          const r=open*(s>0?16:11)+f.hit*3;
          petal(f,x,0,r,a,color,.81);
          if (f.full) f.line([[x,0],polar(x,0,r*.85,a)],.29,f.white,.9);
        }
      });
      f.ring(x,0,open*9,f.white,.56);
      crest(f,x,0,5+3*open,-turn*f.u);
    }
  }
];
