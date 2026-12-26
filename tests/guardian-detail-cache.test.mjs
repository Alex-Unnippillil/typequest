import test from 'node:test';
import assert from 'node:assert/strict';
import {createGuardianAtlas,drawGuardianState} from '../boss-guardians.js';
import {encounters} from '../encounters.js';

test('all guardian detail switches reuse one bounded sheet and the correct engraving',t=>{
  let writes=0,restored;
  const context=extra=>new Proxy({
    globalAlpha:1,createLinearGradient:()=>({addColorStop(){}}),...extra,
  },{get:(obj,key)=>obj[key] ?? (()=>{})});
  const ink=context({setTransform(){writes++;}});
  globalThis.document={createElement:()=>({
    getContext:()=>ink,
    addEventListener(name,fn){if(name==='contextrestored') restored=fn;},
  })};
  globalThis.Path2D=class {};
  t.after(()=>{delete globalThis.document;delete globalThis.Path2D;});
  const atlas=createGuardianAtlas();
  const stamps=[];
  const target=context({drawImage(sheet,x,y,w,h){
    assert.equal(sheet,atlas.sheet);
    stamps.push([x,y,w,h].join(','));
  }});
  for(const magic of encounters) for(const size of [1,2,3]) {
    atlas.prepare(magic,true,size);
    const before=writes, {sheet,scale,slots}=atlas;
    assert.equal(scale,Math.min(4,Math.ceil(size*1.5)));
    assert.equal(sheet.width,256*scale);
    assert.equal(sheet.height,192*scale);
    const names=new Map();
    for(const [key,slot] of slots) {
      const {x,y,w,h}=slot;
      assert.ok(x>=0 && y>=0 && x+w<=sheet.width && y+h<=sheet.height);
      for(const other of slots.values()) if(slot!==other) {
        assert.ok(x+w<=other.x || y+h<=other.y || x>=other.x+other.w || y>=other.y+other.h);
      }
      names.set([x,y,w,h].join(','),key);
    }
    for(const full of [true,false,true,false]) {
      atlas.prepare(magic,full,size);
      stamps.length=0;
      drawGuardianState(target,magic.index,magic,'fury',.62,full,atlas);
      const used=new Set(stamps.map(stamp=>names.get(stamp)));
      assert.ok(used.has('crown'));
      for(const key of slots.keys()) if(key.endsWith('-plain')) {
        assert.equal(used.has(key),!full);
        assert.equal(used.has(key.slice(0,-6)),full);
      }
      assert.equal(writes,before);
    }
  }
  const before=writes;
  restored();
  atlas.prepare(encounters.at(-1),false,3);
  assert.ok(writes>before);
});
