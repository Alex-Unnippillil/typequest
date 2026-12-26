import { attacks, partners, charged, used, teamBonus, chargeKeys } from './team.js';
import { heroes, heroFor } from './heroes.js';
import { playSound } from './sounds.js';
import { warmPoses } from './poses.js';

const portrait = hero => '<i class="portrait" aria-hidden="true" style="--portrait:'+
  (heroes.indexOf(hero)*50)+'%;--tint:'+hero.color+'"></i>';

export function teamCollection(records,icon) {
  const discovered=attacks.filter(a=>records[a.id]>0).length;
  return '<details class="team-book"><summary>'+icon('users')+' Team attacks <b>'+discovered+' / 3</b></summary>'+
    '<p>In solo play, type five clean keys and choose an ally. Land three more clean keys for +'+teamBonus+' points. Finish the passage to record the attack.</p>'+
    attacks.map(({name,id,pair})=>{
      const team=pair.map(heroFor);
      const n=records[id];
      return '<div class="team-entry">'+team.map(portrait).join('')+
        '<span>'+name+'<small>'+team.map(h=>h.name).join(' + ')+'</small></span>'+
        '<b>'+(Number.isSafeInteger(n) && n>0 ? icon('check-circle-fill')+' ×'+n : 'Untried')+'</b></div>';
    }).join('')+'</details>';
}

export function createTeamView(icon) {
  const bar=document.getElementById('team-call');
  const slots=[...bar.querySelectorAll('.partner')];
  const steps=[...bar.querySelectorAll('.link-beats i')];
  const reader=document.getElementById('team-status');
  let choices=[], last='';
  function equip(lead) {
    choices=partners(lead);
    last='';
    slots.forEach((button,i)=>{
      const {ally,attack}=choices[i];
      button.style.setProperty('--partner',ally.color);
      button.innerHTML='<kbd aria-hidden="true">'+(i?'→':'←')+'</kbd>'+portrait(ally)+icon('check-circle-fill');
      button.dataset.move=attack.name;
      button.title=ally.name+' · '+attack.name+' · 3 clean keys for +'+teamBonus;
      button.setAttribute('aria-label','Call '+ally.name+' for '+attack.name);
    });
  }
  function warm(slot) {
    const {ally}=choices[slot];
    warmPoses(ally.id);
    warmPoses(ally.id+'-arts');
  }
  function reflect(run,score,solo) {
    const link=score.links.at(-1);
    const pending=score.partner;
    const fresh=link && link.lead===choices[0].lead && run.correct-link.end<chargeKeys && run.streak && !run.wrong;
    const phase=!solo ? '' : pending ? 'chosen' : charged(run,score) ? 'ready' : fresh ? 'cast' : '';
    const beat=pending ? run.correct-pending.start : fresh ? 3 : 0;
    const stamp=phase+'-'+score.links.length+'-'+(pending ?? link)?.attack.id+'-'+beat;
    if (last!==stamp) {
      if (phase==='ready' && bar.dataset.phase!=='ready') playSound('ready');
      if (phase==='chosen' && beat>0 && beat>Number(bar.dataset.beat)) playSound(beat===1?'focus':'weave');
      last=stamp;
      bar.dataset.phase=phase;
      bar.dataset.beat=beat;
      if (pending || link) bar.style.setProperty('--ally',(pending ?? link).ally.color);
      steps.forEach((step,i)=>step.classList.toggle('lit',i<beat));
      const active=(pending ?? link)?.attack;
      slots.forEach((button,i)=>{
        const {attack}=choices[i];
        button.hidden=!phase;
        button.disabled=phase!=='ready' || used(score,attack);
        button.classList.toggle('used',used(score,attack));
        button.classList.toggle('called',(phase==='chosen' || phase==='cast') && active===attack);
      });
      reader.textContent=phase==='ready' ? choices.map(({ally,attack},i)=>used(score,attack) ? '' :
        (i?'Right':'Left')+' arrow calls '+ally.name+'.').join(' ') :
        phase==='chosen' ? pending.ally.name+' · '+pending.attack.name+'. '+beat+' of 3 clean keys.' :
        phase==='cast' ? link.attack.name+'! '+teamBonus+' team points.' : '';
    }
    if (phase==='chosen') return pending.attack.name+' · '+beat+'/3';
    if (phase==='cast') return link.attack.name+' +'+teamBonus;
    // Teach the shortcut briefly, then keep both buttons available
    // alongside the original rune, stage and Overdrive prompts.
    if (phase==='ready' && Math.min(run.streak,run.correct-(link?.end ?? 0))<chargeKeys+5)
      return link && choices.some(c=>used(score,c.attack)) ?
        'Call '+choices.find(c=>!used(score,c.attack)).ally.name : 'Choose an ally';
  }
  return {equip,reflect,warm,choice:i=>choices[i]};
}
