import { spriteManifest, spriteChoices, spriteDensity, registerDensity, drawSprite } from './sprite-manifest.js';

// Each combat cell is [left, top, width, height, foot pivot, reference height].
// The pivot follows the weight-bearing foot, not the bounding box of the
// cape or weapon. Keeping the same scale through a crouch avoids a size pop.
export const poses = {
  vanguard: [
    [62,8,251,320,155,320],[452,6,251,322,148,322],[835,6,256,322,150,322],[1218,8,245,319,146,319],
    [23,362,333,298,166,320],[404,343,277,318,175,322],[778,382,403,279,153,320],[1197,361,302,300,159,320],
    [44,723,275,289,174,320],[414,670,257,298,141,322],[777,686,345,327,178,325],[1203,685,219,329,162,329],
  ],
  arcanist: [
    [98,6,192,325,110,325],[482,6,191,325,111,325],[863,6,197,325,114,325],[1250,10,192,321,112,321],
    [88,353,210,317,119,318],[452,353,227,317,128,318],[810,357,312,311,163,318],[1238,351,206,319,118,319],
    [63,711,244,303,141,318],[415,690,288,303,164,318],[787,684,341,332,195,320],[1238,691,209,326,110,325],
  ],
  ranger: [
    [87,12,199,317,114,317],[455,12,226,318,128,318],[834,12,236,318,134,318],[1228,12,214,318,123,318],
    [47,355,253,316,143,316],[417,358,295,313,157,316],[789,342,316,329,178,316],[1219,355,242,316,140,316],
    [45,717,252,298,164,316],[411,693,308,292,159,316],[793,687,313,328,156,340],[1233,690,227,325,136,322],
  ],
};

export const strides = {
  vanguard:[[11,12,232,295],[268,13,231,294],[526,13,227,276],[782,14,221,293],[1037,16,221,291],[1295,18,216,289]],
  arcanist:[[11,341,231,312],[268,339,235,317],[525,339,239,305],[788,341,229,314],[1041,341,229,316],[1297,342,225,315]],
  ranger:[[10,691,244,296],[268,690,241,302],[525,686,243,279],[781,690,242,301],[1037,693,242,300],[1294,696,229,297]],
};

const sheets = new Map();
export const poseImage = id => sheets.get(id)?.image;

// One slot per known sheet. Keep drawing the last good image during a
// monitor change. Failed upgrades reuse a cached 1x sheet, including on
// repeat calls, and late completions must never overwrite a newer request.
export function warmPoses(id,{preview=false}={}) {
  if (typeof id!=='string' || !Object.hasOwn(spriteManifest,id)) return Promise.resolve(false);
  const spec=spriteManifest[id];
  const prior=sheets.get(id);
  // A tiny roster companion can use any existing plate. Don't allocate
  // 24 MiB for every portrait the pointer crosses on its way to a card.
  if (preview && prior) return prior.ready;
  const choices=preview ? [1] : spriteChoices(spec);
  if (prior?.target===choices[0]) return prior.ready;
  const entry={target:choices[0],image:prior?.image};
  sheets.set(id,entry);
  entry.ready=(async()=>{
    for (const density of choices) {
      if (entry.image && spriteDensity(entry.image)===density) return true;
      if (await decodePlate(entry,id,spec,density)) return true;
      if (sheets.get(id)!==entry) return false;
    }
    return !!entry.image;
  })();
  return entry.ready;
}

async function bitmapPlate(entry,id,spec,url,priority) {
  try {
    const response=await fetch(url,{priority});
    if (!response.ok || sheets.get(id)!==entry) return false;
    const bitmap=await createImageBitmap(await response.blob());
    if (sheets.get(id)!==entry || bitmap.width!==spec.width*2 || bitmap.height!==spec.height*2) {
      bitmap.close();
      return false;
    }
    registerDensity(bitmap,2);
    entry.image=bitmap;
    return true;
  } catch { return false; }
}

function decodePlate(entry,id,spec,density) {
  const url=new URL('./assets/'+spec.sources[density],import.meta.url);
  const priority=id==='stride' || id.includes('-') ? 'low' : 'high';
  // HTMLImageElement.decode() permits eviction before first use. Drawing
  // from that element can then decode a whole WebP on the combat frame.
  // Decode the compressed bytes into an independent bitmap asynchronously.
  if (density===2 && globalThis.createImageBitmap && url.protocol!=='file:')
    return bitmapPlate(entry,id,spec,url,priority);
  const img = new Image();
  img.decoding = 'async';
  img.fetchPriority = priority;
  return new Promise(resolve=>{
    img.onload = async () => {
      try {
        await img.decode?.();
        if (sheets.get(id)!==entry || img.naturalWidth!==spec.width*density ||
            img.naturalHeight!==spec.height*density) return resolve(false);
        // Dense plates have the squared alpha baked into the WebP. Avoid
        // compositing an extra 24 MiB canvas per sheet at ally selection.
        // The map uses no matte at either resolution.
        if (id==='grimoire' || density===2) {
          entry.image=img;
          registerDensity(img,density);
          return resolve(true);
        }
        // Original 1x plates need a second alpha pass to suppress the
        // soft colored matte. No readback on the animation path.
        const surface = document.createElement('canvas');
        surface.width = img.naturalWidth;
        surface.height = img.naturalHeight;
        const c = surface.getContext('2d');
        if (c) {
          c.drawImage(img,0,0);
          c.globalCompositeOperation = 'destination-in';
          c.drawImage(img,0,0);
        }
        entry.image = c ? surface : img;
        registerDensity(entry.image,density);
        resolve(true);
      } catch { resolve(false); }
    };
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

const tau = Math.PI*2;
const clamp = n => Math.min(1,Math.max(0,n));
const arc = t => 4*clamp(t)*(1-clamp(t));
const smooth = t => clamp(t)**2*(3-2*clamp(t));

// All positions are evaluated against elapsed time, so an animation can
// miss a frame without delaying the next key, cast or cutscene.
export function samplePose(id,pose,t,stride=0,reverse=false) {
  const mage = id==='arcanist', bow = id==='ranger';
  if (pose==='run') {
    const s = stride-Math.floor(stride);
    return {frame:Math.floor(s*6),dx:0,lift:.034*Math.sin(s*tau)**2};
  }
  if (pose==='leap') return {frame:9,dx:0,lift:0};
  if (pose==='land') return {frame:t<.5 ? 4 : 7,dx:0,lift:0};
  if (pose==='hurt') return {frame:t<.72 ? 8 : 7,dx:-.126*arc(t),lift:.032*arc(t*1.35)};
  if (pose==='defeat') return {frame:8,dx:0,lift:0};
  if (pose==='victory') return {frame:11,dx:0,lift:0};
  if (pose==='idle') {
    const cycle = (stride%1+1)%1;
    // One inhale and a slightly longer exhale. The fourth cel is the
    // relaxed shoulder, so don't snap back to a windblown cape after it.
    const frame=cycle<.16 ? 0 : cycle<.36 ? 1 : cycle<.57 ? 2 : cycle<.8 ? 1 : 3;
    return {frame,dx:0,lift:mage ? .02*(1-Math.cos(cycle*tau)) : 0};
  }
  if (pose==='special' || pose==='slash') {
    const leap = pose==='special';
    const air = arc((t-.12)/.55);
    const frame = t<.1 ? 4 : t<.22 ? 5 : leap && t<.42 ? 9 : t<.76 ? 10 : t<.9 ? 6 : 7;
    const step = smooth((t-.15)/.32)-smooth((t-.71)/.29);
    return {frame,dx:step*(bow ? .035 : mage ? .079 : .155),
      lift:leap ? air*(bow ? .083 : mage ? .135 : .172) : 0};
  }
  // A release holds briefly at contact. At speed the next swing comes
  // from the opposite guard, or goes straight back to the bowstring.
  const release = bow ? .32 : mage ? .28 : .235;
  const windup = reverse ? (mage ? 7 : bow ? 5 : 4) : 5;
  const frame = t<.095 ? (reverse ? 7 : 4) : t<release ? windup :
    t<.62 ? 6 : t<.81 && reverse && !bow ? (mage ? 5 : 4) : 7;
  const step = smooth((t-.08)/release)-smooth((t-.52)/.4);
  return {frame,dx:step*(bow ? .02 : mage ? .053 : .093),lift:mage ? .04*arc(t) : 0};
}

export function paintPose(c,id,{x,y,height,pose,t,stride,body}) {
  const running = pose==='run';
  const image = sheets.get(running ? 'stride' : id)?.image;
  if (!image) return false;
  const {frame,dx,lift} = body ?? samplePose(id,pose,t,stride);
  const [u,v,w,h,pivot=w*.59,ref=id==='arcanist' ? 318 : 300] = (running ? strides : poses)[id][frame];
  const scale = height/ref;
  const left = x+height*dx-pivot*scale;
  const top = y-height*lift-(running ? ref : h)*scale;
  drawSprite(c,image,u,v,w,h,left,top,w*scale,h*scale);
  return true;
}
