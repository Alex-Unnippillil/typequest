// Shared relay for browsers which cannot make direct WebRTC connections.
// A fresh 128-bit capability stays in the invite fragment. Only a separate
// channel identifier and authenticated ciphertext go over the public router.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const hex = bytes => Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
const random = size => crypto.getRandomValues(new Uint8Array(size));
const lost = 'Your friend left the room.';

export async function socketRoom({id, host, signal, ready, fail, waiting, receive}) {
  const secret = Uint8Array.from(id.match(/../g), byte => parseInt(byte,16));
  const key = await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['encrypt','decrypt']);
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode('typequest-room:' + id));
  if (signal.aborted) return;
  const socket = new WebSocket('wss://router.metapage.io/typequest-' + hex(new Uint8Array(digest)));
  socket.binaryType = 'arraybuffer';
  const self = hex(random(16));
  let partner, incoming = Promise.resolve(), outgoing = Promise.resolve(), seq = 0, last = 0;
  let lastSeen = Date.now(), timer, hello, pending = 0;
  const stop = () => {
    clearInterval(timer);
    clearInterval(hello);
    if (socket.readyState === WebSocket.OPEN && partner) {
      // Queue the goodbye behind any in-flight result before closing.
      write('bye');
      outgoing.finally(() => socket.close());
    } else socket.close();
  };
  signal.addEventListener('abort', stop, { once: true });

  function write(type, data, to = partner) {
    if (socket.readyState !== WebSocket.OPEN) return;
    const packet = encoder.encode(JSON.stringify({ from:self, to, seq:++seq, type, data }));
    outgoing = outgoing.then(async () => {
      const iv = random(12);
      const encrypted = await crypto.subtle.encrypt({name:'AES-GCM',iv}, key, packet);
      const frame = new Uint8Array(12 + encrypted.byteLength);
      frame.set(iv);
      frame.set(new Uint8Array(encrypted),12);
      if (socket.bufferedAmount > 131072) return fail('Slow connection. Try a new room.');
      if (socket.readyState === WebSocket.OPEN) socket.send(frame);
    }).catch(() => fail());
  }

  function connect(from) {
    partner = from;
    clearInterval(hello);
    lastSeen = Date.now();
    ready(message => write('game',message));
  }
  async function handle(frame) {
    let packet;
    try {
      const iv = new Uint8Array(frame,0,12);
      const data = await crypto.subtle.decrypt({name:'AES-GCM',iv},key,frame.slice(12));
      packet = JSON.parse(decoder.decode(data));
    } catch { return; }
    if (signal.aborted || !packet || typeof packet.from !== 'string' ||
        !/^[0-9a-f]{32}$/.test(packet.from) || packet.from === self || !Number.isSafeInteger(packet.seq)) return;
    const {from, to, seq: number, type, data} = packet;
    if (host && type === 'hello') {
      if (partner && partner !== from) return write('full',null,from);
      write('welcome',null,from);
      if (!partner) connect(from);
      return;
    }
    if (to !== self) return;
    if (!host && !partner) {
      if (type === 'full') return fail('Two players are already in this room.');
      if (type !== 'welcome') return;
      connect(from);
    }
    if (partner !== from || number <= last) return;
    last = number;
    lastSeen = Date.now();
    if (type === 'bye') return fail(lost);
    if (type === 'game') receive(data);
  }

  socket.onopen = () => {
    if (signal.aborted) return socket.close();
    if (host) waiting();
    else {
      write('hello');
      hello = setInterval(() => {
        if (Date.now() - lastSeen > 12000) return fail('Room unavailable. Ask for a new invite.');
        write('hello');
      }, 1500);
    }
    timer = setInterval(() => {
      if (partner && Date.now() - lastSeen > 30000) return fail('Lost connection to your friend.');
      write('alive');
    }, 6000);
  };
  socket.onmessage = ({data}) => {
    if (signal.aborted || !(data instanceof ArrayBuffer) || data.byteLength < 29 || data.byteLength > 4096) return;
    if (++pending > 128) return fail('The room could not keep up. Try a new invite.');
    incoming = incoming.then(() => handle(data)).finally(() => pending--).catch(() => fail());
  };
  socket.onerror = socket.onclose = () => {
    if (!signal.aborted) fail('The relay disconnected. Try a new room or use a direct connection.');
  };
}
