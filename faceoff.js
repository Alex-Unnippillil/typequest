import { heroFor, heroes } from './heroes.js';

function portrait(player) {
  const hero=heroFor(player.hero);
  const slot=document.createElement('div');
  slot.className='faceoff-slot';
  slot.style.setProperty('--portrait',heroes.indexOf(hero)*50+'%');
  slot.style.setProperty('--tone',hero.color);
  slot.style.setProperty('--shade',hero.deep);
  slot.dataset.hero=hero.id;
  if (Array.from(player.name).length>12) slot.classList.add('long-name');
  slot.innerHTML='<div class="faceoff-art"></div><div class="faceoff-name"><bdi></bdi><span></span></div>';
  slot.querySelector('bdi').textContent=player.name;
  slot.querySelector('span').textContent=hero.name;
  return slot;
}

// Keep the seat order of the battle HUD, with the local player on the left
// and the initial watched rival first. Extra seats are individual opponents.
function lineup(match) {
  const panel=document.createElement('div');
  panel.className='faceoff';
  const start=match.index ?? 0;
  const order=match.players.slice(start).concat(match.players.slice(0,start));
  const rivals=document.createElement('div');
  rivals.className='faceoff-rivals';
  rivals.append(...order.slice(1).map(portrait));
  panel.classList.toggle('many',order.length>2);
  panel.append(portrait(order[0]),rivals);
  const dial=document.createElement('div');
  dial.className='faceoff-dial';
  const label=document.createElement('span');
  if (match.series) {
    dial.classList.add('series-dial');
    label.textContent='Round '+match.series.round;
  } else label.textContent=match.clash ? 'Clash' : 'VS';
  dial.append(label);
  panel.append(dial);
  return panel;
}

export function createFaceoff(motion) {
  const scene=document.getElementById('landscape');
  const countdown=document.getElementById('countdown');
  const home=countdown.parentElement;
  const shallow=matchMedia('(max-height:570px) and (orientation:landscape)');
  let panel, deadline=0;

  function compact() {
    if (!panel) return;
    home.append(countdown);
    panel.remove();
    panel=null;
  }
  function clear() {
    if (!deadline) return;
    compact();
    countdown.removeAttribute('role');
    countdown.removeAttribute('aria-label');
    deadline=0;
  }
  function begin(match) {
    clear();
    const now=performance.now();
    if (match?.mode!=='versus' || match.players.length<2 || !(match.started>now)) return;
    deadline=match.started;
    countdown.setAttribute('role','status');
    countdown.setAttribute('aria-label','Seconds until the duel starts');
    if (!motion() || shallow.matches) return;
    panel=lineup(match);
    panel.style.setProperty('--interval',deadline-now+'ms');
    panel.querySelector('.faceoff-dial').append(countdown);
    scene.append(panel);
  }
  // refresh() owns the number, input gate and start sound. There is no
  // independent countdown to drift, or timeout that can survive a rematch.
  function tick(now) {
    if (!deadline) return;
    if (now>=deadline) return clear();
    if (panel && (!motion() || shallow.matches)) compact();
  }
  return {begin,tick,clear};
}
