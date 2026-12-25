import test from 'node:test';
import assert from 'node:assert/strict';
import { quotes } from '../quotes.js';
import { createVista } from '../living-world.js';

function scene(t) {
  globalThis.window = {devicePixelRatio:2};
  t.after(() => { delete globalThis.window; });
  const draws = [];
  let depth = 0;
  const ctx = new Proxy({
    createLinearGradient: () => ({addColorStop(){}}),
    save() { depth++; },
    restore() { assert.ok(depth>0); depth--; },
  }, {
    get(target, name) {
      return target[name] ?? ((...args) => {
        for (const n of args) if (typeof n==='number') assert.ok(Number.isFinite(n),name);
        draws.push([name,...args]);
      });
    }
  });
  const layer = { style:{},setAttribute(){},getContext:()=>ctx };
  const plate = { style:{},ownerDocument:{createElement:()=>layer},after(element){assert.equal(element,layer);} };
  const vista = createVista(plate);
  const paint = (time,gust=0,phase=0) => {
    draws.length = 0;
    vista.paint(time,gust,phase,{});
    assert.equal(depth,0);
    return draws.slice();
  };
  return {plate,layer,draws,vista,paint};
}

test('all panoramas animate within the display budget and reset to a static painting', t=>{
  const {plate,layer,draws,vista,paint} = scene(t);
  for (const [w,h] of [[360,240],[3840,970]]) {
    for (let i=0;i<quotes.length;i++) {
      const width = i<8 ? 1086 : 768;
      const sw = Math.min(width*.68,width/3*w/h);
      const sh = sw*h/w;
      vista.configure(i,w,h,width*.31,0,sw,sh,width,width/3);
      vista.reset();
      const first = paint(0);
      assert.ok(first.some(call=>call[0]==='drawImage'));
      assert.ok(layer.width*layer.height<855000);
      assert.notDeepEqual(paint(.041,2.1,1),first);
      assert.notDeepEqual(paint(.095,-1.5,2),first);
      assert.doesNotMatch(plate.style.transform,/NaN|Infinity/);
      vista.reset();
      assert.equal(plate.style.transform,'');
      assert.deepEqual(draws.at(-1),['clearRect',0,0,w,h]);
    }
  }
});

test('the world clock samples at most once per frame and responds to both wind directions', t=>{
  const {vista,paint,plate} = scene(t);
  vista.configure(0,900,300,270,0,480,160,768,256);
  function camera(gust) {
    vista.reset();
    paint(0);
    assert.deepEqual(paint(.003,gust),[]);
    paint(.04,gust);
    return plate.style.transform;
  }
  assert.notEqual(camera(1.5),camera(-1.5));
  assert.notEqual(camera(1.5),camera(0));
  assert.equal(createVista({}),undefined);
});

test('weather follows each onset in both directions and the first recovery splits the wake',t=>{
  const {vista,paint}=scene(t);
  vista.configure(0,1200,350,280,0,500,200,768,256,'embers');
  const field=vista.front;
  function sample(correct,interval,energy,flow,recovery=false,beat=1){
    vista.reset();
    if(recovery) field.hit(-1,false);
    field.hit(0,correct,{interval,energy,flow,beat});
    const calls=paint(.21);
    const band=Array.from({length:101},(_,i)=>field.sample(i/100));
    const peak=Math.max(...band.map(Math.abs));
    return {calls,peak,tip:band.findIndex(x=>Math.abs(x)===peak),sign:Math.sign(band.find(x=>Math.abs(x)===peak))};
  }
  const steady=sample(true,450,.45,1);
  const slow=sample(true,800,.45,1);
  const fast=sample(true,70,.45,1);
  assert.ok(fast.tip>steady.tip && steady.tip>slow.tip);
  assert.ok(steady.peak>sample(true,450,.45,0).peak);
  assert.ok(steady.peak<sample(true,450,.95,1).peak);
  assert.ok(sample(false,450,.45,1).sign<0 && steady.sign>0);
  assert.ok(sample(true,450,.45,1,true).calls.length>steady.calls.length);
  assert.ok(sample(true,450,.45,1,false,4).calls.length>steady.calls.length);
});

test('high-rate fronts stay within a fixed footprint and decay fully without input',t=>{
  const {vista,paint}=scene(t);
  vista.configure(3,3840,720,280,0,500,200,768,256,'rain');
  vista.reset();
  const field=vista.front;
  for(let i=0;i<2500;i++) field.hit(0,true,{energy:1,interval:70,flow:1,beat:i});
  assert.equal(field.count,8);
  paint(.23);
  assert.ok(field.sample(.5)>.25);
  for(let i=-10;i<110;i++) assert.ok(Math.abs(field.sample(i/100))<=1);
  paint(2);
  assert.equal(field.count,0);
  assert.equal(field.sample(.5),0);
  field.hit(2,false);
  vista.reset();
  assert.equal(field.count,0);
  assert.equal(field.sample(.5),0);
});

test('each weather family bends the local environment without changing camera drift',t=>{
  const {vista,plate,paint}=scene(t);
  for(const [index,weather] of ['embers','rain','lightning','dust','mist','stars','aurora','spores','leaves','petals','snow','fireflies'].entries()){
    vista.configure(index,400,250,250,5,498,230,768,256,weather);
    vista.reset();
    paint(0);
    const still=paint(.21);
    const camera=plate.style.transform;
    vista.reset();
    paint(0);
    vista.front.hit(0,true,{energy:.83,flow:.84,beat:4,interval:111});
    const dynamic=paint(.21);
    assert.notDeepEqual(dynamic,still);
    assert.equal(plate.style.transform,camera);
    vista.front.hit(.24,false);
    assert.ok(paint(.36).length>still.length);
  }
});

test('worker snapshots reproduce all eight crests and exclude local canvas textures',t=>{
  const {vista,paint}=scene(t);
  const remote=scene(t).vista.front;
  vista.configure(3,3840,790,280,0,500,200,768,256,'rain');
  vista.reset();
  const main=vista.front;
  const color='#fc4646';
  const localLight={uncloneable(){}};
  const workerLight={};
  for(let i=0;i<14;i++) main.hit(i*.012,!!(i%3),{interval:80},true,{color},localLight);
  paint(.32,1);
  const snapshot=structuredClone(main.snapshot());
  assert.equal(snapshot.crests.length,8);
  remote.restore(snapshot,ink=>{
    assert.equal(ink,color);
    return workerLight;
  });
  for(let i=0;i<=200;i++) assert.equal(remote.sample(i/200),main.sample(i/200));
  assert.deepEqual(remote.snapshot(),snapshot);
  const draw=front=>{
    const calls=[];
    const c=new Proxy({},{get:(_,key)=>(...args)=>calls.push([key,...args])});
    front.draw({c,w:3840,h:790,ink:color,index:3,u:1,weather:'rain'});
    return calls;
  };
  const reference=draw(main);
  const output=draw(remote);
  assert.ok(output.some(row=>row[1]===workerLight));
  assert.deepEqual(output,reference.map(row=>row.map(x=>x===localLight ? workerLight : x)));
  remote.restore(null);
  assert.equal(remote.sample(.5),0);
  assert.deepEqual(draw(remote),[]);
});
