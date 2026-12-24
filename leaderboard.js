// Opt-in, community-reported scores. A signature identifies the browser that
// submitted the score, but a browser cannot attest to how a player typed it.
import { quotes } from './quotes.js';
import { generateSecretKey, getPublicKey, finalizeEvent, verifyEvent } from './vendor/nostr.min.js';

const relays = ['wss://relay.primal.net', 'wss://relay.nostr.net', 'wss://relay.damus.io', 'wss://nostr.oxtr.dev'];
const kind = 39127;
const board = 'io.github.alex-unnippillil.typequest/scores/v1';
const storageKey = 'typequest-public-scores-v1';
const now = () => Math.floor(Date.now() / 1000);
const limit = 250;

function alias(value) {
  if (typeof value !== 'string') return '';
  const clean = value.slice(0, 120).normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '').replace(/ +/g, ' ').trim();
  const short = Array.from(clean).slice(0, 20).join('').trim();
  return /[\p{L}\p{N}]/u.test(short) ? short : '';
}

// Only the timing and error count are transmitted for a known, full quotation.
// Derive the same integers as Run.metrics rather than trusting reported speeds.
function score(level, elapsed, errors) {
  if (!Number.isInteger(level) || level < 0 || level >= quotes.length ||
      !Number.isFinite(elapsed) || elapsed < 500 || elapsed > 86_400_000 ||
      !Number.isInteger(errors) || errors < 0) return null;
  const length = quotes[level].text.length;
  const wpm = Math.round(length * 12000 / elapsed);
  const accuracy = Math.floor(100 * length / (length + errors));
  if (wpm < 1 || wpm > 300 || accuracy < 90) return null;
  return { level, elapsed, wpm, accuracy };
}

export function eligible(level, metrics) {
  const result = score(level, metrics?.elapsed, metrics?.errors);
  return !!result && metrics.correct === quotes[level].text.length &&
    result.wpm === metrics.wpm && result.accuracy === metrics.accuracy;
}

function decode(event) {
  if (event?.kind !== kind || !Number.isSafeInteger(event.created_at) ||
      event.created_at < 1 || event.created_at > now() + 120 ||
      !Array.isArray(event.tags) || event.tags.length !== 1 ||
      !Array.isArray(event.tags[0]) || event.tags[0].length !== 2 ||
      event.tags[0][0] !== 'd' || event.tags[0][1] !== board ||
      typeof event.content !== 'string' || event.content.length > 4096) return;
  try {
    const { name, best } = JSON.parse(event.content);
    if (!name || name !== alias(name) || !Array.isArray(best) ||
        best.length === 0 || best.length > quotes.length) return;
    const seen = new Set(), scores = [];
    for (const row of best) {
      if (!Array.isArray(row) || row.length !== 3 || seen.has(row[0])) return;
      const value = score(...row);
      if (!value) return;
      seen.add(row[0]);
      scores.push({ ...value, id: event.pubkey, name });
    }
    if (verifyEvent(event)) return { event, best, scores };
  } catch { /* Discard malformed public records. */ }
}

function newer(candidate, previous) {
  return Number.isSafeInteger(candidate.created_at) && typeof candidate.id === 'string' &&
    (!previous || candidate.created_at > previous.created_at ||
      (candidate.created_at === previous.created_at && candidate.id < previous.id));
}

function beats(before, after) {
  if (before.wpm !== after.wpm) return after.wpm > before.wpm;
  if (before.accuracy !== after.accuracy) return after.accuracy > before.accuracy;
  return after.elapsed < before.elapsed;
}

function save(data) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
  } catch {
    throw new Error('Enable browser storage to keep your leaderboard identity.');
  }
}

function identity(create) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const { secret, event } = JSON.parse(raw);
      if (!Array.isArray(secret) || secret.length !== 32 ||
          secret.some(b => !Number.isInteger(b) || b < 0 || b > 255)) throw new Error();
      const id = getPublicKey(Uint8Array.from(secret));
      const previous = event?.pubkey === id ? decode(event) : undefined;
      if (event && !previous) throw new Error();
      return { secret, id, previous };
    }
  } catch {
    if (create) throw new Error('Your leaderboard identity is unavailable. Check browser storage.');
    return;
  }
  if (!create) return;
  const secret = generateSecretKey();
  const data = { secret: Array.from(secret) };
  save(data);
  return { ...data, id: getPublicKey(secret) };
}

function exchange(url, outgoing, receive) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const sub = 'scores';
    let count = 0, finished = false;
    const timer = setTimeout(() => finish(false), 8500);
    function finish(ok) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (!outgoing && ws.readyState === 1) ws.send(JSON.stringify(['CLOSE', sub]));
      ws.close();
      if (ok) resolve();
      else reject(new Error('Relay unavailable'));
    }
    ws.onopen = () => {
      const frame = outgoing ? ['EVENT', outgoing] :
        ['REQ', sub, { kinds: [kind], '#d': [board], limit }];
      ws.send(JSON.stringify(frame));
    };
    ws.onerror = ws.onclose = () => finish(false);
    ws.onmessage = ({ data }) => {
      if (finished) return;
      if (++count > limit + 10) return finish(false);
      if (typeof data !== 'string' || data.length > 8192) return;
      let frame;
      try { frame = JSON.parse(data); } catch { return; }
      if (!Array.isArray(frame)) return;
      const [type, target, value] = frame;
      if (outgoing) {
        if (type === 'OK' && target === outgoing.id) finish(value === true);
      } else if (target === sub) {
        if (type === 'EVENT') receive(value);
        if (type === 'EOSE' || type === 'CLOSED') finish(type === 'EOSE');
      }
    };
  });
}

function entries(record, mine) {
  return record.scores.map(item => ({ ...item, mine: item.id === mine }));
}

export async function loadScores() {
  const latest = new Map();
  const collect = event => {
    if (!event || !newer(event, latest.get(event.pubkey)?.event)) return;
    const record = decode(event);
    if (record) latest.set(event.pubkey, record);
  };
  const results = await Promise.allSettled(relays.map(url => exchange(url, null, collect)));
  if (!results.some(result => result.status === 'fulfilled')) {
    throw new Error('The leaderboard is offline. Try again shortly.');
  }
  // Include our last acknowledged score while replicas catch up.
  const player = identity(false);
  if (player?.previous) collect(player.previous.event);
  return [...latest.values()].flatMap(record => entries(record, player?.id));
}

async function publish(name, level, metrics) {
  const { secret, id, previous } = identity(true);
  const best = previous?.best ?? [];
  const before = previous?.scores.find(item => item.level === level);
  if (before && !beats(before, metrics)) return entries(previous, id);
  const updated = best.filter(row => row[0] !== level);
  updated.push([level, metrics.elapsed, metrics.errors]);
  const event = finalizeEvent({
    kind, tags: [['d', board]], created_at: Math.max(now(), (previous?.event.created_at ?? 0) + 1),
    content: JSON.stringify({ name, best: updated }),
  }, Uint8Array.from(secret));
  try {
    // Return promptly on the first positive acknowledgement. Other relays get
    // the identical signed event and finish independently within their timeout.
    await Promise.any(relays.map(url => exchange(url, event)));
  } catch {
    throw new Error('No relay confirmed your score. Check your connection and try again.');
  }
  save({ secret, event });
  return entries(decode(event), id);
}

// Serialize updates so two submissions cannot overwrite one another's levels.
let pending = Promise.resolve();
export async function publishScore(name, level, metrics) {
  const clean = alias(name);
  if (!clean) throw new Error('Use a nickname with at least one letter or number.');
  if (!eligible(level, metrics)) throw new Error('Finish a full quote at 90% accuracy or better and 1–300 WPM.');
  const { elapsed, errors, wpm, accuracy } = metrics;
  const submit = () => publish(clean, level, { elapsed, errors, wpm, accuracy });
  if (globalThis.navigator?.locks?.request) return navigator.locks.request(storageKey, submit);
  const next = pending.then(submit);
  pending = next.catch(() => {});
  return next;
}
