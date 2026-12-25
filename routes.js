// Direct invites offer a second, independently keyed room. A restricted
// guest can join a host and other direct guests without changing the invite.
export function preferDirect(session, backup, openPeer, openRelay, wait=6500) {
  const routes=new Set();
  const seats=new Map();
  const {signal,host}=session;
  let chosen, timeout, hosting=false;
  const table={
    send(message,to) {
      if (to) seats.get(to)?.endpoint.send(message,to);
      else for (const route of routes) route.endpoint?.send(message);
    },
    drop(player,reason) {
      const route=seats.get(player);
      seats.delete(player);
      route?.endpoint.drop(player,reason);
    },
  };

  function stop(route) {
    routes.delete(route);
    route.controller.abort();
  }
  signal.addEventListener('abort',()=>{
    clearTimeout(timeout);
    for(const route of routes) stop(route);
  },{once:true});

  function start(open,id,via) {
    const route={controller:new AbortController()};
    routes.add(route);
    const active=()=>!signal.aborted && routes.has(route);
    const fail=reason=>{
      if (!active()) return;
      stop(route);
      if (!host) {
        if (!chosen && via==='direct') {
          clearTimeout(timeout);
          session.network?.(true);
          start(openRelay,backup,'relay');
        } else session.fail(reason);
        return;
      }
      for(const [player,owner] of seats) {
        if(owner!==route) continue;
        seats.delete(player);
        session.leave(player);
      }
      if(!routes.size) session.fail(reason);
    };
    const child={
      ...session,id,signal:route.controller.signal,fail,
      // A host's rejection is final. Only connection failures may fall back.
      reject:reason=>{ if(active()) session.fail(reason); },
      ready(endpoint) {
        if (!active() || route.endpoint) return;
        route.endpoint=endpoint;
        if (host) {
          if (!hosting) session.ready(table);
          hosting=true;
          return;
        }
        chosen=route;
        clearTimeout(timeout);
        session.network?.(false);
        session.ready({...endpoint,via});
      },
      network(value) {
        if (active() && !host) session.network?.(value);
      },
      enter(player) {
        if(!active() || !route.endpoint) return;
        if(seats.size>=3 || seats.has(player)) return route.endpoint.drop(player,'This room is full.');
        seats.set(player,route);
        session.enter(player);
      },
      leave(player) {
        if(seats.get(player)!==route) return;
        seats.delete(player);
        session.leave(player);
      },
      receive(data,from) {
        if (active() && (host ? seats.get(from)===route : chosen===route)) session.receive(data,from);
      },
    };
    Promise.resolve().then(()=>active() && open(child)).catch(()=>fail());
    return fail;
  }

  const fallback=start(openPeer,session.id,'direct');
  if (host) start(openRelay,backup,'relay');
  else timeout=setTimeout(fallback,wait);
}
