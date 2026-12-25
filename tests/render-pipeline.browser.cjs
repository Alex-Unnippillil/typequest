// Verify the transferred and fallback scenery, and the animated HUD after
// its transitions settle. Keep pixel readbacks out of the timed benchmark.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

async function verify(browser,blocked) {
  const errors=[];
  const page=await browser.newPage({viewport:{width:3840,height:2160}});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero:'arcanist',level:38,unlocked:63,sound:false,best:{38:{wpm:70}},
  })));
  if (blocked) {
    await page.route('**/vista-worker.js*',r=>r.fulfill({
      contentType:'text/javascript',body:'throw Error("Worker blocked by test");'
    }));
  }
  await page.goto(process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/');
  await page.waitForSelector('#arena[data-ready=true]');
  const expect=blocked ? 'local' : 'worker';
  await page.waitForSelector('#vista[data-renderer='+expect+']');
  async function painted() {
    await page.waitForFunction(()=>{
      const layer=document.querySelector('#vista');
      if (!layer || layer.width<=300) return false;
      const c=new OffscreenCanvas(240,64).getContext('2d',{willReadFrequently:true});
      c.drawImage(layer,0,0,240,64);
      return c.getImageData(0,0,240,64).data.some((v,i)=>i%4===3 && v>15);
    });
  }
  await painted();
  assert.equal(await page.locator('#vista').count(),1);
  const dims=await page.evaluate(()=>{
    const layer=document.querySelector('#vista');
    const plate=document.querySelector('#art').getContext('2d');
    return [layer.width,layer.height,layer.clientHeight,plate.getContextAttributes().alpha];
  });
  assert.equal(dims[3],false);
  if (!blocked) assert.deepEqual(dims.slice(0,2),[3840,dims[2]]);
  else assert.ok(dims[0]*dims[1]<855000);
  await page.setViewportSize({width:1440,height:900});
  await page.waitForFunction(()=>document.querySelector('#vista').width===1440);
  await painted();
  if (!blocked) {
    assert.ok(await page.isHidden('#frame-meter'));
    await page.click('[data-action=settings]');
    await page.locator('[data-setting=frameMeter]').check();
    await page.click('.pref-footer button');
    const text=await page.textContent('#passage');
    await page.keyboard.type(text.slice(0,18),{delay:90});
    await page.waitForSelector('#frame-meter:not([hidden])');
    assert.match(await page.textContent('#frame-meter b'),/^\d+\.\d FPS$/);
    assert.equal(await page.textContent('#frame-meter small'),'1440 × 900');
    async function verifyBars(n) {
      await page.waitForTimeout(n ? 300 : 800);
      const v=await page.evaluate(()=>{
        const get=id=>document.querySelector(id);
        const rect=id=>get(id).getBoundingClientRect();
        const width=rect('.track .meter').width;
        const hp=get('#boss-hp');
        return {
          progress:rect('#progress').width/width,
          end:rect('#progress-tip').right-rect('#progress').right,
          charge:rect('.power-track b').width/rect('.power-track').width,
          hp:rect('#boss-hp b').width/(hp.clientWidth-2),
          flag:rect('#pacer').right-rect('.track .meter').left,
        };
      });
      assert.ok(Math.abs(v.progress-n/text.length)<.002);
      assert.ok(Math.abs(v.end)<1);
      assert.ok(Math.abs(v.hp-(1-n/text.length))<.004);
      assert.ok(Math.abs(v.charge-(n%12)/12)<.01);
      if (n) assert.ok(v.flag>0);
    }
    await verifyBars(18);
    await page.keyboard.press('Backspace');
    await verifyBars(17);
    await page.keyboard.press('Escape');
    await verifyBars(0);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForSelector('#frame-meter',{state:'hidden'});
  }
  await page.close();
  assert.deepEqual(errors,[]);
  console.log(expect+' scenery passed, including resize');
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await verify(browser,false);
    await verify(browser,true);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
