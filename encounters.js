import { battleState, partyBattle } from './battle.js';
import { magicEarly } from './magic-early.js';
import { magicLate } from './magic-late.js';
import { earlyStyles } from './boss-styles-early.js';
import { lateStyles } from './boss-styles-late.js';
import { BossCombo, furyMs, furyLimit, impactAt } from './boss-combat.js';
import { earlyRites } from './invocation-early.js';
import { lateRites } from './invocation-late.js';
import { guardianNames } from './boss-guardians.js';
import { Exchange, revealEnd } from './exchange.js';
import { showStudy } from './duel-study.js';
import { guardianScores } from './guardian-motion.js';
import { worldName } from './scenery.js';
import { paintArena } from './arena.js';

const styles = [...earlyStyles, ...lateStyles];
const rites = [...earlyRites, ...lateRites];
export const encounters = [...magicEarly, ...magicLate].map((spell,index)=>({
  ...spell,index,style:styles[index],rite:rites[index],guardian:guardianNames[index],stance:guardianScores[index].name
}));
const numeral = ['I', 'II', 'III'];

export function createBattleView(backdrop, motion, player, cutscenes, fullEffects, particles) {
  const get = id => document.getElementById(id);
  const stage = get('landscape');
  const bar = get('boss-hp');
  const label = get('boss-label');
  const hp = get('boss-points');
  const phase = get('phase-text');
  const message = get('spell');
  const fury = get('boss-fury');
  const arena = paintArena(get('arena'));
  let current, status, level, lastShown = -Infinity, hideLabel, flashEffect;

  let combo, cooldown, furyUntil;

  const exchange = new Exchange();
  const reply = get('reply');
  let countdown, hideReply, release, stopStudy;

  function cancel() {
    stopStudy?.();
    stopStudy=null;
    stopExchange();
  }
  function stopExchange() {
    if (!exchange.active) return;
    exchange.reset();
    clearReply();
  }
  function clearReply() {
    clearTimeout(hideReply);
    clearTimeout(release);
    countdown?.cancel();
    furyUntil=-Infinity;
    flashEffect?.cancel();
    message.hidden=true;
    reply.hidden=true;
    delete stage.dataset.duel;
  }

  function reflect(duel) {
    const take=exchange.active;
    if (!take) return;
    if (duel.take) {
      clearTimeout(release);
      clearTimeout(hideReply);
      countdown?.cancel();
      stage.dataset.duel='draw';
      reply.hidden=false;
      countdown=reply.lastElementChild.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],
        {duration:take.span*impactAt,fill:'both'});
      countdown.startTime=take.start;
      countdown.onfinish=()=>{
        if (exchange.active!==take) return;
        const call=take.reversed ? 'Reflected' : take.fury ? 'Fury strike' : 'Guard';
        reply.firstElementChild.textContent=call;
        if (take.reversed) announce(take.start+take.span*impactAt,
          player.hero.name+' · Reversal','parry',take.span*(1-impactAt));
      };
      release=setTimeout(()=>{stage.dataset.duel='release';},take.span*revealEnd);
      hideReply=setTimeout(cancel,take.span);
    }
    if (countdown.playState==='finished') return;
    reply.classList.toggle('ready',take.reversed);
    reply.firstElementChild.textContent=take.reversed ? 'Reversal' : 'Reflect  '+take.keys+' / '+take.target;
  }

  function gauge(value,delay=furyMs) {
    clearTimeout(cooldown);
    fury.setAttribute('aria-valuenow',value);
    fury.setAttribute('aria-valuetext',value===furyLimit ? current.style.name + ' unleashed' :
      value + ' of ' + furyLimit + ' consecutive misses');
    if (value===furyLimit) cooldown=setTimeout(()=>gauge(0),delay);
  }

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

  function update(run, match, result, special = false, overdrive = false, rhythm, artName = '', ignition = false, now = performance.now(), link, technique, techniqueState) {
    const next = match ? partyBattle(match, run) : battleState(run.text.length, run.correct, run.errors, run.streak);
    const before = status;
    status = next;
    const phaseUp = before && before.phase < next.phase;
    const more = before && before.hp > next.hp;
    const miss = result === 'miss';
    if (!before || next.hp !== before.hp) {
      bar.style.setProperty('--health', next.hp / next.max);
      bar.setAttribute('aria-valuenow',next.hp);
      hp.textContent = next.hp + ' / ' + next.max;
    }
    if (!before || next.phase !== before.phase || next.defeated !== before.defeated) {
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
    // Party updates can break a ward without a local keystroke. Keep each
    // player's Fury and parries tied exclusively to their own input.
    const duel = result && combo.press(miss,run.correct,next.phase,phaseUp,final);
    if (final) {
      cancel();
      gauge(0);
    } else if (duel) {
      const remaining=run.text.length-run.correct;
      if (cutscenes() && motion() && remaining>0) {
        const previous=exchange.active;
        exchange.key(duel,now,{correct:run.correct,remaining,phaseUp,interval:rhythm?.interval ?? 220,party:!!match});
        if (previous?.cancelled) clearReply();
        reflect(duel);
      } else cancel();
      if (miss || duel.parry) gauge(duel.missChain,duel.take?.span);
    }
    if (result) player.hit(miss,special || !!artName || !!link || !!techniqueState?.finisher,run.end!==null,rhythm,{
      ...duel,combo:techniqueState,phaseUp,space:result==='space',stageArt:!!artName,overdrive,streak:run.streak,link,technique
    },now);
    backdrop.hit({now,duel,technique,combo:techniqueState,
      correct:!miss, streak:assist ? 0 : next.streak, phase:next.phase, space:result === 'space',
      phaseUp, assist, final, special, overdrive, ignition, rhythm, stageArt:!!artName,link,
    });
    if (final) {
      announce(now, 'Boss defeated', 'victory',1000);
      backdrop.finish();
    } else if (duel?.bossSpecial) {
      const span=duel.take?.span ?? furyMs;
      furyUntil = now + span;
      announce(now, current.style.name,'ultimate',span);
    } else if (duel?.take) {
      announce(now,current.counter,'parry',duel.take.span);
    } else if (exchange.active) {
      return duel;
    } else if (now < furyUntil) {
      // Keep the name on screen while the ultimate crosses the arena.
      return duel;
    } else if (miss) {
      announce(now, current.counter,'counter');
    } else if (techniqueState?.finisher) {
      announce(now,techniqueState.finisher,'signature',880);
    } else if (link) {
      announce(now,link.attack.name,'signature',950);
    } else if (artName) {
      announce(now, artName,'signature',980);
    } else if (special) {
      announce(now,(techniqueState?.empowered ? 'Empowered · ' : '')+player.hero.ability,'signature',800);
    } else if (phaseUp) {
      announce(now, 'Phase ' + numeral[next.phase] + ' · ' + current.attack,'transition',1050);
    } else if (duel?.parry) {
      announce(now, duel.attack ? 'Parry · ' + current.counter : 'Fury cleared','parry',780);
    } else if (now - lastShown > 1080 && (before.hp === before.max || milestone || result === 'space' || assist)) {
      announce(now, assist ? 'Team strike' : current.attack,'cast');
    }
    return duel;
  }

  function rewind(run,match) {
    // Retract an unfinished exchange without accepting a phantom attack.
    cancel();
    clearTimeout(hideLabel);
    flashEffect?.cancel();
    message.hidden = true;
    furyUntil = -Infinity;
    backdrop.reset();
    update(run,match);
  }

  function begin(index,run,match) {
    cancel();
    current = encounters[index];
    level = index;
    combo = new BossCombo(current.style.pattern);
    furyUntil = -Infinity;
    gauge(0);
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
      '<p>Type each underlined rune word cleanly to earn 5 XP. Collect every rune to fire twin shots for the rest of the passage.</p>' +
      '<p>With full particles, your ' + player.hero.spirit + ' joins you at 5 clean keys and every 20 after that. Overdrive calls it back for a stronger flight.</p>' +
      '<div><span>Stage spell</span><b>' + current.attack + '</b></div>' +
      '<div><span>Guardian</span><b>' + current.guardian + '</b></div>' +
      '<div><span>Fighting style</span><b>' + current.stance + '</b></div>' +
      '<div><span>Attack rhythm</span><b>' + current.style.pattern + '</b></div>' +
      '<div><span>Counterspell</span><b>' + current.counter + '</b></div>' +
      '<div><span>Fury special</span><b>' + current.style.name + '</b></div>' +
      '<p>' + current.style.lore + '</p>' +
      '<p>Three consecutive misses unleash Fury. A correct key clears the charge. During a challenge, type the next three passage keys cleanly before impact to reflect the spell.</p></div>';
  }
  function preview(panel) {
    arena.portrait(panel.querySelector('.guide-portrait>div'));
    stopStudy=showStudy(panel,current,player.hero,motion,fullEffects,particles);
  }
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) stopExchange(); });
  return { begin, update, rewind, guide, cancel, preview };
}
