// Module workers don't inherit the page's import map. Keep the renderer
// and the pressure-field reader on the same revision as the sender.
import { worldPainter } from './living-world.js?v=velocity-1';
import { createFront } from './weather-front.js?v=velocity-1';
import { halo } from './halo.js?v=velocity-1';

const front=createFront();
const textures=new Map();
let painter,secondary;
function light(color) {
  if (!textures.has(color)) textures.set(color,halo(color));
  return textures.get(color);
}
self.onmessage=({data})=>{
  if (data.surface) {
    painter=worldPainter(data.surface);
    data.surface.addEventListener('contextlost',()=>self.postMessage('lost'));
    return;
  }
  if (data.clear) {
    painter.clear();
    return;
  }
  const {frame,weather}=data;
  if (frame.secondary!==secondary) {
    secondary=frame.secondary;
    textures.clear();
  }
  front.restore(weather,light);
  painter.draw(frame,front,light(secondary),light('#ff3f69'));
  self.postMessage('painted');
};
