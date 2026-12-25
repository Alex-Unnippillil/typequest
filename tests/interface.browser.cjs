// Optional integration test. Start the local server with npm start.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

async function verify() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror',err=>errors.push(err));
    page.setDefaultTimeout(8000);
    await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
      hero:'arcanist',level:11,unlocked:63,xp:3362,sound:false,
    })));
    await page.goto('http://127.0.0.1:8080/');
    await page.waitForSelector('#quote .current');
    await page.evaluate(()=>document.fonts.ready);
    const close = async()=>{
      await page.keyboard.press('Escape');
      await page.waitForSelector('#panel',{state:'hidden'});
    };
    const dialog = async selector=>{
      await page.click(selector);
      await page.waitForSelector('#panel[open]');
      assert.ok(await page.locator('#panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1),
        selector+' overflows');
    };
    for(const [width,height] of [[320,568],[568,320],[390,844],[768,1024],[1440,900],[3840,2160]]) {
      await page.setViewportSize({width,height});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await dialog('#campaign');
      const visible = await page.locator('.level-row[aria-current="step"]').evaluate(row=>{
        const r=row.getBoundingClientRect(), list=row.parentElement.getBoundingClientRect();
        const panel=row.closest('dialog').getBoundingClientRect();
        return r.top>=Math.max(list.top,panel.top)-1 && r.bottom<=Math.min(list.bottom,panel.bottom)+1;
      });
      assert.ok(visible,'Selected row is outside the map at '+width+' × '+height);
      await close();
      for(const selector of ['#heroes','[data-action=settings]','nav [data-action=stats]','#author']) {
        await dialog(selector);
        await close();
      }
    }
    await page.setViewportSize({width:1280,height:800});
    await dialog('#multi');
    await page.fill('#nickname','Luna');
    await page.selectOption('#pick','24');
    for(const mode of ['coop','versus']) {
      const button=page.locator('[data-action='+mode+']');
      await button.press('Enter');
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      assert.ok(await button.evaluate(b=>b===document.activeElement));
      assert.equal(await page.inputValue('#nickname'),'Luna');
      assert.equal(await page.inputValue('#pick'),'24');
    }
    await close();
    await page.emulateMedia({forcedColors:'active'});
    await dialog('[data-action=settings]');
    assert.equal(await page.locator('[data-setting=contrast]').evaluate(el=>getComputedStyle(el).appearance),'auto');
    await close();
    await page.emulateMedia({forcedColors:'none'});
    assert.notEqual(await page.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor),'rgba(0, 0, 0, 0)');

    const passage=await page.textContent('#passage');
    for(let phase=0,position=0;phase<=2;phase++) {
      const end=Math.ceil(phase*passage.length/3);
      await page.keyboard.type(passage.slice(position,end));
      position=end;
      assert.equal(await page.getAttribute('#boss-hp','aria-valuenow'),String(passage.length-end));
      assert.equal(await page.getAttribute('#landscape','data-phase'),String(phase));
      const checks=await page.locator('.ward-mark').evaluateAll(marks=>
        marks.filter(mark=>getComputedStyle(mark,'::after').borderLeftWidth==='0px').length);
      assert.equal(checks,phase);
    }
    assert.deepEqual(errors,[]);
    console.log('Interface checks passed.');
  } finally { await browser.close(); }
}
verify().catch(err=>{console.error(err);process.exitCode=1});
