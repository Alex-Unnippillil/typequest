import { fragment } from './guardian-fx.js';
import { illuminate } from './regalia.js';
import { sprites, islands } from './frames.js';
import { stageSheet } from './preload.js';
import { footSeal, lightCostume, panelScale } from './illustration.js';

// Crisp static artwork, independent from the animated FX canvas. Ground and
// actor anchors are shared across all viewport sizes, including portrait.
const tau = Math.PI * 2;
export function paintArena(canvas) {
  const ctx = canvas.getContext('2d');
  const root = canvas.parentElement;
  let portrait, platform, costume;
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
    field.addColorStop(0,'#070409d9');
    field.addColorStop(.51,'#100e12a8');
    field.addColorStop(.73,color+'44');
    field.addColorStop(.85,accent+'58');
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
      // Inlaid calibration marks pick out the outer seal. Their cadence
      // follows the chapter's facet count and disappears with the seal.
      if (phase<1 && r>=85) {
        ctx.save();
        ctx.shadowBlur=0;
        ctx.lineWidth=Math.max(.9,r*.006);
        ctx.strokeStyle='#fff5d8b0';
        const n=sides*6;
        ctx.beginPath();
        for(let i=0;i<n;i++) {
          if (i%6) {
            ctx.moveTo(r,0);
            ctx.lineTo(r*(i%3 ? 1.022 : 1.06),0);
          }
          ctx.rotate(tau/n);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.shadowBlur=0;
      // The engraving is the same silhouette that breaks off on impact.
      // Remove the filigree with the middle ring and leave the inner seal
      // clear for the last third of a fight. No extra animation surface.
      if (phase<2 && r>=76) {
        const stamp=fragment(current);
        const arc=tau/sides;
        ctx.lineWidth=Math.max(.85,r*.006);
        ctx.strokeStyle=accent+'b8';
        ctx.fillStyle='#fff6d6';
        for(let i=0;i<sides;i++) {
          ctx.save();
          ctx.rotate(arc*(i+.5));
          const gap=.86*r*Math.sin(arc*.45);
          const edge=.86*r*Math.cos(arc*.45);
          ctx.beginPath();
          ctx.moveTo(edge,-gap);
          ctx.quadraticCurveTo(.75*r,-gap*.33,.86*r,0);
          ctx.quadraticCurveTo(.75*r,gap*.33,edge,gap);
          ctx.stroke();
          if (stamp) {
            ctx.translate(r*.900,0);
            ctx.rotate(Math.PI/2);
            const scale=r*.0032;
            ctx.scale(scale,scale);
            ctx.fill(stamp,'evenodd');
          }
          ctx.restore();
        }
      }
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
        // A lit bevel against a shaded facet, kept out of the silhouette.
        ctx.fillStyle=accent;
        ctx.beginPath();
        ctx.moveTo(x-d*1.65,0);
        ctx.lineTo(x,-d*.57);
        ctx.lineTo(x+d*1.9,0);
        ctx.fill();
        ctx.fillStyle=color;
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
    const dpr = panelScale(width,height,window.devicePixelRatio);
    const stamp = [width,height,dpr,current,phase,clear,portrait.loaded,platform.loaded].join(':');
    if (stamp === lastStamp) return;
    lastStamp = stamp;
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
    footSeal(ctx,x,foot,r*.77,magic.accent,10+chapter*2);

    if (portrait.loaded) {
      const [sx,sy,sw,sh] = sprites[current];
      const scale = Math.min(height*(compact ? .475 : .555)/sh,width*.83/sw);
      const w = sw*scale, h = sh*scale;
      // The same lit illustration persists through every ward and resize.
      if (costume===undefined) {
        costume=lightCostume(sw,sh,magic.color,-1,c=>{
          c.drawImage(hero,sx,sy,sw,sh,0,0,sw,sh);
          return true;
        },c=>illuminate(c,current,magic,sw,sh));
      }
      ctx.save();
      ctx.shadowColor = '#000000';
      ctx.shadowBlur = Math.max(2,r*.035*dpr);
      if (costume) costume(ctx,x-w/2,foot-h,scale);
      else ctx.drawImage(hero,sx,sy,sw,sh,x-w/2,foot-h,w,h);
      ctx.restore();
    }
    canvas.dataset.ready = String(portrait.loaded && platform.loaded);
  }

  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(render).observe(canvas);
  else window.addEventListener('resize',render);
  return {
    portrait(target) {
      if (!costume) return;
      const [,,w,h]=sprites[current];
      const canvas=document.createElement('canvas');
      canvas.width=w;
      canvas.height=h;
      const c=canvas.getContext('2d');
      if (!c) return;
      costume(c,0,0,1);
      canvas.style.width='100%';
      target.replaceChildren(canvas);
    },
    level(index,spells) {
      if (current!==index) costume=undefined;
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
