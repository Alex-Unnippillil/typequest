// Decorative layer only. Nothing here controls hit detection, score or match timing.
const tau = 2 * Math.PI;
const { sin, cos, min, max, abs } = Math;
const clamp = x => max(0, min(1, x));
const wrap = v => v - Math.floor(v);
// Keep RGB values at the transparent stops to prevent dark fringes on bright skies.
const clear = color => /^#[0-9a-f]{6}$/i.test(color) ? color + '00' : '#ffffff00';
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

// Caching radial falloff keeps both the distant haze and sparks off the blur path.
function halo(color) {
  const texture = document.createElement('canvas');
  texture.width = texture.height = 96;
  const c = texture.getContext('2d');
  const glow = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  glow.addColorStop(0, '#fffef6');
  glow.addColorStop(.12, color);
  glow.addColorStop(.49, clear(color).slice(0, 7) + '59');
  glow.addColorStop(1, clear(color));
  c.fillStyle = glow;
  c.fillRect(0, 0, 96, 96);
  return texture;
}

export function createBackdrop(container, motion = () => true, covered = () => false) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:70%;pointer-events:none;mask-image:linear-gradient(#000 91%, transparent)';
  container.append(canvas);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    const noop = () => {};
    return { level: noop, hit: noop, reset: noop, finish: noop, refresh: noop };
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const danger = halo('#ff3f69');
  const weather = [];
  const effects = [];
  let w, h, unit, theme, rand, wind, offset, light, accent, speed, strike;
  let visible = true;
  let pending = 0;
  let last = 0;
  let time = 0;
  let blockTime = -Infinity;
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
    if (kind === 'lightning') {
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
    const [vx, vy, count] = speed;
    const rain = kind === 'rain' || kind === 'lightning';
    const fixed = kind === 'stars' || kind === 'aurora';
    const flutter = kind === 'leaves' || kind === 'petals';
    const total = Math.round(count * min(1, Math.sqrt(w * h / 500000)));
    sky(kind);
    for (let i = 0; i < total; i++) {
      const p = weather[i];
      const phase = p.phase + time * p.speed;
      const drift = fixed || rain ? 0 : .019 * sin(phase * .71) + .011 * sin(time * .85 + p.phase);
      const x = (wrap(p.x + (time * vx * wind + driftX) * p.depth + drift) * 1.04 - .02) * w;
      const y = (wrap(p.y + (time * vy - lift) * p.depth + drift * 1.35) * .78 - .04) * h;
      if (y < -20 || y > h * .7) continue;
      const size = unit * p.depth;
      const opacity = (.5 + .48 * sin(phase * 1.7)) * min(1, p.depth);
      const color = i % 3 ? theme.color : theme.secondary;
      if (rain) {
        ctx.lineWidth = size * .9;
        ctx.strokeStyle = i % 4 ? '#c2dbfa' : theme.secondary;
        ctx.globalAlpha = .23 * p.depth;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - w * vx * wind * .029 * p.depth, y - h * vy * .029 * p.depth);
        ctx.stroke();
      } else if (flutter) {
        // Irregular rotation and foreshortening as petals turn edge-on in the wind.
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(phase + .9 * sin(phase * .57));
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
        const d = size * (kind === 'dust' ? 5 : 13);
        glow(i % 3 ? light : accent, x, y, d, d, opacity * .7);
        ctx.globalAlpha = opacity;
        ctx.fillStyle = i % 2 ? '#fff9db' : color;
        ctx.fillRect(x - size, y - size, 2 * size, (kind === 'embers' ? 3.5 : 2) * size);
      }
    }
  }

  // Constant forward speed with a parabolic arc. Draw only the recent part of
  // the path, keeping several simultaneous shots distinct at high typing speeds.
  function bolt(e, t) {
    const strength = e.power;
    const u = max(0, t - .24);
    const yAt = a => e.y + (e.endY - e.y) * a - e.lift * a * (1 - a);
    const xAt = a => e.x + (e.endX - e.x) * a;
    const x = xAt(t), y = yAt(t), x0 = xAt(u), y0 = yAt(u);
    const mid = (u + t) * .5;
    const radius = (2.8 + strength * .85) * unit;
    const trail = ctx.createLinearGradient(x0, y0, x, y);
    trail.addColorStop(0, clear(e.color));
    trail.addColorStop(.6, e.color);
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
    glow(e.texture, x, y, radius * 10, radius * 8, .85);
    star(x, y, radius * 1.5, '#fff', 1);
    if (strength >= 2) {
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
      if (power >= 2) sigil(e, t, r, alpha);
      star(x, y, size * .8 * alpha, '#fffdf4', alpha);
      glow(texture, x, y, size * 3.8, 5 * unit, alpha);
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

  function burst(x, y, power, blocked = false) {
    const sparks = [];
    for (let i = 0; i < [3, 7, 16, 35][power]; i++) {
      const angle = rand() * tau;
      const v = (48 + 102 * rand() + power * 20) * unit;
      sparks.push({ vx: v * cos(angle), vy: v * sin(angle) - 62 * unit,
        width: (.85 + rand()) * unit, hot: i % 3 === 0 });
    }
    effects.push({ x, y, power, blocked, sparks, phase: rand() * tau,
      color: blocked ? '#ff6472' : power >= 2 ? theme.secondary : theme.color,
      texture: blocked ? danger : power >= 2 ? accent : light,
      start: time, duration: [.26, .5, .77, 1.35][power] });
  }

  function frame(now) {
    pending = 0;
    if (!running()) return reset();
    // Let the final cast finish under the results sheet, then leave the
    // last frame in place until the player returns to the game.
    if (!effects.length && covered()) { last = 0; return; }
    pending = requestAnimationFrame(frame);
    // Idle drift needs fewer samples. During a run use native display timing.
    if (!effects.length && last && now - last < 31) return;
    const dt = last ? min(.07, (now - last) / 1000) : 0;
    time += dt;
    // Every cast nudges the nearby weather up and forward. A block blows
    // it back. Integrate velocity so a new press never teleports a particle.
    driftX += gust * dt * .065;
    lift += gust * dt * .045;
    gust *= Math.exp(-dt * 7);
    last = now;
    ctx.clearRect(0, 0, w, h);
    atmosphere();
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      const t = (time - e.start) / e.duration;
      if (t >= 1) {
        effects.splice(i, 1);
        if (e.shot) burst(e.endX, e.endY, e.power);
      } else if (e.shot) bolt(e, t);
      else impact(e, t);
    }
  }

  function reset() {
    effects.length = 0;
    blockTime = skyAt = -Infinity;
    gust = driftX = lift = 0;
    last = 0;
    ctx.clearRect(0, 0, w, h);
  }

  function refresh() {
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    const width = container.clientWidth;
    const height = container.clientHeight;
    // Budget backing pixels rather than tripling work on high-DPI phones.
    const dpr = min(window.devicePixelRatio || 1, 2, Math.sqrt(1600000 / (width * height || 1)));
    if (width !== w || height !== h || canvas.width !== Math.round(width * dpr)) {
      w = width;
      h = height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * .7 * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (skyLayer) {
        veil.width = Math.ceil(w / 3);
        veil.height = Math.ceil(h * .7 / 3);
        skyLayer.setTransform(veil.width / w || 1, 0, 0, veil.height / (.7 * h) || 1, 0, 0);
      }
      unit = max(.68, min(1.45, h / 415, w / 1080));
      reset();
    }
    if (running()) pending = requestAnimationFrame(frame);
    else reset();
  }

  function level(index, config = {}) {
    theme = { ...defaults, ...config };
    rand = sequence(index);
    speed = currents[theme.weather] || currents.fireflies;
    wind = .68 + rand() * .72;
    offset = rand() * tau;
    light = halo(theme.color);
    accent = halo(theme.secondary);
    weather.length = 0;
    for (let i = 0; i < speed[2]; i++) {
      weather.push({ x: rand(), y: rand(), depth: .45 + rand(), phase: rand() * tau, speed: .55 + rand() });
    }
    const boltX = .52 + rand() * .4;
    strike = Array.from({ length: 22 }, (_, i) => boltX - i * .003 + rand() * .017);
    time = 0;
    reset();
    refresh();
  }

  function hit({ correct, streak = 0, progress = 0, space = false }) {
    if (!running()) return;
    const x = theme.bladeX != null ? w * theme.bladeX : w * theme.x + min(.04 * w, unit * 48);
    const y = theme.bladeY != null ? h * min(.665, theme.bladeY) : h * min(.585, theme.y - .04);
    if (!correct) {
      gust = -1.5;
      if (time - blockTime > .12) burst(x, y, 1, true);
      blockTime = time;
      return;
    }
    const power = streak > 0 && streak % 10 === 0 ? 2 : space ? 1 : 0;
    gust = min(2.1, max(0, gust) + .37 + power * .5);
    const secondary = power || streak % 4 === 0;
    const endX = (.68 + .17 * clamp(progress) + .075 * rand()) * w;
    const endY = (.31 + .19 * rand()) * h;
    burst(x, y, 0);
    effects.push({ shot: true, x, y, endX, endY, start: time, power,
      color: secondary ? theme.secondary : theme.color, texture: secondary ? accent : light,
      lift: h * (.24 + .5 * rand() + .12 * power), duration: .43 + .14 * rand() });
    // Bound work even when a browser delivers many queued input events at once.
    if (effects.length > 44) effects.splice(0, effects.length - 44);
  }

  function finish() {
    if (!running()) return;
    burst(.8 * w, .36 * h, 3);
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
  return { level, hit, finish, reset, refresh };
}
