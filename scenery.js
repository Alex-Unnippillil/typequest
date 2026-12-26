import { createVista } from './living-world.js';
import { panorama, surface, sceneDensity, sceneSource } from './panorama.js';
import { sceneKey, stageSheet, setScenePlate } from './preload.js';

// Reading order within each sheet, with the weather and spell palette for each stop.
const places = [
  ['Rome at Sunset', 'embers', '#ffb354', '#ffeda0'],
  ['The Floating Peaks', 'petals', '#ff86b1', '#ffe3f3'],
  ['Moonlit Gardens', 'aurora', '#da98ff', '#b5edff'],
  ['Autumn Harbour', 'leaves', '#fa6238', '#ffd176'],

  ['Castle of Storms', 'lightning', '#68dcff', '#f6ffff'],
  ['The Hall of Planets', 'stars', '#ffc96c', '#afe3ff'],
  ['Willow College', 'fireflies', '#fff8af', '#b2ff9f'],
  ['The Great Wall', 'mist', '#ff9e51', '#fcecd8'],

  ['The Lantern River', 'fireflies', '#ffcc54', '#fcff9b'],
  ['Golden Temple Steps', 'leaves', '#ffae30', '#fff4ac'],
  ['The Midnight Train', 'embers', '#ffb55c', '#affaff'],
  ['Temple Above the Clouds', 'mist', '#ffd459', '#ffe7c0'],
  ['The Frozen Canal', 'snow', '#b6d7ff', '#f9feff'],
  ['The Hidden Falls', 'spores', '#62ffcb', '#f1ffac'],
  ['Paris by Starlight', 'stars', '#77aeff', '#ebd8ff'],
  ['The Turquoise Palace', 'petals', '#ff5287', '#ffd3de'],

  ['The Royal Meadow', 'dust', '#ffebaa', '#b9fc78'],
  ['Earthrise', 'stars', '#5ddfff', '#dbfbff'],
  ['Liberty Harbour', 'rain', '#95ffdf', '#f7ee93'],
  ['The Stone Mill', 'spores', '#cefd86', '#fdfbbb'],
  ['The Palace of Dawn', 'dust', '#ffad58', '#ffe384'],
  ['Thunder on the Plains', 'lightning', '#8ebdff', '#ffde72'],
  ['The Bridges of Florence', 'embers', '#ff9057', '#fff0be'],
  ['Cherry Blossom Basin', 'petals', '#ff82bf', '#fff2fc'],

  ['The Marble Assembly', 'dust', '#75f6c8', '#fff397'],
  ['The Misty Farm', 'mist', '#ffd764', '#fff4b4'],
  ['The Firefly Chapel', 'fireflies', '#ffcb36', '#d7ff6c'],
  ['The Red Gate', 'leaves', '#ff7035', '#ffdc9b'],
  ['The Heights of Athens', 'dust', '#ffcb66', '#fff9d8'],
  ['The Tortoise Coast', 'mist', '#48ffe6', '#c5ffff'],
  ['Manhattan in the Rain', 'lightning', '#96baff', '#ffde87'],
  ['The Rose Estate', 'petals', '#f9869b', '#ffdfbe'],

  ['The Stone Sanctuary', 'dust', '#ffb879', '#ffe56a'],
  ['Northern Lights over Ottawa', 'aurora', '#53fdcf', '#d382ff'],
  ['The Roman Library', 'embers', '#fda445', '#ffda6b'],
  ['The White City', 'fireflies', '#ffdc85', '#97eaff'],
  ['The Haunted Castle', 'rain', '#57f5b1', '#e4fff9'],
  ['The Paris Laboratory', 'spores', '#9dff58', '#e5fc89'],
  ['The Clockwork Hall', 'embers', '#ffab51', '#ffe978'],
  ['The Condor Pass', 'mist', '#a6f5fc', '#ffefa3'],

  ['The Gates of Babylon', 'dust', '#ffd960', '#7ac8ff'],
  ['The Sphinx at Dusk', 'dust', '#ffa961', '#ffedd0'],
  ['The Lion Pillar', 'leaves', '#cbe677', '#ffeb85'],
  ['The Dragon River', 'petals', '#ff99c9', '#fff1ce'],
  ['The Lighthouse of Alexandria', 'embers', '#ffb13b', '#ffe797'],
  ['The Desert Observatory', 'stars', '#d899ff', '#afd8ff'],
  ['The Persian Fountains', 'petals', '#ff6081', '#ffc3c3'],
  ['The Cedar Grove', 'spores', '#e7ff80', '#fef5d8'],

  ['The Wisteria Bridge', 'petals', '#c995ff', '#ffe2ff'],
  ['The Bamboo Pavilion', 'leaves', '#b7e459', '#d7ffbd'],
  ['The Temple by the Sea', 'dust', '#ffce69', '#ffedd3'],
  ['Manila at Sunrise', 'mist', '#fde5b0', '#ffe5ef'],
  ['The Butterfly Valley', 'fireflies', '#6ce4ff', '#75ffe0'],
  ['The Glass Garden', 'spores', '#fc99fa', '#acffba'],
  ['The Caravan Gate', 'dust', '#ffaf4c', '#ffebae'],
  ['The Blood Moon', 'embers', '#ff5856', '#ffb96d'],

  ['The Island Citadel', 'mist', '#60feef', '#dbfff9'],
  ['The Violet Courtyard', 'petals', '#bc8bff', '#ffaddb'],
  ['Under Southern Stars', 'stars', '#f198ff', '#c4b7ff'],
  ['The Rainbow Fjord', 'rain', '#91f8ff', '#f7fff3'],
  ['The Baobab River', 'fireflies', '#ffcb63', '#faffb5'],
  ['The Golden Eclipse', 'stars', '#ffc14b', '#fff5b0'],
  ['The Launch at Dawn', 'embers', '#ff914a', '#fff3ab'],
  ['The Cape of Hope', 'spores', '#fddd67', '#ff9fcb'],
];

export const worldName = index => places[index][0];

export function createScenery(canvas, backdrop) {
  // Loaded paintings cover the plate edge to edge. An opaque layer lets
  // the compositor skip blending and discard everything behind the crop.
  const context = canvas.getContext('2d',{alpha:false,willReadFrequently:false});
  const vista = createVista(canvas);
  const bounds = canvas.parentElement;
  let current = -1, magic, artwork, legacy, drawn, activeTheme, requested, preferred;

  // Keep the browser-rendered image on screen while the worker runs.
  // At most one native-sized crop is in flight. An interrupted transition
  // or failed optional pass must leave the current scene intact.
  let detail, pending;
  function cancelDetail() {
    clearTimeout(pending);
    detail?.terminate();
    detail=null;
    delete canvas.dataset.enhanced;
  }

  function enhance(image,{sx,sy,sw,sh},scale,stamp) {
    if (scale<=1.12 || typeof Worker==='undefined' || typeof OffscreenCanvas==='undefined' ||
      typeof createImageBitmap==='undefined') return;
    pending=setTimeout(async()=>{
      let crop;
      try {
        crop=await createImageBitmap(image,sx,sy,sw,sh);
        if (drawn!==stamp) return;
        const worker=detail=new Worker(new URL('./detail-worker.js',import.meta.url),{type:'module'});
        worker.onmessage=({data})=>{
          if (data && worker===detail && drawn===stamp) {
            context.drawImage(data,0,0,canvas.width,canvas.height);
            canvas.dataset.enhanced='true';
          }
          data?.close();
          worker.terminate();
          if(worker===detail) detail=null;
        };
        worker.onerror=event=>{
          event.preventDefault();
          if(worker===detail) cancelDetail();
        };
        worker.postMessage({crop,scale},[crop]);
        crop=null;
      } catch {
        if (drawn===stamp) cancelDetail();
      } finally { crop?.close(); }
    },65);
  }

  function render() {
    const w = bounds.clientWidth || canvas.clientWidth;
    const h = bounds.clientHeight || canvas.clientHeight;
    if (!w || !h || current < 0) return;
    const ratio = window.devicePixelRatio || 1;
    const plate = surface(w,h,ratio);
    setScenePlate(plate);
    const target = sceneDensity(current,plate);
    if (preferred!==target) {
      preferred=target;
      select(stageSheet('world',current),false);
    }
    const {image, loaded, failed, density} = artwork;
    const geometry = [current,w,h,ratio].join('/');
    const quality = loaded ? legacy ? 'fallback' : 'hd' : failed ? 'missing' : 'loading';
    const preview=loaded && !legacy && density===1 && artwork!==requested;
    const stamp = geometry + '/' + quality + '/' + density + (preview ? '/preview' : '');
    if (drawn === stamp) return;
    cancelDetail();
    drawn = stamp;
    canvas.dataset.scene = quality;
    const {padX,padY,width,height,pixelsX,pixelsY} = plate;
    const source = loaded ? image : sceneSource(current);
    const crop = panorama(current,source,width,height,legacy && loaded);
    const {sx,sy,sw,sh,left,top,cellWidth,cellHeight} = crop;
    if (canvas.style) Object.assign(canvas.style,{
      width:width+'px',height:height+'px',left:-padX+'px',top:-padY+'px',
      visibility:loaded && context ? '' : 'hidden'
    });
    if (loaded && context) {
      canvas.dataset.sourceWidth = String(cellWidth);
      canvas.dataset.density = String(density);
      if (canvas.width!==pixelsX) canvas.width = pixelsX;
      if (canvas.height!==pixelsY) canvas.height = pixelsY;
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image,sx,sy,sw,sh,0,0,pixelsX,pixelsY);
      // The 2× version already has fine edges. Avoid another native
      // bitmap, worker surface and pixel readback of a multi-MP crop.
      if (!legacy && density===1 && !preview) enhance(image,crop,pixelsX/sw,stamp);
    } else {
      delete canvas.dataset.sourceWidth;
      delete canvas.dataset.density;
      context?.clearRect(0,0,canvas.width,canvas.height);
    }
    const [,weather,color,secondary] = places[current];
    vista?.configure(current,w,h,left,top,sw,sh,cellWidth,cellHeight,weather,padX,padY,legacy,secondary);
    // Re-register landmarks after decode without cancelling in-flight casts.
    if (activeTheme === geometry) return;
    activeTheme = geometry;
    backdrop.level(current,{color,secondary,weather,magic,vista,x:.19,y:.44});
  }

  function select(entry, fallback) {
    if (entry===requested) return;
    requested=entry;
    // Keep the decoded painting visible while resizing across the
    // density boundary. A late decode cannot replace a newer selection.
    if (entry.loaded || !artwork?.loaded) {
      artwork=entry;
      legacy=fallback;
    }
    if (!entry.loaded) entry.ready.then(ok=>{
      if (entry!==requested) return;
      if (ok) {
        artwork=entry;
        legacy=fallback;
      } else if (!fallback && !artwork?.loaded) select(stageSheet('legacy',current),true);
      render();
    });
  }

  function level(index,spells) {
    magic = spells;
    if (current===index) backdrop.reset();
    else if (artwork?.key!==sceneKey(index)) artwork=requested=null;
    current = index;
    preferred=null;
    render();
  }

  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(render).observe(bounds);
  window.addEventListener('resize',render);
  globalThis.navigator?.connection?.addEventListener?.('change',render);
  return { level };
}
