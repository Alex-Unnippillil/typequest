import { openRoom } from './rooms.js';
import { quotes } from './quotes.js';
import { passage } from './engine.js';

const validLevel = n => Number.isInteger(n) && n >= 0 && n < quotes.length;
const validMode = m => ['versus', 'coop'].includes(m);
const bounded = (n, max) => Number.isFinite(n) && n >= 0 && n <= max;
const version = 1;

// Server time is never assumed to equal wall time on either computer.
// The host measures the round trip before each countdown and compensates for transit.
export class Match {
  constructor({ id, mode, level, ui, peer = false }) {
    this.peer = peer;
    this.host = !id;
    this.mode = mode;
    this.level = level;
    this.ui = ui;
    this.round = 0;
    this.state = 'joining';
    this.room = openRoom({
      id, peer, onMessage: m => this.receive(m),
      onStatus: (s, reason) => this.status(s, reason),
    });
  }
  get title() { return this.mode === 'coop' ? 'Co-op' : 'Versus'; }
  get invite() { return this.room.inviteBase + '#room=' + this.room.id + (this.peer ? '&direct=1' : ''); }
  get length() { return passage(quotes[this.level].text, this.mode, !this.host).length; }
  send(action, fields = {}) { this.room.send({ action, round: this.round, ...fields }); }
  close() {
    this.state = 'closed';
    clearTimeout(this.timeout);
    this.room.close();
  }
  status(status, reason) {
    if (status === 'waiting') {
      this.state = status;
      this.ui.waiting();
    } else if (status === 'connected') {
      this.state = 'handshake';
      if (this.host) this.offer(this.level);
      else this.deadline();
    } else this.fail(reason);
  }
  deadline() {
    clearTimeout(this.timeout);
    this.timeout = setTimeout(() => this.fail('Your friend did not respond in time.'), 15000);
  }
  fail(message) {
    if (this.state === 'closed') return;
    this.close();
    this.ui.error(message || 'Connection lost.');
  }
  offer(level) {
    if (!this.host || !['handshake','done'].includes(this.state) || !validLevel(level)) return;
    this.prepare(level, this.mode);
    this.send('offer', { level, mode: this.mode, version });
    this.deadline();
  }
  prepare(level, mode) {
    this.round++;
    this.level = level;
    this.mode = mode;
    this.me = this.other = this.mine = this.theirs = null;
    this.state = 'lobby';
    this.localReady = this.remoteReady = false;
    this.ui.lobby();
  }
  ready() {
    if (this.state !== 'lobby' || this.localReady) return;
    this.localReady = true;
    this.send('ready');
    this.checkReady();
  }
  checkReady() {
    this.ui.lobby();
    if (!this.localReady || !this.remoteReady) return;
    this.state = 'sync';
    this.deadline();
    if (this.host) {
      this.pingAt = performance.now();
      this.send('ping');
    }
  }
  start(delay) {
    clearTimeout(this.timeout);
    this.state = 'playing';
    this.ui.start(this.level, performance.now() + delay);
  }
  update(metrics) {
    if (this.state !== 'playing' || this.mine) return;
    const { correct, wpm, accuracy, elapsed } = metrics;
    const full = passage(quotes[this.level].text, this.mode, this.host).length;
    this.send('progress', { correct, wpm, accuracy, elapsed });
    if (correct === full) this.mine = metrics;
    this.settle();
  }
  settle() {
    if (!this.mine || !this.theirs) return;
    this.state = 'done';
    this.ui.finish(this.mine, this.theirs);
  }
  receive(m) {
    if (!this.host && m.action === 'offer' && ['handshake','done'].includes(this.state) && m.round === this.round + 1) {
      if (!validLevel(m.level) || !validMode(m.mode) || m.version !== version)
        return this.fail('Game versions differ. Refresh both pages and make a new room.');
      clearTimeout(this.timeout);
      this.prepare(m.level, m.mode);
      this.send('accept');
      return;
    }
    if (m.round !== this.round) return;
    if (m.action === 'accept' && this.host && this.state === 'lobby') clearTimeout(this.timeout);
    if (m.action === 'ready' && this.state === 'lobby') {
      this.remoteReady = true;
      return this.checkReady();
    }
    if (this.state === 'sync') {
      if (!this.host && m.action === 'ping') this.send('pong');
      if (this.host && m.action === 'pong') {
        const transit = Math.min(1000, (performance.now() - this.pingAt) / 2);
        this.send('start', { delay: 3000 - transit });
        this.start(3000);
      } else if (!this.host && m.action === 'start' && bounded(m.delay, 3000) && m.delay >= 2000) {
        this.start(m.delay);
      }
      return;
    }
    if (this.state !== 'playing' || this.theirs || m.action !== 'progress') return;
    const {correct, wpm, accuracy, elapsed} = m;
    if (!Number.isInteger(correct) || !bounded(correct, this.length) ||
        correct < (this.other?.correct ?? 0) || !bounded(wpm, 10000) ||
        !bounded(accuracy, 100) || !bounded(elapsed, 86400000)) return;
    this.other = {correct, wpm: Math.round(wpm), accuracy: Math.round(accuracy), elapsed};
    if (correct === this.length) this.theirs = this.other;
    this.ui.progress();
    this.settle();
  }
}
