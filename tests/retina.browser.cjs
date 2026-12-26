// Compare live artwork and input at the same combat times. Use an isolated
// local server for the control checkout. Screenshots never enter a timed run.
const {chromium}=require('playwright');
const {mkdir,writeFile}=require('node:fs/promises');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';
const output=process.env.CAPTURE_RETINA;
const baseline=process.env.RETINA_BASELINE==='1';

async function verify(browser,hero,level,dpr,fail=false) {
  const viewport=dpr===2 ? {width:1920,height:1080} : {width:3840,height:2160};
  const page=await browser.newPage({viewport,deviceScaleFactor:dpr});
  const errors=[],requested=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',r=>{if (r.url().includes('/assets/')) requested.push(new URL(r.url()).pathname);});
  await page.routeWebSocket(/.*/,s=>s.close());
  if (fail) await page.route('**/*-2x.webp*',route=>route.abort());
  await page.clock.install();
  await page.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{value:8,configurable:true}));
  await page.addInitScript(profile=>{
    if (!localStorage.getItem('typequest-v1')) localStorage.setItem('typequest-v1',JSON.stringify(profile));
  },
    {hero,level,unlocked:63,cutscenes:false,sound:false,shake:false,autoNext:false});
  await page.goto(url);
  assert.equal(await page.evaluate(()=>devicePixelRatio),dpr);
  await page.waitForSelector('#actor[data-art=sprite][data-arts=ready]',{state:'attached'});
  const dense=!baseline && !fail;
  const source=(level<2 ? 2172 : 1774)*(dense?2:1);
  if (!baseline) await page.waitForSelector('#actor[data-density="'+(dense?2:1)+'"]',{state:'attached'});
  await page.waitForSelector('#art[data-scene=hd][data-source-width="'+source+'"]');
  await page.evaluate(()=>document.fonts.ready);
  await page.click('#quote');
  await page.mouse.move(0,0);
  await page.waitForTimeout(700);
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+850));
  const before=await page.locator('#game').boundingBox();
  const text=await page.textContent('#passage');
  async function shot(key) {
    if (!output || fail) return;
    const bytes=await page.screenshot({scale:'device'});
    const dims=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
    assert.deepEqual(dims,[3840,2160],'Capture the actual display pixels');
    const name=(baseline?'before-':'')+hero+'-'+key+'.png';
    await writeFile(join(output,name),bytes);
  }
  await shot('idle');
  for (let i=0;i<8;i++) {
    if (i===5) await page.keyboard.press('ArrowLeft');
    await page.clock.fastForward(95);
    await page.keyboard.type(text[i]);
    assert.equal(Number(await page.getAttribute('#count','aria-valuenow')),i+1);
  }
  // Decode the guest off the input path while leaving the stroke clock anchored.
  await page.waitForTimeout(500);
  await page.clock.fastForward(570);
  await page.waitForTimeout(200);
  assert.ok(await page.getAttribute('#motes','data-team'));
  assert.equal(await page.getAttribute('#boss-hp','aria-valuenow'),String(text.length-8));
  assert.deepEqual(await page.locator('#game').boundingBox(),before);
  await shot('assist');
  const got=suffix=>requested.some(path=>path.endsWith('/'+suffix+'.webp'));
  for (const id of [hero,hero+'-arts']) {
    if (!baseline) assert.ok(got(id+'-2x'),'Missing 2× request for '+id);
    if (!dense) assert.ok(got(id),'No fallback for '+id);
  }
  if (!baseline) assert.ok(requested.some(path=>/scenes\/.*-2x\.webp$/.test(path)));
  if (!baseline && dpr===2) {
    await page.click('#heroes');
    await page.waitForSelector('#panel.heroes[open]');
    if (fail) assert.match(await page.locator('.hero-art').first().evaluate(el=>getComputedStyle(el).backgroundImage),/heroes\.webp/);
    else await page.waitForFunction(()=>getComputedStyle(document.querySelector('.hero-art')).backgroundImage.includes('heroes-2x.webp'));
  }
  if (!baseline && hero==='vanguard') {
    await page.evaluate(()=>{
      const profile=JSON.parse(localStorage.getItem('typequest-v1'));
      localStorage.setItem('typequest-v1',JSON.stringify({...profile,cutscenes:true}));
    });
    const fallback=fail && page.waitForRequest('**/cutins.webp',{timeout:8000});
    await page.reload();
    if (fail) {
      await fallback;
      assert.equal(await page.locator('#cut-in').evaluate(el=>el.style.getPropertyValue('--rune-art')),'');
    } else await page.waitForFunction(()=>document.querySelector('#cut-in').style.getPropertyValue('--rune-art').includes('cutins-2x.webp'));
    assert.ok(got('cutins-2x'));
  }
  assert.deepEqual(errors,[]);
  console.log(hero,dpr+'x',source+'px painting',fail?'blocked HD fallback':'live', 'input and HP 8/8');
  await page.close();
}

async function phone(browser) {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
  const requests=[];
  page.on('request',r=>{ if (r.url().includes('-2x.webp')) requests.push(r.url()); });
  await page.routeWebSocket(/.*/,s=>s.close());
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'deviceMemory',{value:8});
    localStorage.setItem('typequest-v1',JSON.stringify({hero:'ranger',level:0,sound:false,cutscenes:false}));
  });
  await page.goto(url);
  await page.waitForSelector('#actor[data-density="1"][data-arts=ready]',{state:'attached'});
  await page.waitForSelector('#art[data-source-width="2172"]');
  await page.tap('#quote');
  const text=await page.textContent('#passage');
  await page.keyboard.type(text.slice(0,5));
  await page.locator('#team-call .partner').first().tap();
  await page.keyboard.type(text.slice(5,8));
  await page.waitForSelector('#motes[data-team]',{state:'attached'});
  assert.equal(await page.getAttribute('#count','aria-valuenow'),'8');
  assert.deepEqual(requests,[]);
  await page.close();
  console.log('390px phone at DPR 3, touch call and 8/8 keys with native-sized base artwork');
}

(async()=>{
  if (output) await mkdir(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await verify(browser,'vanguard',0,2);
    await verify(browser,'ranger',4,1);
    await verify(browser,'arcanist',38,2);
    if (!baseline) {
      await verify(browser,'vanguard',0,2,true);
      await phone(browser);
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
