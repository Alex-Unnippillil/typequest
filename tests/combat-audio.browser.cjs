// Observe decoded buffer starts in the running game. Keep speaker output
// muted at the Chromium process, without changing any OS audio settings.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';

async function check(browser) {
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.routeWebSocket(/.*/,socket=>socket.close());
  await page.addInitScript(()=>{
    localStorage.setItem('typequest-v1',JSON.stringify({
      hero:'vanguard',level:0,sound:true,cutscenes:false,intensity:'lite',autoNext:false,
    }));
    window.audioStudy={events:[],playing:0};
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args) {
      start.apply(this,args);
      const log=window.audioStudy;
      log.playing++;
      this.addEventListener('ended',()=>log.playing--,{once:true});
      log.events.push({
        rate:this.playbackRate.value,offset:Math.round(args[1]*1000),
        cursor:Number(document.querySelector('#count')?.getAttribute('aria-valuenow')),
        move:document.querySelector('#motes')?.dataset.team,
      });
    };
  });
  await page.goto(url);
  await page.waitForSelector('#actor[data-art=sprite][data-arts=ready]',{state:'attached'});
  await page.click('#quote');
  await page.waitForTimeout(750);
  const text=await page.textContent('#passage');
  const slots=()=>page.locator('#key-sparks i').count();
  assert.equal(await slots(),24);
  await page.keyboard.type(text.slice(0,5),{delay:75});
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.type(text.slice(5,8),{delay:75});
  await page.waitForFunction(()=>window.audioStudy.events.some(e=>Math.abs(e.rate-.98)<.001));
  const cues=await page.evaluate(()=>window.audioStudy.events);
  const at=(rate,offset)=>cues.findIndex(e=>Math.abs(e.rate-rate)<.001 && e.offset===offset);
  const points=[at(1.16,830),at(1.12,310),at(1.19,1750),at(1.32,830),at(.98,0)];
  assert.ok(points.every((n,i)=>n>=0 && (!i || n>points[i-1])),JSON.stringify(cues));
  assert.equal(cues[points.at(-1)].move,'Eclipse Blade');
  assert.equal(cues[points.at(-1)].cursor,8);
  await page.click('#sound');
  const count=await page.evaluate(()=>audioStudy.events.length);
  await page.click('#quote');
  await page.keyboard.type(text.slice(8,19),{delay:75});
  await page.waitForFunction(()=>audioStudy.playing===0);
  assert.equal(await page.evaluate(()=>audioStudy.events.length),count);
  assert.equal(await page.getAttribute('#count','aria-valuenow'),'19');
  // A fresh run should reuse the exact same elements and drain old animations.
  await page.evaluate(()=>window.sparkNodes=[...document.querySelectorAll('#key-sparks i')]);
  for (let i=0;i<5;i++) {
    await page.keyboard.press('Escape');
    await page.keyboard.type(text.slice(0,10));
    assert.equal(await page.getAttribute('#count','aria-valuenow'),'10');
    assert.equal(await slots(),24);
  }
  await page.waitForTimeout(400);
  assert.ok(await page.evaluate(()=>sparkNodes.every((el,i)=>
    document.querySelectorAll('#key-sparks i')[i]===el && el.getAnimations().length===0)));
  assert.deepEqual(errors,[]);
  console.log('Decoded ready, call, both charge beats and in-flight impact passed. Mute drained playback. Five restarts reused 24 spark slots.');
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--mute-audio']});
  try {await check(browser);}
  finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
