// Exercise the real cold path with deterministic idle windows. Use the GPU
// budget runner separately for timings. No rendering decisions use this test.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';

async function verify(browser,mode) {
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:2});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.routeWebSocket(/.*/,socket=>socket.close());
  await page.addInitScript(mode=>{
    Object.defineProperty(navigator,'deviceMemory',{value:mode==='small'?4:8});
    localStorage.setItem('typequest-v1',JSON.stringify({hero:'arcanist',level:38,unlocked:63,sound:false,cutscenes:true}));
    const pending=new Map();
    let id=0;
    window.requestIdleCallback=cb=>{pending.set(++id,cb);return id;};
    window.cancelIdleCallback=key=>pending.delete(key);
    window.idle=ms=>{
      const batch=Array.from(pending);
      for(const [key,callback] of batch) {
        if(pending.delete(key)) callback({timeRemaining:()=>ms});
      }
    };
    const decode=window.createImageBitmap;
    window.layers=[];
    window.createImageBitmap=function(source,...args) {
      if(source instanceof HTMLCanvasElement && !source.isConnected) {
        window.layers.push([source.width,source.height]);
        if (mode==='failure') return Promise.reject(new Error('No GPU resources'));
      }
      return decode.call(window,source,...args);
    };
  },mode);
  await page.goto(url);
  await page.waitForSelector('#arena[data-ready=true]');
  await page.waitForSelector('#actor[data-arts=ready]');
  const result=await page.evaluate(mode=>{
    idle(.1);
    const busy=layers.length;
    const before=document.querySelector('#boss-hp').getAttribute('aria-valuenow');
    const first=document.querySelector('#passage').textContent[0];
    if(mode!=='immediate') idle(5);
    const after=document.querySelector('#boss-hp').getAttribute('aria-valuenow');
    const send=key=>document.querySelector('#capture').dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
    send('#');send('#');send('#');
    const misses=document.querySelector('#quote .wrong').getAnimations().length;
    send(first);
    for(let i=0;i<4;i++) idle(5);
    const live=document.querySelector('#motes canvas');
    return {layers,busy,before,after,misses,live:[live.width,live.height],
      hp:document.querySelector('#boss-hp').getAttribute('aria-valuenow'),
      progress:document.querySelector('#count').getAttribute('aria-valuenow')};
  },mode);
  assert.equal(result.busy,0);
  assert.equal(result.after,result.before);
  assert.equal(result.progress,'1');
  assert.equal(Number(result.hp),Number(result.before)-1);
  assert.equal(result.misses,1);
  assert.deepEqual(result.layers,mode==='ready'||mode==='failure'?[result.live]:[]);
  await page.waitForTimeout(120);
  assert.deepEqual(errors,[]);
  console.log(mode,'passed, preparation surfaces',result.layers.length,'and one accepted key');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {for(const mode of ['ready','immediate','small','failure']) await verify(browser,mode);}
  finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
