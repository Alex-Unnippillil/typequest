// Crop in native texels once. Keep a six-pixel guard around the join
// between two paintings for WebP chroma and resampling filter support.
export function panorama(index,image,w,h,legacy=false,focus=.5) {
  const columns = legacy && index>=8 ? 2 : 1;
  const rows = legacy ? 4 : index < 2 ? 1 : 2;
  const cell = index % (columns*rows);
  const cellWidth = image.naturalWidth/columns, cellHeight = Math.floor(image.naturalHeight/rows);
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
  return { sx:x+left, sy:y+top, sw,sh,left,top,cellWidth,cellHeight };
}

// The painting is static between resizes. Give it a larger pixel budget
// than the animated surfaces, enough for a 3840-wide desktop arena.
export function surface(w,h,ratio) {
  const padX = Math.ceil(w*.022), padY = Math.ceil(h*.022);
  const width = w+2*padX, height = h+2*padY;
  const scale = Math.min(3,ratio||1,Math.sqrt(6000000/(width*height)));
  return {padX,padY,width,height,pixelsX:Math.round(width*scale),pixelsY:Math.round(height*scale)};
}
