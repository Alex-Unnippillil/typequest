// Match validates raw progress. Neither the animation cadence, hero-specific
// battle score, order of arrival nor rounded WPM belongs in the verdict.
export const health = 650;
export const guard = 350;
export const runeValue = 20;
const runeCount = 3;
export const clashPace = guard - runeCount*runeValue;
export const maxHP = health + guard;

export function precisionHP(length, errors) {
  // Use the whole passage even on the first key. The 6th power makes 1%
  // lost accuracy cost about as much as an 11% advantage in typing speed.
  return Math.round(health * (length / (length + errors)) ** 6);
}

export function paceHP(fastest, time, reserve=guard) {
  return Math.round(reserve * Math.min(1,fastest / Math.max(1,time)));
}

function compare(a,b) {
  if (!a.finished || !b.finished) return Number(b.finished) - Number(a.finished) ||
    b.correct - a.correct;
  return b.hp - a.hp || a.errors - b.errors || a.time - b.time;
}

// An undo only retracts timestamps beyond the new caret. Copy before sending
// so even a coalesced update cannot rewrite a previously accepted snapshot.
export function checkpoints(previous, results, elapsed) {
  return results.map((clean,i)=>clean ? previous[i] || Math.max(1,Math.round(elapsed)) : 0);
}

function runeOwners(seats,settled) {
  const eligible=seats.filter(row=>row.finished || (!settled && !row.player.left));
  return Array.from({length:runeCount},(_,slot)=>{
    const stamp=row=>row.player.score?.runes?.[slot];
    const first=Math.min(...eligible.map(row=>stamp(row) || Infinity));
    return eligible.filter(row=>stamp(row)===first).map(row=>row.index);
  });
}

// Project from the last accepted snapshot every time. A retransmission can't
// deal damage twice. Undo gives the opponent back exactly the same guard.
export function standings(players, length, clash=false, settled=false) {
  const seats=players.map((player,index)=>{
    const {correct=0,errors=0,elapsed=0}=player.score || {};
    const finished=correct===length && elapsed>0;
    const time=finished ? Math.max(1,Math.round(elapsed)) : Infinity;
    return {index,player,correct,errors,finished,time,core:precisionHP(length,errors)};
  });
  const fastest=Math.min(...seats.map(row=>row.time));
  const reserve=clash ? clashPace : guard;
  const owners=clash ? runeOwners(seats,settled) : [];
  for (const row of seats) {
    row.marks=owners.map((ids,i)=>{
      if (ids.includes(row.index)) return ids.length>1 ? 'tied' : 'held';
      if (row.player.score?.runes?.[i]===0) return 'miss';
      return ids.length || settled || row.player.left ? 'lost' : 'open';
    });
    row.runeHP=runeValue*row.marks.filter(m=>m==='held'||m==='tied'||m==='open').length;
    // A shared front line caps incoming pressure even in a four-person room.
    // Once you finish, only the fraction of the fastest pace you held counts.
    const front=Math.max(0,...seats.map(other=>other===row || (other.player.left && !other.finished) ? 0 : other.correct));
    row.pace=row.finished ? paceHP(fastest,row.time,reserve) : reserve-Math.round(reserve*front/length);
    row.guard=row.pace+row.runeHP;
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
  return {seats,order,fastest,winners,uncontested,victor,owners,reserve};
}

// Last millisecond a clean finish would take the lead with the current
// checkpoints. Reuse the actual rounding and tiebreaks, even at 1 HP.
export function leadDeadline(board,me,limit) {
  const leader=board.order[0];
  if (!leader.finished || me.finished) return 0;
  let low=0, high=Math.floor(limit);
  while (low<high) {
    const time=Math.ceil((low+high)/2);
    const hp=me.core+me.runeHP+paceHP(board.fastest,time,board.reserve);
    if (compare({finished:true,hp,errors:me.errors,time},leader)<0) low=time;
    else high=time-1;
  }
  return low;
}
