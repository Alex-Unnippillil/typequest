import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { heroes } from '../heroes.js';
import { combatMotion } from '../combat.js';
import { actionCels } from '../flourish.js';
import { signature, weaponEffects } from '../techniques.js';

test('all 36 new cels, foot pivots and tips stay within the transparent action sheets',()=>{
  for(const {id} of heroes){
    const sheet=readFileSync(new URL('../assets/'+id+'-arts.webp',import.meta.url));
    assert.equal(sheet.toString('ascii',8,16),'WEBPVP8X');
    assert.ok(sheet[20]&16);
    assert.equal(sheet.readUIntLE(24,3)+1,1536);
    assert.equal(sheet.readUIntLE(27,3)+1,1024);
    assert.equal(actionCels[id].length,12);
    for(const [i,cell] of actionCels[id].entries()){
      const [l,t,r,b,x,u,v]=cell;
      assert.ok(l>=0 && t>=0 && r<=1536 && b<=1024);
      assert.ok(x>=l && x<r && u>=l && u<r && v>=t && v<b);
      for(const [a,d,e,f] of actionCels[id].slice(0,i)) assert.ok(a>=r||e<=l||d>=b||f<=t);
    }
  }
});

test('each action set reaches all its drawings, lands and can be interrupted without a jump',()=>{
  for (const {id} of heroes) {
    const m=combatMotion(), used=new Set(), moves=new Set();
    const press=(now,miss=false,special=false,event={})=>m.hit(id,now,miss,special,false,{energy:.88},event);
    press(0,false,true);
    press(480,false,true);
    for(let t=480;t<990;t+=4) {
      const {body,cel,action}=m.sample(id,t);
      if(action) {used.add(cel);moves.add(action);}
      assert.ok(body.lift>=0 && body.lift<.2 && Math.abs(body.dx)<.2);
    }
    assert.equal(m.sample(id,995).pose,'idle');
    press(1000,false,true,{stageArt:true});
    assert.equal(m.sample(id,1150).action,'finale');
    const impact=m.sample(id,1200).body;
    press(1200,true);
    const guard=m.sample(id,1200);
    assert.equal(guard.action,'guard');
    assert.equal(impact.lift,guard.body.lift);
    assert.equal(impact.dx,guard.body.dx);
    press(1300);
    assert.equal(m.sample(id,1350).action,'return');
    press(1590,false,false,{space:true});
    assert.equal(m.sample(id,1610).action,'draw');
    m.reset();
    assert.equal(m.sample(id,1610).cel,undefined);
    press(2000,false,true);
    for(let t=2000;t<=2400;t+=5) {
      const {cel,action}=m.sample(id,t);
      used.add(cel); moves.add(action);
    }
    assert.equal(used.size,12);
    assert.deepEqual([...moves],['vault','launch']);
  }
});

test('each three-key chain changes footwork without breaking contact at 115 WPM',()=>{
  const interval=12000/115;
  for (const {id} of heroes) {
    const motion=combatMotion();
    for(let n=0;n<12;n++) {
      const now=n*interval;
      const previous=motion.sample(id,now).body;
      motion.hit(id,now,false,false,false,{interval},{streak:n+1});
      const {body,action}=motion.sample(id,now);
      assert.equal(body.dx,previous.dx);
      assert.equal(body.lift,previous.lift);
      assert.equal(action,[undefined,'rise','drive'][n%3]);
      assert.equal(motion.contacts[n%4].variant,n%3);
      for(let i=0;i<interval;i+=5) {
        const s=motion.sample(id,now+i);
        assert.ok(s.body.lift>=0 && s.body.lift<.2 && Math.abs(s.body.dx)<.2);
        if(s.action) assert.ok(actionCels[id][s.cel]);
      }
    }
    assert.equal(motion.contacts.length,4);
    assert.equal(motion.sample(id,12*interval+300).pose,'idle');
  }
});

test('hero strokes and signature paths vary, use the equipped palette and balance canvas state',()=>{
  let depth=0;
  const path=[];
  const gradient={addColorStop(){}};
  const c=new Proxy({save(){depth++;},restore(){assert.ok(--depth>=0);},createLinearGradient(){return gradient;}},{
    get:(o,key)=>o[key]??((...args)=>{
      if(key==='translate' || key==='lineTo') path.push(...args);
      for (const arg of args) if(typeof arg==='number') assert.ok(Number.isFinite(arg),key);
    })
  });
  for(const hero of heroes) {
    const strokes=new Set(), casts=new Set();
    const motion=combatMotion();
    const magic={draw(ctx,t,blocked,phase,palette){
      assert.equal(palette,hero);
      assert.equal(ctx.strokeStyle,hero.color);
    }};
    for(let variant=0;variant<3;variant++) {
      const start=variant*600;
      motion.hit(hero.id,start,false,false,false,{},{streak:variant+1,overdrive:true});
      path.length=0;
      weaponEffects(c,hero,{x:130,y:270,height:160},motion.sample(hero.id,start+75),motion.contacts,start+75);
      strokes.add(path.join(','));
      path.length=0;
      for(const t of [0,.17,.45,.75,1]) {
        signature(c,{hero,magic,x:147,y:90,endX:640,endY:110,phase:1,variant,overdrive:true},t,840,320);
        assert.equal(depth,0);
      }
      casts.add(path.join(','));
    }
    assert.equal(strokes.size,3);
    assert.equal(casts.size,3);
  }
});

test('casts have separate anticipation, release and landing beats for each hero',()=>{
  for(const [action,duration] of [['launch',457],['vault',504],['finale',566]]) {
    const timelines=new Set();
    for(const {id} of heroes) {
      const m=combatMotion(), sequence=[];
      m.hit(id,0,false,true,action==='finale',{}, {overdrive:action==='vault'});
      let last;
      for(let age=0;age<duration;age++) {
        const {body,cel,action:actual}=m.sample(id,age);
        assert.equal(actual,action);
        assert.ok(actionCels[id][cel]);
        if (last!==cel) sequence.push([age,cel]);
        last=cel;
        assert.ok(Math.abs(body.dx)<.2 && body.lift>=0 && body.lift<.2);
      }
      assert.equal(m.sample(id,duration-1).body.lift,0);
      assert.equal(m.sample(id,duration-1).body.dx,0);
      assert.equal(m.sample(id,duration).pose,action==='finale' ? 'victory' : 'idle');
      timelines.add(JSON.stringify(sequence));
    }
    assert.equal(timelines.size,heroes.length);
  }
});

test('a vault carries momentum through intermediate cels without overshooting the apex',()=>{
  for(const [id,beat,top] of [['vanguard',.22,.16],['arcanist',.19,.18],['ranger',.16,.15]]) {
    const m=combatMotion();
    m.hit(id,0,false,true,false,{}, {overdrive:true});
    const at=t=>m.sample(id,t).body.lift;
    const t=504*beat;
    const arriving=at(t)-at(t-.01), leaving=at(t+.01)-at(t);
    assert.ok(arriving>1e-6 && Math.abs(arriving-leaving)<1e-7);
    assert.ok(Math.abs(Math.max(...Array.from({length:505},(_,i)=>at(i)))-top)<.0001);
  }
});

test('the crosscut trails bend with the blade and narrow to a single point',()=>{
  const hero=heroes.find(h=>h.id==='vanguard');
  let path=[], first;
  const c=new Proxy({
    beginPath(){path=[];}, moveTo(x,y){path.push([x,y]);}, lineTo(x,y){path.push([x,y]);},
    fill(){first??=path;}
  },{get:(o,k)=>o[k]??(()=>{})});
  signature(c,{hero,x:0,y:100,endX:600,endY:100,phase:0,variant:1},.4,840,320);
  const n=(first.length-1)/2;
  assert.ok(n>4);
  // The center of each pair of edges follows the sine wave rather
  // than cutting across its chord at the reversal.
  for(let i=1;i<=n;i++) {
    const [ax,ay]=first[i], [bx,by]=first[first.length-i];
    const progress=(ax+bx)/1200;
    assert.ok(Math.abs((ay+by)/2-(100+.51*840*.113*Math.sin(progress*2*Math.PI)))<.001);
  }
  const span=i=>Math.hypot(...first[i].map((v,j)=>v-first[first.length-i][j]));
  assert.ok(span(1)<span(n/2) && span(n/2)<span(n));
});
