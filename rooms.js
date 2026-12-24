// All invite links identify one two-player session. Never transmit raw keystrokes.
function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
}

const expired = 'This room has closed. Ask your friend for a new invite.';
const full = 'Two players are already in this room.';
const unavailable = 'Could not connect. Check your network or try a new room.';
const isObject = obj => obj && typeof obj === 'object' && !Array.isArray(obj);

export function openRoom({ id, onStatus, onMessage, peer = false }) {
  const host = !id;
  if (host) id = randomId();
  const base = new URL(location.href);
  base.hash = '';
  base.search = '';
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let connected = false;
  let transmit;
  let timeout;

  function close() {
    clearTimeout(timeout);
    lifetime.abort();
  }
  function fail(reason = unavailable) {
    if (signal.aborted) return;
    close();
    onStatus(connected ? 'disconnected' : 'error', reason);
  }
  function deadline(ms, reason) {
    clearTimeout(timeout);
    timeout = setTimeout(() => fail(reason), ms);
  }
  function ready(send) {
    if (signal.aborted || connected) return;
    clearTimeout(timeout);
    transmit = send;
    connected = true;
    onStatus('connected');
  }
  function waiting() {
    deadline(20 * 60_000, 'Invite expired. Start a new room when your friend is ready.');
    onStatus('waiting');
  }
  function receive(message) {
    if (connected && !signal.aborted && isObject(message)) onMessage(message);
  }
  function send(message) {
    if (!connected || signal.aborted || !isObject(message)) return false;
    transmit(message);
    return true;
  }

  // The standalone server advertises its own relay. Static hosts use WebRTC.
  async function start() {
    if (!/^[0-9a-f]{32}$/.test(id)) return fail('Invalid invite link.');
    const session = { host, id, signal, fail, ready, waiting, receive };
    if (!base.hostname.endsWith('.github.io')) {
      const probe = await fetch(new URL('rooms.js', base), { method: 'HEAD', cache: 'no-store', signal });
      if (probe.headers.get('X-TypeQuest-Rooms') === '1') {
        const address = probe.headers.get('X-TypeQuest-Address');
        if (address) base.hostname = address;
        return relay(session);
      }
    }
    if (peer || !crypto.subtle) return direct(session);
    const {socketRoom} = await import('./socket.js');
    return socketRoom(session);
  }

  deadline(22_000, 'Connection timed out. Try a new room or a different network.');
  globalThis.addEventListener?.('pagehide', close, { once: true, signal });
  queueMicrotask(() => start().catch(() => fail()));
  return { id, get inviteBase() { return base.href; }, send, close };
}

// PeerJS handles signaling and ICE. Only the first guest to open a channel gets a seat.
async function direct({ host, id, signal, fail, ready, waiting, receive }) {
  await import('./vendor/peerjs.min.js');
  if (signal.aborted) return;
  const room = 'typequest-' + id;
  const peer = new window.Peer(host ? room : 'guest-' + randomId(), { secure: true });
  signal.addEventListener('abort', () => peer.destroy(), { once: true });
  let active;
  function watch(channel) {
    const lost = () => {
      if (active === channel || !host) fail('Your friend left the room.');
    };
    // Allow a transient wireless handoff without leaving a player waiting
    // indefinitely when the other browser closes without a goodbye.
    let iceTimeout;
    channel.on('iceStateChanged', state => {
      clearTimeout(iceTimeout);
      if (state === 'disconnected') iceTimeout = setTimeout(lost, 8000);
      if (state === 'failed' || state === 'closed') lost();
    });
    signal.addEventListener('abort', () => clearTimeout(iceTimeout), { once: true });
    channel.on('close', lost);
    channel.on('error', lost);
    channel.on('open', () => {
      if (active) {
        channel.send({ status: 'full' });
        setTimeout(() => channel.close(), 250);
      } else if (host) {
        active = channel;
        channel.send({ status: 'ready' });
        ready(message => channel.send({ message }));
      }
    });
    channel.on('data', packet => {
      if (!isObject(packet)) return;
      if (!host && !active) {
        if (packet.status === 'full') return fail(full);
        if (packet.status !== 'ready') return;
        active = channel;
        ready(message => channel.send({ message }));
      } else if (active === channel) {
        receive(packet.message);
      }
    });
  }
  peer.on('connection', channel => {
    if (host && channel.label === 'typequest-v1' && channel.serialization === 'json') watch(channel);
    else channel.close();
  });
  peer.on('call', call => call.close());
  peer.on('open', () => {
    if (host) waiting();
    else watch(peer.connect(room, { reliable: true, serialization: 'json', label: 'typequest-v1' }));
  });
  // An established data channel can continue even if the signaling service drops.
  peer.on('error', error => {
    if (!active) fail(error.type === 'peer-unavailable' ? expired : unavailable);
  });
  peer.on('disconnected', () => { if (!active) fail(); });
}

// One continuous response for incoming events and ordered POSTs for outgoing data.
// Each player has a private write token, separate from the shareable invite ID.
async function relay({ host, id, signal, fail, ready, waiting, receive }) {
  const token = randomId();
  function post(action, fields) {
    return fetch(new URL('/_room/' + action, location.href), {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, token, ...fields }),
    });
  }

  const response = await post('connect', { host });
  if (!response.ok) return fail(response.status === 409 ? full : response.status === 404 ? expired : unavailable);
  const queue = [];
  async function flush() {
    while (queue.length && !signal.aborted) {
      const sent = await post('send', { message: queue[0] });
      if (!sent.ok) return fail();
      queue.shift();
    }
  }
  function enqueue(message) {
    if (queue.length >= 100) return fail('Connection too slow. Start a new room.');
    if (queue.push(message) === 1) flush().catch(() => fail());
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let watchdog;
  signal.addEventListener('abort', () => clearTimeout(watchdog), { once: true });
  while (!signal.aborted) {
    watchdog = setTimeout(() => fail(), 45_000);
    const { done, value } = await reader.read();
    clearTimeout(watchdog);
    if (done) return fail('Your friend left the room.');
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line || signal.aborted) continue;
      const packet = JSON.parse(line);
      if (packet.status === 'waiting') waiting();
      else if (packet.status === 'connected') ready(enqueue);
      else receive(packet.message);
    }
  }
}
