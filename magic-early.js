// Each spell is a paired illustration in a 100-unit square. The calling
// renderer owns position, flight time and opacity. Paths are compiled lazily
// so reading the encounter catalogue also works without a browser.
const { sin, cos, PI } = Math;
const tau = 2 * PI;
const ink = '#251d48', white = '#fffdf0';
const paths = new Map();

function glyph(c, commands, fill, edge = white, width = 3) {
  let path = paths.get(commands);
  if (!path) {
    path = new Path2D(commands);
    paths.set(commands, path);
  }
  if (fill) { c.fillStyle = fill; c.fill(path); }
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(path); }
}

function line(c, color, width, ...xy) {
  c.beginPath();
  c.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function oval(c, x, y, rx, ry, fill, edge, width = 3) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, tau);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(); }
}

function at(c, x, y, angle, sx, sy, paint) {
  c.save();
  c.translate(x, y);
  if (angle) c.rotate(angle);
  c.scale(sx, sy);
  paint();
  c.restore();
}

function radial(c, count, angle, paint) {
  c.save();
  c.rotate(angle);
  for (let i = 0; i < count; i++) {
    paint(i);
    c.rotate(tau / count);
  }
  c.restore();
}

function gleam(c, x, y, r, color = white) {
  at(c, x, y, 0, r, r, () =>
    glyph(c, 'M0 -1.2 L.24 -.24 1 0 .24 .24 0 1.2 -.24 .24 -1 0 -.24 -.24Z', color, null));
}

function encounter(title, attack, counter, color, accent, hit, miss) {
  return { title, attack, counter, color, accent, draw(c, t, blocked, phase = 0, hero) {
    const beat = sin(PI * t);
    const size = .9 + .035 * phase + .03 * beat;
    c.save();
    c.lineCap = c.lineJoin = 'round';
    c.scale(size, size);
    // Keep the stage's line work on hero shots. Boss marks and counters
    // always retain the encounter palette, even during Overdrive.
    if (blocked) miss(c, tau * t, beat, color, accent);
    else hit(c, tau * t, beat, hero?.deep ?? color, hero?.color ?? accent);
    c.restore();
  } };
}

export const magicEarly = [
  // 01 · The laurel grows around a spark. The pillars close ranks.
  encounter('The Stoic Emperor', 'Laurel Ascendant', 'Imperial Colonnade', '#ffb443', '#fff6a0',
    (c, a, b, p, q) => {
      for (const side of [-1, 1]) at(c, 0, 0, 0, side, 1, () => {
        glyph(c, 'M-6 37 Q42 23 28 -21', null, q, 4);
        for (let i = 0; i < 5; i++) {
          const angle = i * .44 + .38;
          at(c, 30 * sin(angle), 33 * cos(angle), 1.28 - angle - .28 * b, 1, .75 + .22 * b,
            () => glyph(c, 'M0 0 Q-6 -14 4 -21 Q13 -8 0 0', i % 2 ? p : q, white, 1.8));
        }
      });
      gleam(c, 0, -4, 15 + 6 * b);
    },
    (c, a, b, p, q) => {
      for (let i = -1; i <= 1; i++) at(c, i * (26 - 6 * b), 0, 0, 1, .78 + .22 * b, () => {
        glyph(c, 'M-7 26 L-6 -15 H6 L7 26Z', p);
        line(c, q, 4, -10, -15, 10, -15);
      });
      glyph(c, 'M-38 -21 L0 -40 38 -21Z M-36 25 H36 V32 H-36Z', ink, q);
      gleam(c, 0, -28, 7);
    }),

  // 02 · A single step becomes a staircase through the clouds.
  encounter('Sage of the Way', 'Cloud Stair', 'Folding Peaks', '#62ffde', '#ffe9af',
    (c, a, b, p, q) => {
      for (let i = 0; i < 4; i++) {
        const x = i * 16 - 25, y = -x * (.65 + .38 * b);
        line(c, p, 9, x - 10, y, x + 8, y);
        line(c, white, 3, x - 11, y - 4, x + 8, y - 4);
      }
      gleam(c, -22 * cos(a / 2), 15 * cos(a / 2) - 17, 11, q);
    },
    (c, a, b, p, q) => {
      glyph(c, 'M-27 24 L3 -41 27 24Z', ink, p);
      for (const s of [-1, 1]) at(c, s * (24 - 9 * b), 5, 0, s, 1, () =>
        glyph(c, 'M-22 19 L4 -22 20 19Z', p, white));
      at(c, 6 * sin(a), 24, 0, 1, 1, () =>
        glyph(c, 'M-36 2 H25 C49 2 29 -18 24 -5 M-20 10 H13', null, q, 5));
    }),

  // 03 · Seed and tree from Hind Swaraj, paired with a spinning wheel.
  encounter('Sower of Peace', 'Seed of Resolve', 'Spindle Wind', '#8dff86', '#ffda72',
    (c, a, b, p, q) => {
      oval(c, 0, 26, 10, 14, q, white);
      at(c, 0, 20, 0, 1, .74 + b * .28, () => {
        glyph(c, 'M0 0 Q8 -35 -6 -53', null, white, 5);
        glyph(c, 'M0 -22 Q-31 -13 -38 -42 Q-7 -45 0 -22 M1 -33 Q3 -63 34 -59 Q29 -32 1 -33', p);
      });
      gleam(c, 14, -32 * b, 8);
    },
    (c, a, b, p, q) => {
      oval(c, -5, -2, 32, 32, ink, q, 5);
      at(c, -5, -2, a * .7, 1, 1, () =>
        radial(c, 10, 0, () => line(c, q, 3, 0, 0, 0, -30)));
      oval(c, -5, -2, 7, 7, white);
      line(c, p, 4, 0, -34, 39, 16 - b * 11, 1, 30);
    }),

  // 04 · Emancipation breaks the links. Harbour winds push a sail back.
  encounter('Voice of Freedom', 'Shackle Break', 'Harbour Squall', '#ff964b', '#ffeab5',
    (c, a, b, p, q) => {
      c.rotate(-.62);
      for (const s of [-1, 1]) at(c, s * (14 + 10 * b), 0, 0, s, 1, () => {
        glyph(c, 'M-9 -10 H9 A10 10 0 0 1 9 10 H-9', null, p, 10);
        glyph(c, 'M-9 -12 H9 A10 10 0 0 1 9 8 H-9', null, white, 3);
      });
      gleam(c, 0, 0, 10 + 12 * b, q);
    },
    (c, a, b, p, q) => {
      c.rotate(.21 * sin(a));
      line(c, white, 4, 0, -36, 0, 23);
      at(c, 1, 0, 0, .72 + .33 * b, 1, () =>
        glyph(c, 'M-5 -33 Q-34 -12 -35 15 L-5 9Z M5 -24 L29 11 6 9Z', q));
      glyph(c, 'M-39 21 H38 L23 34 H-26Z', ink, p, 5);
    }),

  // 05 · Lightning forks between the towers of a Gothic castle.
  encounter('Architect of Storms', 'Galvanic Arc', 'Castle Lock', '#66e7ff', '#c8afff',
    (c, a, b, p, q) => {
      c.rotate(.15 * sin(a));
      for (const s of [-1, 1]) line(c, q, 4, s * 3, 0, s * (27 + 8 * b), -15, s * 24, 0, s * 42, -10);
      glyph(c, 'M12 -44 L-25 7 H-5 L-14 43 24 -11 H5Z', white, p, 5);
    },
    (c, a, b, p, q) => {
      for (const s of [-1, 1]) at(c, s * 24, -b * 5, 0, 1, 1, () =>
        glyph(c, 'M-11 29 V-12 L0 -35 11 -12 V29Z', ink, q, 4));
      glyph(c, 'M-19 32 V-10 H19 V32Z', q, white);
      oval(c, 0, 6, 7, 7, ink);
      line(c, ink, 6, 0, 10, 0, 21 + b * 4);
    }),

  // 06 · Planetary motion and refraction.
  encounter('Keeper of Gravity', 'Planet Sling', 'Prism Cascade', '#69d2ff', '#ffd677',
    (c, a, b, p, q) => {
      c.rotate(-.44 + b * .28);
      oval(c, 0, 0, 42, 19, null, p, 4);
      oval(c, 0, 0, 13, 13, q, white);
      oval(c, 42 * cos(a), 19 * sin(a), 7, 7, p, white);
      gleam(c, -42 * cos(a), -19 * sin(a), 7);
    },
    (c, a, b, p, q) => {
      line(c, white, 6, -42, 2, -13, 2);
      glyph(c, 'M-29 23 L-5 -31 19 23Z', ink, p, 4);
      ['#ff7489', q, '#8fffdb', '#a790ff'].forEach((tint, i) =>
        line(c, tint, 5, 6, -4 + i * 3, 41, (i - 1.5) * (9 + 9 * b)));
    }),

  // 07 · A quill traces an argument. Willow branches close over the page.
  encounter('Advocate of Reason', 'Quill of Reason', 'Willow Bind', '#b8ff95', '#ffdf85',
    (c, a, b, p, q) => {
      line(c, q, 4, -32, 29, 9 + 24 * b, 29);
      at(c, 10 * sin(a), 0, sin(a) * .17, 1, 1, () => {
        glyph(c, 'M-15 14 Q-9 -34 34 -37 L23 -14 13 -10 20 -9 Q9 12 -15 14', p);
        line(c, white, 5, -26, 27, 22, -26);
      });
    },
    (c, a, b, p, q) => {
      for (let i = -1; i <= 1; i++) at(c, i * 19, -35 + Math.abs(i) * 8, .24 * sin(a + i), 1, 1, () => {
        glyph(c, 'M0 0 Q-8 18 4 59', null, q, 4);
        glyph(c, 'M-2 8 Q-21 15 -9 36Z M0 24 Q18 26 11 52Z M3 42 Q-12 54 3 68Z', p, null);
      });
    }),

  // 08 · A flanking manoeuvre and a closing portcullis.
  encounter('Master of Strategy', 'Silent Flank', 'Fortress Gambit', '#ff8655', '#ffea8c',
    (c, a, b, p, q) => {
      for (let i = -1; i <= 1; i++) at(c, i === 0 ? 16 : -14 + 12 * b, i * (25 - 6 * b), -i * .36 * b, 1, 1, () =>
        glyph(c, 'M-21 -9 L22 0 -21 9 -10 0Z', i ? p : q, white));
    },
    (c, a, b, p, q) => {
      for (let i = -1; i <= 1; i++) at(c, i * 17, 13 * b - 6, 0, 1, 1, () =>
        glyph(c, 'M-5 -24 H5 V18 L0 32 -5 18Z', p, q));
      glyph(c, 'M-36 -10 V-36 H-22 V-25 H-6 V-36 H6 V-25 H22 V-36 H36 V-10Z', ink, white);
    }),

  // 09 · Tagore's high flight above the lantern river.
  encounter('Poet of Dawn', 'Fearless Flight', 'Lantern Drift', '#ffce52', '#fffacd',
    (c, a, b, p, q) => {
      for (const s of [-1, 1]) at(c, 0, 6, 0, s, .24 + .8 * b, () =>
        glyph(c, 'M0 0 L42 -36 29 -5 7 7Z', p, white));
      glyph(c, 'M-12 28 L2 0 16 -15 25 -8 16 -7 7 17Z', q);
    },
    (c, a, b, p, q) => {
      c.rotate(.22 * sin(a));
      oval(c, 0, -8, 28, 27, '#d84044', q, 5);
      oval(c, 0, -8, 12, 27, p);
      for (const s of [-1, 1]) line(c, q, 6, -14, -8 + s * 27, 14, -8 + s * 27);
      line(c, p, 5, 0, 20, 4 * sin(a), 38);
      gleam(c, 0, -8, b * 7 + 5);
    }),

  // 10 · Unrolling bamboo slips. The pendulum swings inside a temple bell.
  encounter('Teacher of the Classics', 'Bamboo Wisdom', 'Temple Chime', '#e6f987', '#ffb459',
    (c, a, b, p, q) => {
      c.rotate(-.27);
      const span = 8 + 5 * b;
      for (let i = -2; i <= 2; i++) {
        line(c, i % 2 ? p : q, span - 2, i * span, -24, i * span, 24);
      }
      for (const side of [-1, 1]) line(c, white, 4, -2.5 * span, side * 15, 2.5 * span, side * 15);
      gleam(c, -22 * cos(a / 2), 0, 11);
    },
    (c, a, b, p, q) => {
      line(c, p, 3, -38, 7, -46, 10 + 7 * b);
      line(c, p, 3, 38, 7, 46, 10 + 7 * b);
      c.rotate(.31 * sin(a));
      oval(c, 0, -31, 7, 7, ink, q);
      oval(c, -13 * sin(a), 23, 8, 8, p, white);
      glyph(c, 'M-31 18 Q-22 13 -21 -5 Q-21 -30 0 -30 Q21 -30 21 -5 Q22 13 31 18Z', q);
      line(c, ink, 4, -19, 7, 19, 7);
    }),

  // 11 · The veil opens to a shaft of light. A drive wheel rolls on rails.
  encounter('Scholar of the Veil', 'Veil of Light', 'Midnight Express', '#8defff', '#ffc46a',
    (c, a, b, p, q) => {
      for (const s of [-1, 1]) at(c, s * (3 + 16 * b), 0, 0, s, 1, () =>
        glyph(c, 'M0 -35 H19 Q13 6 23 34 L3 29 Q14 2 0 -35Z', ink, p, 4));
      glyph(c, 'M-2 -39 L6 -4 15 0 3 5 -5 39 -7 4 -14 -1 -6 -6Z', q, white);
    },
    (c, a, b, p, q) => {
      line(c, p, 5, -33, 28, 33, 28);
      line(c, p, 3, -25, 36, 25, 36);
      oval(c, 0, -4, 27, 27, ink, p, 5);
      at(c, 0, -4, -a, 1, 1, () =>
        radial(c, 6, 0, () => line(c, q, 4, 0, 0, 0, 24)));
      line(c, white, 6, 39, -3, 18 * cos(a), -4 - 18 * sin(a));
    }),

  // 12 · Opening lotus and two nested waves for the Twin Verses.
  encounter('Keeper of the Verses', 'Lotus of Peace', 'Twin Echoes', '#ffaaee', '#fff29c',
    (c, a, b, p, q) => {
      for (const i of [-2, 2, -1, 1, 0]) at(c, 0, 17, i * (.42 + .3 * b), 1, i ? .86 : 1.1, () =>
        glyph(c, 'M0 0 Q-25 -17 0 -48 Q25 -17 0 0Z', i ? p : q));
      oval(c, 0, 28, 30 + 8 * b, 5, null, q);
    },
    (c, a, b, p, q) => {
      radial(c, 2, a, i => {
        glyph(c, 'M0 -38 A38 38 0 0 1 17 34 Q33 11 8 -3 Q-15 -18 0 -38Z', i ? p : q);
        oval(c, 8, -21, 4 + 2 * b, 4 + 2 * b, ink);
      });
    }),

  // 13 · A warm light shines from a house. Ice cracks across the canal.
  encounter('Chronicler of Families', 'Hearthlight', 'Winter Fracture', '#b1d5ff', '#ffce79',
    (c, a, b, p, q) => {
      glyph(c, 'M-25 -4 V27 H25 V-4 L0 -28Z', ink, p, 5);
      line(c, white, 5, -35, 0, 0, -30, 35, 0);
      at(c, 0, 5, 0, 1 + .18 * b, 1 + .18 * b, () =>
        glyph(c, 'M-11 -9 H11 V10 H-11Z', q));
      line(c, ink, 3, 0, -5, 0, 16);
      oval(c, 23 + 5 * sin(a), -24 - 11 * b, 4, 4, white);
    },
    (c, a, b, p, q) => {
      radial(c, 6, a / 6, i => {
        line(c, p, 5, 0, 0, 0, -38);
        line(c, white, 4, -10, -32, 0, -21, 10, -32);
        if (i % 2) gleam(c, 0, -32 - 8 * b, 7);
      });
      oval(c, 0, 0, 7, 7, white);
    }),

  // 14 · Water and the living word at the well.
  encounter('Voice of the Living Word', 'Living Water', 'Falling Torrent', '#5afff3', '#ecffaf',
    (c, a, b, p, q) => {
      at(c, 0, 8 * b, 0, 1, 1 - .13 * b, () => {
        glyph(c, 'M0 -41 Q-43 8 -11 18 Q0 24 11 18 Q43 8 0 -41Z', p);
        gleam(c, -6, -5, 10);
      });
      oval(c, 0, 29, 23 + 14 * b, 6, null, q, 4);
    },
    (c, a, b, p, q) => {
      for (let i = -1; i <= 1; i++) {
        const x = i * 18, top = -28 + 9 * sin(a + i * 2);
        line(c, p, 10, x, top, x, 18, x * 1.6, 28);
        line(c, white, 3, x - 2, top + 4, x - 2, 13);
      }
      for (const s of [-1, 1]) oval(c, s * (26 + 12 * b), 11 - 18 * b, 4, 6, q);
    }),

  // 15 · Reeds bend in a breeze. Counters settle into a triangular array.
  encounter('The Thinking Reed', 'Bending Reed', 'Number Cascade', '#88ceff', '#ffdab1',
    (c, a, b, p, q) => {
      for (let i = -1; i <= 1; i++) at(c, 4 * i, 31, i * .39 + .14 * sin(a), 1, i ? .81 : 1, () => {
        glyph(c, 'M0 0 Q-5 -23 0 -49', null, p, 4);
        line(c, q, 8, 0, -47, 2, -62);
      });
      gleam(c, -12, -14 * b, 8);
    },
    (c, a, b, p, q) => {
      for (let j = 0; j < 4; j++) for (let i = 0; i <= j; i++) {
        const w = 17 + 4 * b;
        oval(c, (i - j / 2) * w, j * 18 - 32 + 6 * sin(a + j), 6, 6, i && i !== j ? q : p, white, 2);
      }
    }),

  // 16 · Returning paths, followed by the lament of the cut reed.
  encounter('Mystic of Return', 'Homeward Spiral', 'Reed Lament', '#fd8ec9', '#94fff4',
    (c, a, b, p, q) => {
      radial(c, 5, a * .58, i =>
        glyph(c, 'M0 -6 Q-23 -32 7 -42 Q-2 -25 15 -15 Q13 -8 0 -6Z', i % 2 ? p : q, white, 2));
      gleam(c, 0, 0, 10 + b * 5);
    },
    (c, a, b, p, q) => {
      c.rotate(.61);
      glyph(c, 'M-7 -38 H7 V38 H-7Z', q);
      for (let i = -1; i <= 1; i++) oval(c, 0, i * 14, 3, 3, ink);
      for (const side of [-1, 1]) at(c, side * 16, -5, 0, side * (.52 + .5 * b), 1, () =>
        glyph(c, 'M0 -12 Q11 0 0 12 M10 -19 Q29 0 10 19', null, p, 4));
    }),

  // 17 · Scales tip and right themselves under the Magna Carta seal.
  encounter('Bearer of the Seal', 'Charter Balance', 'Royal Seal', '#ffdd68', '#ff868f',
    (c, a, b, p, q) => {
      line(c, p, 6, 0, -25, 0, 30, -15, 30, 15, 30);
      for (const i of [-1, 1]) {
        const y = -15 + i * 10 * sin(a);
        line(c, white, 4, 0, -15, i * 26, y);
        at(c, i * 26, y, 0, 1, 1, () => {
          line(c, p, 3, -13, 25, 0, 0, 13, 25);
          glyph(c, 'M-14 25 H14 Q0 45 -14 25Z', p);
        });
      }
      gleam(c, 0, -25, 11);
    },
    (c, a, b, p, q) => {
      c.rotate(.32 * sin(a));
      glyph(c, 'M-24 34 L-14 0 H14 L24 34 0 28Z', q, p);
      oval(c, 0, -7, 29 + 3 * b, 29 + 3 * b, '#952752', q, 5);
      glyph(c, 'M-17 -15 L-8 -7 0 -22 8 -7 17 -15 13 4 H-13Z', p);
    }),

  // 18 · A lunar boot leaves dust. A meteor crosses the moon.
  encounter('First on the Moon', 'Lunar Leap', 'Meteor Crossing', '#85dcff', '#e0d6ff',
    (c, a, b, p, q) => {
      c.rotate(-.39);
      at(c, 0, -6 * b, 0, 1, 1, () => {
        glyph(c, 'M-16 -20 Q-16 -38 1 -37 Q18 -36 18 -18 L12 5 H-12Z M-12 13 H12 V24 Q0 39 -12 24Z', q);
        for (const i of [-22, -12, -2, 21]) line(c, ink, 4, -8, i, 8, i);
      });
      for (const s of [-1, 1]) oval(c, s * (20 + 13 * b), 14 - b * 19, 5, 5, p);
    },
    (c, a, b, p, q) => {
      glyph(c, 'M-5 -36 A36 36 0 1 0 29 20 Q-20 26 -5 -36Z', q);
      const x = 16 + 21 * cos(a / 2);
      line(c, p, 4, 35, -28, x, -x + 8);
      gleam(c, x, 8 - x, 11);
    }),

  // 19 · The raised light in The New Colossus above a turning harbour wave.
  encounter('Keeper of the Flame', 'Beacon Flame', 'Harbour Tide', '#72ffc9', '#ffbd4a',
    (c, a, b, p, q) => {
      glyph(c, 'M-16 1 H16 L5 39 H-5Z', p);
      at(c, 0, 0, sin(a) * .19, 1, .78 + .27 * b, () => {
        glyph(c, 'M-12 0 Q-25 -6 -9 -26 L-5 -16 Q3 -24 -2 -42 Q33 -18 12 0Z', q);
        gleam(c, 2, -12, 9);
      });
      line(c, white, 6, -20, 2, 20, 2);
    },
    (c, a, b, p, q) => {
      c.rotate(-.42 * b);
      glyph(c, 'M-42 20 Q-23 23 -12 -8 C5 -50 48 -20 33 0 C22 -17 5 9 27 22 Q-6 40 -42 20Z', p);
      glyph(c, 'M-25 17 C-4 16 -6 -17 13 -17', null, white, 5);
      oval(c, -22 * b, -30, 5, 5, q);
    }),

  // 20 · Two strokes align above a mill wheel.
  encounter('Assembly of Equals', 'Equal Measure', 'Millwheel Surge', '#b2ff66', '#ffe975',
    (c, a, b, p, q) => {
      for (const s of [-1, 1]) at(c, s * 10 * (1 - b), s * 11, 0, 1, 1, () =>
        glyph(c, 'M-35 0 L-24 -6 H24 L35 0 24 6 H-24Z', s > 0 ? p : q));
      gleam(c, 17 * cos(a / 2), -30, 10);
      gleam(c, -17 * cos(a / 2), 30, 10);
    },
    (c, a, b, p, q) => {
      oval(c, 0, 0, 30, 30, ink, white, 4);
      radial(c, 8, -a * .74, () => {
        line(c, p, 4, 0, -26, 0, 0);
        glyph(c, 'M-8 -42 H9 L4 -30 H-8Z', q, white, 2);
      });
      oval(c, 0, 0, 8, 8, white);
    }),

  // 21 · An archer draws, then the chariot wheels turn together.
  encounter('Guide of the Chariot', 'Arrow of Duty', 'Chariot Trail', '#ffb84c', '#adfaff',
    (c, a, b, p, q) => {
      glyph(c, 'M-8 -37 Q36 0 -8 37', null, p, 6);
      line(c, white, 3, -8, -37, -14 - 19 * b, 0, -8, 37);
      line(c, white, 4, -16 - 19 * b, 0, 29, 0);
      glyph(c, 'M19 -10 L43 0 19 10Z', q);
    },
    (c, a, b, p, q) => {
      line(c, white, 5, -35, -16, 12, -16, 21, -28, 34, -28);
      for (const s of [-1, 1]) at(c, s * 19, 11 + s * 5 * sin(a), -a, 1, 1, () => {
        oval(c, 0, 0, 18, 18, ink, p, 5);
        radial(c, 5, 0, () => line(c, q, 3, 0, 0, 0, -16));
      });
    }),

  // 22 · A setting sun at Bear Paw. Thunder rolls over the prairie.
  encounter('Witness at Bear Paw', 'Sun over the Plains', 'Prairie Thunder', '#ffc571', '#acbdff',
    (c, a, b, p, q) => {
      at(c, 0, -17 + 18 * b, 0, 1, 1, () => {
        radial(c, 8, a / 8, () => line(c, p, 4, 0, -22, 0, -29));
        oval(c, 0, 0, 16, 16, p, white);
      });
      glyph(c, 'M-40 18 L-23 -4 0 13 17 1 40 18Z', ink, q, 4);
      line(c, p, 4, -23, 29, 24, 29);
    },
    (c, a, b, p, q) => {
      glyph(c, 'M-29 2 A13 13 0 0 1 -18 -22 A18 18 0 0 1 18 -20 A13 13 0 0 1 28 2Z', ink, q, 5);
      at(c, 9 * sin(a), 0, 0, 1, 1, () =>
        glyph(c, 'M-33 15 H18 C45 15 30 -8 17 8 M-20 26 H7 Q27 28 14 37', null, white, 5));
    }),

  // 23 · The Prince weighs love and fear.
  encounter('The Florentine Prince', 'Heart of Florence', 'Mask of Fear', '#ff769f', '#ffd792',
    (c, a, b, p, q) => {
      for (const s of [-1, 1]) at(c, s * 15, -2, -s * .82 * b, s, 1, () =>
        glyph(c, 'M0 -5 L26 -12 21 0 9 9 1 8Z', q));
      at(c, 0, 0, 0, .85 + .2 * b, .85 + .2 * b, () =>
        glyph(c, 'M0 30 C-56 -3 -16 -42 0 -18 C16 -42 56 -3 0 30Z', p));
    },
    (c, a, b, p, q) => {
      c.rotate(.22 * cos(a));
      glyph(c, 'M-36 -28 L0 -17 36 -28 24 13 0 36 -24 13Z', ink, q, 4);
      for (const s of [-1, 1]) at(c, 0, -2, 0, s, 1 - .55 * b, () =>
        glyph(c, 'M4 0 L25 -11 Q20 11 4 0Z', p));
    }),

  // 24 · Cherry blossom over the basin. Sunbeams behind a civic dome.
  encounter('Voice of a New Frontier', 'Cherry Salute', 'Capitol Call', '#ffa6dd', '#99eaff',
    (c, a, b, p, q) => {
      radial(c, 5, a / 3, i => at(c, 0, -7 * b, 0, 1, 1, () =>
        glyph(c, 'M0 -4 Q-24 -25 -5 -35 L0 -29 5 -35 Q24 -25 0 -4Z', i % 2 ? p : '#ffc9eb')));
      gleam(c, 0, 0, 12 + 4 * b);
    },
    (c, a, b, p, q) => {
      for (let i = -2; i <= 2; i++) at(c, 0, 7, .64 * i, 1, 1, () =>
        line(c, p, 4, 0, -34, 0, -42 - 7 * b));
      glyph(c, 'M-24 4 A24 24 0 0 1 24 4Z', q);
      for (let i = -2; i <= 2; i++) line(c, white, 5, i * 10, 5, i * 10, 23);
      line(c, q, 6, -29, 26, 29, 26);
    }),

  // 25 · A turning globe surrounded by the assembly.
  encounter('Guardian of Rights', 'World Embrace', 'Assembly Ring', '#6cc3ff', '#fff4ae',
    (c, a, b, p, q) => {
      c.rotate(-.34);
      oval(c, 0, 0, 32, 32, '#224885', white);
      oval(c, 0, 0, 4 + 19 * b, 32, null, p, 4);
      oval(c, 0, 0, 32, 12, null, p, 4);
      gleam(c, 35 * sin(a), 35 * cos(a), 10, q);
    },
    (c, a, b, p, q) => {
      radial(c, 6, .54 * a, i => {
        oval(c, 0, -23 - b * 4, 14, 14, null, i % 2 ? q : p, 5);
        oval(c, 0, -23 - b * 4, 4, 4, white);
      });
    }),

  // 26 · The Union star streams forward. Mist sweeps a wheat field.
  encounter('Voice of Gettysburg', 'Union Star', 'Field of Mist', '#ffd76a', '#aae0ff',
    (c, a, b, p, q) => {
      for (let i = -1; i <= 1; i++)
        line(c, i ? '#ff8080' : white, 5, -43, 10 * i + 6 * sin(a), -27, 10 * i, 4, 13 * i);
      at(c, 9, 0, a * .4, 1, 1, () =>
        glyph(c, 'M0 -33 L8 -10 32 -10 13 5 21 29 0 15 -21 29 -13 5 -32 -10 -8 -10Z', p, white, 4));
    },
    (c, a, b, p, q) => {
      for (let j = -1; j <= 1; j++) at(c, 0, 28, .42 * j + .15 * sin(a), .85, j ? .82 : 1, () => {
        line(c, p, 4, 0, 0, 0, -55);
        for (let i = 0; i < 3; i++) line(c, p, 6, -8, -38 - i * 10, 0, -29 - i * 10, 8, -38 - i * 10);
      });
      line(c, q, 5, -37, 13 - b * 7, 38, 13 - b * 7);
    }),

  // 27 · The pint measure fills. Chapel glass catches the light.
  encounter('Voice of the Equal Cup', 'Brimming Cup', 'Chapel Glass', '#ffdb6b', '#8affda',
    (c, a, b, p, q) => {
      glyph(c, 'M-23 -23 H23 V-15 Q23 9 0 12 Q-23 9 -23 -15Z', p);
      line(c, white, 6, 0, 11, 0, 30);
      line(c, p, 7, -15, 30, 15, 30);
      oval(c, 0, -22 - 3 * b, 22, 6, q, white);
      for (const s of [-1, 1]) oval(c, s * (26 + 11 * b), 3 - 31 * b, 4, 7, q);
    },
    (c, a, b, p, q) => {
      glyph(c, 'M0 -40 Q30 -22 30 3 V28 H-30 V3 Q-30 -22 0 -40Z', ink, p, 4);
      radial(c, 4, a / 4, i =>
        glyph(c, 'M0 0 L-7 -11 0 -23 7 -11Z', i % 2 ? q : '#ff8daf', white, 2));
    }),

  // 28 · A new horizon through a torii. A folding fan snaps open.
  encounter('Emperor of Renewal', 'Open Gate', 'Imperial Fan', '#ff704c', '#fff2a0',
    (c, a, b, p, q) => {
      oval(c, 0, 13 - 29 * b, 14, 14, q, white);
      for (const s of [-1, 1]) line(c, p, 7, s * 18, -24, s * 23, 29);
      line(c, p, 5, -30, -11, 30, -11);
      glyph(c, 'M-39 -30 Q0 -22 39 -30', null, white, 7);
    },
    (c, a, b, p, q) => {
      for (let i = -3; i <= 3; i++) at(c, 0, 20, i * (.19 + b * .18), 1, 1, () => {
        line(c, q, 3, 0, 4, 0, -28);
        glyph(c, 'M-6 -24 L-10 -46 H10 L6 -24Z', i % 2 ? p : q, white, 2);
      });
      gleam(c, 0, 19, 10);
    }),

  // 29 · Aristotle's bees and the owl of Athens.
  encounter('Master of the Lyceum', 'Civic Hive', 'Athenian Owl', '#ffd940', '#a8ecff',
    (c, a, b, p, q) => {
      radial(c, 6, a / 6, i => at(c, 0, -22 - 5 * b, 0, 1, 1, () =>
        glyph(c, 'M-7 -12 H7 L14 0 7 12 H-7 L-14 0Z', i % 2 ? ink : p, p, 3)));
      gleam(c, 0, 0, 13);
    },
    (c, a, b, p, q) => {
      glyph(c, 'M-37 -26 L0 -13 37 -26 29 15 0 34 -29 15Z', ink, q, 4);
      for (const s of [-1, 1]) {
        oval(c, s * 15, -1, 12, 12 - 5 * b, p, white);
        oval(c, s * 15 + 5 * sin(a), 0, 5, 6, ink);
      }
      glyph(c, 'M-6 11 H6 L0 22Z', p, null);
    }),

  // 30 · Phylogenetic branching and the coil of a shell.
  encounter('Naturalist of Change', 'Tree of Life', 'Shell Spiral', '#7dffc1', '#ffdb91',
    (c, a, b, p, q) => {
      line(c, white, 6, 0, 35, 0, 10);
      for (const s of [-1, 1]) at(c, 0, 10, 0, s * (.74 + b * .3), 1, () => {
        line(c, p, 5, 0, 0, 23, -12, 23, -22);
        line(c, p, 4, 8, -39, 23, -22, 38, -39);
        for (const x of [8, 38]) oval(c, x, -39, 5, 5, q, white, 2);
        line(c, p, 4, 0, 13, 31, 7);
        oval(c, 31, 7, 5, 5, p);
      });
    },
    (c, a, b, p, q) => {
      c.rotate(-a * .64);
      oval(c, 0, 0, 36, 36, ink, q, 4);
      radial(c, 10, 0, () => line(c, q, 3, -8, -28, 0, -34));
      glyph(c, 'M2 -3 C7 -12 18 9 0 13 C-31 15 -24 -31 7 -24 Q36 -19 35 5', null, p, 6);
    }),

  // 31 · Broadcast pulses and a city under a storm front.
  encounter('Voice in the Storm', 'Radio Pulse', 'City of Fear', '#9bd6ff', '#ffdf80',
    (c, a, b, p, q) => {
      glyph(c, 'M-15 34 L0 -17 15 34Z', ink, p, 4);
      oval(c, 0, -17, 7 + 3 * b, 7 + 3 * b, white);
      for (const s of [-1, 1]) at(c, 0, -15, 0, s * (.72 + b * .34), 1, () =>
        glyph(c, 'M16 -12 Q27 0 16 12 M26 -22 Q48 0 26 22', null, q, 4));
    },
    (c, a, b, p, q) => {
      for (let j = -2; j <= 2; j++) {
        const top = -13 - 13 * cos(a + j);
        line(c, p, 11, j * 14, 24, j * 14, top);
        line(c, white, 3, j * 14, top + 6, j * 14, top + 12);
      }
      glyph(c, 'M12 -39 L-10 4 H1 L-8 31 18 -11 H6Z', q, ink, 3);
    }),

  // 32 · A rose in the estate garden and a letter with a moving seal.
  encounter('Mistress of Wit', 'Rose of Fortune', 'Sealed Proposal', '#ff7baf', '#ffe3a6',
    (c, a, b, p, q) => {
      radial(c, 5, a / 5, () => at(c, 0, -6 * b, 0, 1, 1, () =>
        glyph(c, 'M-14 -6 C-26 -33 10 -44 18 -23 Q7 -22 -14 -6Z', p)));
      radial(c, 3, -.5 * a, () =>
        glyph(c, 'M-10 0 Q-16 -23 11 -13 L6 6Z', '#b41f65', q, 2));
      gleam(c, 0, 0, 7, q);
    },
    (c, a, b, p, q) => {
      c.rotate(.17 * sin(a));
      glyph(c, 'M-35 -19 H35 V24 H-35Z', q);
      glyph(c, 'M-34 23 L0 -5 34 23', null, ink, 3);
      at(c, 0, -19, 0, 1, 1 - 1.51 * b, () => glyph(c, 'M-35 0 H35 L0 25Z', white, ink));
      oval(c, 0, 6 - 30 * b, 9, 9, '#cf3568', p);
    }),
];
