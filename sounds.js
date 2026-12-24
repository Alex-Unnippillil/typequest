// Offsets and lengths in milliseconds within a single 24 kHz mono PCM file.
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

let enabled = true;
let context;
let sprite;
let previousKey = 0;
let lastMiss = -Infinity;
const active = new Set();

async function preload() {
  // Decode without opening an audio output before the first interaction.
  const response = await fetch(new URL('./audio/press.wav', import.meta.url));
  if (!response.ok) return;
  const bytes = await response.arrayBuffer();
  const decoder = new OfflineAudioContext(1, 1, 24000);
  sprite = await decoder.decodeAudioData(bytes);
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
  preload().catch(() => {});
  for (const event of ['keydown', 'pointerdown', 'touchend']) {
    window.addEventListener(event, unlock, { capture: true, passive: true });
  }
}

export function setSound(value) {
  enabled = Boolean(value);
  if (!enabled) {
    for (const source of active) source.stop();
    active.clear();
  }
}

export function playSound(event) {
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
  if (!Object.hasOwn(clips, event)) return;
  const [offset, duration] = clips[event];
  const source = context.createBufferSource();
  source.buffer = sprite;
  source.connect(context.destination);
  active.add(source);
  source.onended = () => active.delete(source);
  source.start(0, offset / 1000, duration / 1000);
}
