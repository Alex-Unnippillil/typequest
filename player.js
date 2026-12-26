import { heroFor, heroPlacement } from './heroes.js';
import { drawRunner } from './runner.js';
import { drawArcanist } from './arcanist.js';
import { drawRanger } from './ranger.js';
import { combatMotion, guardPose } from './combat.js';
import { lean } from './duel-impact.js';
import { impactAt } from './boss-combat.js';
import { actionCostume } from './flourish.js';
import { arrivalEffects, weaponEffects } from './techniques.js';
import { paintPose, warmPoses } from './poses.js';
import { spriteDensity, spriteDemand } from './sprite-manifest.js';
import { costumeSet } from './armaments.js';
import { footSeal, heroCrest, panelScale } from './illustration.js';
import { plant, mantle } from './mantle.js';

const draw = { vanguard:drawRunner, arcanist:drawArcanist, ranger:drawRanger };
export function drawHero(ctx,id,state) {
  id = heroFor(id).id;
  if (paintPose(ctx,id,state)) return;
  draw[id](ctx,state.pose==='leap' ? {...state,pose:'run'} : state);
}

// Sprite atlas coordinates for the top, bottom and walkable surface.
const rocks = { vanguard:[30,400,145], arcanist:[409,804,514], ranger:[810,1254,902] };
const tau = Math.PI*2;

// The runes orbit the boots in perspective, passing behind the actor at
// the far side of the ellipse. Keep the typing panel free of spell effects.
function orbit(c,rig,hero,time,front) {
  const {x,y,height:h} = rig;
  const turn = time/280;
  const arrow = hero.id==='ranger', blade=hero.id==='vanguard';
  c.save();
  c.translate(x,y-h*.05);
  c.scale(h,h);
  // Split the inner ring at the feet so the far arc passes behind them.
  c.lineWidth=.013;
  c.strokeStyle=hero.deep;
  c.beginPath();
  c.ellipse(0,0,.39,.078,0,front ? 0 : Math.PI,front ? Math.PI : tau);
  c.stroke();
  c.lineWidth=.008;
  c.strokeStyle=hero.color;
  for (let i=0;i<7;i++) {
    const a=turn+i*tau/7;
    if ((Math.sin(a)>0)!==front) continue;
    c.beginPath();
    c.ellipse(0,0,.44,.088,0,a-.65,a);
    c.stroke();
    const dx=.44*Math.cos(a), dy=.088*Math.sin(a);
    c.save();
    c.translate(dx,dy);
    c.fillStyle=hero.color;
    c.beginPath();
    if (blade) {
      c.scale(front ? -1 : 1,1);
      c.moveTo(-.029,0);
      c.lineTo(.052,-.084);
      c.lineTo(.019,.003);
      c.lineTo(-.026,.018);
    } else if (arrow) {
      c.rotate(Math.atan2(.2*Math.cos(a),-Math.sin(a)));
      c.moveTo(.05,0);
      c.lineTo(-.035,-.033);
      c.lineTo(-.01,0);
      c.lineTo(-.035,.033);
    } else {
      c.rotate(turn+i);
      for(let j=0;j<4;j++) {
        c.rotate(Math.PI/2);
        c.lineTo(0,-.055);
        c.lineTo(.013,-.013);
      }
    }
    c.fill();
    c.fillStyle='#fffdf4';
    c.fillRect(-.006,-.006,.012,.012);
    c.restore();
  }
  c.restore();
}

// Draw behind the silhouette, on the trailing side of the gesture. Keep
// the space in front of the weapon open for the incoming boss attack.
function wake(c,rig,hero,{t,body,style,action}) {
  const guard=action==='guard';
  const power=style==='break' || style==='finale' ? 1 : style==='brace' ? .85 : .7;
  const pulse=guard ? Math.max(0,1-Math.abs(t-impactAt)*4) : Math.sin(Math.PI*t);
  const size=rig.height;
  c.save();
  c.translate(rig.x+body.dx*size,rig.y);
  c.scale(size,size);
  c.globalCompositeOperation='lighter';
  c.globalAlpha=power*(.35*Math.sin(Math.PI*t)+.65*pulse);
  c.fillStyle=hero.color;
  c.strokeStyle=hero.color;
  c.lineWidth=.009;
  if (hero.id==='vanguard') {
    // The phoenix plume fans out when the leading foot plants.
    for (let i=0;i<5;i++) {
      const reach=.29+.27*pulse;
      const y=-.06-i*.12;
      const x=-reach-i*.023;
      c.beginPath();
      c.moveTo(-.09,-.03);
      c.quadraticCurveTo(x,y*.42,x,y);
      c.quadraticCurveTo(x+.07,y*.64,-.09,-.03);
      c.fillStyle=i%2 ? hero.deep : hero.color;
      c.fill();
    }
  } else if (hero.id==='arcanist') {
    // A tilted orbit widens as the caster rises off the platform.
    const r=.35+.11*pulse;
    c.translate(0,-.31-body.lift);
    c.rotate(-.32-.42*pulse);
    c.beginPath();
    c.ellipse(0,0,r,.125,0,0,tau);
    c.stroke();
    for (let i=0;i<6;i++) {
      const a=t*tau+i*tau/6;
      const x=r*Math.cos(a),y=.125*Math.sin(a);
      c.beginPath();
      c.moveTo(x-.022,y); c.lineTo(x,y-.038);
      c.lineTo(x+.022,y); c.lineTo(x,y+.038);
      c.fillStyle=i%2 ? '#fff7dc' : hero.color;
      c.fill();
    }
  } else {
    // Wind follows the low foot on a retreat and reverses on release.
    c.translate(0,-body.lift*.65);
    if (guard) c.scale(-1,1);
    for(let i=0;i<3;i++) {
      const x=-.39-.22*pulse+.055*i, y=-.11-.115*i;
      c.beginPath();
      c.moveTo(x,y-.12*pulse);
      c.quadraticCurveTo(-.4,y+.1,.06,y-.01);
      c.quadraticCurveTo(-.31,y+.03,x,y-.12*pulse);
      c.fillStyle=i===1 ? '#fffcd2' : hero.color;
      c.fill();
    }
  }
  c.restore();
}

export function createPlayer(ground, actor, motion, fullEffects = () => true) {
  const base = ground.getContext('2d');
  const c = actor.getContext('2d');
  const island = new Image();
  island.decoding = 'async';
  let hero = heroFor(), rig, width, height, costume, alternate;
  const combat = combatMotion();
  let overdrive = false;
  let selected=false, demand, revision=0;

  function paint(now,contact,assist) {
    if (!rig || !c) return;
    const animated = motion();
    if (!animated) {
      combat.reset();
      now = 0;
    }
    const state = combat.sample(hero.id,now,animated ? assist : undefined);
    if (animated && contact) guardPose(hero.id,state,contact);
    c.clearRect(0,0,width,height);
    const full = fullEffects();
    if (state.arrival!=null && full) arrivalEffects(c,hero,rig,state);
    if (overdrive) orbit(c,rig,hero,now,false);
    const recoil=animated && lean(c,rig,hero.id,state,contact);
    if (full && (state.action==='guard' || state.action==='return' || state.pose==='special')) {
      wake(c,rig,hero,state);
    }
    if (animated) {
      c.save();
      plant(c,rig,hero.id,state);
      if (full && costume) mantle(c,hero.id,rig,state,!!(state.action && alternate),now);
    }
    const extra = state.action && alternate?.(c,rig,state,combat,now,full);
    if (!extra && !costume?.(c,rig,state.body)) drawHero(c,hero.id,{...rig,...state});
    const action = extra ? state.action : state.pose;
    if (actor.dataset.action!==action) actor.dataset.action=action;
    if (animated) {
      weaponEffects(c,hero,rig,state,combat.contacts,now,full);
      c.restore();
    }
    if (recoil) c.restore();
    if (overdrive) orbit(c,rig,hero,now,true);
  }

  function resize() {
    if (!base || !c || demand===undefined) return;
    const w = actor.parentElement.clientWidth;
    width = actor.clientWidth;
    height = actor.clientHeight;
    if (!width || !height) return;
    const dpr = panelScale(width,height,window.devicePixelRatio,true);
    for (const layer of [ground,actor]) {
      if (layer.width !== Math.round(width*dpr)) layer.width = Math.round(width*dpr);
      if (layer.height !== Math.round(height*dpr)) layer.height = Math.round(height*dpr);
      layer.getContext('2d').setTransform(dpr,0,0,dpr,0,0);
    }
    c.imageSmoothingQuality = 'high';
    base.imageSmoothingQuality = 'high';
    base.clearRect(0,0,width,height);
    rig = heroPlacement(w,height,hero.id);
    const {x,y,height:s} = rig;
    const light = base.createRadialGradient(x,y-s*.5,0,x,y-s*.5,s*.79);
    light.addColorStop(0,'#000000ee');
    light.addColorStop(.51,'#0e0e0ea2');
    light.addColorStop(.72,hero.deep+'46');
    light.addColorStop(1,hero.deep+'00');
    base.fillStyle = light;
    base.fillRect(0,0,width,height);
    heroCrest(base,x,y-s*.49,s*.517,hero);
    if (island.naturalWidth) {
      const [top,bottom,surface] = rocks[hero.id];
      const span = Math.min(height*.99,w*.39);
      const scale = span/island.naturalWidth;
      base.drawImage(island,0,top,island.naturalWidth,bottom-top,
        x-span/2,y-(surface-top)*scale,span,(bottom-top)*scale);
    }
    footSeal(base,x,y,s*.41,hero.color,12);
    paint(performance.now());
  }

  // A new cel needs a lit surface, a temporary mask and several passes.
  // Prepare at most one in each available idle period. Never force work
  // onto a busy frame or retain an unequipped hero through a callback.
  let pending=null;
  function warmCostumes(retries=32) {
    if (pending!==null || !window.requestIdleCallback || !motion()) return;
    pending=window.requestIdleCallback(deadline=>{
      pending=null;
      if (document.hidden || !motion()) return;
      if (deadline.timeRemaining()<1.5) {
        // A 240 Hz frame lasts only 4.17 ms. Accept short idle windows,
        // retry through a busy entrance, then fall back to on-demand cels.
        if (retries) warmCostumes(retries-1);
        return;
      }
      if (costume?.warm() || alternate?.warm()) warmCostumes();
    });
  }

  function loadCostumes() {
    const id = hero.id;
    const request=++revision;
    demand=spriteDemand();
    warmPoses(id).then(ok=>{
      if (ok && request===revision) {
        costume=costumeSet(hero,costume);
        actor.dataset.art='sprite';
        actor.dataset.density=String(spriteDensity(costume.sheet));
        if (selected) warmCostumes();
        paint(performance.now());
      }
    });
    if (!selected || !motion()) return;
    if (fullEffects()) warmPoses(id+'-spirit');
    if (costume || alternate) warmCostumes();
    warmPoses(id+'-arts').then(ok=>{
      if(ok && request===revision) {
        alternate=actionCostume(hero,alternate);
        actor.dataset.arts='ready';
        warmCostumes();
      }
    });
  }

  function prepare() {
    selected=true;
    loadCostumes();
  }

  function dropCostumes() {
    if (pending!==null) window.cancelIdleCallback(pending);
    pending=null;
    costume = alternate = null;
    delete actor.dataset.arts;
    delete actor.dataset.density;
  }

  // The rival's canvases and observers survive between matches. Discard
  // their pixels and lit cels, leaving the shared source sheets for allies.
  function releaseSurfaces() {
    revision++;
    dropCostumes();
    demand=undefined;
    rig=null;
    selected=overdrive=false;
    combat.reset();
    delete actor.dataset.art;
    delete actor.dataset.action;
    for (const layer of [ground,actor]) layer.width=layer.height=1;
  }

  function equip(id, chosen = true) {
    if (hero.id!==id) dropCostumes();
    hero = heroFor(id);
    combat.reset();
    overdrive = false;
    actor.dataset.hero = hero.id;
    actor.dataset.art = costume ? 'sprite' : 'vector';
    selected=chosen;
    loadCostumes();
    resize();
  }

  function entrance(now) {
    if (motion()) combat.entrance(now);
  }

  function hit(miss, special, final, rhythm, event, now) {
    if (motion()) combat.hit(hero.id,now,miss,special,final,rhythm,event);
  }

  island.onload = resize;
  island.src = new URL('./assets/pedestals.webp',import.meta.url);
  const observed = typeof ResizeObserver !== 'undefined';
  if (observed) new ResizeObserver(resize).observe(actor);
  // The actor's CSS box can stay fixed across a change of monitor.
  window.addEventListener('resize',()=>{
    if (actor.hidden || demand===undefined) return;
    const changed=demand!==spriteDemand();
    if (changed) loadCostumes();
    if (!observed || changed) resize();
  });
  return { equip, prepare, paint, hit, entrance, releaseSurfaces,
    recall(now) { if (motion()) combat.recall(now); },
    charge(active) {
      overdrive = active;
      if (!motion()) paint(0);
    },
    get hero() { return hero; },
  };
}
