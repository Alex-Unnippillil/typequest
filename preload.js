import { sprites } from './frames.js';

// The first chapter uses two four-scene panoramas. All other sheets have
// eight frames. Keep only the current and one neighboring sheet per kind.
export const worldSheet = index => index < 8 ? Math.floor(index / 4) : 1 + Math.floor(index / 8);
const sheets = { world: {}, boss: {}, land: {} };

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
  const key = kind + '-' + (kind === 'world' ? worldSheet(index) : Math.floor(index / 8));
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
    const ready = await Promise.all(Object.keys(sheets).map(kind => stageSheet(kind, index, true).ready));
    return ready.every(Boolean);
  } catch {
    // A prefetch failure must never block the next round.
    return false;
  }
}
