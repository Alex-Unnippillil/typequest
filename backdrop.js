import { drawKeyAttack } from './key-art.js';
import { clear, halo } from './halo.js';
import { battleClock, contactAt, comboDuration } from './combat.js';
import { drawComboSpell } from './combo-spell.js';
import { createStrikeParticles } from './strike-particles.js';
import { battlefieldImpulse } from './combat-feedback.js';
import { playSound } from './sounds.js';
import { bossTrack, primeCast } from './boss-effects.js';
import { warmChallenge } from './boss-cinema.js';
import { createGuardianStage } from './guardian-stage.js';
import { heroPlacement, heroes } from './heroes.js';
import { projectile, signature } from './techniques.js';
import { spellTrails } from './spell-trails.js';
import { splinters, wardSpan, wardWave } from './ward-light.js';
import { summonTrack, drawSummon } from './summon.js';
import { drawStageCast } from './stage-cast.js';
import { assistStage } from './assist-stage.js';
import { interception } from './clash-effects.js';
import { incoming, deflect } from './duel-impact.js';

// Decorative layer only. Nothing here controls hit detection, score or match timing.
const tau = 2 * Math.PI;
const { sin, cos, min, max, abs } = Math;
const clamp = x => max(0, min(1, x));
const wrap = v => v - Math.floor(v);
const defaults = { weather: 'fireflies', color: '#ffcc66', secondary: '#fff2c0', x: .2, y: .57 };

// Travel per second in scene widths / heights. Parallax is applied separately.
const currents = {
  embers:    [ .021, -.095, 67],
  fireflies: [ .006, -.018, 53],
  snow:      [ .028,  .096, 112],
  rain:      [-.12,   .88, 160],
  petals:    [ .037,  .071, 41],
  leaves:    [ .052,  .084, 37],
  dust:      [ .046, -.024, 84],
  stars:     [ .001,  .000, 88],
  mist:      [ .023, -.009, 40],
  aurora:    [ .002,  .000, 68],
  spores:    [-.012, -.048, 43],
  lightning: [-.18,  1.06, 146],
};

function sequence(seed) {
  let state = ((seed + 17) * 7919) >>> 0;
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
}

// A wind arrow climbs over the first arrow. A falling star has a low
// orbiting twin. The blade crosses its echo on alternate sword strokes.
// The parabolic offset peaks at lift / 4. Leave clear space at the top
// and bottom of the panorama for the health bar and the level title.
export function echoArc(id,hand,y,endY,h) {
  const lift = id==='ranger' ? .69 : id==='arcanist' ? -.54 : hand>0 ? .81 : -.4;
  return lift>0 ? min(lift*h,4*max(0,min(y,endY)-.18*h)) :
    max(lift*h,-4*max(0,.594*h-max(y,endY)));
}

// One path for the twin's marks, with a saturated silhouette and a bright
// leading edge. These are attached to the bolt, never extra timed effects.
function echoWake(c,{hero,hand},t,d,angle) {
  c.save();
  c.rotate(angle);
  c.scale(d,d);
  c.globalAlpha=.85*sin(Math.PI*t);
  c.fillStyle=hero.deep;
  c.strokeStyle=hero.color;
  c.lineWidth=.034;
  c.beginPath();
  if (hero.id==='ranger') {
    // Feather barbs unfurl from either side of the shaft.
    for (let i=0;i<3;i++) {
      const x=-.36-i*.33, y=.43+.1*cos(12*t-i);
      for (const sign of [-1,1]) {
        c.moveTo(x,0);
        c.lineTo(x-.83,y*sign);
        c.lineTo(x-.25,.035*sign);
        c.closePath();
      }
    }
  } else if (hero.id==='arcanist') {
    // Satellites retain the same orbital phase through the flight.
    for (let i=0;i<4;i++) {
      const a=i*tau/4+t*tau*hand, x=.78*cos(a), y=.48*sin(a);
      c.moveTo(x-.105,y);
      c.lineTo(x,y-.19);
      c.lineTo(x+.105,y);
      c.lineTo(x,y+.19);
      c.closePath();
    }
  } else {
    c.rotate(hand*(t-.5)*1.5);
    for (let i=0;i<2;i++) {
      const x=-.7-i*.34, r=.94-i*.15;
      c.moveTo(x,-r);
      c.quadraticCurveTo(x+1.17,0,x,r);
      c.quadraticCurveTo(x+.81,0,x,-r);
      c.closePath();
    }
  }
  c.fill();
  c.stroke();
  c.restore();
}

export function createBackdrop(container, motion = () => true, covered = () => false, player, fullEffects = () => true, particles = () => true, meter, options = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:70%;pointer-events:none';
  container.append(canvas);
  const ctx = canvas.getContext('2d', { alpha: true, willReadFrequently:false });
  if (!ctx) {
    const noop = () => {};
    return { level: noop, hit: noop, reset: noop, finish: noop, refresh: noop, ward: noop, enter: noop, opponent: noop, capture: noop };
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const danger = halo('#ff3f69');
  // Three tiny cached textures, independent of stage weather and boss light.
  const heroLights = new Map(heroes.map(hero=>[hero.id,halo(hero.color)]));
  const weather = [];
  const cores = [];
  const effects = [];
  const spirits = summonTrack();
  let rival = null;
  const counters = bossTrack();
  const guardian = createGuardianStage(canvas,particles);
  const inset = document.getElementById('cut-in');
  let intricate = false;
  let feather,pressure=0,paintedSky=-Infinity,largeSurface=false;
  // Keep the single stage art alive through high-speed Overdrive volleys,
  // which can recycle every regular projectile before the seal opens.
  const duo = assistStage(container);
  const motes = createStrikeParticles();
  const camera = battlefieldImpulse(options.shake ?? (()=>false));
  let finale=null,knockout=null;
  let stageCast, signatureCount = 0;
  let w, h, unit, theme, rand, wind, offset, light, accent, counterLight, speed, strike;
  let visible = true;
  let pending = 0;
  let last = 0;
  let time = 0;
  let clock = battleClock(performance.now());
  let blockTime = -Infinity;
  let wardPhase = 0, cleared = false;
  let gust = 0, driftX = 0, lift = 0;
  const veil = document.createElement('canvas');
  const skyLayer = veil.getContext('2d');
  let skyAt = -Infinity;
  const running = () => visible && !document.hidden && !reduced.matches && motion() && w > 0 && h > 0;

  function glow(texture, x, y, width, height, alpha, target = ctx) {
    target.globalAlpha = clamp(alpha);
    target.drawImage(texture, x - width / 2, y - height / 2, width, height);
  }

  function star(x, y, size, color, alpha) {
    const r = size * .19;
    ctx.fillStyle = color;
    ctx.globalAlpha = clamp(alpha);
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + r, y - r);
    ctx.lineTo(x + size * .8, y);
    ctx.lineTo(x + r, y + r);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - r, y + r);
    ctx.lineTo(x - size * .8, y);
    ctx.lineTo(x - r, y - r);
    ctx.fill();
  }

  // Low-frequency diffuse light can be redrawn at a smaller size and lower
  // cadence. Fine weather particles and spells keep native display timing.
  function sky(kind) {
    if ((kind === 'mist' || kind === 'aurora') && skyLayer) {
      if (time - skyAt >= .065) {
        skyAt = time;
        skyLayer.clearRect(0, 0, w, h);
        diffuse(kind);
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(veil, 0, 0, w, h * .7);
      return;
    }
    if (kind === 'lightning' && !options.dim?.()) {
      const age = (time + offset) % 12;
      if (age > .52) return;
      ctx.beginPath();
      for (let i = 0; i < strike.length; i++) ctx.lineTo(strike[i] * w, i * .018 * h);
      ctx.lineWidth = 1.6 * unit;
      ctx.strokeStyle = '#e5f4ff';
      ctx.globalAlpha = .58 * (1 - age / .52);
      ctx.stroke();
    } else if (kind === 'stars') {
      const age = (time + offset) % 9;
      if (age > 1) return;
      const x = w * (.85 - .32 * age);
      const y = h * (.03 + .25 * age);
      const gradient = ctx.createLinearGradient(x, y, x + w * .1, y - h * .078);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(1, '#ffffff00');
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.5 * unit;
      ctx.globalAlpha = sin(age * Math.PI);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w * .1, y - h * .078);
      ctx.stroke();
      star(x, y, unit * 5, '#fff', sin(age * Math.PI));
    }
  }

  function diffuse(kind) {
    if (kind === 'mist') {
      for (let i = 0; i < 8; i++) {
        const x = wrap(i * .39 + time * (.006 + i * .0008)) * 1.8 - .4;
        const y = .35 + .2 * sin(offset + i * 8 + time * .12);
        glow(accent, x * w, y * h, .87 * w, (.08 + i * .014) * h, .135, skyLayer);
      }
    } else if (kind === 'aurora') {
      // A pair of overlapping curtains of diffuse light, made of vertical filaments.
      for (let i = 0; i < 90; i++) {
        const t = i / 90;
        const y = .06 + .12 * sin(offset + t * 7 - time * .16) + .034 * cos(t * 25 + time * .32);
        const height = .43 + .15 * cos(t * 43 - time * .6);
        glow(light, t * w, y * h, w * .045, h * height, .078, skyLayer);
        glow(accent, t * w, (y + .09) * h, w * .04, h * .18, .1, skyLayer);
      }
    }
  }

  function atmosphere() {
    const kind = theme.weather;
    const front = theme.vista?.front;
    const [vx, vy, count] = speed;
    const rain = kind === 'rain' || kind === 'lightning';
    const fixed = kind === 'stars' || kind === 'aurora';
    const flutter = kind === 'leaves' || kind === 'petals';
    const total = particles() ? Math.round(count * min(1, Math.sqrt(w * h / 500000)) * (pressure>.68?.43:intricate?1:.56)) : 0;
    let lit=0;
    sky(kind);
    for (let i = 0; i < total; i++) {
      const p = weather[i];
      const phase = p.phase + time * p.speed;
      const drift = fixed || rain ? 0 : .019 * sin(phase * .71) + .011 * sin(time * .85 + p.phase);
      const x = (wrap(p.x + (time * vx * wind + driftX) * p.depth + drift) * 1.04 - .02) * w;
      const wave = front?.sample(x/w) ?? 0;
      const y = ((wrap(p.y + (time * vy - lift) * p.depth + drift * 1.35) * .78 - .04) -
        wave*p.depth*(rain ? .021 : fixed ? .009 : .048)) * h;
      if (y < -20 || y > h * .7) continue;
      const size = unit * p.depth * (1 + .45*abs(wave));
      const opacity = min(1, .5 + .48 * sin(phase * 1.7) + abs(wave)*.3) * min(1, p.depth);
      const color = i % 3 ? theme.color : theme.secondary;
      if (rain) {
        ctx.lineWidth = size * .9;
        ctx.strokeStyle = i % 4 ? '#c2dbfa' : theme.secondary;
        ctx.globalAlpha = .23 * p.depth;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - w * (vx*wind + .37*wave) * .029 * p.depth, y - h * vy * .029 * p.depth);
        ctx.stroke();
      } else if (flutter) {
        // Irregular rotation and foreshortening as petals turn edge-on in the wind.
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(phase + .9 * sin(phase * .57) + 1.7*wave);
        ctx.scale(1, .28 + abs(sin(phase * 1.62)) * .72);
        const r = size * (kind === 'petals' ? 5.1 : 6.4);
        ctx.globalAlpha = .64 + .26 * sin(phase);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.quadraticCurveTo(-r * .4, -r, r, -.2 * r);
        if (kind === 'petals') ctx.quadraticCurveTo(r + 1, r, -r, 0);
        else ctx.quadraticCurveTo(0, r, -r, 0);
        ctx.fill();
        ctx.strokeStyle = '#fff2ca';
        ctx.lineWidth = .65;
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(.65 * r, -.13 * r);
        ctx.stroke();
        ctx.restore();
      } else if (kind === 'snow') {
        ctx.fillStyle = '#effaff';
        ctx.globalAlpha = .26 + .33 * opacity;
        ctx.beginPath();
        ctx.arc(x, y, size * 1.8, 0, tau);
        ctx.fill();
      } else if (fixed) {
        if (i % 6 === 0) glow(light, x, y, size * 15, size * 15, opacity * .63);
        star(x, y, size * (i % 6 ? 2.1 : 4), '#fff', opacity);
      } else {
        if (kind === 'spores') {
          ctx.globalAlpha = opacity * .55;
          ctx.strokeStyle = color;
          ctx.lineWidth = unit * .9;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + 5 * sin(phase), y + 3, x - 4 * cos(phase), y + size * 9);
          ctx.stroke();
        }
        // Draw the luminous haze underneath the hot cores. The two
        // textures and solid ink now occupy three contiguous runs.
        p.cx=x; p.cy=y; p.size=size; p.opacity=opacity;
        cores[lit++]=p;
      }
    }
    if (!lit) return;
    const span=kind==='dust' ? 5 : 13;
    for (let pass=0;pass<2;pass++) {
      const texture=pass ? accent : light;
      for (let i=0;i<lit;i++) {
        const p=cores[i];
        if(p.halo!==texture) continue;
        const d=p.size*span;
        glow(texture,p.cx,p.cy,d,d,p.opacity*.7);
      }
    }
    const length=kind==='embers' ? 3.5 : 2;
    for (let i=0;i<lit;i++) {
      const p=cores[i];
      ctx.globalAlpha=p.opacity;
      ctx.fillStyle=p.color;
      ctx.fillRect(p.cx-p.size,p.cy-p.size,2*p.size,length*p.size);
    }
  }

  // Constant forward speed with a parabolic arc. Draw only the recent part of
  // the path, keeping several simultaneous shots distinct at high typing speeds.
  function bolt(e, t) {
    const strength = e.power;
    if (intricate && (pressure<.5 || strength>=2) && e.hero && !e.miss && !e.assist && !e.echo) spellTrails(ctx,e,t,unit);
    const u = max(0, t - .24);
    const yAt = a => e.y + (e.endY - e.y) * a - e.lift * a * (1 - a);
    const xAt = a => e.x + (e.endX - e.x) * a;
    const x = xAt(t), y = yAt(t), x0 = xAt(u), y0 = yAt(u);
    const mid = (u + t) * .5;
    const tier=e.combo?.tier ?? 0;
    const force=e.combo?.empowered ? 1.42 : 1+tier*.045;
    const radius = (2.8 + strength * .85) * unit * (e.hot ? 1.24 : 1) * force;
    const trail = ctx.createLinearGradient(x0, y0, x, y);
    trail.addColorStop(0, clear(e.color));
    if (e.hot) trail.addColorStop(.34, e.hero.deep);
    trail.addColorStop(.68, e.color);
    trail.addColorStop(1, '#fffceb');
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(xAt(mid), 2 * yAt(mid) - (y + y0) / 2, x, y);
    ctx.strokeStyle = trail;
    ctx.globalAlpha = .21;
    ctx.lineWidth = radius * 1.7;
    ctx.stroke();
    ctx.globalAlpha = .94;
    ctx.lineWidth = radius * .43;
    ctx.stroke();
    if (intricate && pressure<.68) glow(e.texture, x, y, radius * 10, radius * 8, .75);
    const diameter = (34 + 8 * e.power + (e.miss ? 8 : 0)) * unit * (e.combo?.empowered ? 1.26 : 1);
    glow(e.texture, x, y, diameter * 1.6,diameter * 1.5,.35);
    if (!e.echo && !e.technique) glyph(x,y,t,e.miss,e.phase,diameter,1,e.assist ? null : e.hero);
    if (e.hero && !e.miss && !e.assist) {
      ctx.save();
      ctx.translate(x,y);
      const angle=Math.atan2(e.endY-e.y+e.lift*(2*t-1),e.endX-e.x);
      if (e.echo && intricate && pressure<.68) echoWake(ctx,e,t,diameter,angle);
      ctx.globalAlpha = .9;
      if (e.technique) drawKeyAttack(ctx,e.technique,t,diameter*.55,angle,intricate && pressure<.85);
      else projectile(ctx,e.hero.id,e.hero.color,t,diameter*.55,angle);
      ctx.restore();
    }
    if (strength >= 2 && particles()) {
      for (let i = 1; i <= 6; i++) {
        const a = max(0, t - i * .042);
        star(xAt(a), yAt(a) + i * 2 * sin(i * 7 + t * 13), radius * .75, e.color, 1 - i / 7);
      }
    }
  }

  function sigil(e, t, r, alpha) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.phase + t * 1.2);
    ctx.strokeStyle = e.color;
    ctx.globalAlpha = alpha * .85;
    ctx.lineWidth = unit * 1.15;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, tau);
    ctx.stroke();
    for (let j = 0; j < 8; j++) {
      ctx.rotate(tau / 8);
      ctx.beginPath();
      ctx.arc(0, 0, r * .85, .07, tau / 8 - .07);
      ctx.moveTo(r * .73, 0);
      ctx.lineTo(r, r * .07);
      ctx.lineTo(r * 1.21, 0);
      ctx.lineTo(r, -r * .07);
      ctx.closePath();
      ctx.stroke();
      if (e.power === 3) star(r * 1.29, 0, r * .06, '#fff3b2', alpha);
    }
    ctx.restore();
  }

  function impact(e, t) {
    const { x, y, power, blocked, texture, color } = e;
    const alpha = (1 - t) ** 1.7;
    const size = (11 + power * 13) * unit;
    const r = size * (.48 + 1.16 * (1 - alpha));
    glow(texture, x, y, r * 2, r * 2, alpha * .8);
    if (blocked) {
      // The six fragments separate radially and drop under gravity.
      ctx.lineWidth = unit * 1.65;
      ctx.strokeStyle = '#ff7b8e';
      ctx.fillStyle = '#fb2944';
      for (let i = 0; i < 6; i++) {
        const a = i * tau / 6;
        const b = a + tau / 6;
        const d = (a + b) * .5;
        const cx = x + cos(d) * t * size;
        const cy = y + 30 * t * t + sin(d) * t * size;
        ctx.beginPath();
        ctx.moveTo(cx + cos(a) * r * .7, cy + sin(a) * r);
        ctx.lineTo(cx + cos(b) * r * .7, cy + sin(b) * r);
        ctx.lineTo(cx + cos(d) * r * .25, cy + sin(d) * r * .4);
        ctx.closePath();
        ctx.globalAlpha = alpha * .32;
        ctx.fill();
        ctx.globalAlpha = alpha;
        ctx.stroke();
      }
    } else {
      if (power >= 2 && !e.fan) sigil(e, t, r, alpha);
      if (e.fan && intricate) splinters(ctx,e.spell,t*e.duration,size+unit*7,pressure<.68);
      star(x, y, size * .8 * alpha, '#fffdf4', alpha);
      glow(texture, x, y, size * 3.8, 5 * unit, alpha);
    }
    if (e.spell && !rival && (power>=2 || t<.68 && pressure<.68)) {
      const size = (40 + power * 19 + 17 * Math.sin(Math.PI * t)) * unit;
      glyph(x, y - size * .25 * t, t, blocked, e.spell.phase, size, (1-t)**1.25,
        e.spell.assist ? null : e.spell.hero);
    }
    for (const p of e.sparks) {
      const age = t * e.duration;
      const px = x + p.vx * age;
      const py = y + p.vy * age + 114 * age * age * unit;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = p.hot ? '#fffdef' : color;
      ctx.lineWidth = p.width;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - p.vx * .032, py - (p.vy + 228 * age * unit) * .032);
      ctx.stroke();
      if (power >= 2 && p.hot) star(px, py, 3.5 * unit, color, alpha);
    }
  }

  function burst(x, y, power, blocked = false, shot = null, hero = player?.hero) {
    const duration = [.26, .5, .77, 1.35][power];
    const contact = shot && contactAt(shot,time,duration);
    if (shot && !contact) return;
    const sparks = [];
    // Primary contacts use the shared, precomputed facets. Overdrive
    // echoes shed fewer sparks to keep the main impact legible.
    const fan = intricate && shot?.hero && !shot.assist && !shot.echo;
    const count = particles() && !fan && (blocked || !hero || shot?.echo || !shot && power>0) ? [3, 7, 16, 35][shot?.echo ? 0 : power] : 0;
    for (let i = 0; i < count; i++) {
      const angle = rand() * tau;
      const v = (48 + 102 * rand() + power * 20) * unit;
      sparks.push({ vx: v * cos(angle), vy: v * sin(angle) - 62 * unit,
        width: (.85 + rand()) * unit, hot: i % 3 === 0 });
    }
    const effect = { x, y, power, blocked, sparks, fan, spell:shot?.echo ? null : shot, phase: rand() * tau,
      color: blocked ? '#ff6472' : hero?.color ?? theme.secondary,
      texture: blocked ? danger : heroLights.get(hero?.id) ?? accent,
      start: contact?.start ?? time, duration };
    effects.push(effect);
    if (contact) impact(effect,contact.age);
  }

  // An orbit on the outside of the remaining wards shows the boss's
  // signature even before the opening keystroke. It speeds up by phase.
  function orbit() {
    if (cleared || !theme.magic) return;
    const compact = w <= 700;
    const radius = min(h * (compact ? .237 : .286),w*.164);
    const x = .8*w, y = h * (compact ? .488 : .44);
    const cycle = time * (.85 + wardPhase * .29) + offset;
    const angle = Math.PI + .76 * sin(cycle);
    const size = min(34*unit,.22*radius);
    for (let i=1;i<=6;i++) {
      const a = Math.PI + .76 * sin(cycle-i*.085);
      const s = size*(.24-.02*i);
      star(x+radius*cos(a), y+radius*sin(a),s,theme.magic.accent,1-i/7);
    }
    const px = x+radius*cos(angle), py = y+radius*sin(angle);
    glow(light,px,py,size*2.1,size*2.1,.65);
    glyph(px,py,.5+.5*sin(cycle),true,wardPhase,size,.97);
  }

  // Rebuild the ward on arrival, then break away a layer at each HP gate.
  // Fragments start on the actual arena circle and tumble under gravity.
  function shards(e,t) {
    const compact = w<=700;
    const r = min(h*(compact ? .237 : .286),w*.164) * e.radius;
    const x = w*.8, y = h*(compact ? .488 : .44);
    const speed = e.arriving ? (1-t)**2 : t;
    const opacity = e.arriving ? sin(Math.PI*t) : (1-t)**1.4;
    ctx.save();
    ctx.lineWidth = max(unit, r*.014);
    for (let i=0;i<20;i++) {
      const a = (i+e.phase)*tau/20;
      const d = r*(1+speed*(.48+.21*(i%4)));
      ctx.save();
      ctx.translate(x+d*cos(a),y+d*sin(a)+(e.arriving?0:r*speed*speed*.64));
      ctx.rotate(a+speed*(i%2?-3:2));
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = i%3 ? theme.magic.accent : '#fffdda';
      ctx.fillStyle = theme.magic.color;
      ctx.beginPath();
      ctx.moveTo(-r*.02,-r*.13);
      ctx.lineTo(r*.026,-r*.053);
      ctx.lineTo(0,r*.14);
      ctx.lineTo(-r*.036,r*.031);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function fracture(radius,arriving=false) {
    if (!running() || !theme.magic) return;
    effects.push({ward:true,arriving,radius,start:time,duration:arriving ? .68 : .59,phase:rand()});
  }

  // Sample the real tangent at either end of the parabolic flight. Only
  // the primary shot owns a contact. Echoes never replay the impulse.
  function scatter(shot,arrival) {
    if (!shot.hero || shot.assist || shot.echo) return;
    if (arrival && shot.special && !shot.link && !finale && !duo.active) camera.strike();
    if (!particles()) return;
    const {hero,x,y,endX,endY,lift,duration,combo}=shot;
    const heavy=shot.special || shot.phaseUp;
    motes.emit({hero,x:arrival?endX:x,y:arrival?endY:y,
      vx:(endX-x)/duration,vy:(endY-y+(arrival?lift:-lift))/duration,
      now:arrival ? shot.start+duration : shot.start,combo,
      kind:arrival ? heavy?'heavy':'impact' : heavy?'special':shot.space?'word':'key',
      full:fullEffects() && pressure<.68});
  }

  function contact(hero,combo) {
    const x=.8*w, y=h*(w<=700 ? .488 : .44);
    const rare=!!combo?.finisher;
    if (!cleared) guardian.hit(time,{magic:theme.magic,phase:wardPhase,hero,combo,special:true,full:intricate});
    if (!covered()) {
      camera.strike(rare);
      playSound(rare?'finishImpact':'linkImpact');
    }
    if (particles()) motes.emit({hero,x,y,vx:w*1.2,vy:h*.11,now:time,combo,
      kind:rare?'finisher':'heavy',full:intricate && pressure<.68});
  }

  function frame(now) {
    pending = 0;
    if (!running()) return reset();
    // Let the final cast finish under the results sheet, then leave the
    // last frame in place until the player returns to the game.
    const idle = !rival?.active && !duo.active && !finale && !stageCast && !spirits.active && !counters.active && !guardian.active && !effects.length;
    if (idle && covered()) { last = 0; meter?.pause(); return; }
    pending = requestAnimationFrame(frame);
    // Keep idle poses at display cadence up to 120 Hz. During a volley,
    // use every display tick, including on high-refresh monitors.
    if (idle && last && now - last < 8) return;
    // Only the numerical weather integration needs a bounded step.
    const dt = last ? min(.07, max(0,now-last)*.001) : 0;
    // Shed only secondary ornament when several consecutive frames run long.
    // The idle loop intentionally samples less often and is not a slow frame.
    if (last) pressure=clamp(pressure+(!idle && dt>.018 ? .15 : -.016));
    time = clock(now);
    // Every cast nudges the nearby weather up and forward. A block blows
    // it back. Integrate velocity so a new press never teleports a particle.
    driftX += gust * dt * .065;
    lift += gust * dt * .045;
    gust *= Math.exp(-dt * 7);
    last = now;
    ctx.clearRect(0, 0, w, h);
    // Prioritize the featured silhouettes and full-density actors. The
    // first simultaneous cast can arrive before any slow frame was sampled.
    const full=fullEffects();
    const overlap=duo.active || counters.active;
    intricate = full && !(largeSurface && (overlap || pressure>.45));
    if (!full) spirits.reset();
    const leftGuard=rival?.reaction(now);
    if (knockout && time>=knockout.at) {
      guardian.hit(knockout.at,knockout);
      knockout=null;
    }
    if (finale) {
      const t=(time-finale.start)*1000/comboDuration;
      if (t>=1) {
        finale=null;
        delete container.dataset.finale;
      } else {
        if (finale.t<.66 && t>=.66) contact(finale.hero,finale.combo);
        finale.t=t;
      }
    }
    // The vista worker already coalesces requests. Don't enqueue a UHD
    // landscape redraw for every 144/240 Hz weapon sample.
    const lead=counters.lead;
    const onBanner=lead?.take && !lead.take.cancelled && time<lead.start+lead.duration*.48;
    const skyGap=pressure>.92 ? .10 : pressure>.68 || onBanner ? .065 : canvas.width>1600 ? .031 : .016;
    if (time-paintedSky>=skyGap) {
      theme.vista?.paint(time,gust,wardPhase,accent,danger);
      paintedSky=time;
    }
    atmosphere();
    if (!rival) orbit();
    // Resolve contact before drawing the body. A returning bolt and its
    // reaction must appear on the same frame, even after a missed paint.
    let major,minor,rightGuard;
    if (!cleared) for (const e of effects) {
      const shot=e.shot ? e : e.spell;
      if (!shot || shot.echo) continue;
      const at=shot.start+shot.duration;
      if (rival) {
        rightGuard=incoming(rightGuard,shot,(time-at)*1000);
        continue;
      }
      if (time<at) continue;
      if (e.shot && time-at<.4) guardian.hit(at,shot);
      // Each wave stays attached to the shot when it becomes a burst.
      // Only the newest pair survives a fast volley, ordered by contact
      // instead of launch (flight times vary with the casting arc).
      if (intricate && shot.hero && !shot.assist && time-at<wardSpan(shot)) {
        if (shot.power>=2) {
          if (!major || at>major.start+major.duration) major=shot;
        } else if (!minor || at>minor.start+minor.duration) minor=shot;
      }
    }
    const rich=pressure<.68;
    if (major) wardWave(ctx,major,time-(major.start+major.duration),w,h,wardPhase,rich);
    if (minor && (rich || !major)) wardWave(ctx,minor,time-(minor.start+minor.duration),w,h,wardPhase,rich);
    const portrait = inset && !inset.hidden;
    if (duo.active) {
      const strike=duo.advance(time,!!finale || !cleared && (portrait || onBanner),cleared);
      if (strike) contact(strike.ally);
    }
    player?.paint(now,leftGuard,duo.pose);
    if (!rival && !onBanner && !cleared) guardian.paint(ctx,time,w,h,lead,intricate);
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      const t = (time - e.start) / e.duration;
      if (e.intercept) {
        if (now>=e.intercept.at) effects.splice(i,1);
        else {
          const path=interception(e,now,w,h);
          bolt(path,path.t);
        }
      } else if (time >= e.start+e.duration) {
        effects.splice(i, 1);
        if (e.shot) {
          if (time-e.start-e.duration<.12) scatter(e,true);
          burst(e.endX, e.endY, e.power, e.miss, e, e.assist ? null : e.hero);
        }
      } else if (e.signature) {
        if (!finale && !duo.active) signature(ctx,e,t,w,h);
      }
      else if (e.ward) shards(e,t);
      else if (e.shot) bolt(e, t);
      else impact(e, t);
    }
    if (stageCast) {
      const age = (time-stageCast.start)/stageCast.duration;
      if (age>=1) stageCast=null;
      else if (!finale && !duo.active) drawStageCast(ctx,stageCast,age,w,h);
    }
    if (particles()) motes.paint(ctx,time,intricate && rich);
    const partner=options.partner?.();
    // Spend the available detail on the featured cast before ambient ink.
    if (duo.active) duo.paint(ctx,w,h,full && rich);
    else if (!finale && !portrait && !onBanner && !covered() && partner) {
      duo.prepare(ctx,partner,options.cursor(),w,h,full && rich,time);
    }
    if (partner || finale || duo.active) spirits.reset();
    const spirit = spirits.advance(dt,portrait,time);
    if (spirit && spirit.hero!==player?.hero) spirits.reset();
    else if (spirit) drawSummon(ctx,spirit,w,h,heroLights.get(spirit.hero.id),pressure<.68);
    if (rival) {
      rival.paint(ctx,now,w,h,rich,rightGuard);
      if (intricate && leftGuard && player) {
        ctx.save();
        ctx.translate(w,0);
        ctx.scale(-1,1);
        deflect(ctx,leftGuard,player.hero,heroPlacement(w,h,player.hero.id).height,rich);
        ctx.restore();
      }
    } else guardian.particlesAt(ctx,time,w,h,intricate && pressure<.88);
    if (counters.active) counters.paint(ctx,time,w,h,heroPlacement(w,h,player.hero.id),intricate,guardian.anchor);
    // Keep the folding limbs readable over the last explosion.
    if (!rival && (onBanner || cleared)) guardian.paint(ctx,time,w,h,lead,intricate);
    if (finale) drawComboSpell(ctx,finale.hero,finale.t,w,h,full && rich);
    // Only the bottom 9% needs feathering. Masking the whole layer in CSS
    // required an extra screen-sized compositing pass on software renderers.
    if (feather) {
      ctx.save();
      ctx.globalCompositeOperation='destination-out';
      ctx.globalAlpha=1;
      ctx.fillStyle=feather;
      ctx.fillRect(0,h*.637,w,h*.063+2);
      ctx.restore();
    }
    meter?.paint(now,idle);
  }

  function reset() {
    meter?.pause();
    rival?.reset();
    counters.reset();
    guardian.reset(theme.magic,cleared);
    spirits.reset();
    duo.reset();
    camera.reset();
    motes.reset();
    finale=knockout=null;
    delete container.dataset.finale;
    stageCast = null;
    signatureCount = 0;
    effects.length = 0;
    theme.vista?.reset();
    blockTime = skyAt = paintedSky = -Infinity;
    pressure=0;
    gust = driftX = lift = 0;
    last = 0;
    ctx.clearRect(0, 0, w, h);
  }

  function refresh() {
    meter?.pause();
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    largeSurface=innerWidth*innerHeight*(window.devicePixelRatio || 1)**2>=6_000_000;
    const width = container.clientWidth;
    const height = container.clientHeight;
    // Budget backing pixels rather than tripling work on high-DPI phones.
    const dpr = min(window.devicePixelRatio || 1, 2, Math.sqrt(1600000 / (width * height || 1)));
    if (width !== w || height !== h || canvas.width !== Math.round(width * dpr)) {
      w = width;
      h = height;
      guardian.resize(w,h);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * .7 * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      feather=ctx.createLinearGradient(0,h*.637,0,h*.7);
      feather.addColorStop(0,'#00000000');
      feather.addColorStop(1,'#000');
      if (skyLayer) {
        veil.width = Math.ceil(w / 3);
        veil.height = Math.ceil(h * .7 / 3);
        skyLayer.setTransform(veil.width / w || 1, 0, 0, veil.height / (.7 * h) || 1, 0, 0);
      }
      unit = max(.68, min(1.45, h / 415, w / 1080));
      reset();
    }
    if (running()) pending = requestAnimationFrame(frame);
    else {
      reset();
      player?.paint(performance.now());
    }
  }

  let idleTitle, primed=false, started=false;
  function cancelWarmup() {
    if (idleTitle!==undefined) window.cancelIdleCallback(idleTitle);
    idleTitle=undefined;
  }
  function level(index, config = {}) {
    cancelWarmup();
    theme = { ...defaults, ...config, index };
    rand = sequence(index);
    speed = currents[theme.weather] || currents.fireflies;
    wind = .68 + rand() * .72;
    offset = rand() * tau;
    light = halo(theme.color);
    accent = halo(theme.secondary);
    counterLight = halo(theme.magic?.color ?? theme.color);
    weather.length = cores.length = 0;
    for (let i = 0; i < speed[2]; i++) {
      weather.push({ x: rand(), y: rand(), depth: .45 + rand(), phase: rand() * tau, speed: .55 + rand(),
        cx:0,cy:0,size:0,opacity:0,halo:i%3 ? light : accent,
        color:i%2 ? '#fff9db' : i%3 ? theme.color : theme.secondary });
    }
    const boltX = .52 + rand() * .4;
    strike = Array.from({ length: 22 }, (_, i) => boltX - i * .003 + rand() * .017);
    clock = battleClock(performance.now());
    time = 0;
    reset();
    refresh();
    if (!started && theme.magic && running() && window.requestIdleCallback) {
      let retries=24;
      const warm=deadline=>{
        idleTitle=undefined;
        if (!running() || rival || counters.active) return;
        if (deadline.timeRemaining()<1.5) {
          if (retries-- > 0) idleTitle=window.requestIdleCallback(warm);
          return;
        }
        warmChallenge(ctx,theme.magic,w,h);
        if (!primed && player?.hero) {
          const rig=heroPlacement(w,h,player.hero.id);
          primed=primeCast(ctx,theme.magic,player.hero,counterLight,w,h,rig,guardian.anchor,
            fullEffects() && !largeSurface);
        }
      };
      idleTitle=window.requestIdleCallback(warm);
    }
  }

  function glyph(x,y,t,miss,phase,diameter,alpha,hero) {
    const magic = theme.magic;
    if (!magic) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(diameter / 100, diameter / 100);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.globalAlpha = clamp(alpha);
    ctx.strokeStyle = miss ? magic.accent : hero?.color ?? magic.color;
    ctx.fillStyle = miss ? magic.accent : hero?.deep ?? magic.color;
    magic.draw(ctx, t, miss, phase, hero);
    ctx.restore();
  }

  // Every hero combines their weapon with this encounter's spell. A miss
  // sends the boss's own counterspell back to the player's guard.
  function hit({ now = performance.now(), duel, correct, streak = 0, phase = 0, phaseUp, assist, final, special, stageArt, overdrive, ignition, rhythm, space = false, link, technique, combo }) {
    started=true;
    cancelWarmup();
    if (!running()) return;
    time = clock(now);
    const miss = !correct;
    const hero = player?.hero;
    if (link) duo.start(link,time);
    if (combo?.finisher && !rival && hero) {
      finale={start:time,t:0,hero,combo};
      container.dataset.finale=combo.finisher;
      spirits.reset();
    }
    const rig = heroPlacement(w,h,hero?.id);
    const power = final ? 3 : special || stageArt || phaseUp || combo?.promoted || (!combo && streak > 0 && streak % 10 === 0) ? 2 : space || miss ? 1 : 0;
    if (fullEffects() && hero && !assist && theme.magic && !finale && !duo.active && !options.partner?.()) {
      spirits.hit(hero,theme.magic,streak,ignition,stageArt,overdrive,miss,time);
    }
    if (!assist) theme.vista?.front?.hit(time,correct,rhythm,power>0,hero,heroLights.get(hero?.id));
    if (final) counters.reset();
    else if (!rival && hero && theme.magic?.style) counters.hit(time,duel,theme.magic,phase,hero,counterLight);
    if (!rival && (final || miss)) {
      const reaction={magic:theme.magic,phase,hero,streak,final,miss,fury:duel?.bossSpecial,full:fullEffects()};
      // The HP ledger is already settled. Keep the guardian on stage until
      // the last weapon arrives, even on a simultaneous combo and assist.
      const tail=duo.lastContact;
      const wait=final ? tail+(finale ? max(0,(tail ? 1 : .66)-finale.t)*comboDuration*.001 : 0) : 0;
      if (wait) knockout={...reaction,at:time+wait};
      else guardian.hit(time,reaction);
    }
    if (miss) {
      gust = duel?.bossSpecial ? -2.4 : -1.5;
      // A fast, local fracture acknowledges the miss. The boss track owns
      // the return flight and the timed impact, including during Overdrive.
      if (time - blockTime > .12) burst(rig.x,rig.y-rig.height*.58,1,true);
      blockTime = time;
      return;
    }
    gust = min(2.1, max(0, gust) + .37 + power * .5);
    const target=rival ? {x:w-rig.x-rig.height*.21,y:rig.y-rig.height*.58,size:rig.height} : guardian.anchor;
    const boundary=target.x-.09*target.size;
    const x = rig.originX, y = rig.originY;
    const endX = boundary + .085 * target.size * sin(rand() * Math.PI);
    const endY = target.y + (technique?.target ?? (rand()-.5)*.28)*target.size;
    const caster = assist ? null : hero;
    const color = caster?.color ?? theme.secondary;
    const texture = heroLights.get(caster?.id) ?? accent;
    burst(x, y, 0, false, null, caster);
    if (stageArt && hero && !assist && theme.magic) {
      stageCast = {x,y,endX:boundary,endY:h*.44,hero,phase,index:theme.index,
        magic:theme.magic,texture,start:time,duration:final ? .56 : 1.08};
    }
    if (special && caster && !finale && !duo.active) {
      effects.push({signature:true,x,y,endX,endY,phase,hero,magic:theme.magic,start:time,duration:final ? .46 : .79,
        overdrive,variant:technique?.variant ?? signatureCount++%3});
    }
    const arc = assist ? 1 : hero?.id==='arcanist' ? 1.28 : hero?.id==='ranger' ? .33 : .72;
    const hand=technique?.hand ?? (streak%2 ? 1 : -1);
    const shot={ shot:true, technique, combo, space, link, hero, x, y, endX, endY, start:time, power, phase, color, texture, assist,
      magic:theme.magic, streak, phaseUp, special:special || stageArt, overdrive, reversal:duel?.reversal, full:fullEffects(),
      hand, turn:technique?.turn ?? theme.index*.87+streak*1.97, hot:overdrive && !!caster,
      lift:min(h * ((technique?.arc ?? arc*(.22+.46*rand())) + arc*.075*power),4*max(0,min(y,endY)-.18*h)),
      duration:final ? .231 : technique ? technique.flight/1000 : .38 + .075 * rand() };
    effects.push(shot);
    scatter(shot,false);
    if (rival && caster && shot.full) rival.volley(shot,now);
    if (overdrive && caster) {
      // One secondary bolt per keystroke, sharing the 44-effect limit.
      const targetY=endY+hand*.127*target.size;
      effects.push({shot:true, hero, x, y, endX:endX-.016*w, endY:targetY,
        start:time, power:1, phase, color, texture, echo:true, hot:true, hand,
        lift:echoArc(hero.id,hand,y,targetY,h), duration:final ? .22 : .32});
    }
    if (phaseUp) burst(endX, endY, 2, false, null, caster);
    if (effects.length > 44) effects.splice(0,effects.length - 44);
  }

  function finish() {
    if (!running()) return;
    burst(guardian.anchor.x,guardian.anchor.y,3);
    burst(w * theme.x, h * min(.53, theme.y - .03), 2);
  }

  level(0);
  document.addEventListener('visibilitychange', refresh);
  reduced.addEventListener('change', refresh);
  window.addEventListener('resize', refresh);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(refresh).observe(container);
  if (typeof IntersectionObserver !== 'undefined') {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    }).observe(container);
  }
  function ward(phase, defeated, now) {
    time = clock(now);
    if (defeated && !cleared) fracture(.86);
    else if (phase>wardPhase && !cleared) fracture(wardPhase===0?1:.945);
    if (cleared && !defeated) guardian.reset(theme.magic);
    wardPhase = phase;
    cleared = defeated;
  }
  function enter(now) {
    time = clock(now);
    if (rival) rival.entrance(now);
    else fracture(1,true);
  }
  function opponent(next) {
    rival = next;
    wardPhase = 0;
    cleared = false;
  }
  function capture(side,heroId,slot,now=performance.now()) {
    if (rival && running() && fullEffects()) rival.capture(side,heroId,slot,now,heroLights.get(heroId) ?? accent);
  }
  return { level, hit, finish, reset, refresh, ward, enter, opponent, capture,
    get featured(){return !!finale || duo.active;},
    get remaining(){return duo.remaining*1000+(finale ? (1-finale.t)*comboDuration : 0);}
  };
}
