import { sprites } from './frames.js';
import { sceneDensity, sceneSource } from './panorama.js';

// The first two panoramas stand alone. Subsequent levels share one
// wide WebP per pair. The old sheets remain a cold fallback only.
const pad = n => String(n).padStart(2, '0');
export function sceneKey(index,density=1) {
  const start = index - index % 2 + 1;
  return 'scenes/' + (index < 2 ? pad(index+1) : pad(start) + '-' + pad(start+1)) + (density===2 ? '-2x' : '');
}
const worldSheet = index => index < 8 ? Math.floor(index / 4) : 1 + Math.floor(index / 8);
const sheets = { world: {}, boss: {}, land: {}, legacy: {} };

// The active landscape measures the plate at resize. Both prefetch paths
// reuse those dimensions without forcing layout on the first accepted key.
let scenePlate;
export function setScenePlate(plate) {
  scenePlate=plate;
}

function load(key, priority, index, preferred) {
  // Keep one promise and a stable logical key for the travel animation,
  // even if a missing or corrupt dense export falls through to base art.
  const entry = { key, preferred, density:preferred, loaded:false, failed:false };
  entry.ready = new Promise(resolve => {
    function request(density, priority) {
      const image = entry.image = new Image();
      image.decoding = 'async';
      image.fetchPriority = priority;
      function finish(ok) {
        if (image!==entry.image) return;
        image.onload = image.onerror = null;
        if (!ok && density===2) return request(1,image.fetchPriority);
        entry.density = density;
        entry.loaded = ok;
        entry.failed = !ok;
        resolve(ok);
      }
      image.onload = async () => {
        try {
          await image.decode?.();
        } catch {
          return finish(false);
        }
        const {naturalWidth:w,naturalHeight:h}=image;
        if (density===1) return finish(w>0 && h>0);
        const base=sceneSource(index);
        finish(w===2*base.naturalWidth && h===2*base.naturalHeight);
      };
      image.onerror = () => finish(false);
      const name=density===2 ? sceneKey(index,2) : key;
      image.src = new URL('./assets/' + name + '.webp', import.meta.url);
    }
    request(preferred,priority);
  });
  return entry;
}

// Promotion never waits for the network. Renderers can draw an already
// decoded sheet immediately or watch its shared promise on a cold start.
export function stageSheet(kind, index, ahead = false) {
  const slots = sheets[kind];
  const key = kind === 'world' ? sceneKey(index) : kind === 'legacy'
    ? 'world-' + worldSheet(index) : kind + '-' + Math.floor(index / 8);
  const density=kind==='world' ? sceneDensity(index,scenePlate) : 1;
  // Promote a warmed fallback immediately. Explicitly revisiting an
  // already active fallback retries the larger export once.
  const entry = [slots.active, slots.neighbor].find(item => item?.key===key && !item.failed &&
    (item.density===density || item.preferred===density && (ahead || item===slots.neighbor)))
    ?? load(key,ahead ? 'low' : 'high',index,density);
  if (entry !== slots.active) {
    if (ahead) slots.neighbor = entry;
    else {
      if (entry === slots.neighbor) slots.neighbor = slots.active;
      slots.active = entry;
      if (!entry.loaded) entry.image.fetchPriority = 'high';
    }
  }
  return entry;
}

export async function warmStage(index) {
  if (!Number.isInteger(index) || index < 0 || index >= sprites.length) return false;
  try {
    const ready = await Promise.all(['world', 'boss', 'land'].map(kind => stageSheet(kind, index, true).ready));
    return ready.every(Boolean);
  } catch {
    // A prefetch failure must never block the next round.
    return false;
  }
}
