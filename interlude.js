import { cues, cutAt, drawJourney, duration, revealAt } from './journey.js';
import { playSound, stopSceneSounds } from './sounds.js';

// A single timeline owns the cut. Skipping before it loads the destination
// once, skipping afterwards preserves the already prepared Run and its clock.
export function createInterlude(root, draw = drawJourney) {
  const canvas = root.querySelector('canvas');
  const skipButton = root.querySelector('[data-action="skip"]');
  const lobby = root.querySelector('[data-action="lobby"]');
  const waiting = root.querySelector('.waiting');
  let current, frame, start, last, cut, arrived;

  function clear() {
    cancelAnimationFrame(frame);
    current = cut = null;
    root.hidden = true;
    waiting.hidden = true;
    canvas.hidden = true;
    // Release the large backing store between cutscenes.
    canvas.width = canvas.height = 1;
  }

  function cancel() {
    if (!current) return;
    clear();
    stopSceneSounds();
  }

  function prepare() {
    const commit = cut;
    cut = null;
    commit?.();
  }

  // Start the leap underneath the trailing edge of the travel shot.
  // Waiting for the last frame would briefly reveal an idle hero first.
  function arrive() {
    if (arrived || current.party) return;
    arrived=true;
    current.enter(start+revealAt);
  }

  function end(skipped) {
    if (!current || canvas.hidden) return;
    cancelAnimationFrame(frame);
    if (skipped) stopSceneSounds();
    if (current.receipt) {
      const open=current.receipt;
      clear();
      open();
      return;
    }
    if (current.party) {
      // Only the host's synchronized start can create the next timed Run.
      canvas.hidden = skipButton.hidden = true;
      waiting.hidden = false;
      return;
    }
    prepare();
    if (!skipped) arrive();
    clear();
  }

  function paint(now) {
    const ms = Math.max(last,now-start);
    if (ms>=(current.receipt ? 960 : duration)) return end(false);
    if (ms>=cutAt) {
      prepare();
      if (current.party && waiting.hidden) waiting.hidden = false;
    }
    if (ms>=revealAt) arrive();
    for (const [time,sound] of cues) {
      if (!current.receipt && last<time && time<=ms && ms-time<100) playSound(sound);
    }
    try {
      draw(canvas,ms,current);
    } catch (error) {
      // A missing 2D context or unsupported drawing command must never
      // strand a player between two playable passages.
      console.warn('Skipping the transition',error);
      return end(true);
    }
    last = ms;
    frame = requestAnimationFrame(paint);
  }

  function play(scene, animate, fromResults = false) {
    cancel();
    current = scene;
    arrived=false;
    cut = scene.party ? null : scene.prepare;
    start = performance.now() - (fromResults ? 850 : 0);
    last = fromResults ? 850 : -1;
    lobby.hidden = !scene.host;
    waiting.hidden = true;
    root.hidden = canvas.hidden = skipButton.hidden = false;
    if (scene.party) {
      waiting.querySelector(':scope > strong').textContent = scene.verdict;
      waiting.querySelector(':scope > span').textContent = scene.stats;
      waiting.querySelector(':scope > small').textContent = 'Next up · ' + scene.author;
    }
    if (!animate) return end(true);
    frame = requestAnimationFrame(paint);
  }

  return { play,cancel,skip:() => end(true),get active() { return current; } };
}
