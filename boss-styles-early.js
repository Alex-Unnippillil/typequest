// Local coordinates run from the caster (0) to the target (100).
// Each pair shares a motif, with the special extending it across the arena.
const { sin, cos, PI, abs, min, max } = Math;
const both = [-1, 1];
const clamp = v => min(1, max(0, v));
const arch = f => sin(PI * f.u);
const front = f => 100 * f.u;
const fold = f => 1 - f.hit;
const sample = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
function polygon(f, x, y, r, sides, phase = 0, color = f.accent, alpha = 1) {
  f.line(sample(sides, a => [x + r * cos(phase + 2 * PI * a), y + r * sin(phase + 2 * PI * a)]), .42, color, alpha);
}
function ray(f, x, y, X, Y, bend = 0, color = f.color, alpha = 1) {
  if (f.full) f.bolt(x, y, X, Y, bend, color, 1.4, .55 * alpha);
  f.bolt(x, y, X, Y, bend, f.full ? f.white : color, f.full ? .29 : .56, alpha);
}
function wheel(f, x, y, r, angle, count = 8) {
  f.ring(x, y, r, f.color, .8);
  f.ring(x, y, .84 * r, f.white, .25);
  for (let i = 0; i < count; i++) {
    const a = angle + 2 * PI * i / count;
    f.line([[x, y], [x + r * cos(a), y + r * sin(a)]], .33, f.accent);
  }
}
function wave(f, x, y, height, phase, length = 32, color = f.color) {
  f.line(sample(34, v => [x - length * v, y + sin(phase + 12 * v) * height * sin(PI * v)]), .55, color);
}
function link(f, x, y, r, t) {
  f.ring(x, y, r, f.white, .4, 1, .5 + .25 * sin(t));
  f.ring(x, y, r * .8, f.color, .5, .9, .5 + .25 * sin(t));
}
function feather(f, x, y, d, side, color) {
  f.bolt(x, y, x - d, y + side * d * .45, side * d * .65, color, .55);
  f.bolt(x, y, x - d, y + side * d * .45, -side * d * .23, color, .32);
}

export const earlyStyles = [
  {
    name: 'Praetorian Procession', pattern: 'March',
    lore: 'Marble pillars rise in formation beneath the imperial laurel.',
    strike(c, t, f) {
      const x = front(f);
      for (const s of both) for (let i = 0; i < 3; i++) feather(f, x-4*i, 0, 5+i, s, f.accent);
      f.glyph(x, 0, 5, .09*f.side);
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = 1; i <= 10; i++) {
        const h = clamp((x-i*10+12)/12)*fold(f);
        if (!h) continue;
        const a = i*10, y = 13-23*h;
        for (const s of both) f.line([[a+4*s, 13], [a+2*s, 11], [a+2*s, y+2], [a+4*s, y]], .62, f.color, h);
        ray(f, a-4, y, a+4, y, 0, f.accent, h);
        if (f.full && i%2) f.star(a, y, 2*h, f.white);
      }
      ray(f, 3, 11, x, 11);
      f.glyph(x, -4*arch(f), 8, 0);
    }
  },
  {
    name: 'Ten Thousand Steps', pattern: 'Staircase',
    lore: 'A single step unfolds a whole mountain range.',
    strike(c, t, f) {
      const x = front(f), y = -8*arch(f);
      f.line([[x-16, y+6], [x-10, y+6], [x-10, y+3], [x-5, y+3], [x-5, y], [x, y]], .65, f.color);
      f.glyph(x, y, 5);
    },
    special(c, t, f) {
      const x = front(f);
      for (let j = 0; j<(f.full ? 2 : 1); j++) {
        const peaks = [[0, 12]];
        for (let i = 1; i<=10; i++) {
          const a = i*10-4*j, h = clamp((x-a+10)/10)*fold(f);
          if (h>0) peaks.push([a-5, 11-5*h], [a, 11-(18+7*sin(9*i+j))*h], [a+3, 11-8*h]);
        }
        f.line([...peaks, [x, 12]], .66, j?f.white:f.color, j ? .8 : 1);
      }
      f.ring(x, -6*arch(f), 10, f.accent, .55, 1, .24);
      f.glyph(x, -6*arch(f), 7, -.15*arch(f));
    }
  },
  {
    name: 'Spindle of Resolve', pattern: 'Orbit',
    lore: 'Spun threads take root and a seed opens into a canopy.',
    strike(c, t, f) {
      const x = front(f), y = 6*arch(f)*f.side;
      wave(f, x, y, 2, t*19);
      f.glyph(x, y, 5, t*7);
    },
    special(c, t, f) {
      const x = front(f), y = 4*arch(f);
      wheel(f, 6, 0, 10*f.power, t*10, 12);
      for (const s of both) {
        ray(f, 6, 9*s, x, y, -s*12);
        for (let i = 1; i<6; i++) feather(f, x-12*i+6, y, 8, s, f.accent);
        for (let i = 1; i<5; i++) ray(f, 100, 1, 100+s*i*3*f.hit, -13*f.hit, 4*i*f.hit);
      }
      f.glyph(x, y, 6, t*9);
    }
  },
  {
    name: 'Breakwater Revolt', pattern: 'Tide',
    lore: 'A harbour squall snaps each link of the chain.',
    strike(c, t, f) {
      const x = front(f), y = -5*arch(f);
      for (let i = 1; i<=4; i++) link(f, x-4*i, y+i, i*.3+2, i+t*13);
      f.glyph(x, y, 5);
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = 0; i<16; i++) {
        const a = i*6+6, p = clamp((x-a)/25+f.hit);
        link(f, a, 4*sin(i*.55)+(i%2?12:-12)*p, 3.6, i*3+t*16);
        if (f.full && p>0 && p<1) f.star(a, 0, 3*(1-p), f.accent);
      }
      wave(f, x, 0, 10, t*12, 55);
      wave(f, x, 0, -7, t*12, 47, f.accent);
      f.glyph(x, 0, 8, 3*t);
    }
  },
  {
    name: 'Galvanic Reawakening', pattern: 'Lightning',
    lore: 'Twin castle spires draw lightning into a single galvanic arc.',
    strike(c, t, f) {
      const x = front(f);
      f.line(sample(18, v => [x*v, 4*sin(PI*v)*sin(52*v+44*t)]), .7, f.accent);
      f.glyph(x, 0, 5, .28*sin(41*t));
    },
    special(c, t, f) {
      const x = front(f);
      for (const s of both) {
        const a = 50+28*s;
        f.line([[a-3, 12], [a-3, -5], [a, -14], [a+3, -5], [a+3, 12]], .66, f.color);
        f.star(a, -14, 3+sin(t*19), f.white);
        const arc = sample(22, v => [a+(x-a)*v, -14*(1-v)+(4*sin(53*v+t*30)+s*7)*sin(v*PI)]);
        f.line(arc, 1.7, f.color, .58);
        f.line(arc, .4, f.white);
        f.ring(x, 0, 6+3*sin(t*22+s), f.accent, .47);
      }
      f.glyph(x, 0, 7, .1*sin(40*t));
    }
  },
  {
    name: 'Spectrum of Gravity', pattern: 'Gravity',
    lore: 'A prism splits starlight into seven orbits that meet again.',
    strike(c, t, f) {
      const x = front(f), y = 9*arch(f)*f.side;
      f.ring(x, y, 8, f.accent, .4, 1, .35);
      f.star(x+8*cos(20*t), y+2.8*sin(20*t), 2, f.white);
      f.glyph(x, y, 5, t*2);
    },
    special(c, t, f) {
      const x = front(f);
      polygon(f, 12, 0, 9*f.power, 3, -PI/2);
      ray(f, 0, 0, 12, 0);
      const spectrum = ['#ff9088', '#ffbf77', '#ffe577', '#95ffd7', '#6de6ff', '#a5aeff', '#eaaafa'];
      spectrum.forEach((color, i) => {
        const y = (i-3)*4.5*arch(f);
        f.bolt(12, 0, x, y, (i-3)*6*fold(f), color, .76);
        f.star(x, y, 1.5, color);
      });
      f.glyph(x, 0, 6, -t*4);
    }
  },
  {
    name: 'Declaration in Willow', pattern: 'Cascade',
    lore: 'A quill’s stroke becomes a willow that breaks its bindings.',
    strike(c, t, f) {
      const x = front(f), y = 5*sin(f.u*4*PI);
      f.line(sample(32, v => [x*v, 5*sin(f.u*v*4*PI)]), .52, f.accent);
      f.glyph(x, y, 5, .48*f.side);
    },
    special(c, t, f) {
      const x = front(f);
      ray(f, 0, 5, x, 0, -24*fold(f));
      for (let i = 1; i<=12; i++) {
        const v = i/13, a = x*v, y = 5*(1-v)-48*v*(1-v)*fold(f), b = y+(11+6*sin(i))*f.power;
        f.bolt(a, y, a+3, b, 5*sin(8*t+i), f.color, .38);
        feather(f, a+4, b, 4, 1, f.accent);
      }
      f.glyph(x, 0, 7, -.38*sin(t*10));
    }
  },
  {
    name: 'Encirclement Gambit', pattern: 'Feint',
    lore: 'Two silent flanks close on a false retreat.',
    strike(c, t, f) {
      const x = front(f), y = f.side*10*arch(f);
      f.line([[x-12, y-4], [x-5, y], [x-12, y+4]], .8, f.accent);
      f.glyph(x, y, 5, -y*.05);
    },
    special(c, t, f) {
      const x = front(f), spread = arch(f)*12;
      for (const s of both) {
        f.line([[0, 0], [x*.3, s*spread], [x, s*spread], [x, 0]], .55, f.color);
        for (let i = 0; i<4; i++) {
          const a = x-7*i, y = s*spread;
          f.line([[a-4, y-2], [a, y], [a-4, y+2]], .64, f.white);
        }
        f.glyph(x, s*spread, 5, s*.3, .95);
      }
      polygon(f, 100, 0, 12-7*f.u+10*f.hit, 4, PI/4, f.accent, f.power);
      f.glyph(x-16*arch(f), 0, 6, 0, 1-.7*arch(f));
    }
  },
  {
    name: 'Dawn Without Fear', pattern: 'Volley',
    lore: 'Lanterns rise as a flock of birds carries dawn across the sky.',
    strike(c, t, f) {
      const x = front(f), y = -6*arch(f);
      for (const s of both) f.bolt(x, y, x+s*9, y+5*sin(22*t), -5, f.accent, .66);
      f.glyph(x, y, 4);
    },
    special(c, t, f) {
      const x = front(f);
      f.ring(x, 0, 12*f.power, f.accent, .7);
      for (let i = 0; i<(f.full ? 8 : 4); i++) {
        const a = x-9*i, y = 11-23*((t+i*.37)%1);
        f.glyph(a, y, 3, .15*sin(i+t*9), .78);
        for (const s of both) f.bolt(a, y, a+s*4, y+3*cos(19*t+i), -3, f.white, .4);
      }
      for (const s of both) for (let j = 0; j<3; j++) feather(f, x, 0, 12+j*6, s, f.accent);
      f.glyph(x, 0, 6);
    }
  },
  {
    name: 'Chimes of Reflection', pattern: 'Echo',
    lore: 'The answers of paired bells pass through a bamboo grove.',
    strike(c, t, f) {
      const x = front(f);
      for (let i = 0; i<3; i++) f.ring(x-i*5, 0, 2+i, f.accent, .42, 1, 2);
      f.glyph(x, 0, 5, .48*sin(t*15));
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = 1; i<=8; i++) {
        const a = 12*i, sway = 4*sin(12*t+i), p = clamp((x-a+12)/16);
        f.line([[a, 12], [a+sway*.5, 0], [a+sway, -14]], .78, f.color, p);
        for (const y of [-7, 0, 7]) f.line([[a-2+sway*(12-y)/26, y], [a+2+sway*(12-y)/26, y]], .58, f.white, p);
        if (p) f.ring(a, 0, 2+p*13, f.accent, .46, 1-p, .78);
      }
      for (const s of both) f.glyph(x, s*7*arch(f), 6, .5*sin(14*t)*s);
    }
  },
  {
    name: 'Unveiling Midnight', pattern: 'March',
    lore: 'A midnight express parts a veil along two rails of light.',
    strike(c, t, f) {
      const x = front(f);
      for (const s of both) ray(f, x-22, 4*s, x, 0);
      f.glyph(x, 0, 5);
    },
    special(c, t, f) {
      const x = front(f);
      for (const s of both) {
        ray(f, 0, s*4, x, s*4);
        for (let i = 0; i<15; i+=f.full ? 1 : 2) {
          const a = i*7+1, y = clamp((x-a+7)/21)*11;
          f.line([[a, 15*s], [a, (y+1)*s], [a+4, (y+1)*s]], .45, f.accent, .88);
          if (a<x) f.line([[a, 6*s], [a, 0]], .43, f.white);
        }
        ray(f, x, 0, x+18, 9*s);
      }
      f.glyph(x, 0, 8);
    }
  },
  {
    name: 'Lotus of Concord', pattern: 'Orbit',
    lore: 'Opposing echoes resolve into the petals of one lotus.',
    strike(c, t, f) {
      const x = front(f);
      for (const s of both) f.glyph(x, s*7*arch(f), 4, s*PI*f.u);
    },
    special(c, t, f) {
      const x = front(f);
      for (const s of both) {
        ray(f, 0, 0, x, 0, s*24);
        for (let i = 1; i<=4; i++) {
          const a = t*3+s*i*PI/4, r = 10*f.power;
          f.bolt(x, 0, x+r*cos(a), r*sin(a), s*8, f.accent, .52);
          f.bolt(x, 0, x+r*cos(a), r*sin(a), -s*8, f.white, .35);
        }
        f.ring(x, 0, 12+8*f.hit, f.color, .48, 1, .25+s*.13);
      }
      f.glyph(x, 0, 6);
    }
  },
  {
    name: 'Winter at Home', pattern: 'Gravity',
    lore: 'A winter frost opens into branching paths around a single hearth.',
    strike(c, t, f) {
      const x = front(f);
      f.line([[x-22, 0], [x-14, -3], [x-11, 2], [x-4, -2], [x, 0]], .5, f.white);
      f.glyph(x, 0, 5, t*5);
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = 0; i<7; i+=f.full ? 1 : 2) {
        const a = 14*i+6, r = clamp((x-a+9)/12)*11;
        if (!r) continue;
        for (let j = 0; j<6; j++) {
          const b = j*PI/3+t, dx = r*cos(b), dy = r*sin(b);
          f.line([[a, 0], [a+dx, dy]], .52, f.color);
          if (f.full) f.line([[a+dx*.7, dy*.7], [a+dx*.78-dy*.28, dy*.78+dx*.28]], .32, f.white);
        }
      }
      ray(f, 0, 0, x, 0, 0, f.accent);
      f.glyph(x, 0, 7, -t*4);
    }
  },
  {
    name: 'The Living Word', pattern: 'Pulse',
    lore: 'Water flows through rising patterns of six tactile dots.',
    strike(c, t, f) {
      const x = front(f), y = -8*abs(sin(PI*f.u*2));
      f.ring(x, 6, 8, f.accent, .4, 1, .18);
      f.glyph(x, y, 5);
    },
    special(c, t, f) {
      const x = front(f);
      // Braille cells spelling WATER.
      [58, 1, 30, 17, 23].forEach((mask, i) => {
        for (let j = 0; j<6; j++) {
          const a = 14+i*17+(j>=3?5:0), b = (j%3-1)*6, p = clamp((x-a+15)/15);
          f.ring(a, b+9*(1-p), 1.5, mask&(1<<j)?f.white:f.color, mask&(1<<j)?1.7:.3, p);
        }
      });
      for (let i = 0; i<3; i++) wave(f, x, 0, 10-i*3, 12*t+i, 35+i*7);
      f.glyph(x, 0, 7, -.2*arch(f));
    }
  },
  {
    name: 'Infinite Triangle', pattern: 'Staircase',
    lore: 'A bending reed traces the rows of Pascal’s triangle.',
    strike(c, t, f) {
      const x = front(f);
      for (let i = 0; i<3; i++) polygon(f, x-5*i, 0, 3+i, 3, t*4+i*.3);
      f.glyph(x, 0, 4);
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = 0; i<6; i++) for (let j = 0; j<=i; j++) {
        const a = x-7*i, b = (2*j-i)*2.6;
        if (i<5) f.line([[a-7, b-2.6], [a, b], [a-7, b+2.6]], .28, f.color);
        f.star(a, b, 1+.65*sin(11*t+i+j), f.white);
      }
      polygon(f, x, 0, 9+5*f.hit, 3, t*5);
      f.glyph(x, 0, 6);
    }
  },
  {
    name: 'Spiral of Return', pattern: 'Orbit',
    lore: 'Each note of the reed flute circles back to its home.',
    strike(c, t, f) {
      const x = front(f), y = 6*arch(f)*sin(15*t);
      wave(f, x, y, 5, 15*t);
      f.glyph(x, y, 5, t*8);
    },
    special(c, t, f) {
      const x = front(f);
      for (const s of both) {
        const path = sample(60, v => [x+14*v*cos(15*v+t*8)*s, 13*v*sin(15*v+t*8)*s]);
        f.line(path, .62, s>0?f.accent:f.color);
        f.glyph(...path[50], 3, t*6*s);
        wave(f, x, 0, s*8, t*22, 55, s>0?f.color:f.white);
      }
      f.glyph(x, 0, 6, t*6);
    }
  },
  {
    name: 'Judgment at Runnymede', pattern: 'Gravity',
    lore: 'A royal seal falls as the scales of the charter settle.',
    strike(c, t, f) {
      const x = front(f), y = -8*arch(f);
      for (const s of both) f.line([[x-12, y+5*s], [x-5, y+2*s], [x, y]], .7, f.color);
      f.glyph(x, y, 5, f.side*arch(f));
    },
    special(c, t, f) {
      const x = front(f), tilt = 5*sin(14*t)*arch(f);
      ray(f, x, -13, x, 8);
      ray(f, x-16, -5+tilt, x+16, -5-tilt);
      for (const s of both) {
        const a = x+16*s, b = -5-s*tilt;
        f.line([[a-6, b+9], [a, b], [a+6, b+9]], .43, f.accent);
        f.bolt(a-6, b+9, a+6, b+9, 6, f.white, .52);
      }
      f.ring(x, 8, 11+10*f.hit, f.accent, .6, 1, .25);
      f.glyph(x, -10*arch(f), 7);
    }
  },
  {
    name: 'Sea of Tranquility', pattern: 'Orbit',
    lore: 'A small hop grows into a lunar leap through falling meteors.',
    strike(c, t, f) {
      const u = f.u;
      const path = sample(30, v => [100*u*v, -(4+10*v*u)*abs(sin(2*PI*u*v))]);
      f.line(path, .55, f.white);
      f.glyph(...path[30], 5, -u*PI);
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = 0; i<7; i++) {
        const a = 12+14*i, p = clamp((x-a+14)/14);
        if (!p) continue;
        ray(f, a-14, -15, a+8*(p-1), -15+23*p);
        f.star(a+8*(p-1), -15+23*p, 2, f.white);
        f.ring(a, 8, 8*p, f.color, .65, p, .29);
      }
      f.ring(x, 0, 12, f.accent, .48, 1, .81);
      f.star(x+12*cos(11*t), 9.72*sin(11*t), 3, f.white);
      f.glyph(x, -9*arch(f), 7, .4*arch(f));
    }
  },
  {
    name: 'Mother of Exiles', pattern: 'Pulse',
    lore: 'Seven rays from the harbour beacon sweep over the tide.',
    strike(c, t, f) {
      const x = front(f), y = -5*abs(sin(3*PI*f.u));
      wave(f, x, y, 5, 16*t, 29);
      f.glyph(x, y, 5, .22*sin(t*15));
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = 0; i<7; i++) {
        const a = PI*(1+i/6);
        ray(f, x, 0, x+15*cos(a), 15*sin(a));
        f.star(x+15*cos(a), 15*sin(a), 1.6, f.accent);
      }
      for (let i = 0; i<3; i++) wave(f, x, 6+2*i, 4, 11*t+i, 62, f.accent);
      f.glyph(x, 0, 7);
    }
  },
  {
    name: 'Equal Current', pattern: 'Tide',
    lore: 'Two millwheels turn in unison and divide the current equally.',
    strike(c, t, f) {
      const x = front(f);
      for (const s of both) ray(f, x-16, s*2, x, s*2);
      f.glyph(x, 0, 5, PI*f.u);
    },
    special(c, t, f) {
      const x = front(f);
      for (const s of both) {
        const y = 7*s*arch(f);
        ray(f, 0, y, x, y, 0, f.accent);
        wheel(f, x, y, 6, t*s*10);
        wave(f, x, y, 4, s*13*t, 40);
        f.glyph(x, y, 4, -s*t*5);
      }
      for (let j = 0; j<4; j++) f.ring(x-j*9, 0, 2+6*arch(f), f.white, .35, .8, .45);
    }
  },
  {
    name: 'Chariot of Duty', pattern: 'Volley',
    lore: 'A chariot wheel draws a bow and launches a volley of arrows.',
    strike(c, t, f) {
      const x = front(f), y = f.side*4*arch(f);
      ray(f, x-18, y, x, y);
      f.line([[x-16, y-3], [x-12, y], [x-16, y+3]], .55, f.accent);
      f.glyph(x, y, 4);
    },
    special(c, t, f) {
      const x = front(f), a = x-18;
      wheel(f, a, 0, 10, t*10, 12);
      f.line([[a, -13], [a-9*arch(f), 0], [a, 13]], .4, f.white);
      f.line(sample(18, v => [a+8*sin(v*PI), 26*v-13]), .81, f.accent);
      for (let i = -2; i<=2; i++) {
        const y = 5*i*arch(f);
        ray(f, a, y*.5, x, y);
        f.line([[x-4, y-2], [x, y], [x-4, y+2]], .75, f.accent);
      }
      f.glyph(x, 0, 5);
    }
  },
  {
    name: 'Last Prairie Sunset', pattern: 'Echo',
    lore: 'The setting sun sends one long thunder roll across Bear Paw.',
    strike(c, t, f) {
      const x = front(f), y = -7*arch(f);
      f.ring(x, y, 7, f.accent, .4, 1, .9);
      ray(f, x-12, 6, x+12, 6);
      f.glyph(x, y, 5);
    },
    special(c, t, f) {
      const x = front(f), y = -9*arch(f);
      for (let i = 0; i<4; i++) {
        const horizon = 5+i*2;
        f.line(sample(39, v => [x*v, horizon+(2+i*.35)*sin(16*v+t*7+i)*sin(v*PI)]), .55, i%2?f.color:f.accent);
      }
      f.line([[x-17, -15], [x-10, -10], [x-14, -8], [x, y]], .74, f.white);
      for (let j = 0; j<3; j++) f.ring(x, y, 8+3*j+4*f.hit, f.accent, .48, 1-j*.23);
      f.glyph(x, y, 7);
    }
  },
  {
    name: 'Love and Fear', pattern: 'Feint',
    lore: 'A heart and a mask exchange places before revealing the prince’s choice.',
    strike(c, t, f) {
      const x = front(f), y = 6*sin(f.u*3*PI);
      f.glyph(x-6, -y, 4, .2, .42);
      f.glyph(x, y, 5, -y*.08);
    },
    special(c, t, f) {
      const x = front(f), y = 8*sin(3*PI*f.u);
      for (const s of both) {
        f.line(sample(38, v => [x*v, 8*s*sin(3*PI*v*f.u)]), .5, s>0?f.color:f.accent);
        f.bolt(x, -y+5, x+6*s, -y, -2, f.white, .6);
        f.bolt(x+6*s, -y, x, -y-2, -7, f.accent, .75);
      }
      polygon(f, x, y, 7, 4, t*5);
      f.glyph(x, y, 6, .28*arch(f));
    }
  },
  {
    name: 'Inaugural Echo', pattern: 'Echo',
    lore: 'A call and its answer meet under a shower of cherry blossoms.',
    strike(c, t, f) {
      const x = front(f);
      for (let i = 0; i<3; i++) f.bolt(x-14, 0, x, 0, (5+i*4)*f.side, f.accent, .44);
      f.glyph(x, 0, 5, .32*f.side);
    },
    special(c, t, f) {
      const x = front(f);
      for (const s of both) {
        ray(f, 0, 0, x, 0, 24*s);
        for (let i = 1; i<=6; i++) {
          const v = i/7, a = x*v, b = s*48*v*(1-v);
          f.star(a, b, 2, f.accent, .9, i+t*7);
          f.star(a, b, 1.4, f.white, .9, i+t*7+PI/4);
        }
        f.ring(x-9*s*arch(f), 0, 6, f.color, .5, 1, 2);
      }
      f.glyph(x, 0, 7);
    }
  },
  {
    name: 'Assembly of Nations', pattern: 'Orbit',
    lore: 'A circle of delegates traces the meridians of one world.',
    strike(c, t, f) {
      const x = front(f);
      for (let i = 0; i<5; i++) f.star(x+7*cos(t*9+i*1.26), 7*sin(t*9+i*1.26), 1.6, f.accent);
      f.glyph(x, 0, 5, -t);
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = 1; i<=3; i++) {
        f.ring(x, 0, 11, f.color, .42, 1, i*.32);
        const tilt = max(.05, abs(cos(t*5+i)));
        f.ring(x, 0, 11*tilt, f.white, .35, .86, 1/tilt);
      }
      for (let i = 0; i<14; i++) {
        const a = 2*PI*i/14+t*3;
        f.star(x+14*cos(a), 14*sin(a), 1.5, f.accent, 1, a);
      }
      f.glyph(x, 0, 6);
    }
  },
  {
    name: 'Threefold Union', pattern: 'Waltz',
    lore: 'Three stars cut through the mist in the cadence of the Gettysburg Address.',
    strike(c, t, f) {
      const x = front(f);
      for (const s of both) wave(f, x, 0, 4, t*9*s, 24, f.white);
      f.glyph(x, 0, 5, -t*3);
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = -1; i<=1; i++) {
        const a = x-14*(i+1)*arch(f), b = i*10*arch(f);
        wave(f, a, b, 5, 10*t+i, 39);
        f.star(a, b, 8, f.accent, 1, t*4+i);
        f.glyph(a, b, 5, t*2);
      }
      for (const s of both) ray(f, x-30, 11*s, x, 0, 6*s);
    }
  },
  {
    name: 'The Overflowing Cup', pattern: 'Tide',
    lore: 'The cup fills to the brim and spills into a stained-glass rose.',
    strike(c, t, f) {
      const x = front(f);
      for (let i = 0; i<4; i++) f.star(x-5*i, 3*i*sin(i+t*12), 1.7, f.accent);
      f.glyph(x, 0, 5, -.45*arch(f));
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = 0; i<8; i++) {
        const a = i*PI/4+t, dx = 8*cos(a), dy = 8*sin(a);
        polygon(f, x+dx, dy, 5, 4, a, i%2?f.color:f.accent);
        f.star(x+dx, dy, 1.2, f.white);
      }
      for (const s of both) ray(f, x, 0, x-20, 9*s, -19*s);
      f.ring(x, 0, 13, f.white);
      f.glyph(x, 0, 6);
    }
  },
  {
    name: 'Fan of Renewal', pattern: 'Cascade',
    lore: 'A ceremonial fan opens its gates to the rising sun.',
    strike(c, t, f) {
      const x = front(f);
      for (let j = -2; j<=2; j++) f.line([[x, 0], [x-11, 3*j*arch(f)]], .39, f.accent);
      f.glyph(x, 0, 5, f.side*PI*arch(f));
    },
    special(c, t, f) {
      const x = front(f), a = 1.28*f.power*(1-.6*f.hit);
      const rim = sample(12, v => [x-16*cos(a*(2*v-1)), 15*sin(a*(2*v-1))]);
      rim.forEach(([u, v], i) => f.line([[x, 0], [u, v]], i%2 ? .45 : .75, i%2?f.color:f.accent));
      f.line(rim, .82, f.white);
      for (const s of both) f.line([[x+8*s, 11], [x+8*s, -9], [x+13*s, -11], [x, -11]], .67, f.color);
      f.glyph(x, 0, 7, t*2);
    }
  },
  {
    name: 'The Civic Hive', pattern: 'Pulse',
    lore: 'An Athenian owl spreads its wings over a growing honeycomb.',
    strike(c, t, f) {
      const x = front(f);
      for (let i = 1; i<4; i++) polygon(f, x-6*i, (i%2)*5*f.side, 3.5, 6);
      f.glyph(x, 0, 5);
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = 0; i<(f.full ? 6 : 3); i++) for (let j = 0; j<3; j++) {
        const a = x-6*i-4, b = 6.93*(j-1)+(i%2?3.46:0);
        polygon(f, a, b, 4, 6, 0, j===1?f.accent:f.color, 1-i*.12);
      }
      for (const s of both) {
        for (let j = 0; j<4; j++) f.bolt(x, 0, x+(15-2*j)*s, 6*sin(12*t)+j*2, -12, f.white, .53);
      }
      f.glyph(x, 0, 6);
    }
  },
  {
    name: 'Endless Forms', pattern: 'Cascade',
    lore: 'A shell unwinds and every branch gives rise to a new form.',
    strike(c, t, f) {
      const x = front(f);
      f.line(sample(36, v => [x-10*v*cos(13*v+t*7), 10*v*sin(13*v+t*7)]), .55, f.accent);
      f.glyph(x, 0, 5, -t*6);
    },
    special(c, t, f) {
      const x = front(f);
      ray(f, 0, 0, x, 0);
      for (let i = 0; i<(f.full ? 6 : 3); i++) for (const s of both) {
        const a = x-16*i, b = s*(6+2*sin(i+t*5));
        f.line([[a-16, 0], [a-9, b], [a, b*1.65]], .55, f.color);
        f.line([[a-9, b], [a, b*.64]], .45, f.accent);
        f.star(a, b*1.65, 1.7, f.white);
        f.ring(a, b*.64, 1.7, f.accent, .42);
      }
      f.glyph(x, 0, 7, -t*5);
    }
  },
  {
    name: 'Fireside Frequency', pattern: 'Pulse',
    lore: 'A radio broadcast carries courage across the city rooftops.',
    strike(c, t, f) {
      const x = front(f);
      wave(f, x, 0, 7, t*16, 32);
      f.glyph(x, 0, 5, .15*sin(t*16));
    },
    special(c, t, f) {
      const x = front(f);
      for (let i = 0; i<15; i+=f.full ? 1 : 2) {
        const a = i*7, y = 8-17*clamp((x-a)/16)*(.65+.35*sin(i*7));
        f.line([[a, 12], [a, y], [a+6, y], [a+6, 12]], .49, f.color);
        if (y<6) f.line([[a+2, y+3], [a+4, y+3]], .65, f.accent);
      }
      f.line(sample(100, v => [v*x, (3+7*sin(13*v+t*8))*sin(87*v+t*23)*sin(v*PI)]), .47, f.white);
      for (let j = 1; j<=3; j++) f.ring(x, 0, j*4, f.accent, .45);
      f.glyph(x, 0, 6);
    }
  },
  {
    name: 'An Eligible Match', pattern: 'Waltz',
    lore: 'A letter of proposal unfolds into a dance of roses.',
    strike(c, t, f) {
      const x = front(f), y = 4*sin(PI*4*f.u);
      f.line([[x-7, y-4], [x+7, y-4], [x+7, y+4], [x-7, y+4], [x-7, y-4], [x, y], [x+7, y-4]], .55, f.accent);
      f.glyph(x, y, 3, .2);
    },
    special(c, t, f) {
      const x = front(f);
      for (const s of both) {
        const path = sample(44, v => [x*v, 10*sin(3*PI*v)*s]);
        f.line(path, .54, f.color);
        for (let j = 0; j<3; j++) {
          const a = x*(j+.5)/3, b = (j%2?9:-9)*s;
          for (let k = 0; k<5; k++) {
            const w = k*2*PI/5+s*t*4;
            f.ring(a+2*cos(w), b+2*sin(w), 1.75, f.accent, .5);
          }
          f.star(a, b, 2, f.white);
        }
      }
      f.glyph(x, 0, 7, .32*sin(8*t));
    }
  }
];
