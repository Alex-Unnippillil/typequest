import { paintBossCast } from './boss-effects.js';
import { drawGuardianState } from './boss-guardians.js';
import { guardianScores } from './guardian-motion.js';
import { createGuardianFX } from './guardian-fx.js';
import { heroPlacement } from './heroes.js';

// The study uses an isolated clock. It never sends a key to the run, raises
// Fury or changes HP. With motion disabled each tab shows one key pose.
export function showStudy(panel,magic,hero,motion,fullEffects,particles) {
  const card=document.createElement('section');
  card.className='duel-study';
  const canvas=document.createElement('canvas');
  const c=canvas.getContext('2d');
  if (!c) return;
  const action=document.createElement('button');
  action.type='button';
  action.className='secondary';
  action.textContent='Preview special';
  const name=document.createElement('strong');
  name.textContent=magic.guardian;
  const picker=document.createElement('div');
  picker.className='pose-picker';
  picker.setAttribute('role','radiogroup');
  picker.setAttribute('aria-label','Guardian animation');
  canvas.setAttribute('role','img');
  card.append(canvas,name,action,picker);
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
  const fx=createGuardianFX();
  const shade=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.5);
  shade.addColorStop(0,magic.color+'86');
  shade.addColorStop(.46,'#0a0a0a80');
  shade.addColorStop(1,'#040404da');
  const poses=[
    ['fury','Fury',2900,.276],['idle','Idle',guardianScores[magic.index].seconds*1000,.34],
    ['attack','Attack',1050,.62],['damage','Damage',720,.24],['defeat','Defeat',1450,.48],
  ];
  let pending,start,pose=poses[0];
  function paint(t) {
    c.fillStyle='#090909';
    c.fillRect(0,0,w,h);
    c.globalAlpha=.65;
    if (sky.width && sky.height) c.drawImage(sky,0,0,w,h*1.18);
    c.globalAlpha=1;
    const state=pose[0];
    if (state==='fury') {
      if (t>.35) {
        for (const art of [island,heroArt]) {
          if (art.width && art.height) c.drawImage(art,0,0,w*.44,h);
        }
      }
      paintBossCast(c,e,t,w,h,rig,fullEffects());
      return;
    }
    c.fillStyle=shade;
    c.fillRect(0,0,w,h);
    const scale=h*.99;
    fx.paint(c,t*(state==='defeat'?1.1:.48),w,h,w*.5,h*.46,h*.64,fullEffects());
    c.save();
    c.translate(w*.5,h*.46);
    c.scale(scale/200,scale/200);
    drawGuardianState(c,magic.index,magic,state,t,fullEffects());
    c.restore();
  }
  function still() { fx.reset(); paint(pose[3]); }
  function sample(now) {
    if (!card.isConnected) return;
    const t=(now-start)/pose[2];
    if (!motion() || document.hidden || t>=1) return still();
    paint(Math.max(0,t));
    pending=requestAnimationFrame(sample);
  }
  function play() {
    cancelAnimationFrame(pending);
    action.hidden=!motion();
    if (!motion()) return still();
    const [state,label]=pose;
    fx.reset();
    if ((state==='damage' || state==='defeat') && particles()) {
      fx.hit(0,{magic,hero,final:state==='defeat',special:true,full:fullEffects()});
    }
    action.textContent=state==='fury'?'Replay special':'Replay '+label.toLowerCase();
    start=performance.now();
    pending=requestAnimationFrame(sample);
  }
  function select(item) {
    pose=item;
    canvas.setAttribute('aria-label',magic.guardian+' · '+magic.stance+' · '+
      (pose[0]==='fury'?magic.style.name+'. '+magic.style.lore:pose[1]));
  }
  for (const item of poses) {
    const label=document.createElement('label');
    const option=document.createElement('input');
    option.type='radio';
    option.name='guardian-motion';
    option.value=item[0];
    option.checked=item===pose;
    option.onchange=()=>{ if (option.checked) { select(item); play(); } };
    label.append(option,item[1]);
    picker.append(label);
  }
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  function refresh() {
    cancelAnimationFrame(pending);
    action.hidden=!motion();
    still();
  }
  preference.addEventListener('change',refresh);
  action.onclick=play;
  select(pose);
  refresh();
  return ()=>{
    cancelAnimationFrame(pending);
    preference.removeEventListener('change',refresh);
  };
}
