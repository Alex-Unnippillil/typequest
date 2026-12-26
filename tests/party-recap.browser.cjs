// Use the LAN server. Four Rangers and similar 20-character names exercise
// seat identity and narrow layouts independent of hero art or name width.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';
const action=name=>'#panel [data-action="'+name+'"]';
const names=['North','Dawn','Dawn','South'].map(name=>name.padEnd(20,'W'));
// Two guests requested the same name and hero. Check the host's suffix.
const displayed=names.map((name,i)=>i===2?name.slice(0,18)+' 2':name);
const winners=[2,0,2];
const mistakes=(n,seat)=>seat===winners[n]?0:n+seat+1;

async function inspect(page,seat,lengths) {
  const panel=page.locator('#panel.results');
  const report=panel.locator('.series-report');
  await report.waitFor();
  assert.equal(await report.getAttribute('data-champion'),'2');
  assert.match(await panel.locator('#panel-title').textContent(),seat===2?/Series victory/:/Series defeat/);
  assert.equal(await report.locator('.champion-name').textContent(),displayed[2]);
  const players=await report.locator('.series-player').evaluateAll(rows=>rows.map(row=>({
    seat:Number(row.dataset.seat),name:row.textContent,wins:Number(row.querySelector('[data-label="Wins"]').textContent)
  })));
  const order=players.map(p=>p.seat);
  assert.deepEqual(order.slice(0,2),[2,0]);
  assert.deepEqual(order.slice(2).sort(),[1,3]);
  for(const p of players) {
    assert.ok(p.name.includes(displayed[p.seat]));
    assert.equal(p.wins,winners.filter(w=>w===p.seat).length);
  }
  const fits=async()=>assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1 &&
    document.documentElement.scrollWidth<=innerWidth+1),'Results overflow on seat '+seat);
  await fits();
  const maps=report.locator('details.map-round');
  assert.deepEqual(await maps.evaluateAll(rows=>rows.map(r=>Number(r.dataset.winner))),winners);
  assert.deepEqual(await maps.evaluateAll(rows=>rows.map(r=>Number(r.dataset.level))),[0,1,2]);
  const scores=[];
  for (let n=0;n<winners.length;n++) {
    const map=maps.nth(n);
    if (!await map.evaluate(el=>el.open)) await map.locator('summary').click();
    await map.locator('.map-player').first().waitFor();
    const rows=await map.locator('.map-player').evaluateAll(rows=>rows.map(row=>{
      const stat=key=>row.querySelector('[data-stat="'+key+'"]').textContent.trim();
      return {seat:Number(row.dataset.seat),hp:stat('hp'),speed:stat('wpm'),accuracy:stat('accuracy'),errors:stat('errors')};
    }));
    assert.deepEqual(rows.map(p=>p.seat).sort(),[0,1,2,3]);
    for (const row of rows) {
      assert.match(row.hp,/\d/);
      assert.match(row.speed,/\d/);
      // Rounds 1 and 3 share a winner. Different error counts prove their
      // rows are independent snapshots, even when both show the same hero.
      const expected=Math.floor(100*lengths[n]/(lengths[n]+mistakes(n,row.seat)));
      assert.equal(row.accuracy,expected+'%');
      assert.equal(Number(row.errors),mistakes(n,row.seat));
    }
    await fits();
    scores.push(rows);
  }
  await report.getByRole('button',{name:'Collapse all'}).click();
  assert.equal(await report.locator('.map-round[open]').count(),0);
  await report.getByRole('button',{name:'Expand all'}).click();
  assert.equal(await report.locator('.map-round[open]').count(),winners.length);
  return {order,scores};
}

async function run(browser) {
  const errors=[], pages=[], lengths=[];
  const all=fn=>Promise.all(pages.map(fn));
  let invite=url;
  for (const [seat,width] of [1280,360,320,768].entries()) {
    const page=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
    page.setDefaultTimeout(18000);
    page.on('pageerror',error=>errors.push(error.stack));
    await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
      hero:'ranger',sound:false,level:0,cutscenes:false
    })));
    await page.goto(invite);
    if (!seat) {
      await page.click('#multi');
      await page.click(action('clash'));
    }
    await page.fill('#nickname',names[seat]);
    await page.click(action(seat?'join':'host'));
    await page.waitForSelector('#panel.lobby');
    if (!seat) {
      invite=await page.inputValue('#link');
      await page.selectOption('#format','3');
      await page.selectOption('#countdownTime','0');
    }
    pages.push(page);
  }
  const host=pages[0];
  await host.waitForSelector('.seat:nth-child(4)');
  await host.click(action('start'));
  for (const [n,winner] of winners.entries()) {
    await all(page=>page.waitForFunction(round=>document.body.matches('.in-series.playing') &&
      document.querySelector('.series-label')?.textContent.startsWith('Round '+round+' '),n+1));
    const line=await host.textContent('#passage');
    lengths.push(line.length);
    // Only the winning seat types cleanly. Wait for the host's chase clock
    // before the other players submit, so their order does not decide first.
    await pages[winner].keyboard.type(line);
    await all(async (page,seat)=>{
      if (seat===winner) return;
      await page.waitForFunction(()=>!document.getElementById('duel-time').hidden);
      await page.keyboard.type('#'.repeat(mistakes(n,seat))+line);
    });
  }
  const reports=await all((page,seat)=>inspect(page,seat,lengths));
  for (const report of reports) assert.deepEqual(report,reports[0]);
  await host.click(action('lobby'));
  await all(page=>page.waitForSelector('#panel.lobby'));
  await host.click(action('leave'));
  assert.deepEqual(errors,[]);
  console.log('Four identical heroes, guest champion, synchronized three-map reports and responsive results passed');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {await run(browser);} finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
