// Each element is created once and recycled, even if an older spark has
// not quite gone out. All coordinates are from the cached reading layout.
export function createKeySparks(container) {
  const slots=Array.from({length:24},(_,i)=>{
    const spark=document.createElement('i');
    container.append(spark);
    const distance=10+i%5*3;
    const motion=spark.animate([
      {opacity:.92,transform:'translate(0,0) rotate(38deg)'},
      {opacity:0,transform:'translate(-'+distance+'px,var(--rise)) rotate(67deg) scale(.18)'},
    ],{duration:184+(i%5)*13,easing:'ease-out'});
    motion.cancel();
    return {spark,motion};
  });
  let next=0;
  return {
    hit({x,y,headroom,space,streak}) {
      const count=space || streak%5===0 ? 2 : 1;
      for (let i=0;i<count;i++) {
        const {spark,motion}=slots[next];
        next=(next+1)%slots.length;
        // Behind the last accepted glyph. The upper bound stays clear of
        // the previous line even at the smallest available line height.
        spark.style.translate=(x-6-i*3)+'px '+y+'px';
        spark.style.setProperty('--rise',-Math.min(headroom,12+9*i)+'px');
        motion.cancel();
        motion.play();
      }
    },
    reset() {for (const {motion} of slots) motion.cancel();}
  };
}

// Translate only painting surfaces. Labels, controls, the passage and its
// cursor share none of these transforms. An impact replaces an older one.
export function battlefieldImpulse(enabled) {
  const moves=[];
  let finishUntil=-Infinity;
  function reset() {
    for (const m of moves) m.cancel();
    moves.length=0;
    finishUntil=-Infinity;
  }
  function strike(rare=false) {
    if (!enabled()) return;
    const now=performance.now();
    if (now<finishUntil) return;
    reset();
    const distance=rare ? 3.75 : 2.25;
    const duration=rare ? 144 : 104;
    if (rare) finishUntil=now+duration;
    const frames=[
      {translate:'0px 0px'},
      {translate:distance+'px -0.75px',offset:.18},
      {translate:-distance*.55+'px 0.5px',offset:.49},
      {translate:distance*.18+'px 0px',offset:.78},
      {translate:'0px 0px'},
    ];
    for (const layer of document.querySelectorAll('#landscape > canvas,#motes > canvas')) {
      moves.push(layer.animate(frames,{duration,easing:'ease-out'}));
    }
  }
  return {strike,reset};
}
