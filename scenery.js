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

// The artist kept the same pose throughout each sheet. Coordinates are in the
// uncropped cell, measured at the breastplate and the sword guard respectively.
const anchors = [
  [240, 201, 281, 245],
  [239, 185, 274, 229],
  [166, 134, 192, 163],
  [152, 134, 181, 168],
  [165, 132, 195, 163],
  [166, 139, 189, 161],
  [156, 135, 185, 166],
  [175, 139, 205, 163],
  [171, 138, 204, 163],
];

export const worldName = index => places[index][0];

export function createScenery(canvas, backdrop) {
  const context = canvas.getContext('2d');
  let current = -1, magic;
  let sheet = -1;
  let image;
  let drawn = '';
  let activeTheme = '';

  function render() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h || current < 0) return;
    const loaded = image.complete && image.naturalWidth > 0;
    const geometry = [current, w, h].join('/');
    const stamp = geometry + '/' + loaded;
    if (drawn === stamp) return;
    drawn = stamp;

    const [, weather, color, secondary] = places[current];
    const columns = sheet < 2 ? 1 : 2;
    const cell = current % (columns * 4);
    const cellWidth = loaded ? image.naturalWidth / columns : columns === 1 ? 1086 : 768;
    const cellHeight = loaded ? image.naturalHeight / 4 : columns === 1 ? 362 : 256;
    const [heroX, heroY, bladeX, bladeY] = anchors[sheet];

    // Crop inside every edge to hide the small variations in painted seams
    // and to leave a buffer for colour bleed from WebP chroma subsampling.
    const margin = 5;
    const fullW = cellWidth - 2 * margin;
    const fullH = cellHeight - 2 * margin;
    const sw = Math.max(1, Math.round(Math.min(fullW, fullH * w / h)));
    const sh = Math.max(1, Math.round(Math.min(fullH, fullW * h / w)));
    const left = Math.round(Math.max(margin, Math.min(cellWidth - sw - margin, heroX - sw * .18)));
    const top = Math.round(Math.max(margin, Math.min(cellHeight - sh - margin, heroY - sh * .51)));

    if (loaded && context) {
      const sx = (cell % columns) * cellWidth + left;
      const sy = Math.floor(cell / columns) * cellHeight + top;
      // Upscale by whole pixels first, then let CSS fit the final fractional
      // scale. This keeps small pixel details crisp without uneven pixel widths.
      const zoom = Math.min(3, Math.max(1, Math.ceil(w / sw)));
      canvas.width = sw * zoom;
      canvas.height = sh * zoom;
      context.imageSmoothingEnabled = false;
      context.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    }

    // Loading a sheet should not erase spells fired while it was in transit.
    if (activeTheme === geometry) return;
    activeTheme = geometry;
    backdrop.level(current, {
      color, secondary, weather, magic,
      x: (heroX - left) / sw, y: (heroY - top) / sh,
      bladeX: (bladeX - left) / sw, bladeY: (bladeY - top) / sh,
    });
  }

  function level(index, spells) {
    magic = spells;
    if (current === index) backdrop.reset();
    current = index;
    const next = index < 8 ? Math.floor(index / 4) : 1 + Math.floor(index / 8);
    if (sheet !== next || (image.complete && !image.naturalWidth)) {
      sheet = next;
      if (image) image.onload = image.onerror = null;
      image = new Image();
      image.decoding = 'async';
      image.fetchPriority = 'high';
      image.onload = render;
      image.onerror = () => context?.clearRect(0, 0, canvas.width, canvas.height);
      image.src = new URL('./assets/world-' + next + '.webp', import.meta.url);
    }
    render();
  }

  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(render).observe(canvas);
  else window.addEventListener('resize', render);
  return { level };
}
