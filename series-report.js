// Build the postgame from the same settled seats that decided each round.
// A replay of a drawn passage is a separate round, even at the same level.
import { standings, runeValue } from './versus.js';
import { quotes } from './quotes.js';
import { runeTargets } from './runes.js';
import { heroFor, heroes } from './heroes.js';
import { worldName } from './scenery.js';
import { sceneKey } from './preload.js';
import { number } from './score-view.js';

const two = n => String(n).padStart(2,'0');
const seconds = ms => (ms/1000).toFixed(3)+'s';
const clock = ms => {
  const tenths=Math.round(ms/100);
  return Math.floor(tenths/600)+':'+two(Math.floor(tenths/10)%60)+'.'+tenths%10;
};
const palette = hero => '--tone:'+hero.color+';--shade:'+hero.deep+';--portrait:'+heroes.indexOf(hero)*50+'%';
const nameOf = player => '<bdi>'+player.name+'</bdi>';

export function summarizeSeries(series, players, clash) {
  const rounds=series.history.map(({round,level,players:seats})=>{
    const quote=quotes[level];
    return {round,level,quote,...standings(seats,quote.text.length,clash,true)};
  });
  const totals=players.map((player,index)=>{
    const t={index,player,finished:0,correct:0,elapsed:0,errors:0,longest:0,runes:0,points:0};
    for (const map of rounds) {
      const row=map.seats[index];
      const score=row.player.score;
      // Keep unfinished attempts in their map breakdown. Mixing partial
      // keystrokes with finish times would inflate series pace.
      if (!row.finished) continue;
      t.finished++;
      t.correct+=row.correct;
      t.elapsed+=score.elapsed;
      t.errors+=row.errors;
      t.longest=Math.max(t.longest,score.longest);
      t.runes+=row.runeHP/runeValue;
      t.points+=score.points ?? 0;
    }
    t.accuracy=t.finished ? Math.floor(100*t.correct/(t.correct+t.errors)) : null;
    t.wpm=t.elapsed>=500 ? Math.round(12000*t.correct/t.elapsed) : 0;
    return t;
  });
  // Wins alone decide this table. Equal win counts retain their shared place.
  const order=totals.slice().sort((a,b)=>b.player.roundWins-a.player.roundWins);
  return {rounds,totals,order,champion:totals.find(t=>t.player.id===series.champion)};
}

function banner({champion,order},index,icon) {
  const {player}=champion;
  const hero=heroFor(player.hero);
  const margin=order.length===2 ? player.roundWins+'<i>–</i>'+order[1].player.roundWins :
    player.roundWins+'<small>wins</small>';
  return '<div class="champion-strip" style="'+palette(hero)+'">'+
    '<div><span>'+icon('crown-duotone')+'Series champion</span>'+
    '<strong class="champion-name">'+nameOf(player)+'</strong>'+
    '<span class="champion-hero">'+hero.name+(champion.index===index?' · You':'')+'</span></div>'+
    '<div class="champion-score">'+margin+'</div></div>';
}

function standingsTable({order,rounds},index,clash,icon) {
  const fields=[['Wins',t=>t.player.roundWins],['Accuracy',t=>t.accuracy+'%'],['WPM',t=>t.wpm],
    ['Best streak',t=>t.longest],['Errors',t=>t.errors],...(clash?[['Runes',t=>t.runes]]:[]),['Time',t=>clock(t.elapsed)]];
  const allFinished=order.every(t=>t.finished===rounds.length);
  return '<table class="series-table"><caption class="sr">Series standings by wins. Typing statistics cover completed maps.</caption>'+
    '<thead><tr><th scope="col">Player</th>'+fields.map(([label])=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+
    order.map((t,i)=>{
      const hero=heroFor(t.player.hero);
      return '<tr class="series-player" data-seat="'+t.index+'" style="'+palette(hero)+'"><th scope="row">'+
        '<div><i class="portrait" aria-hidden="true"></i><span>'+nameOf(t.player)+(t.index===index?' <em>You</em>':'')+
        (!allFinished?'<small>'+t.finished+' / '+rounds.length+' finished</small>':'')+'</span></div></th>'+
        fields.map(([label,value],j)=>'<td data-label="'+label+'"'+(!j && t.player.roundWins===1?' class="one-win"':'')+'>'+(!j && !i?icon('crown'):'')+
          (!j || t.finished ? value(t) : '–')+'</td>').join('')+'</tr>';
    }).join('')+'</tbody></table>'+
    (allFinished?'':'<small class="report-note">Series stats count completed maps. Unfinished attempts are shown below.</small>');
}

function roundReason({victor,order},totals) {
  if (!victor) return 'Draw · No win awarded';
  const second=order[1];
  const margin=victor.hp-second.hp;
  const how=!second.finished ? 'by completion' : margin ? 'by '+margin+' HP' :
    victor.errors<second.errors ? 'on fewer mistakes' : 'by '+(second.time-victor.time)+' ms';
  return nameOf(totals[victor.index].player)+' won '+how;
}

function compactRow(row,t,won,icon) {
  const {player}=t;
  const stats=row.finished ? row.player.score.accuracy+'% · '+row.player.score.wpm+' WPM' :
    row.correct+' keys · Incomplete';
  return '<span class="map-preview'+(won?' map-victor':'')+'"><span>'+
    (won?icon('crown')+'<span class="sr">Winner </span>':'')+nameOf(player)+'</span>'+
    '<b>'+(row.finished?row.hp+' HP':'DNF')+'</b><small>'+stats+'</small></span>';
}

function mapPlayer(map,t,index,icon) {
  const row=map.seats[t.index];
  const {player}=t;
  const score=row.player.score;
  const hero=heroFor(player.hero);
  const stats=[
    ['accuracy','Accuracy',score && (score.correct||score.errors)?score.accuracy+'%':'–'],
    ['wpm','WPM',score?.wpm ?? '–'],['time','Time',row.finished?seconds(row.time):'DNF'],
    ['errors','Errors',row.errors],['streak','Best streak',score?.longest ?? 0],
    ['keys','Keys',row.correct+'/'+map.quote.text.length],['erased','Undone',score?.erased ?? 0],
    ['specials','Specials',score?.specials ?? 0],['overdrives','Overdrives',score?.overdrives ?? 0],
    ['points','Style pts',score?.points!=null?number(score.points):'–']
  ];
  return '<div class="map-player" data-seat="'+t.index+'" style="'+palette(hero)+'">'+
    '<div class="map-identity">'+(row===map.victor?icon('crown'):'')+'<span>'+nameOf(player)+
    (t.index===index?' <em>You</em>':'')+'</span><strong data-stat="hp">'+(row.finished?row.hp+' HP':'DNF')+'</strong></div>'+
    (row.finished ? '<i class="duel-split" style="--core:'+row.core/10+'%;--pace:'+(row.core+row.pace)/10+'%;--total:'+row.hp/10+'%"></i>'+
    '<div class="hp-math">'+row.core+' accuracy + '+row.pace+' speed'+
    (row.marks.length?' + '+row.runeHP+' rune HP':'')+'</div>' : '<div class="hp-math">Time limit reached · No finish</div>')+
    '<dl>'+stats.map(([key,label,value])=>'<div><dt>'+label+'</dt><dd data-stat="'+key+'">'+value+'</dd></div>').join('')+'</dl></div>';
}

function runeRecap(map,totals,icon) {
  return '<div class="map-runes">'+runeTargets(map.level,map.quote.text).map(({word},slot)=>{
    const owners=map.owners[slot];
    const time=owners.length?map.seats[owners[0]].player.score.runes[slot]:0;
    return '<div><strong>'+icon('diamond-fill')+word+'</strong><span>'+
      (owners.length ? owners.map(i=>nameOf(totals[i].player)).join(' + ') : 'Unclaimed')+
      '</span>'+(time?'<small>'+seconds(time)+(owners.length>1?' · Shared':'')+'</small>':'')+'</div>';
  }).join('')+'</div>';
}

function mapDetails(map,{order,totals},index,icon,award) {
  const {round,level,quote,victor}=map;
  const reason=roundReason(map,totals);
  const shot='background-image:url(./assets/'+sceneKey(level)+'.webp);background-size:auto '+(level<2?'110%':'206%')+
    ';background-position:center '+(level<2?'center':level%2?'bottom':'top');
  const summary=order.length===2 ? order.map(t=>compactRow(map.seats[t.index],t,victor?.index===t.index,icon)).join('') :
    '<span class="map-group-result">'+(victor?icon('crown'):'')+reason+'</span>';
  return '<details class="map-round" data-winner="'+(victor?.index ?? 'draw')+'" data-level="'+level+'">'+
    '<summary><span class="map-art" style="'+shot+'"><span><span class="sr">Round </span>'+two(round)+'</span></span>'+
    '<span class="map-name"><b>'+quote.author+'</b><small>'+(!victor?'Draw · ':'')+worldName(level)+'</small></span>'+
    '<span class="map-versus">'+summary+'</span>'+icon('caret-down')+'</summary>'+
    '<div class="map-body"><div class="map-decision"><span>'+reason+'</span><span>Level '+two(level+1)+' · '+quote.text.length+' keys'+(award?.xp?' · +'+award.xp+' XP':'')+'</span></div>'+
    '<div class="map-comparison">'+order.map(t=>mapPlayer(map,t,index,icon)).join('')+'</div>'+
    (map.owners.length?runeRecap(map,totals,icon):'')+
    '<p class="map-quote">“'+quote.text+'”</p></div></details>';
}

export function seriesReport(match,awards,icon) {
  const {series,index,players,clash}=match;
  const stats=summarizeSeries(series,players,clash);
  const {rounds,champion,totals}=stats;
  const sum=key=>awards.reduce((n,a)=>n+a[key],0);
  const missing=rounds.length!==series.round;
  const prizes='<div class="series-loot"><span>Your rewards</span><b>'+icon('star-fill')+sum('rating')+' / '+series.round*3+'</b>'+
    '<b>+'+number(sum('xp'))+' XP</b><span>'+number(totals[index].points)+' style pts</span></div>';
  return '<div class="series-report" data-champion="'+champion.index+'">'+banner(stats,index,icon)+
    (missing?'<small class="report-note">Some round details could not be recovered. The win count is final.</small>':'')+
    standingsTable(stats,index,clash,icon)+
    '<div class="map-heading"><h3>'+icon('map-trifold-duotone')+'Map results</h3>'+
    '<button type="button" class="map-toggle">Expand all</button></div>'+
    rounds.map(map=>mapDetails(map,stats,index,icon,awards[map.round-1])).join('')+prizes+
    (awards.some(a=>!a.saved)?'<p>Storage is unavailable. Progress lasts until you reload.</p>':'')+'</div>';
}

export function wireReport(report) {
  const button=report.querySelector('.map-toggle');
  const maps=Array.from(report.querySelectorAll('.map-round'));
  const allOpen=()=>maps.every(map=>map.open);
  const label=()=>{button.textContent=allOpen()?'Collapse all':'Expand all';};
  report.addEventListener('toggle',label,true);
  button.addEventListener('click',()=>{
    const expand=!allOpen();
    for (const map of maps) map.open=expand;
    label();
  });
}
