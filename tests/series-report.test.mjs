import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeSeries, seriesReport } from '../series-report.js';
import { quotes } from '../quotes.js';
import { standings } from '../versus.js';

function seat(id,name,hero,roundWins=0) {
  return {id,name,hero,roundWins,left:false};
}

function game(clash=false) {
  const players=[seat('host','Jade','ranger'),seat('guest','Lyra','arcanist')];
  const series={history:[],round:0,champion:null};
  const award=[];
  function add(level,...scores) {
    const length=quotes[level].text.length;
    players.forEach((player,i)=>{
      const data=scores[i];
      const correct=data?.correct ?? length, errors=data?.errors ?? 0;
      player.score=data && {correct,errors,accuracy:Math.floor(100*correct/(correct+errors)),
        longest:correct-errors,wpm:Math.round(12000*correct/data.elapsed),...data};
    });
    const {victor}=standings(players,length,clash,true);
    if (victor && ++victor.player.roundWins===2) series.champion=victor.player.id;
    series.history.push({round:++series.round,level,players:structuredClone(players)});
    award.push({xp:12,rating:2,saved:true});
  }
  const recap=(index=0)=>seriesReport({index,players,series,clash},award,name=>'<i>'+name+'</i>');
  return {players,series,add,recap,summary:()=>summarizeSeries(series,players,clash)};
}

test('series uses the full key count and exact times, with one comparison for each played map',()=>{
  const {add,summary,recap}=game();
  add(0,{elapsed:9000,points:7000},{elapsed:13000});
  add(1,{elapsed:23600,errors:4,points:2000},{elapsed:10000});
  add(2,{elapsed:6200,errors:1,points:3000},{elapsed:17300});
  const {champion,rounds,totals}=summary();
  const keys=quotes.slice(0,3).reduce((sum,q)=>sum+q.text.length,0);
  assert.equal(champion.index,0);
  assert.equal(totals[0].wpm,Math.round(keys*12000/38800));
  assert.equal(totals[0].accuracy,Math.floor(100*keys/(keys+5)));
  assert.equal(totals[0].points,12000);
  assert.equal(totals[0].longest,quotes[0].text.length);
  assert.deepEqual(rounds.map(m=>m.victor.index),[0,1,0]);
  for (const i of [0,1]) {
    const html=recap(i);
    assert.match(html,/data-champion="0"/);
    assert.match(html,/\+36 XP/);
    assert.equal(html.match(/class="map-round"/g).length,3);
    assert.equal(html.match(/class="map-player"/g).length,6);
    assert.equal(html.match(/class="map-preview map-victor"/g).length,3);
  }
});

test('draws and replayed levels have separate results, incomplete rounds do not inflate pace',()=>{
  const {add,summary,recap}=game();
  add(63,{elapsed:11000},{elapsed:11000});
  add(63,null,{elapsed:12000});
  add(0,{correct:10,elapsed:5400,errors:2},{elapsed:9800});
  const {rounds,totals,champion}=summary();
  assert.equal(champion.index,1);
  assert.equal(rounds[0].victor,null);
  assert.equal(totals[0].correct,quotes[63].text.length);
  assert.equal(totals[0].finished,1);
  assert.equal(totals[0].elapsed,11000);
  const html=recap();
  assert.equal(html.match(/data-level="63"/g).length,2);
  assert.match(html,/data-winner="draw"/);
  assert.doesNotMatch(html.split('<details')[1].split('</details>')[0],/<i>crown<\/i>/);
  assert.match(html,/Time limit reached/);
  assert.match(html,/won by completion/);
  assert.match(html,/data-stat="keys">10\/69/);
});

test('a Rune Clash sweep credits shared claims, timeouts forfeit claims and unused maps never appear',()=>{
  const {add,summary,recap}=game(true);
  add(0,{elapsed:8500,runes:[340,1400,3600]},{elapsed:13300,runes:[340,1600,5200]});
  add(1,{elapsed:9800,runes:[700,790,3500]},{correct:32,elapsed:1220,runes:[230,600]});
  const {rounds,totals}=summary();
  assert.deepEqual(rounds[0].owners,[[0,1],[0],[0]]);
  assert.deepEqual(totals.map(t=>t.runes),[6,1]);
  const html=recap();
  assert.equal(html.match(/class="map-round"/g).length,2);
  assert.match(html,/0.340s · Shared/);
  assert.match(html,/60 rune HP/);
  assert.match(html,/happiness/);
  assert.doesNotMatch(html,/Mahatma Gandhi/);
});
