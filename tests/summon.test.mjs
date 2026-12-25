import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {heroes} from '../heroes.js';
import {drawSummon,flight,spiritCel,summonTrack} from '../summon.js';
import {spellTrails} from '../spell-trails.js';
import {echoArc} from '../backdrop.js';
import {encounters} from '../encounters.js';

test('hero glyphs change inks on all stages without recoloring counters',t=>{
  globalThis.Path2D=class {};
  t.after(()=>{delete globalThis.Path2D;});
  const paint=(spell,blocked,hero)=>{
    const colors=[];
    const c=new Proxy({},{
      get:()=>()=>{},
      set(_,key,value){
        if(key==='strokeStyle'||key==='fillStyle') colors.push(value);
        return true;
      },
    });
    spell.draw(c,.5,blocked,0,hero);
    return colors;
  };
  for(const spell of encounters) {
    const original=paint(spell,true);
    for(const hero of heroes) {
      const colors=paint(spell,false,hero);
      assert.ok(colors.includes(hero.deep)||colors.includes(hero.color),spell.title+' · '+hero.id);
      assert.deepEqual(paint(spell,true,hero),original);
    }
  }
});

test('Overdrive twins use different paths with room for the HUD and title',()=>{
  const arcs = new Set();
  for (const hero of heroes) for(const hand of [-1,1]) {
    for(const h of [184,480,990]) {
      const y=.42*h, end=.446*h;
      const lift=echoArc(hero.id,hand,y,end,h);
      if(h===480) arcs.add(lift);
      for(let i=0;i<=60;i++) {
        const t=i/60, py=y+(end-y)*t-lift*t*(1-t);
        assert.ok(py>=.18*h && py<=.594*h);
      }
    }
  }
  assert.equal(arcs.size,4);
});

test('three spirit cycles use all 24 alpha drawings without crossing sheet bounds',()=>{
  for(const hero of heroes){
    const atlas=readFileSync(new URL('../assets/'+hero.id+'-spirit.webp',import.meta.url));
    assert.equal(atlas.toString('ascii',8,16),'WEBPVP8X');
    assert.ok(atlas[20]&16);
    const width=atlas.readUIntLE(24,3)+1,height=atlas.readUIntLE(27,3)+1;
    const seen=new Set();
    for(let i=0;i<100;i++){
      const frame=spiritCel(hero.id,i/100);
      assert.ok(frame.x>=0 && frame.x+frame.w<=width);
      assert.ok(frame.y>=0 && frame.y+frame.h<=height);
      seen.add(frame.i);
    }
    assert.equal(seen.size,8);
  }
});

test('five clean keys call one ally, rune close-ups pause its clock, a break cancels it',()=>{
  const s=summonTrack(), h=heroes[0];
  const hit=(n,ignition=false)=>s.hit(h,{},n,ignition,false,ignition,false);
  for(let n=1;n<5;n++)hit(n);
  assert.equal(s.active,false);
  hit(5);
  const first=s.advance(.123,false);
  assert.equal(s.advance(.9,true),null);
  assert.equal(s.advance(.01,false).elapsed,.133);
  hit(25);
  assert.equal(s.advance(.1,false),first);
  hit(27,true);
  const drive=s.advance(.05,false);
  assert.ok(drive.overdrive && first!==drive);
  s.hit(h,{},0,false,false,false,true);
  assert.equal(s.active,false);
  hit(45);assert.ok(s.active);
  s.advance(1.5,false);assert.ok(!s.active);
  s.hit(h,{},1,false,true,false,false);
  assert.ok(s.active);
  s.reset();assert.equal(s.advance(0,false),null);
});

test('flight, glows and braided spells stay finite, balanced and inside the arena',()=>{
  let depth=0;
  const ctx=new Proxy({save(){depth++;},restore(){depth--;assert.ok(depth>=0);}},{
    get:(o,k)=>o[k]??((...args)=>{
      for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),k);
    }),
  });
  for(const hero of heroes){
    for(const [w,h] of [[320,194],[1440,480],[3840,960]]) {
      let x=0;
      for(let n=0;n<=40;n++){
        const t=n/40;
        const p=flight(hero.id,t,w,h,true);
        assert.ok(p.x>=x && p.x<w*.8 && p.y>h*.14 && p.y<h*.63);
        x=p.x;
        drawSummon(ctx,{hero,magic:{color:'#aaa',accent:'#fff'},elapsed:t,overdrive:true,duration:1},w,h,{});
        spellTrails(ctx,{hero,x:w*.27,y:h*.4,endX:w*.73,endY:h*.46,lift:h*.22,
          power:n%4,hot:true,turn:n,hand:n%2?1:-1},t,1);
        assert.equal(depth,0);
      }
    }
  }
});

test('a summon starts on the key, pauses behind cut-ins and expires after a long frame',()=>{
  const s=summonTrack();
  s.hit(heroes[0],{},5,false,false,false,false,2.625);
  assert.equal(s.advance(.07,false,2.75).elapsed,.125);
  assert.equal(s.advance(.07,true,3.5),null);
  assert.equal(s.advance(.07,false,3.625).elapsed,.25);
  assert.equal(s.advance(.07,false,7),null);
  assert.equal(s.active,false);
});
