import { sprites, islands } from './frames.js';
import { stageSheet } from './preload.js';

// Crisp static artwork, independent from the animated FX canvas. Ground and
// actor anchors are shared across all viewport sizes, including portrait.
const tau = Math.PI * 2;
export function paintArena(canvas) {
  const ctx = canvas.getContext('2d');
  const root = canvas.parentElement;
  let portrait, platform;
  let current = -1, chapter, magic, phase = 0, clear = false;
  let lastStamp = '';

  function atlas(kind, previous) {
    const entry = stageSheet(kind, current);
    if (entry !== previous && !entry.loaded) {
      entry.ready.then(ok => {
        // The player can skip, retry or choose another stage while loading.
        if (entry !== portrait && entry !== platform) return;
        if (!ok) root.dataset.missing = 'true';
        render();
      });
    }
    return entry;
  }

  function ward(cx, cy, r) {
    const {color,accent} = magic;
    ctx.save();
    ctx.translate(cx,cy);
    const field = ctx.createRadialGradient(0,0,0,0,0,r*1.2);
    field.addColorStop(0,'#0b0b22ed');
    field.addColorStop(.57,'#19132fc7');
    field.addColorStop(.76,color+'55');
    field.addColorStop(.9,color+'33');
    field.addColorStop(1,color+'00');
    ctx.fillStyle = field;
    ctx.fillRect(-r*1.2,-r*1.2,r*2.4,r*2.4);
    ctx.shadowColor = color;
    ctx.shadowBlur = r*.055;
    const sides = [12,8,6,10,16,9,7,5][chapter];
    function ring(size,weight,tint,split) {
      ctx.lineWidth = r * weight;
      ctx.strokeStyle = tint;
      ctx.beginPath();
      const count = split ? sides : 1;
      for (let i=0;i<count;i++) {
        const a = i*tau/count;
        const start = a + (split ? .043 : 0);
        ctx.moveTo(size*r*Math.cos(start),size*r*Math.sin(start));
        ctx.arc(0,0,size*r,start,a+tau/count-(split ? .043 : 0));
      }
      ctx.stroke();
    }
    // Each broken seal removes a ring. The illustration remains unchanged.
    if (!clear) {
      ctx.rotate(-Math.PI/2);
      if (phase < 1) ring(1,.009,'#ffebbd',false);
      if (phase < 2) ring(.945,.022,accent,true);
      ring(.86,.009,color,false);
      ctx.lineWidth = Math.max(1,r*.008);
      ctx.strokeStyle = '#fff5cebf';
      ctx.fillStyle = color;
      for (let i=0;i<sides;i++) {
        const x = r * (phase < 2 ? .945 : .86);
        const d = r * (i % 2 ? .027 : .05);
        ctx.beginPath();
        ctx.moveTo(x+d*1.9,0);
        ctx.lineTo(x,-d*.57);
        ctx.lineTo(x-d*1.65,0);
        ctx.lineTo(x,d*.57);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.rotate(tau/sides);
      }
    }
    ctx.restore();
  }

  function render() {
    if (!ctx || current < 0) return;
    const hero = portrait.image, land = platform.image;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const stamp = [width,height,current,phase,clear,portrait.loaded,platform.loaded].join(':');
    if (stamp === lastStamp) return;
    lastStamp = stamp;
    const dpr = Math.min(2,window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width*dpr)) canvas.width = Math.round(width*dpr);
    if (canvas.height !== Math.round(height*dpr)) canvas.height = Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // The canvas occupies the rightmost 40% of the battle panorama.
    const x = width * .5, foot = height * .739;
    const compact = width <= 280;
    const r = Math.min(height * (compact ? .237 : .286), width * .41);
    ward(x,height*(compact ? .488 : .44),r);

    if (platform.loaded) {
      const [sx,sy,sw,sh,surface] = islands[current];
      const w = Math.min(width * 1.04, height * .91);
      const scale = w/sw;
      ctx.drawImage(land,sx,sy,sw,sh,x-w/2,foot-(surface+sw*.046)*scale,w,sh*scale);
    }
    // Cast a contact shadow onto the top face of the island.
    ctx.save();
    ctx.translate(x,foot);
    ctx.scale(r,r*.135);
    const shadow = ctx.createRadialGradient(0,0,.02,0,0,.8);
    shadow.addColorStop(0,'#080419ee');
    shadow.addColorStop(1,'#08041900');
    ctx.fillStyle = shadow;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();

    if (portrait.loaded) {
      const [sx,sy,sw,sh] = sprites[current];
      const scale = Math.min(height*(compact ? .475 : .555)/sh,width*.83/sw);
      const w = sw*scale, h = sh*scale;
      ctx.save();
      ctx.shadowColor = '#0a0921';
      ctx.shadowBlur = Math.max(2,r*.035);
      ctx.drawImage(hero,sx,sy,sw,sh,x-w/2,foot-h,w,h);
      ctx.restore();
    }
    canvas.dataset.ready = String(portrait.loaded && platform.loaded);
  }

  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(render).observe(canvas);
  else window.addEventListener('resize',render);
  return {
    level(index,spells) {
      current = index;
      chapter = Math.floor(index/8);
      magic = spells;
      phase = 0;
      clear = false;
      delete root.dataset.missing;
      canvas.dataset.stage = index + 1;
      portrait = atlas('boss',portrait);
      platform = atlas('land',platform);
      canvas.dataset.ready = String(portrait.loaded && platform.loaded);
      render();
    },
    phase(next,defeated) {
      phase = next;
      clear = defeated;
      render();
    },
  };
}
