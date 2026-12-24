import { sprites } from './frames.js';

// The first two panoramas stand alone. Subsequent levels share one
// wide WebP per pair. The old sheets remain a cold fallback only.
const pad = n => String(n).padStart(2, '0');
export function sceneKey(index) {
  const start = index - index % 2 + 1;
  return 'scenes/' + (index < 2 ? pad(index+1) : pad(start) + '-' + pad(start+1));
}
const worldSheet = index => index < 8 ? Math.floor(index / 4) : 1 + Math.floor(index / 8);
const sheets = { world: {}, boss: {}, land: {}, legacy: {} };

function load(key, priority) {
  const image = new Image();
  const entry = { key, image, loaded: false, failed: false };
  image.decoding = 'async';
  image.fetchPriority = priority;
  entry.ready = new Promise(resolve => {
    function finish(ok) {
      image.onload = image.onerror = null;
      entry.loaded = ok;
      entry.failed = !ok;
      resolve(ok);
    }
    image.onload = async () => {
      try {
        // Do the WebP decode before the transition, not on its first frame.
        await image.decode?.();
        finish(image.naturalWidth > 0 && image.naturalHeight > 0);
      } catch {
        finish(false);
      }
    };
    image.onerror = () => finish(false);
    image.src = new URL('./assets/' + key + '.webp', import.meta.url);
  });
  return entry;
}

// Promotion never waits for the network. Renderers can draw an already
// decoded sheet immediately or watch its shared promise on a cold start.
export function stageSheet(kind, index, ahead = false) {
  const slots = sheets[kind];
  const key = kind === 'world' ? sceneKey(index) : kind === 'legacy'
    ? 'world-' + worldSheet(index) : kind + '-' + Math.floor(index / 8);
  const entry = [slots.active, slots.neighbor].find(item => item?.key === key && !item.failed)
    ?? load(key, ahead ? 'low' : 'high');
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
