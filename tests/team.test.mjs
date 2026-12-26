import {test} from 'node:test';
import assert from 'node:assert/strict';
import { Run } from '../engine.js';
import { BattleScore } from '../score.js';
import { heroes } from '../heroes.js';
import { quotes } from '../quotes.js';
import { partners, callPartner, charged, teamBonus } from '../team.js';
import { assistStage } from '../assist-stage.js';
import { combatMotion } from '../combat.js';
import { loadProfile, record } from '../profile.js';

function session(text='a'.repeat(48)) {
  const score=new BattleScore(), run=new Run(text);
  const key=(ch=text[run.correct],mods={})=>score.apply(run,{result:run.press(ch,run.correct*112),...mods});
  function type(n) {while(n--) key();}
  const call=choice=>callPartner(run,score,choice);
  return {run,score,key,type,call};
}

test('both partners can be called in either order on every passage without changing typing metrics',()=>{
  for (const {text} of quotes) for (const lead of heroes) for (const reverse of [false,true]) {
    const pair=partners(lead);
    const [a,b]=reverse ? pair.reverse() : pair;
    const {run,score,call,type}=session(text);
    const control=session(text);
    type(4);
    assert.equal(call(a),false);
    type(1);
    assert.ok(call(a));
    assert.equal(call(b),false);
    type(3);
    assert.equal(score.links[0].attack,a.attack);
    type(4);
    assert.equal(call(b),false);
    type(1);
    assert.equal(call(a),false);
    assert.equal(call(partners(a.ally).find(p=>p.ally===lead)),false);
    assert.ok(call(b));
    type(8);
    assert.equal(score.links[1].attack,b.attack);
    assert.equal(charged(run,score),false);
    type(text.length-run.correct);
    control.type(text.length);
    assert.deepEqual(run.metrics(),control.run.metrics());
    assert.equal(score.total-control.score.total,teamBonus*2);
  }
});

test('one miss cancels a call, a correction cannot count as clean, and charging can start again',()=>{
  const {run,score,key,type,call}=session();
  const [a]=partners(heroes[0]);
  type(5);
  call(a);type(2);key('#');
  assert.equal(score.partner,null);
  assert.equal(run.backspace(),'clear');
  type(5);
  assert.equal(call(a),false);
  key();
  assert.ok(call(a));
  type(3);
  assert.equal(score.links.length,1);
  assert.equal(run.errors,1);
  const short=session('abcdefg');
  short.type(5);
  assert.equal(short.call(a),false);
});

test('simultaneous awards survive undo and replay exactly once, and only completed runs reach Stats',()=>{
  const {run,score,key,type,call}=session();
  const [a]=partners(heroes[0]);
  type(7);
  call(a);type(2);
  const before={...score};
  const rewards={special:true,overdrive:true,stageArt:true};
  const hit=key('a',rewards);
  assert.equal(hit.gain,20+200+1000+500+teamBonus);
  assert.equal(hit.link.attack,a.attack);
  assert.equal(before.links.length,0);
  assert.equal(run.backspace(),'undo');
  score.rewind(before,run,a.lead);
  assert.equal(score.partner.start,7);
  assert.equal(key('a',rewards).gain,hit.gain);
  assert.equal(score.total,before.total+hit.gain);
  assert.equal(score.links.length,1);
  type(run.text.length-run.correct);
  const profile=loadProfile();
  record(profile,run.metrics(),0,64,'solo',false,null,0,score);
  record(profile,run.metrics(),0,64,'versus',false,null,0,score);
  record(profile,run.metrics(),0,64,'coop',false,null,0,score);
  assert.deepEqual(profile.teams,{eclipse:1});
});

test('undo restores only a still-valid call and cannot revive one cancelled by switching away and back',()=>{
  for (const lead of heroes) for (const choice of partners(lead)) {
    const {run,score,type,call,key}=session();
    const history=[];
    const advance=()=>{history.push({...score});key();};
    const undo=()=>{
      assert.equal(run.backspace(),'undo');
      score.rewind(history.pop(),run,lead);
    };
    type(5);
    assert.ok(call(choice));
    advance();
    advance();
    undo();
    assert.equal(run.correct-score.partner.start,1);
    score.equip(lead);
    assert.ok(score.partner);
    score.equip(choice.ally);
    score.equip(lead);
    undo();
    assert.equal(score.partner,null);
    assert.ok(call(choice));
    advance();
    advance();
    key('#');
    assert.equal(run.backspace(),'clear');
    undo();
    assert.equal(score.partner,null);
    assert.equal(score.multiplier,1);
    assert.equal(run.errors,1);
    assert.equal(score.links.length,0);
  }
});

test('both queued casts keep their contact beats around cut-ins, skips and resets',()=>{
  const container={dataset:{},style:{setProperty(){}}};
  const stage=assistStage(container);
  const [a,b]=partners(heroes[0]);
  stage.start(a,2);
  stage.advance(2.25);
  assert.equal(container.dataset.team,'Eclipse Blade');
  stage.start(b,2.9);
  stage.advance(3,true);
  assert.equal(container.dataset.team,undefined);
  assert.equal(stage.advance(3.56),a);
  assert.equal(stage.advance(3.6),undefined);
  stage.advance(4);
  stage.advance(4.2);
  assert.equal(container.dataset.team,'Ember Volley');
  assert.equal(stage.advance(4.84),b);
  stage.reset();
  assert.equal(stage.active,false);
  assert.equal(container.dataset.team,undefined);
  stage.start(a,8);
  assert.equal(stage.advance(14),undefined);
  assert.equal(stage.active,false);
});

test('each lead keeps a distinct link pose through quick typing and reacts to a miss',()=>{
  const paths=new Set();
  for (const {id} of heroes) {
    const m=combatMotion();
    m.hit(id,1000,false,true,false,{}, {link:true});
    m.hit(id,1080,false,false,false,{}, {});
    const parts=Array.from({length:12},(_,i)=>m.sample(id,1000+i*65));
    assert.ok(parts.every(s=>s.action==='link' && s.cel>=0 && s.cel<=11));
    paths.add(parts.map(s=>s.cel).join(','));
    m.hit(id,1210,true,false,false,{}, {missChain:1});
    assert.equal(m.sample(id,1211).action,'guard');
  }
  assert.equal(paths.size,3);
});
