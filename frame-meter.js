// Observe actual combat draws on the existing animation clock. No extra
// animation loop, pixel readbacks or per-frame DOM reads. A frame submitted
// to a canvas can still miss presentation in the browser's compositor.
export function createFrameMeter(element) {
  let enabled=false, previous, elapsed=0;
  const gaps=[];
  const rate=element.querySelector('b');
  const tail=element.querySelector('span');
  const size=element.querySelector('small');
  function pause() {
    if (previous===undefined) return;
    previous=undefined;
    gaps.length=elapsed=0;
    element.hidden=true;
  }
  function enable(value) {
    enabled=value;
    if (!enabled) pause();
  }
  function paint(now,idle) {
    if (!enabled) return;
    if (idle) return pause();
    if (previous===undefined) {
      previous=now;
      return;
    }
    if (now<=previous) return;
    const gap=now-previous;
    previous=now;
    gaps.push(gap);
    elapsed+=gap;
    if (elapsed<1000) return;
    gaps.sort((a,b)=>a-b);
    rate.textContent=(gaps.length*1000/elapsed).toFixed(1)+' FPS';
    tail.textContent='P95 '+gaps[Math.ceil(gaps.length*.95)-1].toFixed(1)+' ms';
    const dpr=window.devicePixelRatio || 1;
    size.textContent=Math.round(window.innerWidth*dpr)+' × '+Math.round(window.innerHeight*dpr);
    element.hidden=false;
    gaps.length=elapsed=0;
  }
  return {enable,pause,paint};
}
