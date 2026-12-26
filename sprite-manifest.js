// The authored frame rectangles, pivots, pins and weapon sockets always
// refer to this logical grid. Missing or invalid larger sheets fall
// through to the original artwork.
const entry=(id,width=1536,height=1024)=>({
  width,height,sources:{1:id+'.webp',2:id+'-2x.webp'},
});
export const spriteManifest={
  stride:entry('stride'),
  grimoire:{width:1536,height:1024,sources:{1:'grimoire.webp?folio=2'}},
};
for (const id of ['vanguard','arcanist','ranger']) {
  spriteManifest[id]=entry(id);
  spriteManifest[id+'-arts']=entry(id+'-arts');
  spriteManifest[id+'-spirit']=entry(id+'-spirit',1774,887);
}

// Select the smallest adequate plate. A 2x 1536 x 1024 atlas already
// decodes to 24 MiB, so bound upgrades and opt out on constrained devices.
export function spriteDemand(dpr=globalThis.devicePixelRatio || 1,width=globalThis.innerWidth,nav=globalThis.navigator) {
  if (nav?.connection?.saveData || nav?.deviceMemory<=4) return 1;
  // On the compact stage the standing hero occupies at most 24.9% of
  // the width. A 1x cel still covers a 300-device-pixel figure there.
  if (width<=700 && width*dpr<=1200) return 1;
  return width>=3000 ? 2 : Math.min(2,Math.max(1,dpr));
}
export function spriteChoices(entry,dpr,width,nav) {
  const target=spriteDemand(dpr,width,nav);
  const densities=Object.keys(entry.sources).map(Number).filter(n=>n>=1 && n<=2).sort((a,b)=>a-b);
  const best=densities.find(n=>n>=target) ?? densities.at(-1);
  return densities.filter(n=>n<=best).reverse();
}

// CanvasImageSource instances keep their intrinsic dimensions. Scale
// source pixels only, leaving all rendering and hit geometry in CSS units.
const ratios=new WeakMap();
export function registerDensity(sheet,density) {
  if (density!==1) ratios.set(sheet,density);
}
export const spriteDensity=sheet=>ratios.get(sheet) ?? 1;
export function drawSprite(c,sheet,u,v,w,h,left,top,width,height) {
  const n=spriteDensity(sheet);
  c.drawImage(sheet,u*n,v*n,w*n,h*n,left,top,width,height);
}
