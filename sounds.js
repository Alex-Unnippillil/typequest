// Offsets and lengths in milliseconds within each 24 kHz mono PCM file.
// Different switch recordings give fast runs a little natural variation.
const clips = {
  key1: [0, 78],
  key2: [78, 72],
  key3: [150, 80],
  space: [230, 80],
  start: [310, 220],
  miss: [530, 300],
  streak: [830, 200],
  level: [1030, 1090],
};

const sceneClips = {
  slash: [0, 450],
  break: [450, 750],
  arrival: [1200, 550],
  step: [1750, 300],
};

const castClips = {
  vanguard: [0, 320],
  arcanist: [320, 440],
  ranger: [760, 340],
};

let enabled = true;
let context;
const buffers = {};
let previousKey = 0;
let lastMiss = -Infinity;
const active = new Map();

async function preload(name, priority) {
  // Decode without opening an audio output before the first interaction.
  const response = await fetch(new URL(`./audio/${name}.wav`, import.meta.url), { priority });
  if (!response.ok) return;
  const bytes = await response.arrayBuffer();
  const decoder = new OfflineAudioContext(1, 1, 24000);
  buffers[name] = await decoder.decodeAudioData(bytes);
}

function unlock() {
  if (!enabled) return;
  try {
    context ??= new AudioContext({ latencyHint: 'interactive' });
    if (context.state !== 'running') context.resume().catch(() => {});
  } catch {
    // A denied audio device must never interrupt a typing run.
  }
}

if (typeof window !== 'undefined' && window.AudioContext && window.OfflineAudioContext) {
  // A slow or unavailable cinematic sprite must never delay the first keys.
  preload('press', 'high').catch(() => {});
  preload('transition', 'low').catch(() => {});
  preload('casts', 'low').catch(() => {});
  for (const event of ['keydown', 'pointerdown', 'touchend']) {
    window.addEventListener(event, unlock, { capture: true, passive: true });
  }
}

export function stopSceneSounds() {
  // On a skip, release only the cutscene cues. A key can land in the same frame.
  for (const [source, gainNode] of active) {
    if (!gainNode) continue;
    const now = context.currentTime;
    gainNode.gain.setTargetAtTime(0, now, 0.004);
    source.stop(now + 0.025);
  }
}

export function setSound(value) {
  enabled = Boolean(value);
  if (!enabled) {
    for (const source of active.keys()) source.stop();
    active.clear();
  }
}

export function playSound(event) {
  const scene = Object.hasOwn(sceneClips, event);
  if (Object.hasOwn(castClips, event) && !buffers.casts) event = 'streak';
  const cast = Object.hasOwn(castClips, event);
  const sprite = scene ? buffers.transition : cast ? buffers.casts : buffers.press;
  if (!enabled || !sprite) return;
  if (!context) unlock();
  if (!context || context.state === 'closed') return;
  if (event === 'key') {
    previousKey = (previousKey + 1 + Math.floor(Math.random() * 2)) % 3;
    event = 'key' + (previousKey + 1);
  }
  if (event === 'miss') {
    const now = performance.now();
    if (now - lastMiss < 160) return;
    lastMiss = now;
  }
  const catalogue = scene ? sceneClips : cast ? castClips : clips;
  if (!Object.hasOwn(catalogue, event)) return;
  const [offset, duration] = catalogue[event];
  const source = context.createBufferSource();
  source.buffer = sprite;
  const gainNode = scene ? context.createGain() : null;
  source.connect(gainNode ?? context.destination);
  if (gainNode) gainNode.connect(context.destination);
  active.set(source, gainNode);
  source.onended = () => active.delete(source);
  source.start(0, offset / 1000, duration / 1000);
}
