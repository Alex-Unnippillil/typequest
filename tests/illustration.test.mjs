import test from 'node:test';
import assert from 'node:assert/strict';
import { mounts, actionMounts, headwear, fitCostume, costumeSet, litCels } from '../armaments.js';
import { actionCels } from '../flourish.js';
import { poses, warmPoses } from '../poses.js';
import { heroes } from '../heroes.js';
import { lightCostume, panelScale } from '../illustration.js';

test('all weapon attachments belong to their own cel',()=>{
  for(const {id} of heroes) {
    assert.equal(mounts[id].length,poses[id].length);
    mounts[id].forEach((points,i)=>{
      const [x,y,w,h]=poses[id][i];
      assert.equal(points.length,id==='arcanist' ? 2 : 4);
      for (let j=0;j<points.length;j+=2) {
        assert.ok(points[j]>=x && points[j]<x+w);
        assert.ok(points[j+1]>=y && points[j+1]<y+h);
      }
    });
  }
});

test('costume details follow all 72 poses and balance their canvas transforms',()=>{
  let depth=0, drawn=0;
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({
    save(){depth++;},restore(){assert.ok(--depth>=0);},
    createLinearGradient:gradient,createRadialGradient:gradient,
    fill(){drawn++;},
  },{
    get:(o,k)=>o[k]??((...args)=>{
      for(const a of args) if(typeof a==='number') assert.ok(Number.isFinite(a));
    })
  });
  for (const hero of heroes) {
    const id=hero.id;
    assert.equal(headwear[id].length,24);
    assert.equal(actionMounts[id].length,12);
    for (const arts of [false,true]) {
      const cels=arts ? actionCels[id] : poses[id];
      for (const [frame,cel] of cels.entries()) {
        const [x,y,r,b]=cel;
        const inside=(u,v)=>{
          assert.ok(u>=x && u<(arts ? r : x+r));
          assert.ok(v>=y && v<(arts ? b : y+b));
        };
        const pin=headwear[id][frame+(arts ? 12 : 0)];
        if (pin) inside(...pin);
        const points=(arts ? actionMounts : mounts)[id][frame];
        for (let j=0;j<points.length;j+=2) inside(points[j],points[j+1]);
        drawn=0;
        fitCostume(ctx,hero,frame,arts ? cel : null);
        assert.ok(drawn>0);
        assert.equal(depth,0);
      }
    }
  }
});

test('4K stage gets native resolution and high-density buffers respect the area limit',()=>{
  for (const moving of [true,false]) {
    const w=3840*(moving ? .44 : .40);
    assert.equal(panelScale(w,790,1,moving),1);
    assert.equal(panelScale(138,220,3,moving),3);
    const d=panelScale(w,790,3,moving);
    assert.ok(w*790*d*d<=(moving ? 1450000 : 2500000)+1);
  }
});

test('when compositing is unavailable, preserve the original artwork path',()=>{
  assert.equal(lightCostume(110,170,'#ffbe30',1,()=>true),null);
});

test('costume caches reuse a single lit cel through motion and preserve the foot pivot',async t=>{
  let created=0;
  globalThis.Image=class {
    naturalWidth=1536;
    naturalHeight=1024;
    set src(_) { this.onload(); }
  };
  globalThis.document={createElement(){
    created++;
    const canvas={getContext:()=>ctx};
    const gradient=()=>({addColorStop(){}});
    const ctx=new Proxy({canvas,createLinearGradient:gradient,createRadialGradient:gradient},{
      get:(o,k)=>o[k]??((...args)=>{
        for(const a of args) if(typeof a==='number') assert.ok(Number.isFinite(a));
      })
    });
    return canvas;
  }};
  t.after(()=>{delete globalThis.document;delete globalThis.Image;});
  for (const hero of heroes) {
    assert.equal(await warmPoses(hero.id),true);
    const draw=costumeSet(hero), rig={x:240,y:320,height:200};
    const calls=[];
    const c={drawImage(...args){calls.push(args);}};
    for(let frame=0;frame<poses[hero.id].length;frame++) {
      assert.ok(draw(c,rig,{frame,dx:0,lift:0}));
      const allocated=created;
      assert.ok(draw(c,rig,{frame,dx:.125,lift:.075}));
      assert.equal(created,allocated);
      assert.equal(calls.length,2);
      const [[a,x,y],[b,x2,y2]]=calls;
      assert.equal(a,b);
      assert.ok(Math.abs(x2-x-25)<1e-6 && Math.abs(y2-y+15)<1e-6);
      calls.length=0;
    }
  }
});

test('idle lighting prepares one missing cel, shares key-triggered work and respects fallback',()=>{
  const baked=[];
  const lit=litCels(poses.ranger,i=>{
    baked.push(i);
    return i===1 ? null : {frame:i};
  });
  const pose=lit.get(6);
  assert.equal(lit.warm(),true);
  assert.deepEqual(baked,[6,0]);
  assert.equal(lit.get(1),null);
  assert.equal(lit.warm(),true);
  assert.deepEqual(baked,[6,0,1,2]);
  for(let i=4;i<poses.ranger.length;i++) assert.equal(lit.warm(),true);
  assert.equal(lit.warm(),false);
  assert.equal(lit.get(6),pose);
  assert.equal(lit.get(1),null);
  assert.deepEqual(baked.sort((a,b)=>a-b),Object.keys(poses.ranger).map(Number));
});
