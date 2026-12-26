// Two isolated guest profiles and real LAN transport. Run with npm start.
// Optionally set CAPTURE_SERIES to a temporary directory for visual review.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';
const action=name=>'#panel [data-action="'+name+'"]';
const names={vanguard:'Phoenix Requiem',arcanist:'Astral Collapse',ranger:'Jade Tempest'};
const errors=[];
async function shot(page,name) {
  if (!process.env.CAPTURE_SERIES) return;
  const session=await page.context().newCDPSession(page);
  const {data}=await session.send('Page.captureScreenshot',{format:'webp',quality:93});
  fs.writeFileSync(process.env.CAPTURE_SERIES+'/'+name+'.webp',Buffer.from(data,'base64'));
  await session.detach();
}
async function seat(browser,hero,mobile=false) {
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>{errors.push(e.stack); console.error(e.stack);});
  page.on('console',m=>{if (/Skipping finisher/.test(m.text())) errors.push(m.text());});
  await page.addInitScript(hero=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero,sound:false,level:0,cutscenes:true,autoNext:false
  })),hero);
  return page;
}
async function run(browser) {
  const a=await seat(browser,'ranger');
  const b=await seat(browser,'arcanist',true);
  const players=[a,b];
  const both=fn=>Promise.all(players.map(fn));
  await a.goto(url);
  await a.click('#multi');
  await a.fill('#nickname','Jade');
  await a.locator('label:has([name=format][value="3"])').click();
  await shot(a,'series-menu');
  await a.click(action('host'));
  await a.waitForSelector('#link');
  const invite=await a.inputValue('#link');
  assert.equal(await a.inputValue('#format'),'3');
  await a.selectOption('#countdownTime','0');
  await b.goto(invite);
  await b.fill('#nickname','Lyra');
  await b.click(action('join'));
  await a.waitForSelector('.seat:nth-child(2)');
  await b.waitForSelector('.room-passage:has-text("Best of 3")');
  await a.click(action('start'));
  const rounds=[];
  async function round(n,who,score,champion=false,skip=false) {
    if (n===1) rounds.length=0;
    const other=who===a ? b : a;
    await both(p=>p.waitForFunction(n=>document.body.matches('.in-series.playing') &&
      document.querySelector('.series-label')?.textContent.startsWith('Round '+n+' '),n));
    rounds.push({winner:who===a?'0':'1',author:await a.textContent('#author')});
    const hero=await who.getAttribute('#actor','data-hero');
    const line=await a.textContent('#passage');
    assert.equal(await b.textContent('#passage'),line);
    const expected=score.map((x,i)=>String(x-Number(players[i]===who)));
    for (const p of players) {
      const wins=await p.locator('#race .round-tally').evaluateAll(el=>el.map(e=>e.dataset.wins));
      assert.deepEqual(wins,expected);
      assert.equal(await p.locator('.duel-fx').count(),0);
    }
    if (n===3 && champion) {
      await a.waitForSelector('.series-label:has-text("Decider")');
      await Promise.all([shot(a,'decider'),shot(b,'decider-phone')]);
    }
    await who.keyboard.type(line);
    await other.waitForFunction(()=>document.querySelector('#byline').textContent.includes('Target'));
    await other.keyboard.type(line);
    await both(async p=>{
      await p.waitForSelector('#landscape[data-finish="'+hero+'"]');
      assert.equal(await p.getAttribute('#landscape','data-winner'),p===who?'left':'right');
      assert.equal(await p.textContent('.finish-title b'),names[hero]);
      assert.equal(await p.locator('#panel.results').count(),0);
    });
    if (skip) {
      await a.keyboard.press('Enter');
      await a.waitForSelector('.duel-fx',{state:'detached'});
      assert.equal(await b.locator('.duel-fx').count(),1);
    } else if (process.env.CAPTURE_SERIES) {
      await a.waitForTimeout(455);
      await Promise.all([shot(a,hero+'-'+n),shot(b,hero+'-phone-'+n)]);
    }
    const root=champion?'#panel.results':'#round-results';
    await both(async p=>{
      await p.waitForSelector(root+(champion?' .series-report':' .duel-series'));
      if (champion) {
        const report=p.locator(root+' .series-report');
        assert.equal(await report.getAttribute('data-champion'),who===a?'0':'1');
        assert.equal(await report.locator('.champion-name').textContent(),who===a?'Jade':'Lyra');
        assert.equal(await report.locator('.champion-score').textContent(),score.slice().sort((a,b)=>b-a).join('–'));
        assert.match(await p.textContent('#panel-title'),who===p ? /Series victory/ : /Series defeat/);
        assert.deepEqual(await report.locator('.map-round').evaluateAll(list=>list.map(el=>({
          winner:el.dataset.winner,author:el.querySelector('.map-name b').textContent
        }))),rounds);
        assert.equal(await report.locator('.map-preview').count(),n*2);
        assert.equal(await report.locator('.series-player em').count(),1);
        assert.equal(await report.locator('.map-runes strong').count(),n===5 ? n*3 : 0);
        assert.ok(await p.locator(root).evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      } else {
        assert.deepEqual(await p.locator(root+' .duel-series b').allTextContents(),score.map(String));
        assert.equal(await p.locator(root+' .duel-place').first().getAttribute('data-seat'),who===a?'0':'1');
      }
      assert.equal(await p.locator('.duel-fx').count(),0);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if (!champion) {
        assert.match(await p.textContent('#interlude .waiting>small'),/Next up/);
        assert.match(await p.textContent('#round-results .duel-place small'),/accuracy/);
      }
    });
    if (n===1 || champion) {
      if (champion) await a.waitForTimeout(930);
      await Promise.all([shot(a,'round-'+n),shot(b,'round-phone-'+n)]);
    }
    if (champion) {
      const stats=await both(async p=>{
        const toggle=p.locator('.map-toggle');
        await toggle.click();
        await p.waitForSelector('.map-toggle:has-text("Collapse all")');
        assert.equal(await p.locator('details.map-round[open]').count(),n);
        const all=await p.locator('.map-player').evaluateAll(rows=>rows.map(row=>
          [row.dataset.seat,...Array.from(row.querySelectorAll('[data-stat]'),s=>s.textContent)]));
        assert.equal(all.length,n*2);
        assert.ok(await p.locator(root).evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await toggle.click();
        assert.equal(await p.locator('.map-round[open]').count(),0);
        return all;
      });
      assert.deepEqual(stats[0],stats[1]);
    }
    console.log(hero,score.join('–'),champion?'champion':'round won');
  }
  await round(1,b,[0,1]);
  await round(2,a,[1,1],false,true);
  await round(3,a,[2,1],true);
  await a.click(action('retry'));
  await both(async p=>{
    await p.waitForSelector('body.playing .series-label:has-text("Round 1")',{state:'attached'});
    await p.waitForSelector(p===a ? '.series-label' : '.series-short');
    assert.deepEqual(await p.locator('#race .round-tally').evaluateAll(el=>el.map(t=>t.dataset.wins)),['0','0']);
    assert.equal(await p.textContent('#author'),'Marcus Aurelius');
  });
  await a.click('#restart');
  await a.click(action('lobby'));
  assert.equal(await a.inputValue('#link'),invite);
  await a.selectOption('#mode','clash');
  await a.selectOption('#format','5');
  await a.click('#room-vanguard');
  await b.waitForSelector('.room-passage:has-text("Best of 5")');
  await a.click(action('start'));
  await b.waitForSelector('body.in-clash.playing');
  await round(1,a,[1,0]);
  await round(2,b,[1,1]);
  await round(3,a,[2,1]);
  await round(4,b,[2,2],false,true);
  await round(5,b,[2,3],true);
  await a.click(action('lobby'));
  await a.selectOption('#mode','coop');
  assert.equal(await a.locator('#format').count(),0);
  assert.equal(await a.inputValue('#link'),invite);
  await a.click(action('leave'));
  assert.deepEqual(errors,[]);
  console.log('Both views, all three finishers, local skip, rematch reset and same room passed');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {await run(browser);} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
