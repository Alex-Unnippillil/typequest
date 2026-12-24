import { heroFor, heroPlacement } from './heroes.js';
import { drawRunner } from './runner.js';
import { drawArcanist } from './arcanist.js';
import { drawRanger } from './ranger.js';

const draw = { vanguard:drawRunner, arcanist:drawArcanist, ranger:drawRanger };
export function drawHero(ctx,id,state) {
  draw[heroFor(id).id](ctx,state);
}

// Sprite atlas coordinates for the top, bottom and walkable surface.
const rocks = { vanguard:[30,400,145], arcanist:[409,804,514], ranger:[810,1254,902] };
const lifetimes = {attack:194, special:490, hurt:215};

export function createPlayer(ground, actor, motion) {
  const base = ground.getContext('2d');
  const c = actor.getContext('2d');
  const island = new Image();
  island.decoding = 'async';
  let hero = heroFor(), rig, width, height;
  let pose = 'idle', start = 0, queued = false;

  function paint(now) {
    if (!rig || !c) return;
    if (!motion()) {
      pose = 'idle';
      queued = false;
      now = 0;
    }
    if (pose !== 'idle' && now-start >= lifetimes[pose]) {
      // At racing speed finish the current movement without stockpiling
      // animations. Every key still fires its projectile immediately.
      pose = queued && now-start < lifetimes[pose]+180 ? 'attack' : 'idle';
      start = now;
      queued = false;
    }
    const t = pose==='idle' ? (now%3200)/3200 : Math.max(0,(now-start)/lifetimes[pose]);
    c.clearRect(0,0,width,height);
    drawHero(c,hero.id,{...rig,pose,t,stride:now/2600});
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
    queued = false;
    actor.dataset.hero = hero.id;
    resize();
  }

  function hit(miss, special) {
    if (!motion()) return;
    const next = miss ? 'hurt' : special ? 'special' : 'attack';
    if (next==='attack' && pose!=='idle') {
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
  return { equip, paint, hit, get hero() { return hero; } };
}
