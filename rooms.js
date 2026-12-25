// Transports provide a star topology. Guests can only send to the host.
// The host can target one guest or send a single update to the entire table.
function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
}

const expired = 'This room has closed. Ask the host for a new invite.';
const full = 'This room is full. Ask the host for a free seat.';
const unavailable = 'Could not connect. Check your network or try a new room.';
const isObject = obj => obj && typeof obj === 'object' && !Array.isArray(obj);

export function openRoom({ id, onStatus, onMessage, onLeave, onEnter, onNetwork, peer = false, backup }) {
  const host = !id;
  if (host) id = randomId();
  const self = host ? 'host' : randomId();
  const base = new URL(location.href);
  base.hash = '';
  base.search = '';
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let transport, timeout, fallback;

  function close() {
    clearTimeout(timeout);
    lifetime.abort();
  }
  function fail(reason = unavailable) {
    if (signal.aborted) return;
    close();
    onStatus(transport ? 'disconnected' : 'error', reason);
  }
  function ready(endpoint) {
    if (signal.aborted || transport) return;
    clearTimeout(timeout);
    transport = endpoint;
    onStatus(host ? 'waiting' : 'connected');
  }
  function receive(message, from) {
    if (transport && !signal.aborted && isObject(message)) onMessage(message, from);
  }
  function enter(player) {
    if (host && !signal.aborted) onEnter?.(player);
  }
  function leave(player) {
    if (host && !signal.aborted) onLeave?.(player);
  }
  function send(message, to) {
    if (!transport || signal.aborted || !isObject(message) || (!host && to)) return false;
    transport.send(message, to);
    return true;
  }
  function drop(player, reason) {
    if (host && transport && !signal.aborted && player && player !== self) transport.drop(player, reason);
  }

  async function start() {
    if (!/^[0-9a-f]{32}$/.test(id)) return fail('Invalid invite link.');
    const session = { host, self, id, signal, fail, ready, receive, enter, leave,
      network:reconnecting=>{ if (!signal.aborted) onNetwork?.(reconnecting); },
    };
    if (!base.hostname.endsWith('.github.io')) {
      const probe = await fetch(new URL('rooms.js', base), { method: 'HEAD', cache: 'no-store', signal });
      if (probe.headers.get('X-TypeQuest-Rooms') === '1') {
        const address = probe.headers.get('X-TypeQuest-Address');
        if (address) base.hostname = address;
        return relay(session);
      }
    }
    if (peer && crypto.subtle && (host || /^[0-9a-f]{32}$/.test(backup))) {
      const [{preferDirect},{socketRoom}]=await Promise.all([import('./routes.js'),import('./socket.js')]);
      if(signal.aborted) return;
      fallback=host ? randomId() : backup;
      return preferDirect(session,fallback,direct,socketRoom);
    }
    if (peer || !crypto.subtle) return direct(session);
    const { socketRoom } = await import('./socket.js');
    return socketRoom(session);
  }
  timeout = setTimeout(() => fail('Connection timed out. Try a new room or another network.'), 30_000);
  globalThis.addEventListener?.('pagehide', close, { once: true, signal });
  queueMicrotask(() => start().catch(() => fail()));
  return { id, self, get inviteBase() { return base.href; },
    get backup() { return fallback; }, get via() { return transport?.via; }, send, close, drop };
}

// PeerJS handles signaling and ICE. Each seat gets a separate data channel.
async function direct({ host, self, id, signal, fail, ready, receive, enter, leave, network, reject:denied=fail }) {
  await import('./vendor/peerjs.min.js');
  if (signal.aborted) return;
  const room = 'typequest-' + id;
  const peer = new window.Peer(host ? room : 'guest-' + self, { secure: true });
  const links = new Map();
  let retry, recovering=false, attempts=0, opened=false;
  signal.addEventListener('abort', () => { clearTimeout(retry); peer.destroy(); }, { once: true });
  function reject(channel, reason) {
    channel.send({ status: 'reject', reason });
    setTimeout(() => channel.close(), 300);
  }
  function watch(channel) {
    const player = host ? channel.peer.slice(6) : 'host';
    let timeout;
    function lost() {
      clearTimeout(timeout);
      if (!host) return fail(expired);
      if (links.get(player) !== channel) return;
      links.delete(player);
      leave(player);
    }
    channel.on('iceStateChanged', state => {
      clearTimeout(timeout);
      if (state === 'disconnected') timeout = setTimeout(lost, 8000);
      if (state === 'failed' || state === 'closed') lost();
    });
    channel.on('close', lost);
    channel.on('error', lost);
    channel.on('open', () => {
      if (!host) return;
      if (links.size >= 3 || links.has(player)) return reject(channel, full);
      links.set(player, channel);
      channel.send({ status: 'ready' });
      enter(player);
    });
    channel.on('data', packet => {
      if (!isObject(packet)) return;
      if (!host && packet.status === 'reject') return denied(packet.reason);
      if (!host && packet.status === 'ready') {
        links.set(player,channel);
        ready({ send: message => channel.send({ message }) });
      } else if (!host || links.get(player) === channel) {
        receive(packet.message, player);
      }
    });
  }
  peer.on('connection', channel => {
    if (host && /^guest-[0-9a-f]{32}$/.test(channel.peer) &&
        channel.label === 'typequest-v2' && channel.serialization === 'json') watch(channel);
    else channel.close();
  });
  peer.on('call', call => call.close());
  peer.on('open', () => {
    clearTimeout(retry);
    if (recovering) network(false);
    recovering = false;
    attempts = 0;
    // Rejoining the signaling service does not invalidate a working ICE link.
    if (opened) return;
    opened = true;
    if (!host) return watch(peer.connect(room, { reliable: true, serialization: 'json', label: 'typequest-v2' }));
    ready({
      send(message, to) {
        for (const [player, channel] of links) {
          if (!to || player === to) channel.send({ message });
        }
      },
      drop(player, reason) {
        const channel = links.get(player);
        if (channel) {
          links.delete(player);
          reject(channel, reason);
        }
      },
    });
  });
  function reconnect() {
    if (signal.aborted || peer.destroyed) return;
    clearTimeout(retry);
    // A live data channel can finish its race without the signaling server.
    if (++attempts>5 && !links.size) return fail('The signaling service disconnected. Retry the invite.');
    if (!recovering) network(true);
    recovering=true;
    retry=setTimeout(()=>{
      if (signal.aborted || !peer.disconnected) return;
      try { peer.reconnect(); } catch { reconnect(); }
    },Math.min(500*2**Math.min(4,attempts-1),5000));
  }
  peer.on('error', error => {
    if (opened && ['network','socket-error','socket-closed'].includes(error.type)) return reconnect();
    if (!host || !peer.open) fail(error.type === 'peer-unavailable' ? expired : unavailable);
  });
  peer.on('disconnected', reconnect);
}

// A continuous response for incoming events and ordered POSTs for outgoing data.
// Private write tokens are never part of the invite or another player's roster.
async function relay({ host, self, id, signal, fail, ready, receive, enter, leave }) {
  const token = randomId();
  function post(action, fields) {
    return fetch(new URL('/_room/' + action, location.href), {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, token, ...fields }),
    });
  }

  const response = await post('connect', { host, self });
  if (!response.ok) return fail(response.status === 409 ? full : response.status === 404 ? expired : unavailable);
  const queue = [];
  async function flush() {
    while (queue.length && !signal.aborted) {
      const sent = await post('send', queue[0]);
      if (!sent.ok) return fail();
      queue.shift();
    }
  }
  function enqueue(packet) {
    if (queue.length >= 100) return fail('Connection too slow. Start a new room.');
    if (queue.push(packet) === 1) flush().catch(() => fail());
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
    if (done) return fail(expired);
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line || signal.aborted) continue;
      const packet = JSON.parse(line);
      if (packet.status === 'connected') ready({
        send: (message, to) => enqueue({ message, to }),
        drop: (to, reason) => enqueue({ to, drop: true, reason }),
      });
      else if (packet.status === 'join') enter(packet.player);
      else if (packet.status === 'left') leave(packet.player);
      else if (packet.status === 'reject') return fail(packet.reason);
      else receive(packet.message, packet.from);
    }
  }
}
