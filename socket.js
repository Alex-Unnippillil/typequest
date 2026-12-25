import { Delivery } from './delivery.js';

// The invite stays in the fragment. Only a separate channel ID and authenticated
// ciphertext use the public relay. Treat anyone with an invite as a trusted peer.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const hex = bytes => Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
const random = size => crypto.getRandomValues(new Uint8Array(size));

export async function socketRoom({ id, host, self, signal, ready, fail, receive, enter, leave, network }) {
  const secret = Uint8Array.from(id.match(/../g), byte => parseInt(byte, 16));
  const key = await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['encrypt','decrypt']);
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode('typequest-room:' + id));
  if (signal.aborted) return;
  const url = 'wss://router.metapage.io/typequest-' + hex(new Uint8Array(digest));
  const sender = host ? hex(random(16)) : self;
  const links = new Map();
  let socket, owner, incoming = Promise.resolve(), outgoing = Promise.resolve(), seq = 0;
  let reconnectTimer, openingTimer, attempts=0, outage=0, pending=0, lastBeat=0, lastHello=0;
  let checkedSilence=0;
  const connected = () => socket?.readyState===WebSocket.OPEN;

  function unlink(player) {
    const link = links.get(player);
    if (!link) return false;
    clearTimeout(link.ack);
    return links.delete(player);
  }
  function attach(player, number, options) {
    const link = { last:number, seen:Date.now(), stream:options?.ordered===1 ? new Delivery() : null };
    links.set(player,link);
    return link;
  }

  // Each attempt has a new connection, but the room, sender identity, packet
  // counter and delivery windows survive. Never write into a superseded socket.
  function write(type, data, to = host ? '*' : owner, orders) {
    if (!connected()) return;
    const target=socket;
    const bytes = encoder.encode(JSON.stringify({ from: sender, to, seq: ++seq, type, data, orders }));
    outgoing = outgoing.then(async () => {
      if (socket!==target || !connected()) return;
      const iv = random(12);
      const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
      const frame = new Uint8Array(12 + encrypted.byteLength);
      frame.set(iv);
      frame.set(new Uint8Array(encrypted),12);
      if (socket!==target || !connected()) return;
      if (target.bufferedAmount>131072) return disconnected(target);
      target.send(frame);
    }).catch(()=>disconnected(target));
  }
  function flush(player,link,resume=false) {
    if (!connected() || !link.stream) return;
    link.stream.flush(Date.now(),(n,data)=>write('game',data,player,{[player]:n}),resume);
  }

  const endpoint = {
    send(message,to) {
      const orders = {};
      let send=false;
      // Keep one encrypted broadcast for an entire party. Each intended
      // recipient acknowledges only its own ordered part of the stream.
      for (const [player,link] of links) {
        if (to && to!==player) continue;
        if (!link.stream) { send=true; continue; }
        const n=link.stream.offer(message,connected(),Date.now());
        if (n<0) return fail('Too many pending room updates. Please rejoin.');
        if (n) { orders[player]=n; send=true; }
      }
      if (send) write('game',message,to,orders);
    },
    drop(player,reason) {
      if (unlink(player)) write('reject',reason,player);
    },
  };
  function lost(player) {
    if (!host) return fail('The host left the room.');
    if (unlink(player)) leave(player);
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
    const { from, to, seq: number, type, data, orders } = packet;
    if (host && type === 'hello') {
      let link = links.get(from);
      if (!link) {
        if (data?.resume) return write('reject','Your seat expired. Join the lobby again.',from);
        if (links.size >= 3) return write('reject', 'This room is full.', from);
        link=attach(from,number,data);
        enter(from);
      } else {
        if (number<=link.last) return;
        link.last=number;
        link.seen=Date.now();
      }
      write('welcome',{ordered:1},from);
      flush(from,link,true);
      return;
    }
    if (to !== sender && (host || to !== '*')) return;
    if (!host && type === 'reject' && (!owner || owner === from) && to === sender) {
      return fail(typeof data === 'string' ? data : 'This room is unavailable.');
    }
    if (!host && !owner && type === 'welcome' && to === sender) {
      owner = from;
      attach(from,number,data);
      restored();
      ready(endpoint);
      return;
    }
    const link = links.get(from);
    if (!link || number <= link.last) return;
    link.last = number;
    link.seen = Date.now();
    if (type === 'bye') return lost(from);
    if (!host && type==='welcome') {
      restored();
      flush(from,link,true);
      return;
    }
    if (type==='ack' && link.stream) {
      link.stream.acknowledge(data);
      flush(from,link);
    }
    if (type!=='game') return;
    const deliver=message=>receive(message,host ? from : 'host');
    if (!link.stream) return deliver(data);
    if (link.stream.accept(orders?.[sender],data,deliver) && !link.ack && links.has(from)) {
      link.ack=setTimeout(()=>{
        link.ack=null;
        if(!signal.aborted) write('ack',link.stream.delivered,from);
      },100);
    }
  }

  function restored() {
    attempts=0;
    if (outage) network?.(false);
    outage=0;
  }
  function disconnected(target) {
    if (signal.aborted || socket!==target) return;
    clearTimeout(openingTimer);
    socket=null;
    target?.close();
    if (!outage) {
      outage=Date.now();
      network?.(true);
    }
    clearTimeout(reconnectTimer);
    reconnectTimer=setTimeout(connect,Math.min(4500,400*2**Math.min(attempts++,4))+Math.random()*200);
  }
  function hello() {
    lastHello=Date.now();
    write('hello',{ordered:1,resume:!!owner});
  }
  function connect() {
    if (signal.aborted || socket) return;
    clearTimeout(reconnectTimer);
    try { socket=new WebSocket(url); }
    catch { return disconnected(socket); }
    const target=socket;
    target.binaryType='arraybuffer';
    openingTimer=setTimeout(()=>disconnected(target),8000);
    target.onopen=()=>{
      if (signal.aborted || target!==socket) return target.close();
      clearTimeout(openingTimer);
      if (host) {
        restored();
        ready(endpoint);
        for (const [player,link] of links) flush(player,link,true);
      } else hello();
    };
    target.onmessage=({data})=>{
      if (signal.aborted || target!==socket || !(data instanceof ArrayBuffer) ||
          data.byteLength<29 || data.byteLength>4096) return;
      if (++pending>128) return fail('The room could not keep up. Try a new invite.');
      incoming=incoming.then(()=>handle(data)).finally(()=>pending--).catch(()=>fail());
    };
    target.onerror=target.onclose=()=>disconnected(target);
  }

  const timer=setInterval(()=>{
    const now=Date.now();
    if (outage && now-outage>25000) return fail('Relay unavailable. Retry the invite or use a direct connection.');
    if (!connected()) return;
    // Wi-Fi changes can leave an apparently OPEN pipe with no inbound data.
    // Try one fresh connection after two missing beats, before seats expire.
    if (!outage && links.size && now-checkedSilence>16000 &&
        [...links.values()].every(link=>now-link.seen>15000 && now-link.seen<30000)) {
      checkedSilence=now;
      return disconnected(socket);
    }
    if (!host && (!owner || outage) && now-lastHello>1450) hello();
    for(const [player,link] of links) {
      if (now-link.seen>30000) lost(player);
      else flush(player,link);
    }
    if (now-lastBeat>=6000 && (host || owner) && !signal.aborted) {
      write('alive');
      lastBeat=now;
    }
  },500);
  globalThis.addEventListener?.('online',connect,{signal});
  signal.addEventListener('abort',()=>{
    clearInterval(timer);
    clearTimeout(openingTimer);
    clearTimeout(reconnectTimer);
    for(const link of links.values()) clearTimeout(link.ack);
    if(connected() && links.size) {
      write('bye');
      outgoing.finally(()=>socket?.close());
    } else socket?.close();
  },{once:true});
  connect();
}
