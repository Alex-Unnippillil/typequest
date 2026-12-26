import { keyMove } from './key-motion.js';
import { heroes, heroFor } from './heroes.js';
import { createRival } from './rival.js';
import { runeTargets } from './runes.js';
import { health, guard, maxHP, standings, checkpoints, leadDeadline } from './versus.js';

const get=id=>document.getElementById(id);
const text=(el,value)=>{ if (el.textContent!==value) el.textContent=value; };
const palette=hero=>'--tone:'+hero.color+';--shade:'+hero.deep+';--portrait:'+heroes.indexOf(hero)*50+'%';
const percent=row=>row.player.score?.accuracy ?? 100;
const portrait='<i class="portrait" aria-hidden="true"></i>';

const jewelState={held:'captured',tied:'shared',open:'available',miss:'missed',lost:'lost'};
function jewels(marks) {
  if (!marks.length) return '';
  return '<em class="clash-gems">'+marks.map((mark,i)=>
    '<i role="img" data-mark="'+mark+'" aria-label="Rune '+(i+1)+' '+jewelState[mark]+'"></i>').join('')+'</em>';
}

// Match crowns stay separate from passage runes, including in Focus mode.
function crowns(player,series,icon) {
  if (!series) return '';
  return '<span class="round-tally" role="img" data-wins="'+player.roundWins+'" aria-label="'+player.roundWins+
    ' rounds won of '+series.target+' needed">'+Array.from({length:series.target},(_,i)=>
      '<i'+(i<player.roundWins?' class="won"':'')+'>'+icon('crown-duotone')+'</i>').join('')+'</span>';
}
function roundLabel(match) {
  const {round,target}=match.series;
  const point=match.players.filter(p=>p.roundWins===target-1).length;
  const stakes=point===match.players.length ? 'Decider' : point ? 'Match point' : 'Best of '+match.format;
  const label=get('level');
  label.innerHTML='<span class="series-label">Round '+round+' · '+stakes+'</span>'+
    '<span class="series-short">R'+round+' · BO'+match.format+'</span>';
  label.title='Best of '+match.format+' · Round '+round+' · Level '+(match.level+1);
}

function fighter(row,mine) {
  const {player}=row;
  const hero=heroFor(player.hero);
  return '<div class="fighter" style="'+palette(hero)+'">'+portrait+
    '<div class="vital"><div class="identity"><b>'+(mine?'You':player.name)+'</b><span>'+hero.name+'</span>'+
    jewels(row.marks)+'<strong></strong></div><div class="life" role="meter" aria-label="'+(mine?'Your':player.name+'’s')+
    ' health" aria-valuemin="0" aria-valuemax="'+maxHP+'"><i><u></u><b></b></i><i><u></u><b></b></i></div><div class="callout"></div></div></div>';
}

function reflect(el,row) {
  const meter=el.querySelector('.life');
  const split=row.core+' precision and '+row.guard+' guard, '+row.hp+' HP';
  if (meter.getAttribute('aria-valuetext')!==split) {
    meter.setAttribute('aria-valuenow',row.hp);
    meter.setAttribute('aria-valuetext',split);
    meter.title=split;
    meter.firstElementChild.style.setProperty('--remaining',row.core/health);
    meter.lastElementChild.style.setProperty('--remaining',row.guard/guard);
    text(el.querySelector('strong'),row.hp+' HP');
  }
  if (row.marks.length) el.querySelectorAll('.clash-gems i').forEach((gem,i)=>{
    const mark=row.marks[i];
    if (gem.dataset.mark===mark) return;
    gem.dataset.mark=mark;
    gem.setAttribute('aria-label','Rune '+(i+1)+' '+jewelState[mark]);
  });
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
  let match, passage, magic, target, prior, board, events, targets, stamps;
  const snapshot=()=>standings(match.players,passage.length,match.clash);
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
    if (match?.state==='playing' && seat && !seat.disabled) {
      watch(Number(seat.dataset.watch));
      focus();
    }
  });
  function begin(room,encounter) {
    match=room?.mode==='versus' && room.players.length>1 ? room : null;
    const active=!!match;
    document.body.classList.toggle('in-versus',active);
    document.body.classList.toggle('in-clash',!!match?.clash);
    document.body.classList.toggle('in-series',!!match?.series);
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
    if (match.series) roundLabel(match);
    passage=match.text;
    magic=encounter;
    events={specials:0,overdrives:0};
    stamps=[];
    targets=match.clash ? runeTargets(match.level,passage) : [];
    board=snapshot();
    race.innerHTML=board.seats.map(({player,index})=>{
      const hero=heroFor(player.hero);
      const selectable=index!==match.index && board.seats.length>2;
      const name=index===match.index?'You':player.name;
      return '<div style="'+palette(hero)+(index===match.index ? ';order:-1' : '')+'">'+(selectable ?
        '<button type="button" data-watch="'+index+'" title="Watch '+name+'" aria-label="Watch '+name+'">'+name+'</button>' :
        '<span>'+name+'</span>')+crowns(player,match.series,icon)+'<div class="meter"><div></div></div><small><b></b><span></span></small></div>';
    }).join('');
    watch((match.index+1)%board.seats.length);
  }

  // Score updates are coalesced and may be repeated. Animate only new input,
  // recovering adjacent releases within one send interval. Never replay a
  // backlog on reconnect or invent presses when switching opponents.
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
    const delta=next.correct-(old?.correct||0);
    const elapsed=next.elapsed-(old?.elapsed||0);
    const interval=elapsed/Math.max(1,delta);
    if (advanced && delta>1 && delta<=3 && elapsed<=240 && !miss) {
      for (let k=delta-1;k>0;k--) {
        const pos=next.correct-k;
        rival.release(keyMove(row.player.hero,passage[pos-1],pos),now-k*Math.max(38,interval),magic);
      }
    }
    rival.hit(miss,special || row.finished,false,{interval,energy:Math.min(1,next.streak/15)},{
      technique:advanced ? keyMove(row.player.hero,passage[next.correct-1],next.correct) : undefined,
      magic,previousStreak:old?.streak || 0,streak:next.streak,space:passage[next.correct-1]===' ',overdrive:!!next.charged,
      ignition,phase:Math.min(2,Math.floor(3*next.correct/passage.length))
    },now);
    const label=row.finished ? 'Finished' : ignition ? 'Overdrive' : special ? heroFor(row.player.hero).ability : '';
    if (label) callout(hud.lastElementChild,label,motion);
  }

  // A lower clock time can arrive later or be withdrawn. Compare seat IDs
  // across snapshots so switching spectators and retries never replay a hit.
  function celebrate(row,side,el,previous,now) {
    const slot=board.owners.findLastIndex((ids,i)=>ids.includes(row.index) && !previous[i].includes(row.index));
    if (slot<0) return;
    backdrop.capture(side,row.player.hero,slot,now);
    const label=row.marks[slot]==='tied' ? 'Shared rune' : 'Rune '+(slot+1)+' secured';
    callout(el,label+' · 20 HP',motion);
  }
  function prompt() {
    const slot=mine().marks.indexOf('open');
    if (slot!==-1 && targets[slot]) return 'Capture “'+targets[slot].word+'” · 20 guard';
    return captured(mine())+' / 3 runes held · Finish strong';
  }
  function captured(row) {
    return row.marks.filter(m=>m==='held' || m==='tied').length;
  }
  function paint() {
    if (!match || match.state!=='playing') return;
    const previous=board.owners;
    board=snapshot();
    if (remote().player.left && !remote().finished) {
      const next=board.seats.find(row=>row!==mine() && !row.player.left);
      if (next) watch(next.index);
    }
    const now=performance.now();
    receive(remote(),now);
    reflect(hud.firstElementChild,mine());
    reflect(hud.lastElementChild,remote());
    if (match.clash) {
      celebrate(mine(),'left',hud.firstElementChild,previous,now);
      celebrate(remote(),'right',hud.lastElementChild,previous,now);
    }
    board.seats.forEach((row,i)=>{
      const track=race.children[i];
      const progress=Math.floor(100*row.correct/passage.length)+'%';
      track.querySelector('.meter div').style.transform='scaleX('+row.correct/passage.length+')';
      const status=row.finished ? 'Done' : row.player.left ? 'Left' : progress;
      const detail=board.seats.length===2 && !document.body.classList.contains('focus-mode') ?
        percent(row)+'% ACC' : row.hp+' HP';
      const info=track.querySelector('small');
      text(info.lastElementChild,status+' · '+detail);
      track.title=row.player.name+' · '+percent(row)+'% accuracy · '+row.core+' precision + '+row.guard+' guard';
      const button=track.querySelector('button');
      if (button) button.disabled=row.player.left && !row.finished;
    });
    tick(now);
  }
  function tick(now) {
    if (!match || match.state!=='playing') return;
    const elapsed=Math.max(0,now-match.started);
    board.seats.forEach((row,i)=>{
      const speed=i===match.index ? get('wpm').textContent : row.finished || row.player.left ? row.player.score?.wpm || 0 :
        elapsed>=500 ? Math.round(row.correct*12000/elapsed) : 0;
      text(race.children[i].querySelector('small b'),speed+' WPM');
    });
    const clock=hud.querySelector('.duel-clock');
    if (match.finishBy) {
      const left=Math.max(0,Math.ceil((match.finishBy-now)/1000));
      text(clock,left+'s');
      clock.classList.toggle('urgent',left<=10);
      const me=mine();
      const time=leadDeadline(board,me,match.finishBy-match.started)-(now-match.started);
      const wpm=Math.ceil((passage.length-me.correct)*12000/time);
      const chase=time>0 && wpm>0 && wpm<500 ? wpm+' WPM to lead' : 'Finish for XP';
      const cue=!board.order[0].finished ? 'Waiting for the final time' : me.finished ? 'Finished · '+me.hp+' HP · '+left+'s left' :
        'Target '+board.order[0].hp+' · '+chase;
      text(get('byline'),cue);
      const countdown=get('duel-time');
      text(countdown,left+'s left');
      countdown.hidden=false;
    } else {
      const me=mine();
      const fastest=Math.max(0,...board.seats.filter(r=>r!==me && !r.player.left).map(r=>r.correct));
      const gap=me.correct-fastest;
      const pace=gap ? Math.abs(gap)+(Math.abs(gap)===1 ? ' key' : ' keys')+(gap>0 ? ' ahead' : ' behind') :
        fastest ? 'Neck and neck' : 'Ready';
      const cue=!fastest && !me.correct ? (match.clash ? 'Three runes · 20 guard each' : '65% accuracy · 35% speed') :
        pace+(match.clash ? ' · '+captured(me)+'/3 runes' : '');
      text(get('byline'),cue);
    }
  }
  function strike(run,result,special,overdrive,rhythm,stageArt,ignition,now,technique) {
    const final=run.end!==null, miss=result==='miss';
    const space=result==='space', streak=run.streak;
    const phase=Math.min(2,Math.floor(3*run.correct/passage.length));
    if (special || stageArt) events.specials++;
    if (ignition) events.overdrives++;
    player.hit(miss,special || stageArt || final,false,rhythm,{space,overdrive,streak,stageArt,technique},now);
    backdrop.hit({now,technique,correct:!miss,streak,phase,space,final,special,overdrive,ignition,rhythm,stageArt});
    const label=final ? 'Finished' : ignition ? 'Overdrive' : special ? player.hero.ability : '';
    if (label) callout(hud.firstElementChild,label,motion);
  }
  function settle(outcome) {
    // In a party the winner may be off camera. Frame them opposite each
    // viewer. The winner faces the runner-up, regardless of spectator picks.
    board=outcome.board;
    const opponent=outcome.won ? board.order[1] : outcome.victor;
    if (opponent && opponent.index!==target) watch(opponent.index);
    reflect(hud.firstElementChild,mine());
    reflect(hud.lastElementChild,remote());
    get('duel-time').hidden=true;
    hud.querySelector('.duel-clock').textContent='VS';
    board.seats.forEach((row,i)=>{
      const track=race.children[i];
      text(track.querySelector('small span'),row.finished ? row.hp+' HP' : row.player.left ? 'Left' : 'DNF');
      const tally=track.querySelector('.round-tally');
      if (tally) tally.outerHTML=crowns(row.player,match.series,icon);
    });
  }
  function pose(right,miss,now) {
    if (right) rival.pose(miss,now);
    else player.hit(miss,!miss,!miss,{energy:1},{defeat:miss},now);
  }
  function describe() {
    const remaining=match.finishBy ? get('duel-time').textContent+'. ' : '';
    const runes=match.clash ? 'You hold '+captured(mine())+' runes. '+remote().player.name+' holds '+captured(remote())+'. ' : '';
    const wins=match.series ? 'Round '+match.series.round+'. You have won '+mine().player.roundWins+
      ' rounds. '+remote().player.name+' has won '+remote().player.roundWins+'. ' : '';
    return remaining+wins+runes+'You have '+mine().hp+' HP. '+remote().player.name+' has '+remote().hp+
      ' HP and '+remote().correct+' keys complete.';
  }
  return { begin, paint, strike, tick, describe, prompt, settle, pose, reset:backdrop.reset, get active(){return !!match;},
    metrics(data,charged,charge,results) {
      if (!match) return data;
      const score={...data,...events,charged,charge};
      if (match.clash) {
        stamps=checkpoints(stamps,results,data.elapsed);
        score.runes=stamps;
      }
      return score;
    } };
}

export function duelResult(players,length,index,icon,clash=false,series=null) {
  const board=standings(players,length,clash,true);
  const {seats,order,winners,uncontested,victor}=board;
  const me=seats[index];
  const tied=winners.length>1;
  const won=me===victor;
  if (series?.champion) {
    const title=won ? 'Series victory' : 'Series defeat';
    return {board,victor,won,me,title,verdict:title,other:''};
  }
  const title=uncontested ? 'Opponent left' : !me.finished ? 'Time’s up' : tied && me.rank===1 ?
    'Draw!' : won ? 'You won!' : tied ? 'Draw for first' : 'Duel complete';
  const lines=order.map(row=>{
    const p=row.player;
    const hero=heroFor(p.hero);
    const unit=row.finished ? row.hp+' HP' : p.left ? 'Left' : 'DNF';
    const breakdown=row.finished ? row.core+' accuracy + '+row.pace+' speed'+(clash ? ' + '+row.runeHP+' rune HP' : '') : row.correct+' / '+length+' keys';
    return '<div class="duel-place'+(row.index===index?' self':'')+'" style="'+palette(hero)+'" data-seat="'+row.index+'">'+
      (row.rank===1 ? icon('crown') : '<span>'+(row.rank||'·')+'</span>')+portrait+
      '<div><b>'+p.name+(row.index===index?' (you)':'')+'</b>'+jewels(row.marks)+'<small>'+breakdown+'</small>'+
      (row.finished ? '<i class="duel-split" style="--core:'+row.core/10+'%;--pace:'+(row.core+row.pace)/10+'%;--total:'+row.hp/10+'%"></i>' : '')+'</div>'+
      '<div><b>'+percent(row)+'% · '+(p.score?.wpm||0)+' WPM</b><small>'+
      (row.finished ? (row.time/1000).toFixed(3)+'s' : 'Incomplete')+'</small></div><strong>'+unit+'</strong></div>';
  }).join('');
  const leader=winners[0];
  const runner=order[1];
  const summary=uncontested ? 'Uncontested · No win recorded' : tied ? 'Equal HP, mistakes and time' :
    leader.player.name+' wins '+(!runner.finished ? 'by completion' : leader.hp>runner.hp ?
      'by '+(leader.hp-runner.hp)+' HP' : leader.errors<runner.errors ? 'on fewer mistakes' : 'on time');
  const tally=seats.map(({player})=>'<span>'+player.name+' <b>'+(series ? player.roundWins : player.wins)+'</b></span>').join('');
  const art=victor ? ' style="'+palette(heroFor(victor.player.hero))+'"' : '';
  const banner=series && tied ? 'Draw · Replay this passage' : summary;
  const caption=series ? 'Best of '+(2*series.target-1)+' · Round '+series.round : 'Room wins';
  const other='<div class="duel-results"><div class="duel-summary"'+art+'>'+banner+'</div>'+
    lines+
    '<div class="duel-series">'+icon('trophy')+caption+' '+tally+'</div></div>';
  return {board,victor,won,title,other,me,verdict:won ? 'Round won' : tied && me.rank===1 ? 'Draw' :
    !me.finished ? 'Time’s up' : uncontested ? 'No contest' : 'Round complete'};
}
