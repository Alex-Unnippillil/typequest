// A seat keeps its stream across short relay outages. These delivery numbers
// are independent of encrypted packet numbers and of match round numbers.
const windowSize = 32;
export class Delivery {
  sent = 0;
  delivered = 0;
  inFlight = new Map();
  inbox = new Map();
  backlog = [];

  stamp(message, now) {
    const n = ++this.sent;
    this.inFlight.set(n,{message,now});
    return n;
  }

  offer(message, writable, now) {
    if (writable && !this.backlog.length && this.inFlight.size<windowSize) {
      return this.stamp(message,now);
    }
    // Only the latest progress is useful while disconnected. Preserve control
    // messages, including reset, start and done, as ordering boundaries.
    if (message.action==='score') {
      for(let i=this.backlog.length-1;i>=0;i--) {
        const prior=this.backlog[i];
        if(prior.action!=='score' || prior.round!==message.round) break;
        if(prior.id===message.id) {
          this.backlog[i]=message;
          return 0;
        }
      }
    }
    if(this.backlog.length>=64) return -1;
    this.backlog.push(message);
    return 0;
  }

  acknowledge(n) {
    if(!Number.isSafeInteger(n) || n<1 || n>this.sent) return;
    for(const key of this.inFlight.keys()) {
      if(key>n) break;
      this.inFlight.delete(key);
    }
  }

  flush(now, transmit, reconnect=false) {
    let budget=8;
    for(const [n,item] of this.inFlight) {
      if(!reconnect && now-item.now<1400) continue;
      item.now=now;
      transmit(n,item.message);
      if(!--budget) return;
    }
    while (budget-- && this.backlog.length && this.inFlight.size<windowSize) {
      const message=this.backlog.shift();
      transmit(this.stamp(message,now),message);
    }
  }

  accept(n,message,receive) {
    if(!Number.isSafeInteger(n) || n<1 || n>this.delivered+windowSize) return false;
    if(n>this.delivered && !this.inbox.has(n)) this.inbox.set(n,message);
    while(this.inbox.has(this.delivered+1)) {
      const next=this.inbox.get(++this.delivered);
      this.inbox.delete(this.delivered);
      receive(next);
    }
    // A duplicate may mean the previous acknowledgement was lost.
    return true;
  }
}
