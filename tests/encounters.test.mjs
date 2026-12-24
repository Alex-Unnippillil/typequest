import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { encounters } from '../encounters.js';
import { quotes } from '../quotes.js';
import { sprites, islands } from '../frames.js';
import { worldName } from '../scenery.js';

test('each source has a named opponent, attack, counter and illustrated destination', () => {
  assert.equal(encounters.length, quotes.length);
  for (const key of ['title','attack','counter','draw']) {
    assert.equal(new Set(encounters.map(e => e[key])).size, quotes.length, key);
  }
  assert.equal(new Set(quotes.map((_,i) => worldName(i))).size,quotes.length);
  for (const entry of encounters) {
    assert.equal(typeof entry.draw,'function');
    for (const key of ['color','accent']) assert.match(entry[key], /^#[a-f0-9]{6}$/i);
    for (const key of ['title','attack','counter']) {
      assert.ok(entry[key].trim().length);
      assert.doesNotMatch(entry[key],/[<>&]/);
    }
  }
});

for (const [kind,frames] of [['boss',sprites],['land',islands]]) {
  test(kind + ' frames cover every level, stay inside the image and avoid other cells', () => {
    assert.equal(frames.length,quotes.length);
    for (let i=0;i<frames.length;i+=8) {
      const path = new URL('../assets/' + kind + '-' + i/8 + '.webp', import.meta.url);
      const image = readFileSync(path);
      assert.equal(image.toString('ascii',8,16),'WEBPVP8X');
      assert.ok(image[20] & 16,'transparent WEBP');
      const width = 1+image.readUIntLE(24,3), height = 1+image.readUIntLE(27,3);
      const sheet = frames.slice(i,i+8);
      for (const [offset,[x,y,w,h,deck]] of sheet.entries()) {
        assert.ok(x>=0 && y>=0 && w>100 && h>100 && x+w<=width && y+h<=height);
        if (kind==='land') assert.ok(deck>0 && deck<h*.55);
        for (const [u,v,a,b] of sheet.slice(0,offset)) {
          assert.ok(u+a<=x || v+b<=y || x+w<=u || y+h<=v,kind+' '+(i+offset+1));
        }
      }
    }
  });
}
