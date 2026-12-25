// Run against npm start or TYPEQUEST_URL. Exercise the real keyboard and
// settings flow, including returning players with an old FPS preview link.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function verify(browser) {
  const url = new URL(process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/');
  const page = await browser.newPage({
    viewport:{width:1366,height:768}, reducedMotion:'no-preference',
    storageState:{cookies:[],origins:[{
      origin:url.origin,
      localStorage:[{name:'typequest-v1',value:JSON.stringify({hero:'ranger',sound:false})}],
    }]},
  });
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  const fps = page.locator('#frame-meter');
  async function load() {
    await page.goto(url.href);
    await page.locator('#quote').click();
    return page.textContent('#passage');
  }
  async function settings(before,after) {
    await page.getByRole('button',{name:'Settings',exact:true}).click();
    const toggle = page.locator('[data-setting=frameMeter]');
    assert.equal(await toggle.isChecked(),before);
    await toggle.setChecked(after);
    await page.keyboard.press('Escape');
    await page.locator('#panel').waitFor({state:'hidden'});
  }
  const text = await load();
  async function chain(position,streak,multiplier,fill) {
    const state=await page.evaluate(()=>{
      const get=id=>document.getElementById(id);
      return {
        position:Number(get('count').getAttribute('aria-valuenow')),
        hp:Number(get('boss-hp').getAttribute('aria-valuenow')),
        streak:get('streak').textContent,
        rate:get('rate').textContent,
        lit:get('combo').querySelectorAll('.lit').length,
        fill:parseFloat(get('combo').style.getPropertyValue('--chain')),
      };
    });
    assert.equal(state.position,position);
    assert.equal(state.hp,text.length-position);
    assert.equal(state.streak,String(streak));
    assert.equal(state.rate,multiplier+'×');
    assert.equal(state.lit,[5,10,20,35,50].filter(n=>streak>=n).length);
    assert.ok(state.fill>=0 && state.fill<=1 && Math.abs(state.fill-fill)<.001,
      'Streak '+streak+' expected '+fill+' chain fill, got '+state.fill);
  }
  // The meter needs a full second of continuous combat to appear. Inspect
  // its visibility during the streak, before it can disappear at rest.
  let count=0;
  for (const [end,rate,fill] of [
    [4,1,.16],[5,1.5,.2],[8,1.5,.32],[10,2,.4],[16,2,.52],
    [20,3,.6],[26,3,.68],[35,4,.8],[44,4,.92],[50,5,1],
  ]) {
    await page.keyboard.type(text.slice(count,end),{delay:36});
    await chain(end,end,rate,fill);
    assert.ok(await fps.isHidden(),'Unexpected FPS readout during normal play');
    count=end;
  }
  const earned = await page.textContent('#points');
  await page.keyboard.press('Backspace');
  await chain(49,49,4,.8+.2*14/15);
  await page.keyboard.type(text[49]);
  await chain(50,50,5,1);
  assert.equal(await page.textContent('#points'),earned);
  await page.keyboard.type('#');
  await chain(50,0,1,0);
  await page.keyboard.press('Backspace');
  await chain(50,0,1,0);
  await page.keyboard.type(text.slice(50,55));
  await chain(55,5,1.5,.2);
  assert.equal(await page.textContent('#accuracy'),'98%');

  url.searchParams.set('fps','1');
  await load();
  await page.keyboard.type(text.slice(0,16),{delay:90});
  assert.ok(await fps.isHidden(),'Legacy links must not activate the FPS meter');
  await settings(false,true);
  await page.keyboard.type(text.slice(16,32),{delay:90});
  await fps.waitFor({state:'visible'});
  assert.match(await fps.textContent(),/\d+.*FPS/);
  await page.emulateMedia({reducedMotion:'reduce'});
  await fps.waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.getElementById('game').getAnimations({subtree:true})
    .every(a=>a.playState!=='running'));
  await page.keyboard.type(text.slice(32,35));
  await chain(35,35,4,.8);
  assert.equal(await page.locator('#game').evaluate(el=>el.getAnimations({subtree:true})
    .filter(a=>a.playState==='running').length),0);

  await page.emulateMedia({reducedMotion:'no-preference'});
  url.searchParams.delete('fps');
  await load();
  await settings(true,false);
  await page.keyboard.type(text.slice(0,16),{delay:90});
  assert.ok(await fps.isHidden(),'FPS meter remained visible after opting out');
  await load();
  await settings(false,false);
  assert.deepEqual(errors,[]);
  console.log('FPS opt-in, legacy links, clean streaks, rewind, recovery and reduced motion passed.');
}

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try { await verify(browser); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
