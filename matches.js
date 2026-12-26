import { openRoom } from './rooms.js';
import { quotes } from './quotes.js';
import { splitPassage } from './engine.js';
import { runeTargets } from './runes.js';
import { standings } from './versus.js';
import { heroFor } from './heroes.js';

const version = 6;
const intermission = 3400;
const seriesIntermission = 5200;
const validHero = id => heroFor(id).id === id;
const guestId = id => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const validLevel = n => integer(n, 0, quotes.length - 1);
const validSettings = s => validLevel(s.level) && ['versus', 'coop'].includes(s.mode) &&
  typeof s.clash === 'boolean' && (!s.clash || s.mode === 'versus') &&
  [1,3,5].includes(s.format) && (s.format === 1 || (s.mode === 'versus' && !s.continuous)) &&
  integer(s.maxPlayers, 1, 4) && integer(s.countdown, 0, 10) && typeof s.continuous === 'boolean';

function cleanName(value) {
  if (typeof value !== 'string') return '';
  return Array.from(value.slice(0, 120).normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N} _.'-]/gu, '').trim().replace(/ +/g, ' ')).slice(0, 20).join('');
}
function player(id, name, hero, wins = 0, roundWins = 0) {
  return { id, name, hero, wins, roundWins, score: null, left: false };
}
function readRoster(message, self) {
  const {players:data, format, seriesRound, advancing, maxPlayers, continuous, action} = message;
  const active = format > 1 && (advancing || action === 'sync');
  if (!Array.isArray(data) || !integer(data.length, active ? 2 : 1, maxPlayers)) return;
  if (advancing && !continuous && !active) return;
  // Sync repeats the entire scoreboard so a lost lobby frame is recoverable.
  // An opening sync must have a fresh tally. No active seat can have won yet.
  if (active && advancing) {
    if (!integer(seriesRound, 2, message.round)) return;
  } else if (seriesRound !== (active ? 1 : 0)) return;
  const maxWins = active && advancing ? Math.floor(format / 2) : 0;
  const ids = new Set();
  const roster = [];
  for (const [i, p] of data.entries()) {
    if (!p || (i === 0 ? p.id !== 'host' : !guestId(p.id)) || ids.has(p.id) ||
        !cleanName(p.name) || !validHero(p.hero) || !integer(p.wins,0,Number.MAX_SAFE_INTEGER) ||
        !integer(p.roundWins,0,Math.min(maxWins,p.wins))) return;
    ids.add(p.id);
    roster.push(player(p.id, cleanName(p.name), p.hero, p.wins, p.roundWins));
  }
  if (active && roundsWon(roster) >= seriesRound) return;
  if (ids.has(self)) return roster;
}

// The room generation, displayed round and passage are distinct. Draws
// advance the first two but only decisive rounds advance the passage.
const roundsWon = roster => roster.reduce((n,p) => n + p.roundWins, 0);
function seriesFor(match, round) {
  if (!round) return null;
  const startLevel = (match.level + quotes.length - roundsWon(match.players)) % quotes.length;
  const history = round > 1 && match.series?.startLevel === startLevel ? match.series.history : [];
  return {round, startLevel, target:Math.ceil(match.format / 2), champion:null, history};
}

// An advancing sync can overtake the result and all its retries. Restore
// only that missing map, using the already validated roster and win tally.
// This is a receipt, never a second award, finisher or XP event.
function recoverRound(match, scores) {
  const {round, history, startLevel} = match.series;
  if (history.length !== round - 2 || !Array.isArray(scores) || scores.length !== match.players.length) return;
  const previous = history.at(-1)?.players ?? [];
  const level = (startLevel + roundsWon(previous)) % quotes.length;
  const text = quotes[level].text;
  const check = match.clash ? {targets:runeTargets(level,text)} : null;
  const players = match.players.map((p,i) => ({
    ...p, score:scores[i] === null ? null : readScore(scores[i],text.length,null,check,true),
  }));
  if (players.some(p => p.score === undefined)) return;
  const {winners, victor} = standings(players,text.length,match.clash,true);
  if (!winners.length || players.some((p,i) =>
    p.roundWins !== (previous[i]?.roundWins ?? 0) + Number(victor?.index === i))) return;
  history.push({round:round-1, level, players});
}

// A coalesced update can cross several words, or undo and retype one.
// Only targets above the lowest reachable caret can have a new time.
function readRunes(runes = [], score, previous, floor, check, snapshot) {
  const count = check.targets.filter(t => t.end <= score.correct).length;
  if (!Array.isArray(runes) || runes.length !== count) return;
  const latest = Math.max(1, Math.round(score.elapsed));
  const missed = new Set(previous && check.missed);
  let earliest = 1;
  for (let i = 0; i < count; i++) {
    const time = runes[i];
    if (time !== previous?.runes[i]) {
      if (check.targets[i].end <= floor) return;
      // Later words must also be retyped after a changed checkpoint.
      earliest = Math.max(earliest, Math.round(previous?.elapsed ?? 0));
    }
    if (time === 0) missed.add(i);
    else {
      if (missed.has(i) || !integer(time, earliest, latest)) return;
      earliest = time;
    }
  }
  // A mistake survives rewinding past the word, even when the current
  // packet no longer includes its result. Keep this history off the wire.
  if (missed.size > score.errors) return;
  if (!snapshot) check.missed = missed;
  return runes.slice();
}

// Metrics only. Never forward the user's key events or any extra message fields.
function readScore(data, limit, previous, check, snapshot = false) {
  if (!data || (!snapshot && previous?.correct === limit)) return;
  const { correct, elapsed, longest = 0, streak = 0, errors = 0, erased = 0 } = data;
  // Only an increased deletion count can move a live seat backwards.
  // The counter is cumulative since intermediate updates can be coalesced.
  const prior = previous?.erased ?? 0;
  if (!integer(erased,prior,1_000_000) || !integer(errors,previous?.errors ?? 0,1_000_000)) return;
  const deleted = erased - prior;
  const floor = Math.max(0,(previous?.correct ?? 0) - deleted);
  if (!integer(correct, floor, limit) || !integer(data.wpm, 0, 10000) ||
      !integer(data.accuracy, 0, 100) || !Number.isFinite(elapsed) || elapsed < (previous?.elapsed ?? 0) ||
      (correct === limit && elapsed <= 0) || elapsed > 86_400_000 ||
      !integer(longest, Math.max(0,(previous?.longest ?? 0) - deleted), correct) ||
      !integer(streak, 0, longest)) return;
  if (!snapshot && previous && !deleted && previous.correct === correct && previous.errors === errors) return;
  // Cumulative animation cues survive progress coalescing and Backspace.
  // They never affect another seat's health or ranking.
  const { specials = previous?.specials ?? 0, overdrives = previous?.overdrives ?? 0,
    charged = previous?.charged ?? false } = data;
  if (!integer(specials, previous?.specials ?? 0, correct + erased) ||
      !integer(overdrives, previous?.overdrives ?? 0, correct + erased) || typeof charged !== 'boolean') return;
  // Use Run.metrics rounding on every peer. Advertised WPM and accuracy are
  // redundant display fields, never the basis for a duel result.
  const wpm = elapsed >= 500 ? Math.round(correct * 12000 / elapsed) : 0;
  const accuracy = errors ? Math.floor(100 * correct / (correct + errors)) : 100;
  const clean = { correct, wpm, accuracy, elapsed, longest, streak, errors, specials, overdrives, charged };
  if (integer(data.charge,0,12)) clean.charge = data.charge;
  if (erased) clean.erased = erased;
  // Optional campaign-style bonus points never decide a duel.
  if (correct === limit && integer(data.points,0,limit*600+1500)) clean.points=data.points;
  if (check) {
    clean.runes = readRunes(data.runes, clean, previous, floor, check, snapshot);
    if (!clean.runes) return;
    if (previous?.correct === limit) {
      if (deleted || elapsed !== previous.elapsed || errors !== previous.errors) return;
      return previous;
    }
  }
  return clean;
}

export class Match {
  constructor({ id, name, hero, mode = 'versus', clash = false, format = 1, level = 0, maxPlayers = 4, countdown = 3, continuous = false, peer = false, backup, ui }) {
    this.host = !id;
    this.peer = peer;
    this.ui = ui;
    this.name = cleanName(name) || (this.host ? 'Host' : 'Guest');
    this.hero = heroFor(hero).id;
    this.mode = mode;
    this.clash = mode === 'versus' && clash;
    this.format = mode === 'coop' ? 1 : format;
    this.series = null;
    this.nextLevel = null;
    this.level = level;
    this.maxPlayers = maxPlayers;
    this.countdown = countdown;
    this.continuous = this.format === 1 && continuous;
    this.advancing = false;
    this.round = this.host ? 1 : 0;
    this.state = 'joining';
    this.pending = new Map();
    this.started = null;
    this.finishBy = null;
    this.players = this.host ? [player('host', this.name, this.hero)] : [];
    this.room = openRoom({
      id, peer, backup,
      onMessage: (message, from) => this.receive(message, from),
      onStatus: (status, reason) => this.status(status, reason),
      onNetwork: retrying => {
        this.reconnecting = retrying;
        this.ui.network?.(retrying);
      },
      onEnter: key => this.expect(key),
      onLeave: key => this.depart(key),
    });
  }
  get title() { return this.mode === 'coop' ? 'Co-op' : this.clash ? 'Rune Clash' : 'Versus'; }
  get invite() {
    const {inviteBase,id,backup}=this.room;
    return inviteBase+'#room='+id+(backup ? '&backup='+backup : '')+(this.peer ? '&direct=1' : '');
  }
  get index() { return this.players.findIndex(p => p.id === this.room.self); }
  passage(index) { return splitPassage(quotes[this.level].text, this.mode, index, this.players.length); }
  get text() { return this.passage(this.index); }
  lengthFor(index) { return this.passage(index).length; }

  send(action, fields = {}, to) {
    try {
      if (this.room.send({ round: this.round, action, ...fields }, to)) return this.state !== 'closed';
    } catch {
      // A direct channel can close just before a send.
    }
    this.fail('Connection lost.');
    return false;
  }
  clearRound(advancing = false) {
    clearTimeout(this.deadline);
    clearTimeout(this.flush);
    clearTimeout(this.retry);
    this.started = null;
    this.finishBy = null;
    this.unconfirmed = null;
    this.snapshot = null;
    this.runeChecks = null;
    if (!advancing) this.nextLevel = null;
    this.advancing = advancing;
    this.mine = null;
    this.finalConfirmed = false;
    this.lastSent = -Infinity;
  }
  waitForStart(extra = 0) {
    clearTimeout(this.deadline);
    this.deadline = setTimeout(() => this.fail('The host did not start the game.'), 18_000 + extra);
  }
  close() {
    this.state = 'closed';
    this.clearRound();
    for (const timer of this.pending.values()) clearTimeout(timer);
    this.pending.clear();
    this.room.close();
  }
  fail(reason) {
    if (this.state === 'closed') return;
    this.close();
    this.ui.error(reason || 'Connection lost.');
  }
  status(status, reason) {
    if (status === 'waiting') {
      if (!validSettings(this)) return this.fail('Invalid room settings.');
      this.state = 'lobby';
      this.ui.lobby();
    } else if (status === 'connected') {
      if (!this.send('join', { version, name: this.name, hero: this.hero })) return;
      this.deadline = setTimeout(() => this.fail('The host did not respond.'), 15_000);
    } else this.fail(reason);
  }

  // Transport seats have short admission deadlines. A guest cannot reserve a
  // slot forever by opening a connection without completing the join.
  expect(id) {
    this.pending.set(id, setTimeout(() => {
      this.pending.delete(id);
      this.room.drop(id, 'Join timed out. Try your invite again.');
    }, 12_000));
  }
  uniqueName(value, id) {
    const base = cleanName(value) || (id === 'host' ? 'Host' : 'Guest');
    let name = base, suffix = 2;
    while (this.players.some(p => p.id !== id && p.name.toLowerCase() === name.toLowerCase())) {
      name = Array.from(base).slice(0, 18).join('') + ' ' + suffix++;
    }
    return name;
  }
  admit(id, message) {
    if (!this.pending.has(id)) return;
    clearTimeout(this.pending.get(id));
    this.pending.delete(id);
    if (message.version !== version) return this.room.drop(id, 'Game versions differ. Refresh both pages.');
    if (this.state !== 'lobby' || this.advancing) return this.room.drop(id, 'A round is in progress. Try again when the host opens the lobby.');
    if (this.players.length >= this.maxPlayers) return this.room.drop(id, 'This room is full.');
    if (!validHero(message.hero)) return this.room.drop(id, 'Unknown hero. Refresh the game and try again.');
    this.players.push(player(id, this.uniqueName(message.name, id), message.hero));
    this.publish();
  }
  lineup() {
    const { mode, clash, format, level, maxPlayers, countdown, continuous, advancing } = this;
    return {
      version, level, mode, clash, format, maxPlayers, countdown, continuous, advancing,
      seriesRound: this.series?.round ?? 0,
      players: this.players.map(({ id, name, hero, wins, roundWins }) => ({ id, name, hero, wins, roundWins })),
    };
  }
  publish(reason = '') {
    if (!this.send('lobby', { ...this.lineup(), reason })) return false;
    this.ui.lobby(reason);
    return true;
  }
  configure(changes) {
    if (this.state !== 'lobby' || this.advancing || (changes.hero !== undefined && !validHero(changes.hero))) return false;
    if (!this.host) {
      const name = cleanName(changes.name);
      if (!name && !changes.hero) return false;
      return this.send('rename', { name, hero: changes.hero });
    }
    const { mode = this.mode, clash = mode === 'versus' && this.clash, level = this.level, countdown = this.countdown,
      maxPlayers = this.maxPlayers, format = mode === 'coop' ? 1 : this.format,
      continuous = format === 1 && mode === this.mode && this.continuous } = changes;
    const next = { mode, clash, format, level, countdown, maxPlayers, continuous };
    if (!validSettings(next) || maxPlayers < this.players.length) return false;
    Object.assign(this, next);
    if (changes.hero) this.hero = this.players[0].hero = changes.hero;
    if (cleanName(changes.name)) this.name = this.players[0].name = this.uniqueName(changes.name, 'host');
    return this.publish();
  }
  kick(id) {
    if (!this.host || this.state !== 'lobby' || !guestId(id) || !this.players.some(p => p.id === id)) return false;
    this.room.drop(id, 'The host removed you from the room.');
    this.depart(id);
    return true;
  }
  depart(id) {
    clearTimeout(this.pending.get(id));
    this.pending.delete(id);
    this.unconfirmed?.delete(id);
    const index = this.players.findIndex(p => p.id === id);
    if (index < 1 || this.players[index].left) return;
    const p = this.players[index];
    p.left = true;
    const reason = p.name + ' left the room.';
    if (this.series && !this.series.champion) {
      return this.reset(this.level, reason + ' Series stopped. Start a new match with the remaining players.');
    }
    if (this.state === 'lobby') {
      this.players.splice(index, 1);
      return this.publish(reason);
    }
    if (this.advancing || this.state === 'sync' || (this.state === 'playing' &&
        (performance.now() < this.started || (this.mode === 'coop' && p.score?.correct !== this.lengthFor(index))))) {
      return this.reset(this.level, reason + ' Start again with the remaining players.');
    }
    this.send('left', { id });
    if (this.state === 'playing') {
      this.ui.progress();
      this.settle();
    }
  }

  // Each lobby generation has a new round number. This also invalidates any
  // old score update arriving after a host reset or a co-op interruption.
  reset(level = this.level, reason = '', advancing = false) {
    if (!this.host || ['closed','joining'].includes(this.state) || !validLevel(level)) return false;
    if (advancing && (!this.advancing || level !== this.nextLevel)) return false;
    // An immediate rematch can beat the first retry. Replay any outstanding
    // result before the lobby message changes the round number.
    if (this.unconfirmed?.size && !this.replayResults()) return false;
    const nextRound = advancing && this.series ? this.series.round + 1 : 0;
    this.clearRound(advancing);
    this.level = level;
    this.round++;
    this.state = 'lobby';
    this.players = this.players.filter(p => !p.left)
      .map(p => player(p.id, p.name, p.hero, p.wins, nextRound ? p.roundWins : 0));
    this.series = seriesFor(this, nextRound);
    return this.publish(reason);
  }
  start() {
    if (!this.host || !['lobby','done'].includes(this.state)) return false;
    if (this.state === 'done' && !this.reset()) return false;
    this.clearRound(this.advancing);
    if (this.players.length === 1) {
      this.begin(this.countdown * 1000);
      return true;
    }
    if (this.format > 1 && !this.series) this.series = seriesFor(this, 1);
    this.state = 'sync';
    this.transit = new Map();
    this.ui.lobby();
    this.pingAt = performance.now();
    // Reassert the final seats, heroes and passage before measuring delays.
    // No client should start with a stale lobby or type the wrong co-op slice.
    const lineup = this.lineup();
    // The optional repair payload stays the size of one round, even after
    // multiple draws. Names, heroes and tallies are already in the lineup.
    const last = this.series?.history.at(-1);
    if (last) lineup.previousScores = last.players.map(p => p.score);
    if (!this.send('sync', lineup)) return false;
    this.deadline = setTimeout(() => this.reset(this.level, 'A player did not respond. Check the roster and try again.'), 10_000);
    return true;
  }
  pong(id) {
    if (this.transit.has(id)) return;
    this.transit.set(id, Math.min(1000, (performance.now() - this.pingAt) / 2));
    if (this.transit.size !== this.players.length - 1) return;
    const ms = this.countdown * 1000;
    const delays = this.players.map(p => Math.max(0, ms - (this.transit.get(p.id) || 0)));
    if (this.send('start', { delays })) this.begin(ms);
  }
  begin(delay) {
    clearTimeout(this.deadline);
    this.advancing = false;
    this.nextLevel = null;
    if (this.clash && this.players.length > 1) {
      const targets = runeTargets(this.level, this.text);
      this.runeChecks = this.players.map(() => ({ targets }));
    }
    this.state = 'playing';
    this.started = performance.now() + delay;
    this.ui.start(this.level, this.started);
  }

  // Keep local feedback immediate. Coalesce network updates to ~12 Hz while
  // always sending the final character and the first progress update promptly.
  update(metrics) {
    if (this.state !== 'playing' || this.mine || performance.now() < this.started) return;
    if (this.finishBy && performance.now() >= this.finishBy) {
      if (this.host) this.settle(true);
      return;
    }
    const me = this.players[this.index];
    const length = this.text.length;
    const score = readScore(metrics, length, me.score, this.runeChecks?.[this.index]);
    if (!score) return;
    me.score = score;
    if (score.correct === length) this.mine = score;
    const wait = 80 - (performance.now() - this.lastSent);
    clearTimeout(this.flush);
    const push = () => {
      this.lastSent = performance.now();
      if (!this.send('score', { id: me.id, score })) return;
      if (this.host) {
        // The host may close the duel synchronously on its own last key.
        // Paint the new guard and progress before handing over to results.
        if (this.mine && this.mode === 'versus' && this.players.length > 1) this.ui.progress();
        this.settle();
      } else if (this.mine) this.resendFinal(me.id, score);
    };
    if (this.mine || wait <= 0) push();
    else this.flush = setTimeout(push, wait);
  }
  // Ordered transports already retry. A final score is also confirmed at the
  // match layer by the host's echo or the authoritative end-of-round snapshot.
  resendFinal(id, score, delay = 1000) {
    this.retry = setTimeout(() => {
      if (this.state === 'playing' && this.mine === score && this.send('score', { id, score })) {
        this.resendFinal(id, score, Math.min(delay * 2, 8000));
      }
    }, delay);
  }
  score(id, metrics) {
    if (this.state !== 'playing' || (this.host && performance.now() < this.started)) return;
    const index = this.players.findIndex(p => p.id === id);
    if (index < 0 || this.players[index].left) return;
    const length = this.lengthFor(index);
    if (index === this.index) {
      if (!this.host && this.mine && metrics?.correct === length) {
        const check = this.runeChecks?.[index];
        if (check && !readScore(metrics, length, this.mine, check, true)) return;
        clearTimeout(this.retry);
        this.finalConfirmed = true;
      }
      return;
    }
    if (this.host && this.finishBy && performance.now() >= this.finishBy) return this.settle(true);
    const previous = this.players[index].score;
    if (this.host && previous?.correct === length && metrics?.correct === length) {
      // An echo was lost. Confirm only the already locked result.
      return this.send('score', { id, score: previous }, id);
    }
    const score = readScore(metrics, length, previous, this.runeChecks?.[index]);
    if (!score) return;
    this.players[index].score = score;
    if (this.host && !this.send('score', { id, score })) return;
    this.ui.progress();
    if (this.host) this.settle();
  }
  settle(expired = false) {
    if (!this.host || this.state !== 'playing') return;
    const complete = (p, i) => p.score?.correct === this.lengthFor(i);
    if (!expired && !this.players.every((p, i) => (this.mode === 'versus' && p.left) || complete(p, i))) {
      if (this.mode !== 'versus' || this.finishBy || this.players.length === 1) return;
      const first = this.players.find(complete);
      if (!first) return;
      // Give everyone else one more run's worth of time. Only the host can
      // close the round. Send an offset, since performance.now origins differ.
      const grace = Math.max(30, Math.min(90, Math.ceil(first.score.elapsed / 1000))) * 1000;
      this.finishBy = performance.now() + grace;
      if (!this.send('grace', { until: this.finishBy - this.started })) return;
      this.deadline = setTimeout(() => this.settle(true), grace);
      return this.ui.progress();
    }
    const results = this.players.map(({ id, score, left }) => ({ id, score, left }));
    const snapshot = { results, expired };
    if (!this.send('done', snapshot)) return;
    this.completeRound(snapshot);
  }
  replayResults() {
    for (const id of this.unconfirmed) {
      if (!this.send('done', this.snapshot, id)) return false;
    }
    return true;
  }
  confirmResults(delay = 1000) {
    if (!this.unconfirmed?.size) return;
    this.retry = setTimeout(() => {
      if (this.state === 'done' && this.replayResults()) this.confirmResults(Math.min(delay * 2, 8000));
    }, delay);
  }
  acceptResults({ results, expired }) {
    if (!Array.isArray(results) || results.length !== this.players.length || typeof expired !== 'boolean' ||
        (expired && (this.mode !== 'versus' || this.players.length < 2))) return;
    // Validate all seats before mutating any of them. A missed progress packet
    // is harmless and an unconfirmed last-second local edit cannot split ranks.
    const seats = [];
    let finished = 0;
    for (const [i, row] of results.entries()) {
      if (!row || row.id !== this.players[i].id || typeof row.left !== 'boolean' ||
          (row.left && (this.series || i === this.index || i === 0))) return;
      const length = this.lengthFor(i);
      const check = this.runeChecks?.[i];
      // A local edit can miss the host's deadline. In that case the last
      // accepted partial score takes precedence over our unsent changes.
      const pending = expired && i === this.index && !this.finalConfirmed && row.score?.correct !== length;
      const previous = check && !pending ? this.players[i].score : null;
      if (previous && row.score === null) return;
      const score = row.score === null ? null : readScore(row.score, length, previous, check, true);
      if (score === undefined) return;
      if (score?.correct === length) finished++;
      else if (this.mode === 'coop' || (!expired && !row.left)) return;
      seats.push({ ...this.players[i], score, left: row.left });
    }
    if (!finished || !this.send('received')) return;
    this.players = seats;
    this.mine = seats[this.index].score?.correct === this.text.length ? seats[this.index].score : null;
    this.ui.progress();
    this.completeRound();
  }
  completeRound(snapshot) {
    clearTimeout(this.deadline);
    clearTimeout(this.retry);
    clearTimeout(this.flush);
    this.finishBy = null;
    this.state = 'done';
    // The same accepted seats decide both the receipt and the room series.
    // A replay of 'done' only sends an acknowledgement, never another win.
    if (this.mode==='versus' && this.players.length>1) {
      const {victor}=standings(this.players,this.text.length,this.clash,true);
      if (victor) {
        victor.player.wins++;
        if (this.series) {
          victor.player.roundWins++;
          if (victor.player.roundWins === this.series.target) this.series.champion = victor.player.id;
        }
      }
      if (this.series) {
        // Preserve seat order and post-award crowns. A subsequent departure
        // or round reset must not alter the finished map or its rune claims.
        this.series.history.push({round:this.series.round, level:this.level, players:structuredClone(this.players)});
        if (!this.series.champion) this.nextLevel = victor ? (this.level + 1) % quotes.length : this.level;
      }
    }
    if (snapshot) {
      this.snapshot = snapshot;
      this.unconfirmed = new Set(snapshot.results.filter(p => !p.left && p.id !== 'host').map(p => p.id));
      this.confirmResults();
    }
    if (this.continuous && validLevel(this.level + 1)) this.nextLevel = this.level + 1;
    this.advancing = this.nextLevel !== null;
    // Only the host advances. A fresh lobby generation fences out old scores
    // while both sides keep the results visible until the new clock is set.
    if (this.advancing) {
      const delay = this.series ? seriesIntermission : intermission;
      if (this.host) {
        this.deadline = setTimeout(() => {
          if (this.state === 'done' && this.advancing && this.reset(this.nextLevel, '', true)) this.start();
        }, delay);
      } else this.waitForStart(delay);
    }
    this.ui.finish(this.mine, this.players);
  }

  receive(m, from) {
    if (this.state === 'closed') return;
    if (this.host) {
      if (m.action === 'join') return this.admit(from, m);
      const p = this.players.find(member => member.id === from && !member.left);
      if (!p || from === 'host' || m.round !== this.round) return;
      if (m.action === 'rename' && this.state === 'lobby') {
        if (m.hero !== undefined && !validHero(m.hero)) return;
        if (!cleanName(m.name) && !m.hero) return;
        if (cleanName(m.name)) p.name = this.uniqueName(m.name, from);
        if (m.hero) p.hero = m.hero;
        this.publish();
      }
      if (m.action === 'pong' && this.state === 'sync') this.pong(from);
      if (m.action === 'score' && this.state === 'playing') this.score(from, m.score);
      if (m.action === 'received' && this.state === 'done') this.unconfirmed?.delete(from);
      return;
    }
    if (from !== 'host' || !Number.isSafeInteger(m.round) || m.round < this.round) return;
    if (m.action === 'lobby' || m.action === 'sync') {
      if (m.round === this.round && this.state !== 'lobby') return;
      if (m.version !== version || !validSettings(m) || typeof m.advancing !== 'boolean') {
        return this.fail('Incompatible room settings. Try a new invite.');
      }
      const roster = readRoster(m, this.room.self);
      if (!roster) return;
      this.clearRound(m.advancing);
      if (this.advancing) this.waitForStart();
      this.players = roster;
      this.name = roster[this.index].name;
      this.hero = roster[this.index].hero;
      this.mode = m.mode;
      this.clash = m.clash;
      this.format = m.format;
      this.maxPlayers = m.maxPlayers;
      this.countdown = m.countdown;
      this.continuous = m.continuous;
      this.level = m.level;
      this.series = seriesFor(this, m.seriesRound);
      this.round = m.round;
      if (m.action === 'sync') {
        if (this.series) recoverRound(this, m.previousScores);
        this.state = 'sync';
        if (!this.send('pong')) return;
        this.waitForStart();
        return this.ui.lobby();
      }
      this.state = 'lobby';
      return this.ui.lobby(typeof m.reason === 'string' ? m.reason.slice(0, 140) : '');
    }
    if (m.round !== this.round) return;
    if (m.action === 'start' && this.state === 'sync') {
      const delay = m.delays?.[this.index];
      if (Number.isFinite(delay) && delay >= 0 && delay <= this.countdown * 1000) this.begin(delay);
      return;
    }
    if (m.action === 'left' && guestId(m.id)) {
      const p = this.players.find(member => member.id === m.id);
      if (p) p.left = true;
      if (this.state === 'playing') this.ui.progress();
    }
    if (m.action === 'done' && this.state === 'done') return this.send('received');
    if (this.state !== 'playing') return;
    if (m.action === 'grace' && this.mode === 'versus' && !this.finishBy &&
        Number.isFinite(m.until) && m.until >= 30_000 && m.until <= 86_490_000) {
      this.finishBy = this.started + m.until;
      this.ui.progress();
    }
    if (m.action === 'score') this.score(m.id, m.score);
    if (m.action === 'done') this.acceptResults(m);
  }
}
