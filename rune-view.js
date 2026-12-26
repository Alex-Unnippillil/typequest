import { RuneChain, runeXP } from './runes.js';
import { points } from './score.js';
import { spriteDemand } from './sprite-manifest.js';

// All the cuts play inside the battle panorama. Neither the editor nor
// its timer waits for a shot, an animation callback or a network request.
export function createRuneView(player, scenesOn) {
  const get = id => document.getElementById(id);
  const strip = get('cut-in');
  const meter = get('rune-track');
  const power = get('power');
  let chain, marks, revision = 0;
  let art,demand;

  function clear() {
    revision++;
    strip.hidden = true;
    strip.className = '';
  }

  function prepare() {
    if (!scenesOn()) return;
    // The cut-in spans 71% of the battlefield. Avoid loading a 24 MiB
    // decoded portrait for a phone, even when it reports a 3× screen.
    const dense=spriteDemand()>1 && innerWidth*devicePixelRatio*.71>1536;
    if (art && dense===demand) return;
    demand=dense;
    const next=art=new Image();
    next.decoding='async';
    next.fetchPriority='low';
    const base=new URL('./assets/cutins.webp',import.meta.url);
    strip.style.removeProperty('--rune-art');
    if (dense) {
      next.onload=()=>{
        if (art===next && next.naturalWidth===3072 && next.naturalHeight===2048)
          strip.style.setProperty('--rune-art','url("'+next.src+'")');
      };
      next.onerror=()=>{
        next.onerror=null;
        if (art===next) next.src=base;
      };
    }
    next.src=dense ? new URL('./assets/cutins-2x.webp',import.meta.url) : base;
  }

  function attune() {
    power.classList.toggle('charged',chain.overdrive);
    get('game').toggleAttribute('data-overdrive',chain.overdrive);
    player.charge(chain.overdrive);
  }

  function begin(level,run,section,letters) {
    clear();
    prepare();
    chain = new RuneChain(level,run.text,section);
    meter.replaceChildren();
    marks = chain.targets.map(({word,start,end})=>{
      const slot = document.createElement('i');
      slot.style.left = 100*end/run.text.length+'%';
      slot.title = 'Rune · ' + word;
      meter.append(slot);
      // Punctuation often shares a span with the final character. Use the
      // actual character count to underline only the target.
      const box = letters[start].parentElement;
      box.classList.add('rune');
      // Use the scoring range so adjacent punctuation keeps its normal ink.
      for (let i=start; i<end; i++) letters[i].classList.add('rune-key');
      box.style.setProperty('--start',(start-letters.indexOf(box.firstChild))+'ch');
      box.style.setProperty('--width',(end-start)+'ch');
      return {slot,box};
    });
    get('rune-guide').textContent = 'Type these words without a mistake to earn bonus XP. ' +
      chain.targets.map(t=>t.word).join(', ') + '.';
    attune();
  }

  function reward(now) {
    clear();
    const n = chain.earned;
    const ultimate = chain.overdrive;
    const closeUp = (ultimate || n===1) && art?.naturalWidth>0;
    strip.className = (closeUp ? 'portrait-shot' : 'quick-shot') + (ultimate ? ' ultimate' : '');
    strip.querySelector('small').textContent = 'Rune '+n+' / '+chain.targets.length+'   ·   +'+runeXP+' XP'+
      (ultimate ? '  ·  +'+points.overdrive.toLocaleString('en-US')+' pts' : '');
    strip.querySelector('strong').textContent = ultimate ? 'Overdrive' : player.hero.ability;
    strip.hidden = false;
    // Consecutive captures can reuse the same CSS rule before the browser
    // repaints. Rewind each layer and retire only this particular cut.
    const take = revision;
    const layers = strip.getAnimations({subtree:true});
    if (!layers.length) return clear();
    for (const layer of layers) layer.startTime=now;
    Promise.allSettled(layers.map(layer=>layer.finished)).then(()=>{
      if (take===revision) clear();
    });
  }

  function update(run,now) {
    const captured = chain.update(run);
    if (captured===undefined) return false;
    const {slot,box} = marks[chain.next-1];
    slot.dataset.result = box.dataset.result = captured ? 'won' : 'lost';
    if (captured) {
      if (chain.overdrive) attune();
      if (scenesOn() && run.end===null) reward(now);
    }
    return captured;
  }

  function rewind(correct) {
    clear();
    const before = chain.next;
    chain.rewind(correct);
    for (let i=chain.next; i<before; i++) {
      delete marks[i].slot.dataset.result;
      delete marks[i].box.dataset.result;
    }
    attune();
  }

  return {begin,clear,prepare,attune,update,rewind,get chain(){return chain;}};
}
