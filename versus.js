// Match validates raw progress. Neither the animation cadence, hero-specific
// battle score, order of arrival nor rounded WPM belongs in the verdict.
export const health = 650;
export const guard = 350;
export const maxHP = health + guard;

export function precisionHP(length, errors) {
  // Use the whole passage even on the first key. The 6th power makes 1%
  // lost accuracy cost about as much as an 11% advantage in typing speed.
  return Math.round(health * (length / (length + errors)) ** 6);
}

export function paceHP(fastest, time) {
  return Math.round(guard * Math.min(1,fastest / Math.max(1,time)));
}

function compare(a,b) {
  if (!a.finished || !b.finished) return Number(b.finished) - Number(a.finished) ||
    b.correct - a.correct;
  return b.hp - a.hp || a.errors - b.errors || a.time - b.time;
}

// Project from the last accepted snapshot every time. A retransmission can't
// deal damage twice. Undo gives the opponent back exactly the same guard.
export function standings(players, length) {
  const seats=players.map((player,index)=>{
    const {correct=0,errors=0,elapsed=0}=player.score || {};
    const finished=correct===length && elapsed>0;
    const time=finished ? Math.max(1,Math.round(elapsed)) : Infinity;
    return {index,player,correct,errors,finished,time,core:precisionHP(length,errors)};
  });
  const fastest=Math.min(...seats.map(row=>row.time));
  for (const row of seats) {
    // A shared front line caps incoming pressure even in a four-person room.
    // Once you finish, only the fraction of the fastest pace you held counts.
    const front=Math.max(0,...seats.map(other=>other===row ? 0 : other.correct));
    row.guard=row.finished ? paceHP(fastest,row.time) : guard-Math.round(guard*front/length);
    row.hp=row.core+row.guard;
  }
  const order=seats.slice().sort(compare);
  let rank=0;
  order.forEach((row,i)=>{
    if (!i || compare(order[i-1],row)) rank=i+1;
    row.rank=row.finished ? rank : null;
  });
  const winners=order.filter(row=>row.rank===1);
  const uncontested=winners.length===1 && seats.every(row=>row===winners[0] || (row.player.left && !row.finished));
  const victor=winners.length===1 && !uncontested ? winners[0] : null;
  return {seats,order,fastest,winners,uncontested,victor};
}
