// The practice range has no Run, matchmaking or scoring state. Sample the
// same choreography and art on a slower clock so the release is readable.
import { keyMove, baseKeys, shiftedKeys } from './key-motion.js';
import { moveName } from './key-names.js';
import { drawKeyAttack } from './key-art.js';
import { heroes, heroFor } from './heroes.js';
import { combatMotion } from './combat.js';
import { drawHero } from './player.js';
import { actionCostume } from './flourish.js';
import { costumeSet } from './armaments.js';
import { warmPoses } from './poses.js';
import { spriteDemand } from './sprite-manifest.js';
import { panelScale } from './illustration.js';
import { spellTrails } from './spell-trails.js';
import { weaponEffects } from './techniques.js';

const rows=[baseKeys[36]+'1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", "zxcvbnm,./"];
const label=ch=>ch===' ' ? 'Space' : ch;
const tau=2*Math.PI;

function target(c,x,y,r,color,impact) {
  c.save();
  c.translate(x,y);
  c.fillStyle='#070705c9';
  c.strokeStyle='#f7d68d';
  c.lineWidth=1;
  for (const scale of [1,.92]) {
    c.beginPath();
    c.arc(0,0,r*scale,0,tau);
    if (scale===1) c.fill();
    c.stroke();
  }
  for (let i=0;i<8;i++) {
    c.fillStyle=i%2 ? '#f7d68d' : color;
    c.beginPath();
    c.moveTo(0,-r*1.16); c.lineTo(4,-r*.96);
    c.lineTo(0,-r*.79); c.lineTo(-4,-r*.96);
    c.fill();
    c.rotate(tau/8);
  }
  if (impact) {
    c.globalAlpha=impact;
    c.strokeStyle=color;
    c.lineWidth=impact*3;
    c.beginPath();
    c.arc(0,0,r*(1.55-impact*.6),0,tau);
    c.stroke();
  }
  c.restore();
}

export function practiceRange(panel,selected,heroStyle,menuPainting,level,motion,fullEffects) {
  const root=panel.querySelector('.range');
  root.innerHTML='<div class="range-heroes" role="group" aria-label="Preview hero">'+
    heroes.map(hero=>'<button data-preview="'+hero.id+'" style="'+heroStyle(hero)+'"><i class="portrait"></i>'+hero.name+'</button>').join('')+
    '</div><div class="range-art"><canvas aria-hidden="true"></canvas>'+
    '<output><kbd></kbd><strong></strong></output></div>'+
    '<div class="range-tip"><span>Type or tap a key. Use Shift for more moves.</span><b></b></div>'+
    '<div class="range-board" role="group" aria-label="Attack keys"></div>';
  menuPainting(root.querySelector('.range-art'),level);
  const canvas=root.querySelector('canvas'), c=canvas.getContext('2d');
  const board=root.querySelector('.range-board');
  const tabs=root.querySelectorAll('[data-preview]');
  const count=root.querySelector('.range-tip b');
  const cap=root.querySelector('kbd'), title=root.querySelector('strong');
  const combat=combatMotion(), shots=[], keys=new Map(), tried=new Map();
  let w,h,hero,alternate,costume,latest,frame,stopped=false,shift=false,beat=0;
  let last=0, flash=0, demand;
  const time=()=>performance.now()*.64;

  function paint() {
    if (stopped || !w || !hero) return;
    const now=time(), active=motion(), full=fullEffects();
    const height=Math.min(h*.69,w*.32);
    const rig={x:Math.max(w*.18,height*.66),y:h*.86,height};
    const hold=beat ? last+107 : 0;
    const state=combat.sample(hero.id,active ? now : hold);
    const r=Math.min(w*.122,h*.285), x=w*.8, y=h*.44;
    c.clearRect(0,0,w,h);
    c.fillStyle='#060503b0';
    c.beginPath(); c.ellipse(rig.x,rig.y,rig.height*.43,rig.height*.055,0,0,tau); c.fill();
    if (!alternate?.(c,rig,state,combat,active ? now : hold,active && full) &&
        !costume?.(c,rig,state.body)) drawHero(c,hero.id,{...rig,...state});
    if (active) weaponEffects(c,hero,rig,state,combat.contacts,now,full);

    const impact=active ? Math.max(0,1-(now-flash)/145) : 0;
    target(c,x,y,r,hero.color,flash && impact);
    // Hold the finished weapon at a larger scale for close inspection.
    if (!active || !shots.length) {
      c.save();
      c.translate(x+r*.13,y);
      drawKeyAttack(c,latest,.55,r*.32,-.19,full);
      c.restore();
    }
    if (!active) { shots.length=0; return; }
    for (let i=shots.length-1;i>=0;i--) {
      const {move,start}=shots[i], t=Math.max(0,(now-start)/move.flight);
      if (t>=1) { shots.splice(i,1); flash=now; continue; }
      const dx=x-w*.26, lift=move.arc*h*.7;
      if (full) spellTrails(c,{hero,power:0,hot:false,x:x-dx,y,endX:x,endY:y,
        lift,hand:move.hand,turn:move.turn},t,r/46);
      c.save();
      c.translate(x-(1-t)*dx,y-lift*t*(1-t));
      const a=Math.atan2(lift*(2*t-1),dx);
      drawKeyAttack(c,move,t,r*.37,a,full);
      c.restore();
    }
    if (shots.length || now<flash+145) schedule();
  }

  function schedule() {
    if (stopped || frame) return;
    frame=requestAnimationFrame(()=>{frame=0;paint();});
  }

  function resize() {
    w=canvas.clientWidth; h=canvas.clientHeight;
    if (!w || !h) return;
    const scale=panelScale(w,h,devicePixelRatio,true);
    canvas.width=Math.round(w*scale); canvas.height=Math.round(h*scale);
    c.setTransform(scale,0,0,scale,0,0);
    schedule();
  }

  function reflect() {
    const seen=tried.get(hero.id);
    count.textContent=seen.size+' / 95 tried';
    toggle.setAttribute('aria-pressed',String(shift));
    for (const [base,b] of keys) {
      const char=shift && base!==' ' ? shiftedKeys[baseKeys.indexOf(base)] : base;
      if (b.textContent!==label(char)) b.textContent=label(char);
      b.classList.toggle('tried',seen.has(char));
      b.classList.toggle('last',latest.char===char);
    }
    if (cap.textContent!==label(latest.char)) cap.textContent=label(latest.char);
    if (title.textContent!==moveName(latest)) title.textContent=moveName(latest);
  }
  function fire(char) {
    const move=keyMove(hero.id,char,beat+1);
    if (!move) return;
    latest=move;
    beat++;
    if (char!==' ') shift=move.shift;
    tried.get(hero.id).add(char);
    last=time();
    combat.hit(hero.id,last,false,false,false,{interval:240},{technique:move,streak:beat});
    if (motion()) {
      if (shots.length===6) shots.shift();
      shots.push({move,start:last});
    }
    reflect();
    schedule();
  }
  function choose(id) {
    const char=latest?.char ?? 'a';
    hero=heroFor(id);
    root.style.setProperty('--tint',hero.color);
    for (const tab of tabs) tab.setAttribute('aria-pressed',String(tab.dataset.preview===id));
    shots.length=0;
    combat.reset();
    beat=flash=0;
    alternate=costume=null;
    if (!tried.has(id)) tried.set(id,new Set());
    latest=keyMove(id,char);
    reflect();
    schedule();
    loadCostumes();
  }
  function loadCostumes() {
    const {id}=hero;
    demand=spriteDemand();
    Promise.all([warmPoses(id),warmPoses(id+'-arts')]).then(([base,arts])=>{
      if (stopped || hero.id!==id) return;
      if (base) costume=costumeSet(hero,costume);
      if (arts) alternate=actionCostume(hero,alternate);
      schedule();
    });
  }
  function refreshDensity() {
    if (demand===spriteDemand()) return;
    loadCostumes();
    resize();
  }
  function keydown(e) {
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || !keyMove(hero.id,e.key)) return;
    e.preventDefault();
    if (!e.repeat) fire(e.key);
  }
  function button(parent,text,click) {
    const b=document.createElement('button');
    b.textContent=text;
    b.onclick=click;
    parent.append(b);
    return b;
  }
  for (const row of rows) {
    const group=document.createElement('div');
    board.append(group);
    for (const ch of row) keys.set(ch,button(group,ch,()=>fire(shift ? shiftedKeys[baseKeys.indexOf(ch)] : ch)));
  }
  const bottom=document.createElement('div');
  board.append(bottom);
  const toggle=button(bottom,'Shift',()=>{shift=!shift; reflect();});
  keys.set(' ',button(bottom,'Space',()=>fire(' ')));
  button(bottom,'Replay',()=>fire(latest.char));
  for (const tab of tabs) tab.onclick=()=>choose(tab.dataset.preview);
  choose(selected);
  root.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  panel.addEventListener('keydown',keydown);
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener('resize',refreshDensity);
  resize();
  return ()=>{
    stopped=true;
    observer.disconnect();
    window.removeEventListener('resize',refreshDensity);
    panel.removeEventListener('keydown',keydown);
    cancelAnimationFrame(frame);
  };
}
