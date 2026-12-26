import {heroFor,heroes} from './heroes.js';
import {drawFinisher,finisherNames} from './finisher-art.js';
import {strikeMs,impactAt} from './boss-combat.js';
import {playSound,stopSceneSounds} from './sounds.js';

const duration=1850;
const contact=.62;
const brace=contact-strikeMs*impactAt/duration;

// The host's verdict is already recorded. This is a local, skippable replay
// of that verdict. Its clock cannot start another round or award another win.
export function createFinisher(enabled,fullEffects,versus) {
  const arena=document.getElementById('landscape');
  const title=document.querySelector('.level-title');
  const canvas=document.createElement('canvas');
  canvas.className='duel-fx';
  canvas.setAttribute('aria-hidden','true');
  const strip=document.createElement('div');
  strip.className='finish-strip';
  strip.setAttribute('aria-hidden','true');
  strip.innerHTML='<i></i><bdi></bdi><span></span>';
  const banner=document.createElement('div');
  banner.className='finish-title';
  banner.innerHTML='<small>Finishing move</small><b></b><button data-action="skip">Skip <kbd>Enter</kbd></button>';
  banner.addEventListener('pointerdown',event=>event.preventDefault());
  let next,frame,timer,hero,right,start,last,w,h;

  function cancel() {
    if (!next) return;
    next=null;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    delete arena.dataset.finish;
    delete arena.dataset.winner;
    canvas.remove();
    canvas.width=canvas.height=1;
    strip.remove();
    banner.remove();
    stopSceneSounds();
  }
  function skip() {
    const reveal=next;
    cancel();
    reveal?.();
  }
  function resize() {
    w=arena.clientWidth;
    h=arena.clientHeight;
    const dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(2200000/(w*h||1)));
    canvas.width=Math.max(1,Math.round(w*dpr));
    canvas.height=Math.max(1,Math.round(h*dpr));
  }
  function paint(now) {
    if (!next) return;
    const t=Math.max(0,(now-start)/duration);
    if (t>=1 || !enabled() || document.hidden) return skip();
    try {
      const c=canvas.getContext('2d');
      if (!c || !w || !h) return skip();
      c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      c.clearRect(0,0,w,h);
      // Fire the costume's own attack and guard gestures on the same clock
      // as the weapon, even if a browser skips a frame near the impact.
      if (last<.26 && t>=.26) {
        versus.pose(right,false,start+.26*duration);
        if (t<.43) playSound(hero.id);
      }
      if (last<brace && t>=brace) versus.pose(!right,true,start+brace*duration);
      if (last<contact && t>=contact && t<.78) playSound('break');
      drawFinisher(c,hero.id,t,w,h,fullEffects());
      last=t;
      frame=requestAnimationFrame(paint);
    } catch (error) {
      console.warn('Skipping finisher',error);
      skip();
    }
  }
  function play(winner,match,reveal) {
    cancel();
    if (!enabled() || document.hidden) return reveal();
    right=winner.index!==match.index;
    hero=heroFor(winner.player.hero);
    const move=finisherNames[hero.id];
    const name=winner.player.name;
    const verdict=match.series?.champion ? 'Series champion' : match.series ? 'Round '+match.series.round+' winner' : 'Duel winner';
    const theme='--finish-tone:'+hero.color+';--finish-shade:'+hero.deep+';--portrait:'+heroes.indexOf(hero)*50+'%';
    strip.style.cssText=banner.style.cssText=theme;
    strip.dataset.hero=hero.id;
    strip.querySelector('bdi').textContent=name;
    strip.querySelector('span').textContent=verdict;
    banner.querySelector('b').textContent=move;
    document.getElementById('announcer').textContent=verdict+', '+name+'. '+move+'.';
    versus.reset();
    arena.dataset.finish=hero.id;
    arena.dataset.winner=right?'right':'left';
    arena.append(canvas,strip);
    title.append(banner);
    // A mobile keyboard or a long passage may have scrolled the arena away.
    if (arena.getBoundingClientRect().top<0) arena.scrollIntoView({block:'start',behavior:'instant'});
    resize();
    start=performance.now();
    last=-1;
    next=reveal;
    timer=setTimeout(skip,duration+100);
    frame=requestAnimationFrame(paint);
  }
  window.addEventListener('resize',()=>{if (next) resize();});
  document.addEventListener('visibilitychange',()=>{if (document.hidden) skip();});
  return {play,skip,cancel,get active(){return !!next;}};
}
