import test from 'node:test';
import assert from 'node:assert/strict';
import { heroes } from '../heroes.js';
import { splinters, wardSpan, wardWave } from '../ward-light.js';

// Record the actual paint commands without a browser or image snapshots.
function canvas() {
  const path=[], ink=new Set();
  let depth=0;
  const ctx=new Proxy({
    save(){depth++;},restore(){assert.ok(--depth>=0);},
    fill(){ink.add(this.fillStyle);},
    stroke(){ink.add(this.strokeStyle);}
  },{
    get(o,name) {
      return o[name] ?? ((...args)=>{
        for(const arg of args) if (typeof arg==='number') assert.ok(Number.isFinite(arg),name);
        path.push([name,...args]);
      });
    }
  });
  return {ctx,path,ink,depth:()=>depth};
}

function projectile(hero, power=2, hand=1) {
  return {hero,power,hand,x:240,y:134,endX:840,endY:168,lift:107,hot:true};
}

test('waves track every remaining engraved ring on wide, short and compact layouts',()=>{
  for(const [w,h] of [[3840,950],[1440,440],[700,225],[390,220],[568,144]]) {
    const compact=w<=700;
    const r=Math.min(h*(compact ? .237 : .286),w*.164);
    for (const hero of heroes) for(const phase of [0,1,2]) {
      const shot=projectile(hero);
      const c=canvas();
      wardWave(c.ctx,shot,.13,w,h,phase,true);
      const arcs=c.path.filter(p=>p[0]==='arc');
      assert.deepEqual(c.path[0],['translate',.8*w,h*(compact ? .488 : .44)]);
      assert.equal(arcs.length,2);
      assert.deepEqual(arcs.map(a=>a[6]),[true,false]);
      for(const arc of arcs) assert.equal(arc[3],r*[1,.945,.86][phase]);
      assert.ok(c.ink.has(hero.deep) && c.ink.has(hero.color));
      assert.equal(c.depth(),0);
    }
  }
});

test('each hero strikes along the incoming tangent and leaves a distinct crest and fan',()=>{
  const fans=new Set(),waves=new Set();
  for (const hero of heroes) {
    const shot=projectile(hero);
    const fan=canvas(),wave=canvas();
    splinters(fan.ctx,shot,.16,36,true);
    assert.deepEqual(fan.path[0],['translate',shot.endX,shot.endY]);
    assert.equal(fan.path[1][1],Math.atan2(shot.endY-shot.y+shot.lift,shot.endX-shot.x));
    wardWave(wave.ctx,shot,.16,1080,400,0,true);
    for(const c of [fan,wave]){
      assert.equal(c.depth(),0);
      assert.ok(c.ink.has(hero.deep) && c.ink.has(hero.color));
    }
    fans.add(JSON.stringify(fan.path));
    waves.add(JSON.stringify(wave.path));
  }
  assert.equal(fans.size,heroes.length);
  assert.equal(waves.size,heroes.length);
});

test('missed paints skip stale impacts and lower detail cuts work while preserving the wave',()=>{
  for (const hero of heroes) for(const power of [0,1,2,3]) {
    const shot=projectile(hero,power,-1);
    const normal=canvas(),lite=canvas();
    for (const age of [-.001,wardSpan(shot),100]) {
      splinters(normal.ctx,shot,age,26,true);
      wardWave(normal.ctx,shot,age,1440,500,1,true);
    }
    assert.deepEqual(normal.path,[]);
    for (const c of [normal,lite]) {
      splinters(c.ctx,shot,.09,26,c===normal);
      wardWave(c.ctx,shot,.09,1440,500,1,c===normal);
      assert.equal(c.depth(),0);
      assert.equal(c.path.filter(p=>p[0]==='arc').length,2);
    }
    assert.ok(lite.path.length<normal.path.length);
  }
  assert.ok(wardSpan(projectile(heroes[0],2))>wardSpan(projectile(heroes[0],0)));
});
