// Casting cadence influences special-attack points. Rankings and shared
// boss HP stay rooted in the passage, including when switching heroes.
export const heroes = [
  { id:'vanguard', name:'Vanguard', spirit:'phoenix', ability:'Solar Cleave', icon:'sword-duotone',
    color:'#ffad56', deep:'#ff4232', cap:10, unit:'streak',
    description:'Land 10 keys in a row to send a blade of fire through the ward.' },
  { id:'arcanist', name:'Arcanist', spirit:'celestial dragon', ability:'Starfall', icon:'sparkle-duotone',
    color:'#d2a2ff', deep:'#9552ff', cap:12, unit:'keys',
    description:'Summon a meteor storm every 12 correct keys. Misses keep your charge.' },
  { id:'ranger', name:'Ranger', spirit:'jade wolf', ability:'Gale Volley', icon:'target-duotone',
    color:'#5cffe1', deep:'#00b996', cap:3, unit:'words',
    description:'Type 3 flawless words in a row to unleash a fan of wind arrows.' },
];

export function heroFor(id) {
  return heroes.find(hero => hero.id === id) ?? heroes[0];
}

// Derive clean word chains from the same mistake positions used to highlight
// corrected letters. A repaired word never counts as a flawless one.
function cleanWords(run) {
  let count = 0, clean = true;
  for (let i = 0; i < run.correct; i++) {
    if (run.misses.has(i)) {
      count = 0;
      clean = false;
    }
    if (run.text[i] === ' ') {
      if (clean) count++;
      clean = true;
    }
  }
  return run.misses.has(run.correct) ? 0 : count;
}

export function chargeFor(id,run,result) {
  const hero = heroFor(id);
  const final = run.correct === run.text.length;
  const amount = hero.id === 'vanguard' ? run.streak : hero.id === 'arcanist' ? run.correct : cleanWords(run);
  const earned = result && result !== 'miss' && (id !== 'ranger' || result === 'space');
  const special = !!(final || (earned && amount>0 && amount%hero.cap===0));
  return { special, count:special ? hero.cap : amount%hero.cap, cap:hero.cap };
}

// Right-facing actor geometry in CSS pixels, shared by both canvases. The
// player's feet and attacks follow the same anchors through all aspect ratios.
export function heroPlacement(w,h,id) {
  const compact = w <= 700;
  const height = Math.min(h*(compact ? .465 : .545), w*(compact ? .249 : .209));
  const x = w*.19, y = h*(compact ? .718 : .713);
  const [dx,dy] = id === 'arcanist' ? [.66,.70] : id === 'ranger' ? [.46,.70] : [.76,.59];
  return { x,y,height, originX:x+height*dx,originY:y-height*dy };
}
