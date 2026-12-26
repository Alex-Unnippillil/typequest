import test from 'node:test';
import assert from 'node:assert/strict';
import { sparkField } from '../spark-field.js';

const palette=['#e31432','#ff6464','#ffaaaa','#ff3544'];
test('keystrokes sweep across both sides and the upper arena, leaving the typing card clear',()=>{
  const field=sparkField(), sample={};
  field.fit(1440,900,145,362,234,1);
  field.hit(0,'vanguard',palette,0,1,.1,false,false,1,false);
  const first=field.count;
  for(let i=0;i<240;i++) field.hit(i*.015,'vanguard',palette,5,i,1,true,false,1,true);
  assert.equal(field.count,240);
  assert.ok(field.count>first*2);
  for(let t=3.59;t<4.4;t+=.044){
    let left=0,right=0,middle=0;
    for(let i=0;i<field.count;i++){
      field.sample(i,t,sample);
      const {x,y}=sample;
      assert.ok(x>=0 && x<=1440 && y>=0 && y<=900);
      if(x<220)left++;
      else if(x>1220)right++;
      else {assert.ok(y>=145 && y<=362);middle++;}
    }
    assert.ok(left>25 && right>25 && middle>45);
  }
});

test('a mistake reverses motion, and all particles batch into four paths that go to sleep',()=>{
  const field=sparkField(), p={};
  field.fit(390,420,126,199,8,.62);
  for (const broken of [false,true]) {
    field.hit(1,'arcanist',palette,3,12,.6,true,broken,.65,false);
    field.sample(2,1.05,p);
    assert.equal(Math.sign(p.vx),broken ? -1 : 1);
    let fills=0;
    const ctx=new Proxy({fill(){fills++;}}, {get:(o,k)=>o[k]??(()=>{})});
    assert.ok(field.paint(ctx,1.1));
    assert.equal(fills,4);
    assert.ok(!field.paint(ctx,2.5));
    field.reset();
    assert.equal(field.count,0);
  }
});

test('local batches preserve every spark, tint and fade across display sizes',()=>{
  const field=sparkField();
  function contours(split) {
    const paths=[];
    let fills=0, path;
    const c={
      save(){},restore(){},beginPath(){},fill(){fills++;},
      moveTo(x,y){path=[this.fillStyle,this.globalAlpha,x,y];},
      lineTo(x,y){path.push(x,y);},
      closePath(){paths.push(JSON.stringify(path));},
    };
    field.paint(c,1.29,split);
    if(split) assert.ok(fills>4 && fills<=field.count);
    else assert.equal(fills,4);
    assert.ok(paths.length>0);
    return paths.sort();
  }
  for(const hero of ['ranger','arcanist','vanguard']) {
    for (const [width,height,sky] of [[1920,1080,350],[390,844,110]]) {
      field.fit(width,height,145,sky,290,1.4);
      field.hit(1,hero,palette,5,20,1,true,false,sky>145 ? 1 : .53,true);
      assert.deepEqual(contours(true),contours(false));
    }
  }
});

test('Overdrive draws three different crests without extra batches or unrelated colors',()=>{
  const patterns=new Set();
  for (const hero of ['ranger','arcanist','vanguard']) {
    const field=sparkField();
    field.fit(1440,900,145,362,234,1);
    field.hit(1,hero,palette,5,20,1,true,false,1,true);
    const inks=[];
    let segments=0,shapes=0;
    const canvas={save(){},restore(){},beginPath(){},moveTo(){},
      lineTo(){segments++;},closePath(){shapes++;},fill(){inks.push(this.fillStyle);}};
    field.paint(canvas,1.3);
    assert.deepEqual(inks,palette);
    assert.ok(shapes>field.count);
    patterns.add(segments);
  }
  assert.equal(patterns.size,3);
});

test('hero formations follow an accent wave and release the same particles after it passes',()=>{
  const fields=['ranger','arcanist','vanguard'].map(id=>{
    const field=sparkField();
    field.fit(1440,900,145,362,234,1);
    field.hit(1,id,palette,5,20,1,true,false,1,false);
    return field;
  });
  function shapes(t){
    return fields.map(field=>{
      const rows=[], p={};
      for (let i=0;i<field.count;i++){
        field.sample(i,t,p);
        rows.push(p.y);
      }
      return rows.join(',');
    });
  }
  assert.equal(new Set(shapes(1.26)).size,3);
  assert.equal(new Set(shapes(1.61)).size,1);
});

test('two hits in the same frame both reach the wavefront and reset drops the cached waves',()=>{
  const field=sparkField();
  field.fit(1440,900,145,362,234,1);
  function hit() {
    field.hit(0,'ranger',palette,1,2,.2,false,false,1,false);
    return Array.from({length:field.count},(_,i)=>{
      const p={};
      field.sample(i,0,p);
      return p.length;
    });
  }
  const single=hit(),double=hit();
  assert.ok(double.some((length,i)=>length>single[i]));
  field.reset();
  assert.deepEqual(hit(),single);
});
