// Real-time input and presentation check. Keep video capture out of the
// render-budget measurement. Set CAPTURE_LIVE to a local WebM output path.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {mkdtemp,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';

async function play(browser,dir) {
  const viewport={width:1440,height:900};
  const page=await browser.newPage({viewport,recordVideo:dir ? {dir,size:viewport} : undefined});
  await page.routeWebSocket(/.*/,socket=>socket.close());
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero:'vanguard',level:0,autoNext:false,cutscenes:false,sound:false
  })));
  await page.goto(url);
  await page.waitForSelector('#actor[data-art=sprite][data-arts=ready]',{state:'attached'});
  await page.waitForSelector('#art[data-scene=hd]');
  await page.click('#quote');
  await page.mouse.move(0,0);
  await page.waitForTimeout(950);
  const sample=await page.evaluate(async()=>{
    const text=document.querySelector('#passage').textContent;
    const input=document.querySelector('#capture');
    const panel=document.querySelector('#game');
    const stage=document.querySelector('#motes');
    const top=panel.getBoundingClientRect().top;
    const observed=new Set();
    let drift=0,active=true,playingKeys=0;
    function frame() {
      const move=stage.dataset.team || stage.dataset.finale;
      if (move) observed.add(move);
      if (active) {
        drift=Math.max(drift,Math.abs(panel.getBoundingClientRect().top-top));
        requestAnimationFrame(frame);
      }
    }
    requestAnimationFrame(frame);
    const press=key=>input.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
    const start=performance.now();
    const gaps=[];
    let last=start;
    for(let i=0;i<text.length;i++) {
      await new Promise(resolve=>setTimeout(resolve,Math.max(0,start+94*i-performance.now())));
      const now=performance.now();
      if (i) gaps.push(now-last);
      last=now;
      if (i===5) press('ArrowLeft');
      if (i===23) press('ArrowRight');
      if (stage.dataset.team || stage.dataset.finale) playingKeys++;
      press(text[i]);
      if (+document.querySelector('#count').getAttribute('aria-valuenow')!==i+1) throw Error('Cursor at '+i);
    }
    active=false;
    const profile=JSON.parse(localStorage.getItem('typequest-v1'));
    return {drift,moves:[...observed],playingKeys,teams:profile.teams,wpm:profile.history[0].wpm,
      keys:text.length,medianInterval:gaps.sort((a,b)=>a-b)[Math.floor(gaps.length/2)].toFixed(1)};
  });
  await page.waitForSelector('#panel.results[open]');
  await page.waitForTimeout(1150);
  assert.deepEqual(errors,[]);
  assert.deepEqual(sample.moves,['Eclipse Blade','Ember Volley','Phoenix Requiem']);
  assert.deepEqual(sample.teams,{eclipse:1,ember:1});
  assert.ok(sample.playingKeys>=12);
  assert.ok(sample.drift<=1,'Reading surface moved by '+sample.drift+'px');
  console.log(sample);
  const video=page.video();
  await page.close();
  if (video) await video.saveAs(process.env.CAPTURE_LIVE);
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const dir=process.env.CAPTURE_LIVE && await mkdtemp(join(tmpdir(),'typequest-recording-'));
  try {await play(browser,dir);}
  finally {
    await browser.close();
    if (dir) await rm(dir,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
