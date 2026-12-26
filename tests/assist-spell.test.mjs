import test from 'node:test';
import assert from 'node:assert/strict';
import {heroes} from '../heroes.js';
import {drawAssistSpell} from '../assist-spell.js';

// Sample the renderer directly, including random access to a later beat.
// Preserve the transform stack shared with the other arena layers.
function trace(lead,ally,t,full=true,w=1440,h=490) {
  const paths=[],palette=new Set();
  let depth=0;
  const ctx=new Proxy({
    globalAlpha:0,
    save(){depth++;},
    restore(){assert.ok(--depth>=0);},
    createRadialGradient(...args) {
      assert.ok(args.every(Number.isFinite));
      assert.ok(args.at(-1)>=0);
      return {addColorStop(){}};
    },
    fill(){if (this.globalAlpha>0) palette.add(this.fillStyle);},
    stroke(){palette.add(this.strokeStyle);}
  },{
    get(target,name) {
      return target[name] ?? ((...args)=>{
        assert.ok(args.every(Number.isFinite),name);
        paths.push([name,...args]);
      });
    }
  });
  drawAssistSpell(ctx,lead,ally,t,w,h,full);
  assert.equal(depth,0);
  return {paths,palette};
}

test('all six lead and ally orders have different silhouettes even at reduced detail',()=>{
  const shapes=new Set();
  for(const a of heroes) for(const b of heroes) {
    if(a===b) continue;
    const lite=trace(a,b,.58,false);
    const full=trace(a,b,.58);
    for(const {palette} of [lite,full]) {
      assert.ok(palette.has(a.color) && palette.has(b.color));
    }
    assert.deepEqual(lite.paths,trace(a,b,.58,false).paths);
    assert.ok(lite.paths.length<full.paths.length);
    shapes.add(JSON.stringify(lite.paths));
  }
  assert.equal(shapes.size,6);
});

test('late frames land on the ward at the same beat across sizes, and expired spells leave no drawing',()=>{
  for (const lead of heroes) for (const ally of heroes) {
    if(lead===ally) continue;
    for (const t of [-1,0,.1,1,2]) assert.deepEqual(trace(lead,ally,t).paths,[]);
    for (const [w,h] of [[320,220],[568,140],[3840,1140]]) {
      for(const t of [.24,.4,.41,.72,.84,.999]) {
        const {paths}=trace(lead,ally,t,true,w,h);
        assert.ok(paths.length>0);
        if(t<.72) continue;
        const [,x,y]=paths[0], [,angle]=paths[1], [,r]=paths[2], [,d]=paths[3];
        assert.ok(Math.abs(x+r*d*Math.cos(angle)-w*.80)<.001);
        assert.ok(Math.abs(y+r*d*Math.sin(angle)-h*(w<=700 ? .488 : .44))<.001);
      }
    }
  }
});
