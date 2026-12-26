import { heroes, heroFor } from './heroes.js';
import { createRival } from './rival.js';
import { health, guard, maxHP, standings, paceHP } from './versus.js';

const get=id=>document.getElementById(id);
const text=(el,value)=>{ if (el.textContent!==value) el.textContent=value; };
const palette=hero=>'--tone:'+hero.color+';--shade:'+hero.deep+';--portrait:'+heroes.indexOf(hero)*50+'%';
const percent=row=>row.player.score?.accuracy ?? 100;
const portrait='<i class="portrait" aria-hidden="true"></i>';

function fighter(row,mine) {
  const {player}=row;
  const hero=heroFor(player.hero);
  return '<div class="fighter" style="'+palette(hero)+'">'+portrait+
    '<div class="vital"><div class="identity"><b>'+(mine?'You':player.name)+'</b><span>'+hero.name+'</span>'+
    '<strong></strong></div><div class="life" role="meter" aria-label="'+(mine?'Your':player.name+'’s')+
    ' health" aria-valuemin="0" aria-valuemax="'+maxHP+'"><i></i><i></i></div><div class="callout"></div></div></div>';
}

function reflect(el,row) {
  const meter=el.querySelector('.life');
  const value=String(row.hp);
  if (meter.getAttribute('aria-valuenow')!==value) {
    meter.setAttribute('aria-valuenow',value);
    meter.setAttribute('aria-valuetext',row.core+' precision and '+row.guard+' guard, '+value+' HP');
    meter.firstElementChild.style.transform='scaleX('+row.core/health+')';
    meter.lastElementChild.style.transform='scaleX('+row.guard/guard+')';
    text(el.querySelector('strong'),value+' HP');
  }
}

function callout(el,label,motion) {
  const banner=el.querySelector('.callout');
  text(banner,label);
  if (!motion()) return;
  banner.getAnimations().forEach(a=>a.cancel());
  banner.animate([{opacity:0,transform:'translateY(-5px)'},{opacity:1,offset:.12},
    {opacity:1,offset:.73},{opacity:0}],{duration:920,easing:'ease-out'});
}

export function createVersusView(player,backdrop,motion,fullEffects,focus,icon) {
  const rival=createRival(motion,fullEffects);
  const hud=get('versus-hud'), race=get('race');
  let match, passage, magic, target, prior, board, events;
  const remote=()=>board.seats[target];
  const mine=()=>board.seats[match.index];
  function watch(index) {
    target=index;
    const row=remote();
    prior=row.player.score;
    const hero=heroFor(row.player.hero);
    const plate=get('rival-power');
    plate.style.cssText=palette(hero);
    get('stage-art').title=row.player.name+' · '+hero.ability;
    get('stage-art').setAttribute('aria-label',get('stage-art').title);
    plate.innerHTML='<span>'+icon(hero.icon)+hero.ability+'</span><small></small><i><b></b></i>';
    rival.reset();
    rival.equip(row.player.hero);
    rival.charge(!!prior?.charged);
    hud.innerHTML=fighter(mine(),true)+'<div class="duel-clock">VS</div>'+fighter(row,false);
    race.querySelectorAll('button').forEach(button=>{
      button.setAttribute('aria-pressed',String(Number(button.dataset.watch)===index));
    });
    reflect(hud.firstElementChild,mine());
    reflect(hud.lastElementChild,row);
    showCharge(row);
    tick(performance.now());
  }
  function showCharge(row) {
    const plate=get('rival-power');
    const cap=heroFor(row.player.hero).cap;
    const count=Math.min(cap,row.player.score?.charge || 0);
    text(plate.querySelector('small'),count+' / '+cap);
    plate.querySelector('b').style.transform='scaleX('+count/cap+')';
    plate.classList.toggle('charged',!!row.player.score?.charged);
  }
  race.addEventListener('click',event=>{
    const seat=event.target.closest('[data-watch]');
    if (match && seat && !seat.disabled) {
      watch(Number(seat.dataset.watch));
      focus();
    }
  });
  function begin(room,encounter) {
    match=room?.mode==='versus' && room.players.length>1 ? room : null;
    const active=!!match;
    document.body.classList.toggle('in-versus',active);
    get('battle-score').querySelector('small').textContent=active ? 'Style' : 'Score';
    get('author').title=active ? 'Versus passage' : 'Boss abilities and quote source';
    get('duel-time').hidden=true;
    get('stage-art').removeAttribute('aria-label');
    if (active) get('stage-art').removeAttribute('aria-describedby');
    else get('stage-art').setAttribute('aria-describedby','art-goal');
    hud.hidden=!active;
    hud.replaceChildren();
    backdrop.opponent(active ? rival : null);
    rival.equip(null);
    board=prior=null;
    if (!match) return;
    passage=match.text;
    magic=encounter;
    events={specials:0,overdrives:0};
    board=standings(match.players,passage.length);
    race.innerHTML=board.seats.map(({player,index})=>{
      const hero=heroFor(player.hero);
      const selectable=index!==match.index && board.seats.length>2;
      const name=index===match.index?'You':player.name;
      return '<div style="'+palette(hero)+(index===match.index ? ';order:-1' : '')+'">'+(selectable ?
        '<button type="button" data-watch="'+index+'" title="Watch '+name+'" aria-label="Watch '+name+'">'+name+'</button>' :
        '<span>'+name+'</span>')+'<div class="meter"><div></div></div><small></small></div>';
    }).join('');
    watch((match.index+1)%board.seats.length);
  }

  // Score updates are coalesced and may be repeated. Animate only new input,
  // using the strongest move in a batch, never replay a backlog on reconnect.
  function receive(row,now) {
    const next=row.player.score;
    if (!next || next===prior) return;
    const old=prior;
    prior=next;
    showCharge(row);
    const advanced=next.correct>(old?.correct||0);
    const miss=next.errors>(old?.errors||0) && !advanced;
    const special=next.specials>(old?.specials||0);
    const ignition=next.overdrives>(old?.overdrives||0);
    if (!!next.charged!==!!old?.charged) rival.charge(!!next.charged);
    if (!miss && !advanced && !special) return;
    const interval=(next.elapsed-(old?.elapsed||0))/Math.max(1,next.correct-(old?.correct||0));
    rival.hit(miss,special,row.finished,{interval,energy:Math.min(1,next.streak/15)},{
      magic,previousStreak:old?.streak || 0,streak:next.streak,space:passage[next.correct-1]===' ',overdrive:!!next.charged,
      ignition,phase:Math.min(2,Math.floor(3*next.correct/passage.length))
    },now);
    const label=row.finished ? 'Finished' : ignition ? 'Overdrive' : special ? heroFor(row.player.hero).ability : '';
    if (label) callout(hud.lastElementChild,label,motion);
  }

  function paint() {
    if (!match || match.state!=='playing') return;
    board=standings(match.players,passage.length);
    if (remote().player.left && !remote().finished) {
      const next=board.seats.find(row=>row!==mine() && !row.player.left);
      if (next) watch(next.index);
    }
    const now=performance.now();
    receive(remote(),now);
    reflect(hud.firstElementChild,mine());
    reflect(hud.lastElementChild,remote());
    board.seats.forEach((row,i)=>{
      const track=race.children[i];
      const progress=Math.floor(100*row.correct/passage.length)+'%';
      track.querySelector('.meter div').style.width=progress;
      const status=row.finished ? 'Done' : row.player.left ? 'Left' : progress;
      const stats=row.player.score?.wpm || 0;
      const detail=board.seats.length===2 && !document.body.classList.contains('focus-mode') ?
        percent(row)+'% ACC' : row.hp+' HP';
      text(track.querySelector('small'),status+' · '+detail);
      track.title=row.player.name+' · '+stats+' WPM · '+percent(row)+'% accuracy · '+row.core+' precision + '+row.guard+' guard';
      const button=track.querySelector('button');
      if (button) button.disabled=row.player.left && !row.finished;
    });
    tick(now);
  }
  function tick(now) {
    if (!match || match.state!=='playing') return;
    const clock=hud.querySelector('.duel-clock');
    if (match.finishBy) {
      const left=Math.max(0,Math.ceil((match.finishBy-now)/1000));
      text(clock,left+'s');
      clock.classList.toggle('urgent',left<=10);
      const me=mine();
      const ceiling=me.core+paceHP(board.fastest,Math.round(now-match.started));
      const cue=me.finished ? 'Finished · '+me.hp+' HP · '+left+'s left' :
        'Target '+board.order[0].hp+' · '+ceiling+' HP possible';
      text(get('byline'),cue);
      const countdown=get('duel-time');
      text(countdown,left+'s left');
      countdown.hidden=false;
    } else text(get('byline'),'65% accuracy · 35% speed');
  }
  function strike(run,result,special,overdrive,rhythm,stageArt,ignition,now) {
    const final=run.end!==null, miss=result==='miss';
    const space=result==='space', streak=run.streak;
    const phase=Math.min(2,Math.floor(3*run.correct/passage.length));
    if (special || stageArt) events.specials++;
    if (ignition) events.overdrives++;
    player.hit(miss,special || stageArt,final,rhythm,{space,overdrive,streak,stageArt},now);
    backdrop.hit({now,correct:!miss,streak,phase,space,final,special,overdrive,ignition,rhythm,stageArt});
    const label=final ? 'Finished' : ignition ? 'Overdrive' : special ? player.hero.ability : '';
    if (label) callout(hud.firstElementChild,label,motion);
  }
  function describe() {
    const remaining=match.finishBy ? get('duel-time').textContent+'. ' : '';
    return remaining+'You have '+mine().hp+' HP. '+remote().player.name+' has '+remote().hp+
      ' HP and '+remote().correct+' keys complete.';
  }
  return { begin, paint, strike, tick, describe, get active(){return !!match;},
    metrics(data,charged,charge) {return match ? {...data,...events,charged,charge} : data;} };
}

export function duelResult(players,length,index,icon) {
  const {seats,order,winners,uncontested,victor}=standings(players,length);
  const me=seats[index];
  const tied=winners.length>1;
  const won=me===victor;
  const title=uncontested ? 'Opponent left' : !me.finished ? 'Time’s up' : tied && me.rank===1 ?
    'Draw!' : won ? 'You won!' : tied ? 'Draw for first' : 'Duel complete';
  const lines=order.map(row=>{
    const p=row.player;
    const hero=heroFor(p.hero);
    const unit=row.finished ? row.hp+' HP' : p.left ? 'Left' : 'DNF';
    const breakdown=row.finished ? row.core+' accuracy + '+row.guard+' speed' : row.correct+' / '+length+' keys';
    return '<div class="duel-place'+(row.index===index?' self':'')+'" style="'+palette(hero)+'" data-seat="'+row.index+'">'+
      (row.rank===1 ? icon('crown') : '<span>'+(row.rank||'·')+'</span>')+portrait+
      '<div><b>'+p.name+(row.index===index?' (you)':'')+'</b><small>'+breakdown+'</small></div>'+
      '<div><b>'+percent(row)+'% · '+(p.score?.wpm||0)+' WPM</b><small>'+
      (row.finished ? (row.time/1000).toFixed(3)+'s' : 'Incomplete')+'</small></div><strong>'+unit+'</strong></div>';
  }).join('');
  const leader=winners[0];
  const runner=order[1];
  const summary=uncontested ? 'Uncontested · No win recorded' : tied ? 'Equal HP, mistakes and time' :
    leader.player.name+' wins '+(!runner.finished ? 'by completion' : leader.hp>runner.hp ?
      'by '+(leader.hp-runner.hp)+' HP' : leader.errors<runner.errors ? 'on fewer mistakes' : 'on time');
  const series=seats.map(({player})=>'<span>'+player.name+' <b>'+player.wins+'</b></span>').join('');
  const other='<div class="duel-results"><div class="duel-summary">'+summary+'</div>'+lines+
    '<div class="duel-series">'+icon('trophy')+' Room wins '+series+'</div></div>';
  return {won,title,other,me,verdict:won ? 'YOU WIN!' : tied && me.rank===1 ? 'DRAW!' :
    !me.finished ? 'TIME’S UP' : uncontested ? 'NO CONTEST' : 'FINISH!'};
}
