// A fresh read uses the same game tag as the public board. A positive write
// response on its own does not establish that a second reader can see a run.
const relays = ['wss://relay.primal.net','wss://relay.nostr.net','wss://relay.damus.io'];
const sub = 'scores';
const timeout = 8000;
export const limit = 250;

function exchange(url, { event, filter, receive, signal, synced }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('Closed'));
    const ws = new WebSocket(url);
    let count = 0, finished = false, live = false;
    const timer = setTimeout(() => finish(false), timeout);
    const cancel = () => finish(false);
    signal?.addEventListener('abort', cancel, { once:true });

    function finish(ok) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      try {
        if (!event && ws.readyState === 1) ws.send(JSON.stringify(['CLOSE', sub]));
      } catch { /* Already closing. */ }
      ws.close();
      if (ok) resolve();
      else reject(new Error('Relay unavailable'));
    }
    ws.onopen = () => {
      if (finished) return;
      try {
        ws.send(JSON.stringify(event ? ['EVENT', event] : ['REQ', sub, filter]));
      } catch { finish(false); }
    };
    ws.onerror = ws.onclose = () => finish(false);
    ws.onmessage = ({data}) => {
      if (finished) return;
      if (++count > limit+15) return finish(false);
      if (typeof data !== 'string' || data.length > 8192) return;
      let frame;
      try { frame = JSON.parse(data); } catch { return; }
      if (!Array.isArray(frame)) return;
      const [type, target, value] = frame;
      if (event) {
        if (type === 'OK' && target === event.id) finish(value === true);
      } else if (target === sub) {
        if (type === 'EVENT' && receive(value)) return finish(true);
        if (type === 'CLOSED') return finish(false);
        if (type === 'EOSE' && !live) {
          if (!synced) return finish(true);
          clearTimeout(timer);
          count = 0;
          live = true;
          synced();
        }
      }
    };
  });
}

export async function snapshot(filter, receive) {
  const results = await Promise.allSettled(relays.map(url=>exchange(url,{filter,receive})));
  if (!results.some(result=>result.status==='fulfilled')) {
    throw new Error('The leaderboard is offline. Try again shortly.');
  }
}

export async function replicate(event, filter, matches) {
  const lookup = {...filter, authors:[event.pubkey], limit:1};
  async function publish(url) {
    await exchange(url,{event});
    for (const delay of [0,750]) {
      if (delay) await new Promise(resolve=>setTimeout(resolve,delay));
      let found = false;
      const receive = record => found = matches(record);
      try { await exchange(url,{filter:lookup,receive}); } catch { /* Retry the read. */ }
      if (found) return;
    }
    throw new Error('No readback');
  }
  // Leave the other writes running so a quick confirmation never cancels a
  // second copy. A retry reuses the exact signed event, including its time.
  try { await Promise.any(relays.map(publish)); }
  catch { throw new Error('No relay returned the posted score. Saved for retry.'); }
}

// Maintain one subscription per source only while the leaderboard is visible.
// Re-open a quiet subscription periodically to recover from silent disconnects.
export function follow(filter, receive, status) {
  const channels = relays.map(url=>({url, misses:0, state:'connecting'}));
  let stopped = false;
  function report() {
    if (!stopped) status({
      live:channels.filter(c=>c.state==='live').length,
      connecting:channels.some(c=>c.state==='connecting'),
    });
  }
  function reset(channel) {
    clearTimeout(channel.timer);
    channel.session?.abort();
    channel.session = null;
  }
  function connect(channel) {
    reset(channel);
    const session = channel.session = new AbortController();
    channel.state = 'connecting';
    report();
    function synced() {
      channel.misses = 0;
      channel.state = 'live';
      // Stagger snapshots across connections.
      channel.timer = setTimeout(()=>connect(channel), 75000 + Math.random()*30000);
      report();
    }
    exchange(channel.url,{filter,receive,synced,signal:session.signal}).catch(()=>{
      if (stopped || session.signal.aborted) return;
      clearTimeout(channel.timer);
      channel.state = 'offline';
      const wait = Math.min(45000, 1500*2**Math.min(channel.misses++,5));
      channel.timer = setTimeout(()=>connect(channel), wait+Math.random()*600);
      report();
    });
  }
  function resume() {
    if (stopped) return;
    for (const channel of channels) {
      if (document.hidden || navigator.onLine===false) {
        reset(channel);
        channel.state='offline';
      } else connect(channel);
    }
    report();
  }
  window.addEventListener('online',resume);
  window.addEventListener('offline',resume);
  document.addEventListener('visibilitychange',resume);
  resume();
  return ()=>{
    if (stopped) return;
    stopped = true;
    window.removeEventListener('online',resume);
    window.removeEventListener('offline',resume);
    document.removeEventListener('visibilitychange',resume);
    channels.forEach(reset);
  };
}
