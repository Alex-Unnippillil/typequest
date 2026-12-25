import { paintBossCast } from './boss-effects.js';
import { heroPlacement } from './heroes.js';

// A self-contained stage miniature. No Run, party or input handlers are
// involved and the underlying typing session stays paused in this dialog.
export function showStudy(panel,magic,hero,motion,fullEffects) {
  const card=document.createElement('section');
  card.className='duel-study';
  const canvas=document.createElement('canvas');
  const c=canvas.getContext('2d');
  if (!c) return;
  const action=document.createElement('button');
  action.type='button';
  action.className='secondary';
  action.textContent='▶  Preview special';
  action.hidden=!motion();
  const name=document.createElement('strong');
  name.textContent=magic.guardian;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',magic.style.name+'. '+magic.style.lore);
  card.append(canvas,name,action);
  panel.querySelector('.art-card').after(card);
  const w=840, h=292;
  canvas.width=w*1.5;
  canvas.height=h*1.5;
  c.setTransform(1.5,0,0,1.5,0,0);
  const rig=heroPlacement(w,h,hero.id);
  const e={magic,hero,phase:2,bossSpecial:true,side:1,take:{preview:true}};
  const sky=document.getElementById('art');
  const heroArt=document.getElementById('actor');
  const island=document.getElementById('ground');
  let pending, start;
  function paint(t) {
    c.fillStyle='#090909';
    c.fillRect(0,0,w,h);
    c.globalAlpha=.65;
    if (sky.width && sky.height) c.drawImage(sky,0,0,w,h*1.18);
    c.globalAlpha=1;
    if (t>.35) {
      for (const art of [island,heroArt]) {
        if (art.width && art.height) c.drawImage(art,0,0,w*.44,h);
      }
    }
    paintBossCast(c,e,t,w,h,rig,fullEffects());
  }
  function still() { paint(.276); }
  function sample(now) {
    if (!card.isConnected) return;
    const t=(now-start)/2900;
    if (t>=1 || !motion() || document.hidden) return still();
    paint(t);
    pending=requestAnimationFrame(sample);
  }
  action.onclick=()=>{
    cancelAnimationFrame(pending);
    start=performance.now();
    action.textContent='↻  Replay special';
    pending=requestAnimationFrame(sample);
  };
  still();
  return ()=>cancelAnimationFrame(pending);
}
