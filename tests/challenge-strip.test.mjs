import test from 'node:test';
import assert from 'node:assert/strict';

function canvas(scale=1) {
  const stack=[],images=[],words=[],fills=[],strokes=[];
  let moves=0;
  return new Proxy({
    globalAlpha:1,images,words,fills,strokes,
    canvas:{width:960*scale,height:400*scale},
    getTransform:()=>({a:scale}),
    save(){stack.push(this.globalAlpha);},
    restore(){this.globalAlpha=stack.pop();},
    createLinearGradient:()=>({addColorStop(){}}),
    beginPath(){moves=0;},
    moveTo(){moves++;},
    fill(){fills.push(moves);},
    stroke(){strokes.push(moves);},
    fillText(text){words.push(text);},
    drawImage(...args){images.push({args,alpha:this.globalAlpha});},
  },{get:(o,k)=>o[k] ?? (()=>{})});
}

test('Fury caption warms once and follows the cast, fonts, style and layout',async t=>{
  const sheets=[];
  let loaded;
  globalThis.document={
    fonts:{addEventListener(name,fn){if(name==='loadingdone') loaded=fn;}},
    createElement(){
      const pen=canvas();
      const sheet={getContext:()=>pen};
      sheets.push(sheet);
      return sheet;
    },
  };
  t.after(()=>{delete globalThis.document;});
  const {warmChallenge,drawChallenge}=await import('../boss-cinema.js');
  const magic={index:0,color:'#ce6354',accent:'#fff281',counter:'Counter',
    style:{name:'Strike'},rite:{line:'Challenge',paint(){}}};
  const c=canvas(2);
  const frame=(t,fury=true,take={})=>drawChallenge(c,{magic,bossSpecial:fury,take},t,960,400,true);
  assert.ok(warmChallenge(c,magic,960,400));
  assert.equal(sheets.length,1);
  assert.ok(sheets[0].width>960*.325*2 && sheets[0].height<400*2);
  assert.equal(c.images.length,0);
  frame(.01);
  assert.equal(c.images.length,0);
  assert.equal(c.fills.filter(n=>n===9).length,2);
  assert.equal(c.strokes.filter(n=>n===8).length,2);
  frame(.04);
  frame(.2);
  assert.equal(c.images.length,2);
  assert.equal(sheets.length,1);
  assert.equal(c.words.length,0);
  assert.ok(c.images[0].alpha>0 && c.images[0].alpha<c.images[1].alpha);
  assert.equal(c.images[1].alpha,1);
  assert.notEqual(c.images[0].args[1],c.images[1].args[1]);
  assert.equal(c.images[1].args[3]*2,sheets[0].width);
  assert.ok(sheets[0].getContext().words.includes('Strike'));
  frame(.2,false);
  assert.ok(sheets[1].getContext().words.includes('Counter'));
  frame(.2,false,{party:true});
  assert.ok(sheets[2].height<sheets[1].height);
  loaded();
  frame(.2,false,{party:true});
  assert.equal(sheets.length,4);
  assert.equal(c.globalAlpha,1);
  assert.ok(!warmChallenge(c,magic,20000,5000));
  delete globalThis.document;
  frame(.2);
  assert.ok(c.words.includes('Strike'));
});
