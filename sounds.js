import { flowAt } from './rhythm.js';
import { streakTier, tiers } from './score.js';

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

// Reuse decoded transients at restrained gain. The last two are fired
// on visual contact so a paused assist cannot sound through a cut-in.
const cues={
  ready:['streak',.23,1.16], call:['start',.48,1.12],
  focus:['step',.25,1.19], weave:['streak',.34,1.32],
  linkImpact:['slash',.42,.98], finishImpact:['break',.54,1.12],
  empowered:['arrival',.51,1.14],
};

let enabled = true;
let context;
const buffers = {};
let previousKey = 0;
let lastMiss = -Infinity;
let lastTap;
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
  for (const [source, {gainNode}] of active) {
    if (!gainNode) continue;
    const now = context.currentTime;
    gainNode.gain.setTargetAtTime(0, now, 0.004);
    source.stop(now + 0.025);
  }
}

export function setSound(value) {
  enabled = Boolean(value);
  if (!enabled) {
    lastTap = null;
    for (const source of active.keys()) source.stop();
    active.clear();
  }
}

// Shape the existing switch attack only. A clean run tightens the sound,
// with a heavier spacebar and a little headroom for the same fourth beat
// as the weather. Both inputs come from gameplay so a rewind is immediate.
function articulate(source, gain, space, streak, rhythm) {
  const tier = streakTier(streak);
  const weight = tier / (tiers.length - 1);
  const beat = rhythm?.beat ?? 0;
  const accent = space || streak === tiers[tier][0] || (beat >= flowAt && beat % 4 === 0);
  const lift = .034 * weight + .026 * (rhythm?.flow ?? 0);
  source.playbackRate.value = 1 + (space ? lift * .5 : lift);
  gain.value = accent ? 1 : .8 + .1 * weight;

  // Even the longest tap ends within 80 ms. For very fast rolls or
  // bunched input events, release the last tail without delaying this key.
  const now = context.currentTime;
  if (lastTap && now < lastTap.end) {
    lastTap.gain.setTargetAtTime(0, now, .0015);
    lastTap.source.stop(now + .006);
  }
}

export function playSound(event, streak = 0, rhythm) {
  if (!enabled) return;
  // A device may disappear between resume and start. No audio failure
  // should unwind a keystroke or stop the arena clock.
  try { play(event,streak,rhythm); } catch { /* Keep playing silently. */ }
}

function play(event,streak,rhythm) {
  const cue=Object.hasOwn(cues,event) && cues[event];
  if (cue) event=cue[0];
  const scene = Object.hasOwn(sceneClips, event);
  if (Object.hasOwn(castClips, event) && !buffers.casts) event = 'streak';
  const cast = Object.hasOwn(castClips, event);
  const sprite = scene ? buffers.transition : cast ? buffers.casts : buffers.press;
  if (!enabled || !sprite) return;
  if (!context) unlock();
  if (!context || context.state!=='running') return;
  if (active.size>=24) {
    const oldest=active.keys().next().value;
    if (context.currentTime<active.get(oldest).end) oldest.stop();
    active.delete(oldest);
  }
  const tap = streak > 0 && (event === 'key' || event === 'space');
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
  const gainNode = scene || tap || cue ? context.createGain() : null;
  if (cue) {
    gainNode.gain.value=cue[1];
    source.playbackRate.value=cue[2];
  }
  if (tap) {
    articulate(source, gainNode.gain, event === 'space', streak, rhythm);
    lastTap = { source, gain: gainNode.gain, end: context.currentTime + duration / (1000 * source.playbackRate.value) };
  }
  source.connect(gainNode ?? context.destination);
  if (gainNode) gainNode.connect(context.destination);
  source.onended = () => {
    if (lastTap?.source === source) lastTap = null;
    active.delete(source);
  };
  source.start(0, offset / 1000, duration / 1000);
  active.set(source,{gainNode:scene ? gainNode : null,
    end:context.currentTime+duration/(1000*source.playbackRate.value)});
}
