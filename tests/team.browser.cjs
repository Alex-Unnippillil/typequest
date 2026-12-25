// Run against npm start or set TYPEQUEST_URL. No public scores or rooms.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';

async function check(browser,hero,width,height,touch=false) {
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,
    reducedMotion:touch?'reduce':'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.routeWebSocket(/.*/,socket=>socket.close());
  await page.addInitScript(hero=>localStorage.setItem('typequest-v1',JSON.stringify({
    level:0,hero,unlocked:63,sound:false,cutscenes:false,autoNext:false,
  })),hero);
  await page.goto(url);
  await page.waitForSelector('#quote .current');
  const text=await page.textContent('#passage');
  const key=k=>page.keyboard.press(k);
  const phase=()=>page.getAttribute('#team-call','data-phase');
  const slot=i=>page.locator('.partner').nth(i);
  const score=async()=>Number((await page.textContent('#points')).replaceAll(',',''));
  const names={vanguard:['Eclipse Blade','Ember Volley'],arcanist:['Eclipse Blade','Moonbow'],
    ranger:['Ember Volley','Moonbow']}[hero];
  const type=(from,to)=>page.keyboard.type(text.slice(from,to));
  async function choose(i) {
    if (touch) await slot(i).tap();
    else await key(i?'ArrowRight':'ArrowLeft');
    assert.equal(await phase(),'chosen');
    assert.ok(await page.evaluate(()=>document.activeElement.id==='capture'));
  }
  async function checkProgress(n) {
    assert.equal(await page.getAttribute('#count','aria-valuenow'),String(n));
    assert.equal(await page.getAttribute('#boss-hp','aria-valuenow'),String(text.length-n));
    assert.equal(await page.textContent('#accuracy'),'100%');
    assert.equal(await page.textContent('#streak'),String(n));
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  }
  await page.click('#quote');
  await type(0,4);
  await key('ArrowLeft');
  assert.equal(await phase(),'');
  await type(4,5);
  assert.equal(await phase(),'ready');
  await choose(0);
  await key('ArrowRight');
  await checkProgress(5);
  await type(5,7);
  await checkProgress(7);
  const before=await score();
  await type(7,8);
  assert.equal(await score(),before+265);
  assert.equal(await phase(),'cast');
  assert.ok((await page.textContent('#hint')).includes(names[0]));
  if (!touch) await page.waitForSelector('#motes[data-team="'+names[0]+'"]');
  else assert.equal(await page.getAttribute('#motes','data-team'),null);
  await key('Backspace');
  assert.equal(await phase(),'chosen');
  assert.equal(await score(),before);
  assert.equal(await page.getAttribute('#motes','data-team'),null);
  await type(7,8);
  assert.equal(await score(),before+265);
  await type(8,13);
  assert.ok(await slot(0).isDisabled());
  assert.ok(await slot(1).isEnabled());
  await choose(1);
  await type(13,16);
  await checkProgress(16);
  assert.ok((await page.textContent('#hint')).includes(names[1]));
  await type(16,23);
  assert.equal(await phase(),'');
  await type(23,text.length);
  await page.waitForSelector('#panel.results[open]');
  const teams=await page.evaluate(()=>JSON.parse(localStorage.getItem('typequest-v1')).teams);
  assert.deepEqual(Object.values(teams),[1,1]);
  const breakdown=await page.textContent('.tally');
  for (const name of names) assert.ok(breakdown.includes(name+'250'));
  await page.click('#panel [data-action=retry]');
  await page.click('nav [data-action=stats]');
  assert.match(await page.textContent('.team-book summary'),/2 \/ 3/);
  await key('Escape');
  await page.click('#quote');
  await type(0,5);
  await choose(0);
  await type(5,6);
  await page.keyboard.type('#');
  assert.equal(await phase(),'');
  await key('Backspace');
  await type(6,11);
  assert.equal(await phase(),'');
  await type(11,12);
  assert.equal(await phase(),'ready');
  await choose(1);
  await page.locator('#heroes').press('Enter');
  await page.locator('.hero-choice[aria-pressed=false]').first().press('Enter');
  assert.equal(await phase(),'ready');
  await key('Escape');
  assert.equal(await phase(),'');
  assert.equal(await score(),0);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await check(browser,'vanguard',1366,768);
    await check(browser,'arcanist',390,844,true);
    await check(browser,'ranger',320,568,true);
    console.log('All three pairings passed. Verified live input, touch, rewind, scoring, cancellation, stats and reduced motion.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
