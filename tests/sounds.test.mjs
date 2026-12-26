import test from 'node:test';
import assert from 'node:assert/strict';
import { Rhythm } from '../rhythm.js';

async function audio(t) {
  const played=[];
  const mixer={
    state:'running',currentTime:0,destination:{},
    createGain() {
      return {gain:{value:1,setTargetAtTime(...args){this.release=args;}},connect(){}};
    },
    createBufferSource() {
      return {
        playbackRate:{value:1},
        connect(output){this.gain=output.gain;},
        start(at,offset,length){Object.assign(this,{at,offset,length});played.push(this);},
        stop(when=0){this.stopTime=when;},
      };
    },
  };
  const original=globalThis.fetch;
  t.after(()=>{
    globalThis.fetch=original;
    for (const key of ['window','OfflineAudioContext','AudioContext']) delete globalThis[key];
  });
  globalThis.fetch=async url=>({ok:true,arrayBuffer:async()=>url.pathname});
  globalThis.AudioContext=class {constructor(){return mixer;}};
  globalThis.OfflineAudioContext=class {decodeAudioData(bytes){return bytes;}};
  globalThis.window={AudioContext,OfflineAudioContext,addEventListener(){}};
  const effects=await import('../sounds.js?'+t.name);
  await new Promise(resolve=>setImmediate(resolve));
  return {mixer,played,...effects};
}

test('continuous 100–140 WPM runs use one immediate, bounded switch per correct input',async t=>{
  const {mixer,played,playSound}=await audio(t);
  for(const speed of [100,120,140]) {
    const gap=12/speed;
    const rhythm=new Rhythm();
    const taps=[];
    for(let i=1;i<=60;i++) {
      mixer.currentTime+=gap;
      const index=played.length;
      playSound(i%7===0?'space':'key',i,rhythm.hit(mixer.currentTime*1000));
      assert.equal(played.length,index+1);
      const source=played[index];
      taps.push(source);
      assert.equal(source.at,0);
      assert.ok(source.gain.value>0 && source.gain.value<=1);
      assert.ok(source.playbackRate.value>=1 && source.playbackRate.value<=1.06);
      assert.ok(source.length/source.playbackRate.value<gap);
    }
    assert.ok(taps.every(s=>s.stopTime===undefined));
    assert.equal(taps[0].playbackRate.value,1);
    assert.ok(taps.at(-1).playbackRate.value>taps[1].playbackRate.value);
    for(const n of [5,7,8,10,20,35,50]) assert.equal(taps[n-1].gain.value,1);
    assert.ok(taps[6].playbackRate.value<taps[7].playbackRate.value);
    assert.ok(taps[8].gain.value<taps[7].gain.value);
  }
});

test('rapid keys release only the preceding tap, leaving cast and skip behavior intact',async t=>{
  const {mixer,played,playSound,stopSceneSounds,setSound}=await audio(t);
  playSound('key',40,{beat:8,flow:1});
  playSound('slash');
  playSound('arcanist');
  playSound('miss');
  mixer.currentTime=.03;
  playSound('key',1,{beat:1,flow:0});
  const [first,scene,cast,miss,recovery]=played;
  assert.equal(first.gain.release[0],0);
  assert.ok(first.stopTime<=.037);
  assert.equal(recovery.playbackRate.value,1);
  assert.equal(cast.gain,undefined);
  assert.equal(miss.gain,undefined);
  stopSceneSounds();
  assert.ok(scene.stopTime>0);
  for (const s of [cast,miss,recovery]) assert.equal(s.stopTime,undefined);
  setSound(false);
  playSound('key',2);
  assert.equal(played.length,5);
  assert.ok(played.every(s=>s.stopTime===0));
  setSound(true);
  playSound('key');
  assert.equal(played.at(-1).gain,undefined);
});

test('assist cues have distinct bounded envelopes and suspended devices cannot queue new taps',async t=>{
  const {mixer,played,playSound,setSound}=await audio(t);
  for (const cue of ['ready','call','focus','weave','linkImpact','finishImpact','empowered']) playSound(cue);
  assert.equal(played.length,7);
  assert.ok(played.every(s=>s.gain.value>0 && s.gain.value<=.55));
  assert.equal(new Set(played.map(s=>[s.offset,s.gain.value,s.playbackRate.value].join('/'))).size,7);
  mixer.state='suspended';
  for (let i=0;i<40;i++) playSound('key',i+1);
  assert.equal(played.length,7);
  mixer.state='running';
  for (let i=0;i<45;i++) playSound('linkImpact');
  assert.equal(played.filter(s=>s.stopTime===undefined).length,24);
  mixer.createBufferSource=()=>{throw new Error('Audio device disconnected');};
  assert.doesNotThrow(()=>playSound('key',20));
  setSound(false);
  assert.ok(played.every(s=>s.stopTime===0));
});
