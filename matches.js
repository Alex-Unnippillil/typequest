import { openRoom } from './rooms.js';
import { quotes } from './quotes.js';
import { splitPassage } from './engine.js';

const version = 3;
const intermission = 3400;
const guestId = id => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const validLevel = n => integer(n, 0, quotes.length - 1);
const validSettings = s => validLevel(s.level) && ['versus', 'coop'].includes(s.mode) &&
  integer(s.maxPlayers, 1, 4) && integer(s.countdown, 0, 10) && typeof s.continuous === 'boolean';

function cleanName(value) {
  if (typeof value !== 'string') return '';
  return Array.from(value.slice(0, 120).normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N} _.'-]/gu, '').trim().replace(/ +/g, ' ')).slice(0, 20).join('');
}
function player(id, name) {
  return { id, name, score: null, left: false };
}
function readRoster(data, self, limit) {
  if (!Array.isArray(data) || !integer(data.length, 1, limit)) return;
  const ids = new Set();
  const roster = [];
  for (const [i, p] of data.entries()) {
    if (!p || (i === 0 ? p.id !== 'host' : !guestId(p.id)) || ids.has(p.id) || !cleanName(p.name)) return;
    ids.add(p.id);
    roster.push(player(p.id, cleanName(p.name)));
  }
  if (ids.has(self)) return roster;
}

// Metrics only. Never forward the user's key events or any extra message fields.
function readScore(data, limit, previous) {
  if (!data || previous?.correct === limit) return;
  const { correct, wpm, accuracy, elapsed, longest = 0, streak = 0, errors = 0 } = data;
  // Only an increased deletion count can move a live seat backwards.
  // The counter is cumulative since intermediate updates can be coalesced.
  const erased = data.erased ?? 0;
  const prior = previous?.erased ?? 0;
  if (!integer(erased,prior,1_000_000)) return;
  const floor = Math.max(0,(previous?.correct ?? 0) - (erased-prior));
  if (!integer(correct, floor, limit) || !integer(wpm, 0, 10000) ||
      !integer(accuracy, 0, 100) || !Number.isFinite(elapsed) || elapsed < (previous?.elapsed ?? 0) ||
      elapsed > 86_400_000 || !integer(errors, 0, 1_000_000) ||
      !integer(longest, 0, correct) || !integer(streak, 0, longest)) return;
  const clean = { correct, wpm, accuracy, elapsed, longest, streak, errors };
  if (erased) clean.erased = erased;
  // Optional on v3 peers. Only compare points at the finish, never use
  // them for damage or to determine the winner of a typing race.
  if (correct === limit && integer(data.points,0,limit*600+1500)) clean.points=data.points;
  return clean;
}

export class Match {
  constructor({ id, name, mode = 'versus', level = 0, maxPlayers = 4, countdown = 3, continuous = false, peer = false, backup, ui }) {
    this.host = !id;
    this.peer = peer;
    this.ui = ui;
    this.name = cleanName(name) || (this.host ? 'Host' : 'Guest');
    this.mode = mode;
    this.level = level;
    this.maxPlayers = maxPlayers;
    this.countdown = countdown;
    this.continuous = continuous;
    this.advancing = false;
    this.round = this.host ? 1 : 0;
    this.state = 'joining';
    this.pending = new Map();
    this.players = this.host ? [player('host', this.name)] : [];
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
  get title() { return this.mode === 'coop' ? 'Co-op' : 'Versus'; }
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
    this.advancing = advancing;
    this.mine = null;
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
      if (!this.send('join', { version, name: this.name })) return;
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
    if (this.state !== 'lobby') return this.room.drop(id, 'A round is in progress. Try again when the host opens the lobby.');
    if (this.players.length >= this.maxPlayers) return this.room.drop(id, 'This room is full.');
    this.players.push(player(id, this.uniqueName(message.name, id)));
    this.publish();
  }
  publish(reason = '') {
    const { mode, level, maxPlayers, countdown, continuous, advancing } = this;
    if (!this.send('lobby', {
      version, level, mode, maxPlayers, countdown, continuous, advancing, reason,
      players: this.players.map(({ id, name }) => ({ id, name })),
    })) return false;
    this.ui.lobby(reason);
    return true;
  }
  configure(changes) {
    if (this.state !== 'lobby') return false;
    if (!this.host) {
      if (!cleanName(changes.name)) return false;
      return this.send('rename', { name: cleanName(changes.name) });
    }
    const { mode = this.mode, level = this.level, countdown = this.countdown,
      maxPlayers = this.maxPlayers, continuous = this.continuous } = changes;
    const next = { mode, level, countdown, maxPlayers, continuous };
    if (!validSettings(next) || maxPlayers < this.players.length) return false;
    Object.assign(this, next);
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
    const index = this.players.findIndex(p => p.id === id);
    if (index < 1 || this.players[index].left) return;
    const p = this.players[index];
    p.left = true;
    const reason = p.name + ' left the room.';
    if (this.state === 'lobby') {
      this.players.splice(index, 1);
      return this.publish(reason);
    }
    if (this.advancing || this.state === 'sync' || (this.state === 'playing' && this.mode === 'coop' &&
        p.score?.correct !== this.lengthFor(index))) {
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
    this.clearRound(advancing);
    this.level = level;
    this.round++;
    this.state = 'lobby';
    this.players = this.players.filter(p => !p.left).map(p => player(p.id, p.name));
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
    this.state = 'sync';
    this.transit = new Map();
    this.ui.lobby();
    this.pingAt = performance.now();
    if (!this.send('sync')) return false;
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
    this.state = 'playing';
    this.started = performance.now() + delay;
    this.ui.start(this.level, this.started);
  }

  // Keep local feedback immediate. Coalesce network updates to ~12 Hz while
  // always sending the final character and the first progress update promptly.
  update(metrics) {
    if (this.state !== 'playing' || this.mine || performance.now() < this.started) return;
    const me = this.players[this.index];
    const length = this.text.length;
    const score = readScore(metrics, length, me.score);
    if (!score) return;
    me.score = score;
    if (score.correct === length) this.mine = score;
    const wait = 80 - (performance.now() - this.lastSent);
    clearTimeout(this.flush);
    const push = () => {
      this.lastSent = performance.now();
      this.send('score', { id: me.id, score });
      if (this.host) this.settle();
    };
    if (this.mine || wait <= 0) push();
    else this.flush = setTimeout(push, wait);
  }
  score(id, metrics) {
    const index = this.players.findIndex(p => p.id === id);
    if (index < 0 || index === this.index || this.players[index].left) return;
    const score = readScore(metrics, this.lengthFor(index), this.players[index].score);
    if (!score) return;
    this.players[index].score = score;
    if (this.host && !this.send('score', { id, score })) return;
    this.ui.progress();
    if (this.host) this.settle();
  }
  settle() {
    if (this.state !== 'playing' || !this.mine || !this.players.every((p, i) =>
      (this.mode === 'versus' && p.left) || p.score?.correct === this.lengthFor(i))) return;
    this.state = 'done';
    if (this.host && !this.send('done')) return;
    this.advancing = this.continuous && validLevel(this.level + 1);
    // Only the host advances. A fresh lobby generation fences out old scores
    // while both sides keep the results visible until the new clock is set.
    if (this.advancing) {
      if (this.host) {
        this.deadline = setTimeout(() => {
          if (this.state === 'done' && this.advancing && this.reset(this.level + 1, '', true)) this.start();
        }, intermission);
      } else this.waitForStart(intermission);
    }
    this.ui.finish(this.mine, this.players);
  }

  receive(m, from) {
    if (this.state === 'closed') return;
    if (this.host) {
      if (m.action === 'join') return this.admit(from, m);
      const p = this.players.find(member => member.id === from && !member.left);
      if (!p || from === 'host' || m.round !== this.round) return;
      if (m.action === 'rename' && this.state === 'lobby' && cleanName(m.name)) {
        p.name = this.uniqueName(m.name, from);
        this.publish();
      }
      if (m.action === 'pong' && this.state === 'sync') this.pong(from);
      if (m.action === 'score' && this.state === 'playing') this.score(from, m.score);
      return;
    }
    if (from !== 'host' || !Number.isSafeInteger(m.round) || m.round < this.round) return;
    if (m.action === 'lobby') {
      if (m.round === this.round && this.state !== 'lobby') return;
      if (m.version !== version || !validSettings(m) || typeof m.advancing !== 'boolean') {
        return this.fail('Incompatible room settings. Try a new invite.');
      }
      const roster = readRoster(m.players, this.room.self, m.maxPlayers);
      if (!roster) return;
      this.clearRound(this.advancing && m.advancing && m.continuous);
      if (this.advancing) this.waitForStart();
      this.players = roster;
      this.name = roster[this.index].name;
      this.mode = m.mode;
      this.maxPlayers = m.maxPlayers;
      this.countdown = m.countdown;
      this.continuous = m.continuous;
      this.level = m.level;
      this.round = m.round;
      this.state = 'lobby';
      return this.ui.lobby(typeof m.reason === 'string' ? m.reason.slice(0, 140) : '');
    }
    if (m.round !== this.round) return;
    if (m.action === 'sync' && this.state === 'lobby') {
      this.state = 'sync';
      if (!this.send('pong')) return;
      this.waitForStart();
      return this.ui.lobby();
    }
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
    if (this.state !== 'playing') return;
    if (m.action === 'score') this.score(m.id, m.score);
    if (m.action === 'done') this.settle();
  }
}
