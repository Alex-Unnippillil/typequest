import test from 'node:test';
import assert from 'node:assert/strict';
import { heroes } from '../heroes.js';
import { poses, warmPoses } from '../poses.js';
import { actionCels } from '../flourish.js';
import { mounts } from '../armaments.js';
import { assistPose, drawAssist, drawPreparation } from '../assist-action.js';

const sizes=[[320,220],[568,140],[1366,464],[3840,1030]];
test('each guest weapon meets the projectile at release, independent of aspect ratio',()=>{
  for (const {id} of heroes) for (const [w,h] of sizes) {
    const {x,y,height,frame,cel}=assistPose(id,.4,w,h);
    let tx,ty;
    if (id==='vanguard') {
      const [l,t,,h,pivot,unit]=poses[id][frame];
      const [,,u,v]=mounts[id][frame];
      tx=x+(u-l-pivot)*height/unit;
      ty=y+(v-t-h)*height/unit;
    } else {
      const [,,,b,pivot,u,v]=actionCels[id][cel];
      const s=height/(id==='arcanist' ? 319 : 316);
      tx=x+(u-pivot)*s;
      ty=y+(v-b)*s;
    }
    assert.ok(Math.abs(tx-.415*w)<.001 && Math.abs(ty-.415*h)<.001);
  }
});

test('guest footwork is continuous through every costume cut and stays above the arena fade',()=>{
  for (const {id} of heroes) for (const [w,h] of sizes) {
    const seen=new Set();
    let previous=assistPose(id,0,w,h);
    assert.equal(previous.opacity,0);
    for (let step=1;step<=240;step++) {
      const pose=assistPose(id,step/240,w,h);
      const {x,y,height,opacity,frame,cel}=pose;
      assert.ok(poses[id][frame]);
      if (cel!==null) assert.ok(actionCels[id][cel]);
      seen.add(cel);
      assert.ok(y<.637*h && x>.24*w && x<.415*w);
      assert.ok(opacity>=0 && opacity<=1);
      assert.ok(Math.hypot(x-previous.x,y-previous.y)<.015*height);
      previous=pose;
    }
    assert.equal(previous.opacity,0);
    assert.ok(seen.size>=8);
  }
});

test('one shared plate holds the current cel across all three guest costumes',async t=>{
  let layers=0, depth=0, stamps=0;
  const gradient=()=>({addColorStop(){}});
  const mock=canvas=>new Proxy({canvas,createLinearGradient:gradient,createRadialGradient:gradient,
    save(){depth++;},restore(){assert.ok(--depth>=0);},
    clearRect(){stamps++;},
    drawImage(image,x,y,w,h,...args){
      if (w===undefined) return;
      assert.ok(x+w<=image.width && y+h<=image.height);
      assert.ok(args.every(Number.isFinite));
    },
  },{get:(o,k)=>o[k]??(()=>{})});
  globalThis.Image=class {
    naturalWidth=1536; naturalHeight=1024;
    set src(_) {this.onload();}
  };
  globalThis.document={createElement(){
    layers++;
    const canvas={getContext:()=>mock(canvas)};
    return canvas;
  }};
  t.after(()=>{delete globalThis.document;delete globalThis.Image;});
  for (const hero of heroes) {
    await warmPoses(hero.id);
    await warmPoses(hero.id+'-arts');
  }
  const c=mock(), before=layers;
  for (const [i,ally] of heroes.entries()) {
    const lead=heroes[(i+1)%3];
    for (let n=0;n<=100;n++) {
      drawAssist(c,lead,ally,n/100,1366,464,true);
      const count=stamps;
      drawAssist(c,lead,ally,n/100,390,220,false);
      assert.equal(stamps,count);
      assert.equal(depth,0);
    }
  }
  assert.equal(layers,before+1);
  assert.ok(stamps>24 && stamps<40);
  for (const lead of heroes) for (const ally of heroes) {
    if (lead===ally) continue;
    const count=stamps;
    for (let beat=0;beat<3;beat++) {
      drawPreparation(c,lead,ally,beat,1600,480,true,.18);
      drawPreparation(c,lead,ally,beat,390,220,false,.23);
      assert.equal(depth,0);
    }
    assert.equal(stamps,count+3);
  }
  assert.equal(layers,before+1);
});
