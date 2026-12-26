import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const read=file=>readFileSync(file,'utf8');

test('local documentation links, gameplay images and section anchors resolve',()=>{
  for(const file of ['README.md','docs/DEVELOPMENT.md','docs/PLAYING.md','docs/COMBAT.md','docs/RETINA.md']) {
    const url=new URL(file,root);
    for(const [,ref] of read(url).matchAll(/(?:\]\(|<img src=")([^")]+)[")]/g)) {
      const target=new URL(ref,url);
      if(target.protocol!=='file:') continue;
      assert.ok(existsSync(target),file+' links to missing '+ref);
      if(!target.hash) continue;
      const headings=Array.from(read(target).matchAll(/^#+ (.+)$/gm),m=>
        '#'+m[1].toLowerCase().replace(/[^a-z0-9 -]/g,'').replaceAll(' ','-'));
      assert.ok(headings.includes(target.hash),file+' links to missing heading '+ref);
    }
  }
});

test('both sides of all three dense artwork comparisons are 4K WebP captures',()=>{
  const review=read(new URL('docs/RETINA.md',root));
  for (const id of ['vanguard','arcanist','ranger']) for (const prefix of ['before-','']) {
    const name='retina/'+prefix+id+'.webp';
    assert.ok(review.includes(name),name);
    const bytes=readFileSync(new URL('docs/'+name,root));
    assert.equal(bytes.toString('ascii',8,16),'WEBPVP8 ',name);
    assert.equal(bytes.readUInt16LE(26)&0x3fff,3840,name);
    assert.equal(bytes.readUInt16LE(28)&0x3fff,2160,name);
  }
});

test('each gameplay capture is a WebP referenced in the README and kept out of the game',()=>{
  const dir=new URL('docs/gameplay/',root);
  const readme=read(new URL('README.md',root));
  const shots=readdirSync(dir).filter(path=>path.endsWith('.webp'));
  assert.ok(shots.length>=9);
  for (const shot of shots) {
    const data=readFileSync(new URL(shot,dir));
    assert.equal(data.toString('ascii',8,12),'WEBP',shot);
    assert.equal(data.readUInt32LE(4)+8,data.length,shot);
    assert.ok(readme.includes('docs/gameplay/'+shot),shot);
  }
  assert.doesNotMatch(read(new URL('index.html',root)),/docs\/gameplay/);
});

test('combat review references every capture and keeps them outside play',()=>{
  const dir=new URL('docs/combat/',root);
  const review=read(new URL('docs/COMBAT.md',root));
  for (const file of readdirSync(dir)) {
    assert.ok(review.includes('combat/'+file),file);
    const data=readFileSync(new URL(file,dir));
    if (file.endsWith('.webm')) assert.equal(data.readUInt32BE(),0x1a45dfa3,file);
    else {
      assert.equal(data.toString('ascii',8,12),'WEBP',file);
      assert.equal(data.readUInt32LE(4)+8,data.length,file);
    }
  }
  assert.doesNotMatch(read(new URL('index.html',root)),/docs\/combat/);
});
