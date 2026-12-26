// Host is watching seat 2. Seat 3 wins behind the camera. All animated
// clients should see the same finisher and the fourth can opt out entirely.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';
const action=name=>'#panel [data-action="'+name+'"]';
async function run(browser) {
  const errors=[], pages=[];
  const heroes=['vanguard','arcanist','ranger','arcanist'];
  const all=fn=>Promise.all(pages.map(fn));
  let invite=url;
  for (const [i,hero] of heroes.entries()) {
    const page=await browser.newPage({viewport:{width:i%2?360:1152,height:750},
      reducedMotion:i===3?'reduce':'no-preference'});
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>errors.push(e.stack));
    await page.addInitScript(hero=>localStorage.setItem('typequest-v1',JSON.stringify({
      hero,sound:false,cutscenes:true,level:0
    })),hero);
    await page.goto(invite);
    if (!i) {
      await page.click('#multi');
      await page.click(action('clash'));
    }
    await page.fill('#nickname','Pilot '+(i+1));
    await page.click(action(i?'join':'host'));
    await page.waitForSelector('#panel.lobby');
    if (!i) {
      invite=await page.inputValue('#link');
      await page.selectOption('#format','5');
    }
    pages.push(page);
  }
  const [host,,winner]=pages;
  await host.waitForSelector('.seat:nth-child(4)');
  await host.click(action('start'));
  await host.waitForSelector('.faceoff.many .series-dial');
  await all(async page=>{
    await page.waitForSelector('.in-series.playing');
    await page.evaluate(()=>{
      const arena=document.getElementById('landscape');
      window.take=[];
      new MutationObserver(()=>{
        if (arena.dataset.finish) window.take.push([arena.dataset.finish,arena.dataset.winner,
          document.getElementById('rival-actor').dataset.hero]);
      }).observe(arena,{attributes:true,attributeFilter:['data-finish']});
    });
  });
  assert.equal(await host.getAttribute('#rival-actor','data-hero'),'arcanist');
  const text=await host.textContent('#passage');
  await winner.keyboard.type(text);
  await host.waitForFunction(()=>!document.getElementById('duel-time').hidden);
  await all(p=>p===winner?null:p.keyboard.type(text));
  await all(async (page,i)=>{
    await page.waitForSelector('#round-results .duel-series');
    const takes=await page.evaluate(()=>window.take);
    if (i===3) assert.deepEqual(takes,[]);
    else {
      assert.equal(takes.length,1);
      assert.equal(takes[0][0],'ranger');
      assert.equal(takes[0][1],i===2?'left':'right');
      if (i!==2) assert.equal(takes[0][2],'ranger');
    }
    assert.deepEqual(await page.locator('#round-results .duel-series b').allTextContents(),['0','0','1','0']);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  });
  await host.click('#interlude [data-action=lobby]');
  await all(p=>p.waitForSelector('#panel.lobby'));
  assert.equal(await host.inputValue('#link'),invite);
  await host.click(action('leave'));
  assert.deepEqual(errors,[]);
  console.log('Four players, off-camera winner, synchronized scoreboard, reduced motion and interrupted series passed');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {await run(browser);} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
