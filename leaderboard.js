// Opt-in, community-reported scores. A signature identifies the browser that
// submitted the score, but a browser cannot attest to how a player typed it.
import { quotes } from './quotes.js';
import { generateSecretKey, getPublicKey, finalizeEvent, verifyEvent } from './vendor/nostr.min.js';

import { follow, limit, replicate, snapshot } from './score-relays.js';
const kind = 39127;
const board = 'io.github.alex-unnippillil.typequest/scores/v1';
const storageKey = 'typequest-public-scores-v1';
const now = () => Math.floor(Date.now() / 1000);
const filter = { kinds:[kind], '#d':[board], limit };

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
      const { secret, event, queued } = JSON.parse(raw);
      if (!Array.isArray(secret) || secret.length !== 32 ||
          secret.some(b => !Number.isInteger(b) || b < 0 || b > 255)) throw new Error();
      const id = getPublicKey(Uint8Array.from(secret));
      const previous = event?.pubkey === id ? decode(event) : undefined;
      if (event && !previous) throw new Error();
      const unsent = queued?.pubkey === id ? decode(queued) : undefined;
      if (queued && !unsent) throw new Error();
      return { secret, id, previous, unsent };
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

function entries(record, mine) {
  return record.scores.map(item => ({ ...item, mine: item.id === mine }));
}

// Never mix the local identity or an unconfirmed outbox entry into the
// global standings. A record must actually arrive on a read connection.
function rankings() {
  const latest = new Map();
  const mine = identity(false)?.id;
  let dirty = false, scores = [];
  return {
    collect(event) {
      if (!event || !newer(event,latest.get(event.pubkey)?.event)) return;
      const record = decode(event);
      if (!record) return;
      latest.set(event.pubkey,record);
      dirty = true;
    },
    rows() {
      if (dirty) {
        scores = [...latest.values()].flatMap(record=>entries(record,mine));
        dirty = false;
      }
      return scores;
    },
  };
}

export async function loadScores() {
  const list = rankings();
  await snapshot(filter, list.collect);
  return list.rows();
}

export function watchScores(notify) {
  const list = rankings();
  let state, timer;
  function queue() {
    timer ??= setTimeout(()=>{
      timer = null;
      notify(list.rows(),state);
    },60);
  }
  const close = follow(filter, event=>{ list.collect(event); queue(); }, status=>{
    state = status;
    queue();
  });
  return ()=>{ close(); clearTimeout(timer); };
}

// Only fields suitable for display leave the identity store.
export function sharedBest() {
  const player = identity(false);
  const saved = player?.unsent ?? player?.previous;
  if (!saved) return null;
  const last = saved.scores.at(-1);
  return { pending:!!player.unsent, name:last.name, level:last.level, wpm:last.wpm, count:saved.scores.length };
}

async function deliver({secret, id, previous}, record) {
  const event = record.event;
  // Stage the exact signed record before any network I/O. Even a tab being
  // closed between the ACK and the fresh read leaves a retryable submission.
  save({secret, event:previous?.event, queued:event});
  await replicate(event,filter,copy=>copy?.id===event.id && copy.pubkey===id && !!decode(copy));
  // A second tab in a browser without Web Locks might have advanced the
  // outbox. An older response must never clear that newer submission.
  if (identity(false)?.unsent?.event.id===event.id) save({secret,event});
  return entries(record,id);
}

async function publish(name, level, metrics) {
  const player = identity(true);
  const last = player.unsent ?? player.previous;
  const before = last?.scores.find(item=>item.level===level);
  if (before && !beats(before,metrics)) return deliver(player,last);
  const updated = (last?.best ?? []).filter(row=>row[0]!==level);
  updated.push([level,metrics.elapsed,metrics.errors]);
  const event = finalizeEvent({
    kind, tags:[['d',board]], created_at:Math.max(now(),(last?.event.created_at ?? 0)+1),
    content:JSON.stringify({name,best:updated}),
  },Uint8Array.from(player.secret));
  const record = decode(event);
  if (!record) throw new Error('Check your device clock and try again.');
  return deliver(player,record);
}

// Serialize updates so two submissions cannot overwrite one another's levels.
let pending = Promise.resolve();
function serialize(submit) {
  if (globalThis.navigator?.locks?.request) return navigator.locks.request(storageKey,submit);
  const next = pending.then(submit);
  pending = next.catch(()=>{});
  return next;
}

export function retryScores() {
  return serialize(async()=>{
    const player = identity(false);
    const last = player?.unsent ?? player?.previous;
    if (!last) throw new Error('No shared score was saved on this device.');
    return deliver(player,last);
  });
}

export async function publishScore(name, level, metrics) {
  const clean = alias(name);
  if (!clean) throw new Error('Use a nickname with at least one letter or number.');
  if (!eligible(level, metrics)) throw new Error('Finish a full quote at 90% accuracy or better and 1–300 WPM.');
  const {elapsed,errors,wpm,accuracy} = metrics;
  return serialize(()=>publish(clean,level,{elapsed,errors,wpm,accuracy}));
}
