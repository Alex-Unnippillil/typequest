// Optional browser regression test. Start the site with npm start.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function check(browser, width, height) {
  const page = await browser.newPage({viewport:{width,height}, reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror',err=>errors.push(err));
  page.setDefaultTimeout(10000);
  await page.routeWebSocket(/.*/,ws=>ws.close());
  await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero:'arcanist',level:1,unlocked:63,sound:false,autoNext:false
  })));
  await page.goto('http://127.0.0.1:8080/');
  await page.waitForSelector('#quote .current');
  await page.evaluate(()=>document.fonts.ready);
  const css = (selector,property='color',pseudo=null)=>page.locator(selector).first()
    .evaluate((el,[key,part])=>getComputedStyle(el,part)[key],[property,pseudo]);
  const black = 'rgb(0, 0, 0)';
  async function fade(selector,pseudo) {
    const image = await css(selector,'backgroundImage',pseudo);
    assert.ok(image.includes('gradient(') && image.includes(black),selector+' needs a black stop: '+image);
    for(const [,r,g,b] of image.matchAll(/rgba?\((\d+), (\d+), (\d+)/g)) {
      assert.ok(r===g && g===b && Number(r)<40,selector+' has a tinted or bright fade: '+image);
    }
  }
  const open = async button=>{
    await page.click(button);
    await page.waitForSelector('#panel[open]');
    await fade('#panel');
  };
  const close = async()=>{
    await page.keyboard.press('Escape');
    await page.waitForSelector('#panel',{state:'hidden'});
  };
  for(const surface of ['html','body']) assert.equal(await css(surface,'backgroundColor'),black);
  for(const surface of ['header','#game','#power','#stage-art']) await fade(surface);
  await fade('#landscape','::after');
  const text = await page.textContent('#passage');
  assert.ok(text.startsWith('The journey'));
  await page.keyboard.type(text.slice(0,3));
  const jade = 'rgb(105, 229, 181)', amber = 'rgb(255, 193, 84)';
  const target = '#quote .rune:not([data-result]) .letter:not(.typed,.current,.space)';
  assert.equal(await css('#quote .typed'),jade);
  for(const label of [target,'#power-name','#art-name','#hint','.rune-reward strong']) {
    assert.equal(await css(label),amber,label);
  }
  assert.equal(await css('#quote .rune','backgroundColor','::before'),amber);
  assert.equal(new Set([jade,amber,await css('#quote'),await css('#quote .current')]).size,4);
  await open('[data-action=settings]');
  await fade('.example');
  assert.equal(await css('.example span'),jade);
  assert.equal(await css('.example .rune'),amber);
  const contrast = page.locator('[data-setting=contrast]');
  await contrast.check();
  assert.equal(await css('.example span'),await css('#quote .typed'));
  assert.equal(await css('.example .rune'),await css(target));
  assert.notEqual(await css('.example span'),await css(target));
  assert.equal(await css('#game','backgroundColor'),black);
  await contrast.uncheck();
  await close();
  await open('#campaign');
  await open('.read-book');
  await fade('.folio');
  await close();
  for(const button of ['#multi','#heroes','#board','nav [data-action=stats]','#author']) {
    await open(button);
    await close();
  }
  await page.keyboard.type(text.slice(3,7));
  assert.equal(await css('#quote .rune .typed'),jade);
  assert.equal(await css(target),amber);
  await page.keyboard.type(text.slice(7,12));
  assert.equal(await css('#quote .rune[data-result=won]','backgroundColor','::before'),jade);
  // Miss and repair a non-rune letter. All three runes can still be earned.
  await page.keyboard.type('#');
  await page.waitForSelector('#quote .current.wrong');
  await page.keyboard.type(text[12]);
  assert.equal(await css('#quote .fixed'),'rgb(255, 165, 151)');
  assert.equal(await css('#quote .fixed','textDecorationStyle'),'dotted');
  await page.keyboard.type(text.slice(13,-1));
  await page.waitForSelector('#power.charged',{state:'attached'});
  assert.equal(await css('#power','color','::after'),amber);
  assert.equal(await css('#hint'),amber);
  await page.click('#focus-mode');
  await fade('#game');
  assert.equal(await css('#quote .typed'),jade);
  await page.keyboard.type(text.slice(-1));
  await page.waitForSelector('#panel.results[open]');
  await fade('#panel');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Palette and typing states passed at '+width+' × '+height);
}

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await check(browser,1440,900);
    await check(browser,390,844);
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
