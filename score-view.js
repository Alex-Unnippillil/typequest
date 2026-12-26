import { points, tiers } from './score.js';
import { teamBonus } from './team.js';
import { storyAt } from './chronicle.js';
import { sprites } from './frames.js';

const format = new Intl.NumberFormat('en-US');
export const number = n => format.format(n);
const book = chapter => 'background-position:'+(chapter%4)*100/3+'% '+(chapter>>2)*100+'%';
export const chapterBook = chapter => '<i class="volume-art" aria-hidden="true" style="'+book(chapter)+'"></i>';

export function createScoreView(motion) {
  const id = key => document.getElementById(key);
  const total=id('points'), rate=id('rate'), plate=id('stage-art');
  const flash=id('score-flash'), stat=id('battle-score');
  let bounce, fade;
  function reset() {
    bounce?.cancel();
    fade?.cancel();
    flash.hidden=true;
  }
  function start(index,art,match) {
    reset();
    total.textContent='0';
    rate.textContent='1×';
    plate.disabled=!!match;
    plate.classList.remove('claimed');
    plate.firstElementChild.style.cssText=book(Math.floor(index/8));
    id('art-name').textContent=art.name;
    id('art-goal').textContent=art.goal+' to earn '+points.art+' points.';
    id('art-reward').textContent='+'+points.art+' pts';
    plate.title=art.name+' · '+art.goal+' · +'+points.art+' pts';
    stat.title='10 per key · '+tiers.slice(1).map(([n,m])=>m+'× at '+n).join(' · ');
  }
  function reflect(score,hit,now) {
    total.textContent=number(score.total);
    const next=score.multiplier+'×';
    if (rate.textContent!==next) rate.textContent=next;
    if (hit?.art || !hit) {
      plate.classList.toggle('claimed',!!score.art);
      id('art-reward').textContent=(score.art ? '✓ +' : '+')+points.art;
    }
    if (!hit || !motion()) return reset();
    if (!hit.ignition && !hit.cast && !hit.art && !hit.promoted && !hit.link) return;
    bounce?.cancel();
    bounce=rate.animate([{transform:'scale(.85)'},{transform:'scale(1.25)',offset:.32},{transform:'none'}],
      {duration:270,easing:'ease-out'});
    fade?.cancel();
    flash.hidden=false;
    const label=hit.link?'Team':hit.ignition?'Overdrive':hit.art?'Stage art':hit.cast?'Special':'Streak';
    flash.textContent=hit.link ? 'Team +'+teamBonus : label+' +'+number(hit.gain);
    fade=flash.animate([
      {transform:'translateY(6px)',opacity:0},
      {transform:'translateY(0)',opacity:1,offset:.12},
      {transform:'translateY(-3px)',opacity:1,offset:.74},
      {transform:'translateY(-8px)',opacity:0},
    ],{duration:890,easing:'ease-out'});
    bounce.startTime=fade.startTime=now;
    fade.onfinish=event=>{if (event.target===fade) flash.hidden=true;};
  }
  return {start,reflect,reset};
}

export function battleReport(score,art,record,index) {
  const line=(text,value)=>'<div><span>'+text+'</span><b>'+number(value)+'</b></div>';
  return '<details class="battle-report"><summary>'+chapterBook(index>>3)+
    '<span><strong>'+number(score.total)+' <small>pts</small></strong>'+
    '<small>'+(record.improved?'Best score · ':'')+score.peak+'× peak · '+score.casts+' special'+(score.casts===1?'':'s')+'</small></span>'+
    '<span class="report-toggle">Breakdown</span></summary>'+
    '<div class="tally">'+line('Keys with streak bonus',score.typing)+line('Special attacks',score.specials)+
    line('Overdrive activation',score.ignition)+line('Twin strikes',score.twin)+line(art.name,score.art)+
    score.links.map(link=>line(link.attack.name,teamBonus)).join('')+
    '<p>'+(score.art ? '✓ '+art.name+(record.collected?' added to the Chronicle.':' activated.') : art.goal+' for +'+points.art+' pts.')+'</p></div></details>';
}

// The codex uses the same still illustration as the fight, with a closer
// crop for the costume detail. Its text belongs to the traveller's story.
export function stageCard(index,art,magic,chapter,best) {
  const [x,y,w,h]=sprites[index];
  const crop='width:'+153600/w+'%;left:'+(-100*x/w)+'%;top:'+(-100*y/h)+'%';
  return '<section class="art-card" style="--seal:'+magic.color+'">'+
    '<div class="guide-portrait" aria-hidden="true"><div style="--ratio:'+w/h+'">'+
    '<img src="./assets/boss-'+(index>>3)+'.webp" alt="" style="'+crop+'"></div></div>'+
    '<small>'+chapter+' · '+(index%8+1)+'/8</small><p>'+storyAt(index)+'</p>'+
    '<b>'+art.name+'</b><div>'+art.goal+' · +'+points.art+' pts</div>'+
    (best ? '<small>'+number(best.points)+' pts best'+(best.art?' · Art collected':'')+'</small>':'')+'</section>';
}
