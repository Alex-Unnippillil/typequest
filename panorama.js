const single={naturalWidth:2172,naturalHeight:724};
const pair={naturalWidth:1774,naturalHeight:887};
export const sceneSource=index=>index<2 ? single : pair;

// Use the same logical crop for each export. In particular the two halves
// of an odd-height sheet must stay registered to their animated landmarks.
// Scale the six-texel guard at the join along with the rest of the crop.
export function panorama(index,image,w,h,legacy=false,focus=.5) {
  const scale=!legacy && image.naturalWidth===sceneSource(index).naturalWidth*2 ? 2 : 1;
  const columns = legacy && index>=8 ? 2 : 1;
  const rows = legacy ? 4 : index < 2 ? 1 : 2;
  const cell = index % (columns*rows);
  const cellWidth = image.naturalWidth/(columns*scale), cellHeight = Math.floor(image.naturalHeight/(rows*scale));
  const x = cell%columns*cellWidth;
  const y = Math.floor(cell/columns)*cellHeight;
  const start = legacy ? Math.round(cellWidth*.307) : 0;
  const up = legacy ? 5 : cell === 1 ? 6 : 0;
  const width = cellWidth - start - (legacy ? 5 : 0);
  const height = cellHeight - up - (legacy ? 5 : rows===2 && cell===0 ? 6 : 0);
  const sw = Math.max(1,Math.round(Math.min(width,height*w/h)));
  const sh = Math.max(1,Math.round(Math.min(height,width*h/w)));
  const left = start+Math.round((width-sw)*focus);
  const top = up+Math.round((height-sh)*.39);
  return {sx:(x+left)*scale,sy:(y+top)*scale,sw:sw*scale,sh:sh*scale,
    left:left*scale,top:top*scale,cellWidth:cellWidth*scale,cellHeight:cellHeight*scale};
}

// A 2× sheet decodes to 24 MiB. Upgrade only when the actual backing
// surface would visibly enlarge the usable crop. This catches both UHD
// at DPR 1 and a 1920-wide desktop at DPR 2 without penalizing phones.
export function sceneDensity(index,plate,device=globalThis.navigator) {
  if (!plate || plate.pixelsX<1920 || device?.connection?.saveData || device?.deviceMemory<=4) return 1;
  const {sw,sh}=panorama(index,sceneSource(index),plate.width,plate.height);
  return Math.max(plate.pixelsX/sw,plate.pixelsY/sh)>1.12 ? 2 : 1;
}

// The painting is static between resizes. Give it a larger pixel budget
// than the animated surfaces, enough for a 3840-wide desktop arena.
export function surface(w,h,ratio) {
  const padX = Math.ceil(w*.022), padY = Math.ceil(h*.022);
  const width = w+2*padX, height = h+2*padY;
  const scale = Math.min(3,ratio||1,Math.sqrt(6000000/(width*height)));
  return {padX,padY,width,height,pixelsX:Math.round(width*scale),pixelsY:Math.round(height*scale)};
}
