// Run against npm start or TYPEQUEST_URL. Do not wait for menu transitions
// before typing or opening another panel. The next key must always work.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function play(browser,width,height,reducedMotion) {
  const page=await browser.newPage({viewport:{width,height},reducedMotion});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero:'arcanist',level:0,unlocked:63,sound:false,autoNext:false,
  })));
  await page.goto(process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/');
  await page.waitForSelector('#quote .current');
  await page.evaluate(()=>document.fonts.ready);
  const passage=await page.textContent('#passage');
  const key=button=>page.keyboard.press(button);
  const focused=selector=>page.evaluate(s=>document.activeElement.matches(s),selector);
  async function checkMenu(view) {
    const menu=page.locator('#panel[open].'+view);
    assert.equal(await menu.count(),1,view+' did not open');
    assert.ok(await focused('#panel, #panel *'),view+' lost focus');
    assert.ok(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.offsetWidth<=innerWidth),
      view+' overflows at '+width);
    if (reducedMotion==='reduce') assert.ok(await menu.evaluate(el=>
      el.getAnimations({subtree:true}).every(a=>a.playState!=='running')),view+' ignores reduced motion');
  }
  let position=0;
  async function resume() {
    await page.keyboard.type(passage.slice(position,position+3));
    position+=3;
    assert.ok(await focused('#capture'),'Typing focus was not restored');
    assert.equal(await page.getAttribute('#count','aria-valuenow'),String(position));
    assert.equal(await page.textContent('#streak'),String(position));
  }
  await resume();
  for (let i=0;i<3;i++) {
    await key('Control+,');
    await key('Escape');
  }
  await key('Control+,');
  await checkMenu('settings');
  assert.ok(await focused('[name=textSize]:checked'));
  await key('ArrowRight');
  assert.equal(await page.inputValue('[name=textSize]:checked'),'large');
  const contrast=page.locator('[data-setting=contrast]');
  await contrast.press('Space');
  assert.deepEqual(await page.locator('#panel').evaluate(el=>[
    getComputedStyle(el.querySelector('.modal-head'),'::before').display,
    getComputedStyle(el.querySelector('.example')).borderImageSource
  ]),['none','none']);
  await contrast.press('Space');
  await key('Escape');
  await resume();

  await page.locator('#campaign').press('Enter');
  await checkMenu('levels');
  await page.locator('.read-book').press('Enter');
  await checkMenu('chronicle');
  await key('End');
  assert.ok(await focused('#volume-7[aria-selected=true]'));
  await key('Tab');
  await key('ArrowRight');
  assert.ok(await focused('#leaf-1[aria-selected=true]'));
  await page.locator('#panel [data-action=map]').press('Enter');
  await checkMenu('levels');
  await key('Escape');
  assert.ok(await focused('#capture'),'Closing the map should return focus to the passage');
  await resume();

  await page.locator('#heroes').press('Enter');
  await checkMenu('heroes');
  await key('ArrowRight');
  assert.ok(await focused('.hero-choice[data-hero=ranger]'));
  await key('Enter');
  await resume();
  assert.equal(await page.getAttribute('#actor','data-hero'),'ranger');
  await page.keyboard.type(passage.slice(position));
  await page.waitForSelector('#panel.results[open]');
  assert.equal(await page.locator('#panel[data-return]').count(),0);
  await page.locator('#panel [data-action=map]').press('Enter');
  await checkMenu('levels');
  await key('Escape');
  await checkMenu('results');
  assert.ok(await page.locator('#panel').evaluate(el=>el.hasAttribute('data-return') &&
    !el.getAnimations().some(a=>a.animationName==='reward-sheet')), 'Victory reveal replayed');
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await play(browser,1366,768,'no-preference');
    await play(browser,320,568,'reduce');
    console.log('Keyboard menu transitions, immediate typing, narrow layout and reduced motion passed.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
