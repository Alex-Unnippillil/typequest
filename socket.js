// The invite stays in the fragment. Only a separate channel ID and authenticated
// ciphertext use the public relay. Treat anyone with an invite as a trusted peer.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const hex = bytes => Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
const random = size => crypto.getRandomValues(new Uint8Array(size));

export async function socketRoom({ id, host, self, signal, ready, fail, receive, enter, leave }) {
  const secret = Uint8Array.from(id.match(/../g), byte => parseInt(byte, 16));
  const key = await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['encrypt','decrypt']);
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode('typequest-room:' + id));
  if (signal.aborted) return;
  const socket = new WebSocket('wss://router.metapage.io/typequest-' + hex(new Uint8Array(digest)));
  socket.binaryType = 'arraybuffer';
  const sender = host ? hex(random(16)) : self;
  const links = new Map();
  let owner, incoming = Promise.resolve(), outgoing = Promise.resolve(), seq = 0;
  let timer, hello, pending = 0;
  signal.addEventListener('abort', () => {
    clearInterval(timer);
    clearInterval(hello);
    if (socket.readyState === WebSocket.OPEN && links.size) {
      write('bye');
      outgoing.finally(() => socket.close());
    } else socket.close();
  }, { once: true });

  function write(type, data, to = host ? '*' : owner) {
    if (socket.readyState !== WebSocket.OPEN) return;
    const bytes = encoder.encode(JSON.stringify({ from: sender, to, seq: ++seq, type, data }));
    outgoing = outgoing.then(async () => {
      const iv = random(12);
      const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
      const frame = new Uint8Array(12 + encrypted.byteLength);
      frame.set(iv);
      frame.set(new Uint8Array(encrypted),12);
      if (socket.bufferedAmount > 131072) return fail('Slow connection. Try a new room.');
      if (socket.readyState === WebSocket.OPEN) socket.send(frame);
    }).catch(() => fail());
  }

  const endpoint = {
    send: (message, to) => write('game', message, to),
    drop(player, reason) {
      if (links.delete(player)) write('reject', reason, player);
    },
  };
  function lost(player) {
    if (!host) return fail('The host left the room.');
    if (links.delete(player)) leave(player);
  }
  async function handle(frame) {
    let packet;
    try {
      const iv = new Uint8Array(frame,0,12);
      const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, frame.slice(12));
      packet = JSON.parse(decoder.decode(data));
    } catch { return; }
    if (signal.aborted || !packet || typeof packet.from !== 'string' ||
        !/^[0-9a-f]{32}$/.test(packet.from) || packet.from === sender ||
        !Number.isSafeInteger(packet.seq) || packet.seq < 1) return;
    const { from, to, seq: number, type, data } = packet;
    if (host && type === 'hello') {
      if (!links.has(from)) {
        if (links.size >= 3) return write('reject', 'This room is full.', from);
        links.set(from, { last: number, seen: Date.now() });
        enter(from);
      }
      write('welcome', null, from);
      return;
    }
    if (to !== sender && (host || to !== '*')) return;
    if (!host && type === 'reject' && (!owner || owner === from) && to === sender) {
      return fail(typeof data === 'string' ? data : 'This room is unavailable.');
    }
    if (!host && !owner && type === 'welcome' && to === sender) {
      owner = from;
      links.set(from, { last: number, seen: Date.now() });
      clearInterval(hello);
      ready(endpoint);
      return;
    }
    const link = links.get(from);
    if (!link || number <= link.last) return;
    link.last = number;
    link.seen = Date.now();
    if (type === 'bye') return lost(from);
    if (type === 'game') receive(data, host ? from : 'host');
  }
  socket.onopen = () => {
    if (signal.aborted) return socket.close();
    if (host) ready(endpoint);
    else {
      const since = Date.now();
      write('hello');
      hello = setInterval(() => {
        if (Date.now() - since > 12000) return fail('Room unavailable. Ask for a new invite.');
        write('hello');
      }, 1500);
    }
    timer = setInterval(() => {
      for (const [player, link] of links) {
        if (Date.now() - link.seen > 30000) lost(player);
      }
      if (!signal.aborted && (host || owner)) write('alive');
    }, 6000);
  };
  socket.onmessage = ({ data }) => {
    if (signal.aborted || !(data instanceof ArrayBuffer) || data.byteLength < 29 || data.byteLength > 4096) return;
    if (++pending > 128) return fail('The room could not keep up. Try a new invite.');
    incoming = incoming.then(() => handle(data)).finally(() => pending--).catch(() => fail());
  };
  socket.onerror = socket.onclose = () => {
    if (!signal.aborted) fail('The relay disconnected. Try a new room or use a direct connection.');
  };
}
