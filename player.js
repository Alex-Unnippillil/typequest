import { heroFor, heroPlacement } from './heroes.js';
import { drawRunner } from './runner.js';
import { drawArcanist } from './arcanist.js';
import { drawRanger } from './ranger.js';
import { combatMotion } from './combat.js';
import { actionCostume } from './flourish.js';
import { arrivalEffects, weaponEffects } from './techniques.js';
import { paintPose, warmPoses } from './poses.js';
import { costumeSet } from './armaments.js';
import { footSeal, heroCrest, panelScale } from './illustration.js';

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
  c.save();
  c.translate(x,y-h*.05);
  c.scale(h,h);
  c.lineWidth=.007;
  c.strokeStyle=hero.color;
  for (let i=0;i<7;i++) {
    const a=turn+i*tau/7;
    if ((Math.sin(a)>0)!==front) continue;
    c.beginPath();
    c.ellipse(0,0,.44,.088,0,a-.65,a);
    c.stroke();
    const dx=.44*Math.cos(a), dy=.088*Math.sin(a);
    c.beginPath();
    c.moveTo(dx-.019,dy);
    c.lineTo(dx,dy-.042);
    c.lineTo(dx+.019,dy);
    c.lineTo(dx,dy+.042);
    c.fillStyle=i%2 ? hero.color : '#fff8cf';
    c.fill();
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

  function paint(now) {
    if (!rig || !c) return;
    const animated = motion();
    if (!animated) {
      combat.reset();
      now = 0;
    }
    const state = combat.sample(hero.id,now);
    c.clearRect(0,0,width,height);
    if (state.arrival!=null && fullEffects()) arrivalEffects(c,hero,rig,state);
    if (overdrive) orbit(c,rig,hero,now,false);
    const extra = state.action && alternate?.(c,rig,state,combat,now,fullEffects());
    if (!extra && !costume?.(c,rig,state.body)) drawHero(c,hero.id,{...rig,...state});
    const action = extra ? state.action : state.pose;
    if (actor.dataset.action!==action) actor.dataset.action=action;
    if (animated) weaponEffects(c,hero,rig,state,combat.contacts,now);
    if (overdrive) orbit(c,rig,hero,now,true);
  }

  function resize() {
    if (!base || !c) return;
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
    light.addColorStop(0,'#17122bee');
    light.addColorStop(.51,'#130d2fa2');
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

  function prepare() {
    if (!motion()) return;
    const id = hero.id;
    if (fullEffects()) warmPoses(hero.id+'-spirit');
    if (!alternate) warmPoses(hero.id+'-arts').then(ok=>{
      if(ok && hero.id===id) {
        alternate ??= actionCostume(hero);
        actor.dataset.arts='ready';
      }
    });
  }

  function equip(id, chosen = true) {
    if (hero.id!==id) {
      costume = alternate = null;
      delete actor.dataset.arts;
    }
    hero = heroFor(id);
    combat.reset();
    overdrive = false;
    actor.dataset.hero = hero.id;
    actor.dataset.art = 'vector';
    if (chosen) prepare();
    warmPoses(hero.id).then(ok=>{
      if (ok && hero.id===id) {
        costume ??= costumeSet(hero);
        actor.dataset.art = 'sprite';
        paint(performance.now());
      }
    });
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
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(actor);
  else window.addEventListener('resize',resize);
  return { equip, prepare, paint, hit, entrance,
    charge(active) {
      overdrive = active;
      if (!motion()) paint(0);
    },
    get hero() { return hero; },
  };
}
