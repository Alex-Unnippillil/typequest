// Keep RGB values at the transparent stops to prevent dark fringes on bright skies.
export const clear = color => /^#[0-9a-f]{6}$/i.test(color) ? color + '00' : '#ffffff00';

// Caching radial falloff keeps both the distant haze and sparks off the blur path.
export function halo(color) {
  const texture = typeof document==='undefined' ? new OffscreenCanvas(96,96) : document.createElement('canvas');
  if (texture.width!==96) texture.width=texture.height=96;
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
