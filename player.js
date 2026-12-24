import { heroFor, heroPlacement } from './heroes.js';
import { drawRunner } from './runner.js';
import { drawArcanist } from './arcanist.js';
import { drawRanger } from './ranger.js';
import { paintPose, warmPoses } from './poses.js';

const draw = { vanguard:drawRunner, arcanist:drawArcanist, ranger:drawRanger };
export function drawHero(ctx,id,state) {
  id = heroFor(id).id;
  if (paintPose(ctx,id,state)) return;
  draw[id](ctx,state.pose==='leap' ? {...state,pose:'run'} : state);
}

// Sprite atlas coordinates for the top, bottom and walkable surface.
const rocks = { vanguard:[30,400,145], arcanist:[409,804,514], ranger:[810,1254,902] };
const lifetimes = {attack:254, special:525, hurt:224, entrance:610, victory:1200};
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

export function createPlayer(ground, actor, motion) {
  const base = ground.getContext('2d');
  const c = actor.getContext('2d');
  const island = new Image();
  island.decoding = 'async';
  let hero = heroFor(), rig, width, height;
  let pose = 'idle', start = 0, queued = false, finishing = false, overdrive = false;

  function paint(now) {
    if (!rig || !c) return;
    if (!motion()) {
      pose = 'idle';
      queued = finishing = false;
      now = 0;
    }
    if (pose !== 'idle' && now-start >= lifetimes[pose]) {
      // At racing speed finish the current movement without stockpiling
      // animations. Every key still fires its projectile immediately.
      pose = finishing ? 'victory' : queued && now-start < lifetimes[pose]+180 ? 'attack' : 'idle';
      finishing = false;
      start = now;
      queued = false;
    }
    const t = pose==='idle' ? (now%3200)/3200 : Math.max(0,(now-start)/lifetimes[pose]);
    c.clearRect(0,0,width,height);
    let {x,y,height:s} = rig;
    let stance = pose;
    if (pose==='entrance') {
      // A short takeoff, ballistic descent, plant and recovery.
      const a = Math.min(1,t/.7);
      stance = a<1 ? 'special' : t<.87 ? 'land' : 'idle';
      x -= s*.57*(1-a)**2;
      y -= s*.42*a*(1-a);
    }
    const state = {x,y,height:s,pose:stance,t:pose==='entrance' ? .25+.42*t : t,stride:now/1660};
    if (overdrive) orbit(c,rig,hero,now,false);
    drawHero(c,hero.id,state);
    if (overdrive) orbit(c,rig,hero,now,true);
  }

  function resize() {
    if (!base || !c) return;
    const w = actor.parentElement.clientWidth;
    width = actor.clientWidth;
    height = actor.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio || 1,2,1200/width);
    for (const layer of [ground,actor]) {
      if (layer.width !== Math.round(width*dpr)) layer.width = Math.round(width*dpr);
      if (layer.height !== Math.round(height*dpr)) layer.height = Math.round(height*dpr);
      layer.getContext('2d').setTransform(dpr,0,0,dpr,0,0);
    }
    c.imageSmoothingQuality = 'medium';
    base.clearRect(0,0,width,height);
    rig = heroPlacement(w,height,hero.id);
    const {x,y,height:s} = rig;
    const light = base.createRadialGradient(x,y-s*.5,0,x,y-s*.5,s*.79);
    light.addColorStop(0,'#17122bcd');
    light.addColorStop(.53,'#130d2f7a');
    light.addColorStop(.82,hero.deep+'37');
    light.addColorStop(1,hero.deep+'00');
    base.fillStyle = light;
    base.fillRect(0,0,width,height);
    if (island.naturalWidth) {
      const [top,bottom,surface] = rocks[hero.id];
      const span = Math.min(height*.99,w*.39);
      const scale = span/island.naturalWidth;
      base.drawImage(island,0,top,island.naturalWidth,bottom-top,
        x-span/2,y-(surface-top)*scale,span,(bottom-top)*scale);
    }
    base.beginPath();
    base.ellipse(x,y,s*.36,s*.044,0,0,Math.PI*2);
    base.fillStyle = '#06031bc9';
    base.fill();
    base.strokeStyle = hero.color+'9f';
    base.lineWidth = s*.009;
    base.stroke();
    paint(performance.now());
  }

  function equip(id) {
    hero = heroFor(id);
    pose = 'idle';
    queued = finishing = overdrive = false;
    actor.dataset.hero = hero.id;
    actor.dataset.art = 'vector';
    warmPoses(hero.id).then(ok=>{
      if (ok && hero.id===id) {
        actor.dataset.art = 'sprite';
        paint(performance.now());
      }
    });
    resize();
  }

  function entrance() {
    if (!motion()) return;
    start = performance.now();
    pose = 'entrance';
  }

  function hit(miss, special, final) {
    if (!motion()) return;
    const next = miss ? 'hurt' : special ? 'special' : 'attack';
    finishing = !!final;
    // A rune can land just after a charged strike. Keep the hero airborne
    // through both casts instead of restarting a leap in mid-flight.
    if (next==='special' && pose==='special' && performance.now()-start<285) return;
    if (next==='attack' && pose!=='idle' && pose!=='entrance') {
      queued = true;
    } else {
      queued = false;
      pose = next;
      start = performance.now();
    }
  }

  island.onload = resize;
  island.src = new URL('./assets/pedestals.webp',import.meta.url);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(actor);
  else window.addEventListener('resize',resize);
  return { equip, paint, hit, entrance,
    charge(active) {
      overdrive = active;
      if (!motion()) paint(0);
    },
    get hero() { return hero; },
  };
}
