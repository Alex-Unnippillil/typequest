import { battleState, partyBattle } from './battle.js';
import { magicEarly } from './magic-early.js';
import { magicLate } from './magic-late.js';
import { worldName } from './scenery.js';
import { paintArena } from './arena.js';

export const encounters = [...magicEarly, ...magicLate];
const numeral = ['I', 'II', 'III'];

export function createBattleView(backdrop, motion, player) {
  const get = id => document.getElementById(id);
  const stage = get('landscape');
  const bar = get('boss-hp');
  const label = get('boss-label');
  const hp = get('boss-points');
  const phase = get('phase-text');
  const message = get('spell');
  const arena = paintArena(get('arena'));
  let current, status, level, lastShown = -Infinity, hideLabel, flashEffect;

  function announce(now, text, type, linger = 860) {
    clearTimeout(hideLabel);
    message.textContent = text;
    message.className = type;
    message.hidden = false;
    flashEffect?.cancel();
    if (motion()) {
      flashEffect = message.animate([
        { opacity:0, transform:'translateY(5px) scale(.94)' },
        { opacity:1, transform:'none', offset:.14 },
        { opacity:1, transform:'none', offset:.76 },
        { opacity:0, transform:'translateY(-5px)' },
      ], {duration:linger, easing:'ease-out'});
      flashEffect.startTime=now;
      flashEffect.onfinish = event=>{
        if(event.target===flashEffect) message.hidden=true;
      };
    } else hideLabel=setTimeout(()=>{ message.hidden=true; },linger);
    lastShown = now;
  }

  function update(run, match, result, special = false, overdrive = false, rhythm, artName = '', ignition = false, now = performance.now()) {
    const next = match ? partyBattle(match, run) : battleState(run.text.length, run.correct, run.errors, run.streak);
    const before = status;
    status = next;
    const phaseUp = before && before.phase < next.phase;
    const more = before && before.hp > next.hp;
    const miss = result === 'miss';
    if (!before || next.hp !== before.hp) {
      bar.style.setProperty('--health', (next.hp / next.max * 100) + '%');
      bar.setAttribute('aria-valuenow',next.hp);
      hp.textContent = next.hp + ' / ' + next.max;
    }
    if (!before || phaseUp || next.defeated !== before.defeated) {
      phase.textContent = next.defeated ? '✓' : numeral[next.phase];
      stage.dataset.phase = next.defeated ? 'clear' : next.phase;
      bar.setAttribute('aria-label', current.title + ' · ' + (next.defeated ? 'Boss defeated' : 'Phase ' + (next.phase+1)));
      arena.phase(next.phase,next.defeated);
      backdrop.ward(next.phase, next.defeated, now);
    }
    if (!before || (!result && !more)) return;
    const milestone = result && next.streak > 0 && next.streak % 10 === 0;
    const final = next.defeated && !before.defeated;
    const assist = !result && more;
    if (result) player.hit(miss,special || !!artName,run.end!==null,rhythm,{
      phaseUp,space:result==='space',stageArt:!!artName,overdrive,streak:run.streak
    },now);
    backdrop.hit({now,
      correct:!miss, streak:assist ? 0 : next.streak, phase:next.phase, space:result === 'space',
      phaseUp, assist, final, special, overdrive, ignition, rhythm, stageArt:!!artName,
    });
    if (final) {
      announce(now, 'Boss defeated', 'victory',1000);
      backdrop.finish();
    } else if (miss) {
      announce(now, current.counter,'counter');
    } else if (artName) {
      announce(now, artName,'signature',980);
    } else if (special) {
      announce(now, player.hero.ability,'signature',800);
    } else if (phaseUp) {
      announce(now, 'Phase ' + numeral[next.phase] + ' · ' + current.attack,'transition',1050);
    } else if (now - lastShown > 1080 && (before.hp === before.max || milestone || result === 'space' || assist)) {
      announce(now, assist ? 'Team strike' : current.attack,'cast');
    }
  }

  function begin(index,run,match) {
    current = encounters[index];
    level = index;
    status = null;
    clearTimeout(hideLabel);
    flashEffect?.cancel();
    flashEffect=null;
    lastShown = -Infinity;
    message.hidden = true;
    label.textContent = current.title;
    stage.style.setProperty('--magic', current.color);
    stage.style.setProperty('--shine', current.accent);
    arena.level(index,current);
    update(run,match);
    bar.setAttribute('aria-valuemax',status.max);
  }
  function guide() {
    return '<div class="duel-notes"><strong>' + current.title + '</strong> · ' + worldName(level) +
      '<p>Each correct key costs the boss 1 HP. Every third of the passage breaks a ward. A miss resets your streak. Type the highlighted key to strike again.</p>' +
      '<div><span>' + player.hero.name + '</span><b>' + player.hero.ability + '</b></div>' +
      '<p>Type each gold word cleanly to earn 5 XP. Collect every rune to fire twin shots for the rest of the passage.</p>' +
      '<p>With full particles, your ' + player.hero.spirit + ' joins you at 5 clean keys and every 20 after that. Overdrive calls it back for a stronger flight.</p>' +
      '<div><span>Stage spell</span><b>' + current.attack + '</b></div>' +
      '<div><span>Counterspell</span><b>' + current.counter + '</b></div></div>';
  }
  return { begin, update, guide };
}
