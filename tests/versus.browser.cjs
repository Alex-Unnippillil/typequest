// Use a real LAN server and isolated browser storage per player. This script
// never submits a public leaderboard score and doesn't require a relay.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';
const action=name=>'#panel [data-action="'+name+'"]';
const hero=id=>'#room-'+id;
const errors=[];

async function session(browser,address,name,choice,mobile=false) {
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
  page.setDefaultTimeout(11000);
  page.on('pageerror',error=>{errors.push(name+' '+error.stack);console.error(error.stack);});
  if (address===url) await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero:'arcanist',sound:false,level:0,cutscenes:false
  })));
  await page.goto(address);
  if (address===url) await page.click('#multi');
  else await page.waitForSelector('#panel.invitePrompt');
  await page.fill('#nickname',name);
  await page.click(hero(choice));
  await page.click(action(address===url ? 'host':'join'));
  await page.waitForSelector('#panel.lobby');
  return page;
}
async function expectHP(page,side,value) {
  await page.waitForFunction(([side,value])=>document.querySelectorAll('.life')[side]?.getAttribute('aria-valuenow')===String(value),[side,value]);
}
const passage=page=>page.textContent('#passage');
const capture=async(page,name)=>{
  if (!process.env.CAPTURE_VERSUS) return;
  if (name.includes('results')) await page.waitForTimeout(1050);
  const cdp=await page.context().newCDPSession(page);
  const {data}=await cdp.send('Page.captureScreenshot',{format:'webp',quality:93});
  fs.writeFileSync(process.env.CAPTURE_VERSUS+'/'+name+'.webp',Buffer.from(data,'base64'));
  await cdp.detach();
};
async function start(host,pages) {
  await host.waitForFunction(n=>document.querySelectorAll('.seat').length===n,pages.length);
  await host.click(action('start'));
  await Promise.all(pages.map(p=>p.waitForSelector('body.playing #game')));
}
async function results(pages) {
  const snapshots=await Promise.all(pages.map(async p=>{
    await p.waitForSelector('#panel.results .duel-results');
    assert.ok(await p.locator('#panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    return p.locator('.duel-place').evaluateAll(rows=>rows.map(el=>[el.dataset.seat,el.querySelector('strong').textContent]));
  }));
  for (const snapshot of snapshots) assert.deepEqual(snapshot,snapshots[0]);
  return snapshots[0];
}

async function run(browser) {
  const a=await session(browser,url,'Ember','vanguard');
  await a.selectOption('#countdownTime','0');
  const invite=await a.inputValue('#link');
  assert.ok(invite.includes('#room='));
  const b=await session(browser,invite,'Sylvan','ranger',true);
  await a.waitForFunction(()=>document.querySelectorAll('.seat').length===2);
  await capture(a,'vs-lobby');
  await start(a,[a,b]);
  const line=await passage(a);
  assert.equal(await passage(b),line);
  for (const [p,self,other] of [[a,'vanguard','ranger'],[b,'ranger','vanguard']]) {
    assert.equal(await p.getAttribute('#actor','data-hero'),self);
    assert.equal(await p.getAttribute('#rival-actor','data-hero'),other);
    assert.equal(await p.isVisible('#boss-hud'),false);
    assert.equal(await p.isVisible('#rival-actor'),true);
    assert.equal(await p.isVisible('#versus-hud'),true);
    await expectHP(p,0,1000);
    await p.evaluate(()=>{
      window.attacks=[];
      const rival=document.querySelector('#rival-actor');
      new MutationObserver(()=>window.attacks.push(rival.dataset.action)).observe(rival,{attributeFilter:['data-action']});
    });
  }
  await a.keyboard.type(line.slice(0,8));
  await expectHP(b,0,1000-Math.round(350*8/line.length));
  await a.keyboard.press('Backspace');
  await expectHP(b,0,1000-Math.round(350*7/line.length));
  await a.keyboard.type('!');
  await expectHP(b,1,350+Math.round(650*(line.length/(line.length+1))**6));
  await a.keyboard.press('Backspace');
  await Promise.all([a.keyboard.type(line.slice(7,24),{delay:65}),b.keyboard.type(line.slice(0,21),{delay:70})]);
  for (const p of [a,b]) {
    await p.waitForFunction(()=>window.attacks.some(move=>move!=='idle'));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.ok(await p.evaluate(()=>['power','stage-art'].every(id=>
      document.getElementById(id).getBoundingClientRect().bottom<=document.querySelector('#game').getBoundingClientRect().top)),'Ability covered the race');
  }
  await Promise.all([capture(a,'vs-arena'),capture(b,'vs-phone')]);
  assert.equal(await b.textContent('#rival-power small'),await a.textContent('#charge'));
  assert.equal(await a.textContent('#rival-power small'),await b.textContent('#charge'));
  await a.keyboard.type('!!!!!!!!');
  await a.keyboard.type(line.slice(24));
  await b.waitForFunction(()=>!document.querySelector('#duel-time').hidden);
  await capture(b,'vs-chase');
  await b.keyboard.type(line.slice(21));
  const order=await results([a,b]);
  assert.equal(order[0][0],'1','The clean guest should beat a faster host with many errors');
  await Promise.all([capture(a,'vs-results'),capture(b,'vs-results-phone')]);
  assert.equal(await b.evaluate(()=>JSON.parse(localStorage.getItem('typequest-v1')).wins),1);
  assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('typequest-v1')).wins),0);
  console.log('Duel, input, undo, damage, animated rivals, pace chase and both result screens passed',order);
  await a.click(action('retry'));
  await Promise.all([a,b].map(p=>p.waitForSelector('body.playing #game')));
  await expectHP(a,0,1000);
  await expectHP(b,0,1000);
  await a.keyboard.type(line);
  await b.waitForFunction(()=>!document.querySelector('#duel-time').hidden);
  await b.keyboard.type(line);
  assert.equal((await results([a,b]))[0][0],'0');
  assert.deepEqual(await a.locator('.duel-series b').allTextContents(),['1','1']);
  await a.click(action('lobby'));
  await a.waitForSelector('#link');
  if (process.env.VERSUS_TIMEOUT) {
    const saved=()=>b.evaluate(()=>{
      const {xp,plays,wins}=JSON.parse(localStorage.getItem('typequest-v1'));
      return [xp,plays,wins];
    });
    const before=await saved();
    await start(a,[a,b]);
    await b.keyboard.press('F2');
    await b.keyboard.type(line.slice(0,4));
    await a.keyboard.type(line);
    await b.waitForSelector('#duel-time');
    await b.waitForSelector('.duel-place.self strong:has-text("DNF")',{timeout:42000});
    await results([a,b]);
    assert.deepEqual(await saved(),before);
    await a.click(action('lobby'));
    await a.check('#continuous');
    await start(a,[a,b]);
    await b.keyboard.press('F2');
    await Promise.all([a,b].map(p=>p.keyboard.type(line)));
    await a.waitForSelector('#round-results .duel-series');
    await Promise.all([a,b].map(p=>p.waitForSelector('body.playing #author:has-text("Laozi")')));
    await expectHP(a,0,1000);
    await expectHP(b,0,1000);
    assert.equal(await a.locator('#round-results .duel-place').count(),0);
    await a.click('#restart');
    await a.click(action('lobby'));
    await a.uncheck('#continuous');
    await a.selectOption('#partyLevel','0');
    console.log('Timeout, focus mode, partial record exclusion, and continuous advancement passed');
  }
  assert.equal(await a.inputValue('#link'),invite);
  const c=await session(browser,invite,'Nova','arcanist');
  const d=await session(browser,invite,'Echo','ranger',true);
  const party=[a,b,c,d];
  await start(a,party);
  await a.click('#race [data-watch="2"]');
  assert.equal(await a.getAttribute('#rival-actor','data-hero'),'arcanist');
  await c.keyboard.type(line.slice(0,10));
  await expectHP(a,0,1000-Math.round(350*10/line.length));
  await b.keyboard.type(line.slice(0,5));
  await expectHP(a,0,1000-Math.round(350*10/line.length));
  await capture(b,'vs-four-phone');
  await Promise.all(party.map((p,i)=>p.keyboard.type(line.slice([0,5,10,0][i]))));
  await results(party);
  console.log('Rematch, same invite, 4 seats, spectator switching, shared guard cap and identical results passed');
  await a.click(action('lobby'));
  await a.selectOption('#mode','clash');
  await start(a,party);
  await a.click('#race [data-watch="3"]');
  assert.equal(await a.getAttribute('#rival-actor','data-hero'),'ranger');
  await d.keyboard.type(line.slice(0,13));
  await a.waitForSelector('.fighter:last-child [data-mark=held]');
  await b.waitForSelector('.fighter:first-child [data-mark=lost]');
  await a.click('#race [data-watch="1"]');
  await a.waitForSelector('.fighter:last-child [data-mark=lost]');
  await Promise.all(party.map((p,i)=>p.keyboard.type(line.slice(i===3?13:0))));
  await results(party);
  for (const p of party) {
    assert.equal(await p.locator('.duel-place[data-seat="3"] .clash-gems i:first-child').getAttribute('data-mark'),'held');
  }
  console.log('Four-player clash standings and spectator change passed');
  await a.click(action('lobby'));
  await a.selectOption('#mode','coop');
  await start(a,party);
  const parts=await Promise.all(party.map(passage));
  assert.equal(parts.join(' '),line);
  for (const p of party) {
    assert.ok(!await p.isVisible('#versus-hud'));
    assert.ok(await p.isVisible('#boss-hud'));
    assert.ok(!await p.isVisible('#rival-actor'));
  }
  await Promise.all(party.map((p,i)=>p.keyboard.type(parts[i])));
  await Promise.all(party.map(p=>p.waitForSelector('#panel.results .standings')));
  await a.click(action('leave'));
  await a.waitForSelector('#panel',{state:'hidden'});
  assert.equal(await a.textContent('#battle-score small'),'Score');
  assert.equal(await a.isVisible('#boss-hud'),true);
  assert.deepEqual(errors,[]);
  console.log('Four-player co-op, room exit and solo restoration passed');
}
// A real invite, including a first-time guest. Deliberately reverse a capture,
// then verify that a repaired mistake cannot reclaim the second rune.
async function clash(browser) {
  const a=await browser.newPage({viewport:{width:1440,height:900}});
  a.on('pageerror',e=>errors.push(e.stack));
  await a.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero:'ranger',sound:false,level:0,cutscenes:true
  })));
  await a.goto(url);
  await a.click('#multi');
  await a.fill('#nickname','Jade');
  await a.click(action('clash'));
  assert.equal(await a.inputValue('#nickname'),'Jade');
  await capture(a,'clash-menu');
  await a.click(action('host'));
  await a.waitForSelector('#link');
  assert.equal(await a.inputValue('#mode'),'clash');
  const invite=await a.inputValue('#link');
  const b=await session(browser,invite,'Lyra','arcanist',true);
  const pages=[a,b];
  await a.waitForSelector('.seat:nth-child(2)');
  assert.match(await b.textContent('.room-rules'),/20 guard/);
  await a.click(action('start'));
  await Promise.all(pages.map(p=>p.waitForSelector('.faceoff .faceoff-slot')));
  const line=await passage(a);
  await a.keyboard.type(line[0]);
  await a.waitForTimeout(510);
  await Promise.all([capture(a,'clash-intro'),capture(b,'clash-intro-phone')]);
  for (const p of pages) {
    await p.waitForSelector('body.in-clash.playing');
    assert.equal(await p.locator('.faceoff').count(),0);
    assert.equal(await p.locator('#versus-hud [data-mark=open]').count(),6);
    await expectHP(p,0,1000);
  }
  const first=line.indexOf('happiness')+9, second=line.indexOf('life')+4;
  const mark=(p,side,slot,state)=>p.waitForSelector('.fighter:'+side+'-child .clash-gems i:nth-child('+slot+')[data-mark='+state+']');
  await a.keyboard.type(line.slice(0,first-1),{delay:65});
  await b.keyboard.type(line.slice(0,first-1),{delay:65});
  await a.keyboard.type(line[first-1]);
  await mark(b,'last',1,'held');
  await expectHP(b,0,980-Math.round(290*first/line.length));
  await b.keyboard.type(line[first-1]);
  await mark(b,'first',1,'lost');
  await a.keyboard.press('Backspace');
  await mark(a,'last',1,'held');
  await mark(b,'first',1,'held');
  await a.keyboard.type(line[first-1]);
  await mark(a,'first',1,'lost');
  await Promise.all([a.keyboard.type(line.slice(first,second-1),{delay:77}),
    b.keyboard.type(line.slice(first,second-1),{delay:88})]);
  await b.keyboard.type('!'+line[second-1]);
  await mark(a,'last',2,'miss');
  await b.keyboard.press('Backspace');
  await b.keyboard.type(line[second-1]);
  await a.keyboard.type(line[second-1]);
  await mark(a,'first',2,'held');
  await mark(b,'last',2,'held');
  await Promise.all([capture(a,'clash-arena'),capture(b,'clash-phone')]);
  await a.keyboard.type(line.slice(second));
  await b.waitForFunction(()=>document.getElementById('byline').textContent.includes('Target'));
  await b.keyboard.type(line.slice(second));
  const order=await results(pages);
  assert.deepEqual(order[0],['0','980 HP']);
  for (const p of pages) {
    assert.equal(await p.locator('.duel-place[data-seat="0"] [data-mark=held]').count(),2);
    assert.equal(await p.locator('.duel-place[data-seat="1"] [data-mark=miss]').count(),1);
    assert.deepEqual(await p.locator('.duel-series b').allTextContents(),['1','0']);
  }
  await Promise.all([capture(a,'clash-results'),capture(b,'clash-results-phone')]);
  await a.click(action('lobby'));
  await a.selectOption('#mode','versus');
  await a.selectOption('#countdownTime','0');
  assert.equal(await a.inputValue('#link'),invite);
  await start(a,pages);
  for (const p of pages) {
    assert.equal(await p.locator('.in-clash,.faceoff,.clash-gems').count(),0);
    await expectHP(p,0,1000);
  }
  assert.deepEqual(errors,[]);
  await Promise.all(pages.map(p=>p.close()));
  console.log('Rune Clash intro, two-way capture, undo, persistent misses, HP, results and return to classic passed');
}

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
    await clash(browser);
    if (!process.env.CLASH_ONLY) await run(browser);
  }
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
