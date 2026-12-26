// Start npm start for a local check. TYPEQUEST_URL may point to a Pages
// project directory. CAPTURE_PAGES selects a local evidence directory.
const assert=require('node:assert/strict');
const {mkdir,mkdtemp,readFile,writeFile}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const {join,resolve}=require('node:path');
const {chromium}=require('playwright');

const url=new URL(process.env.TYPEQUEST_URL || 'http://localhost:8080/');
assert.ok(/^https?:$/.test(url.protocol) && !url.username && !url.password);
url.hash=url.search=''; // Ignore room invites, challenges and level overrides.
if (!url.pathname.endsWith('/') && !url.pathname.endsWith('/index.html')) url.pathname+='/';
const base=new URL('./',url);
const viewport={width:1920,height:1080};

// Check both single exports and both halves of one paired export.
const cases=[
  ['vanguard',1,'01'],
  ['arcanist',2,'02'],
  ['ranger',39,'39-40'],
  ['vanguard',40,'39-40'],
];

async function inspect(browser,dir,[hero,level,scene]) {
  const context=await browser.newContext({viewport,deviceScaleFactor:2,serviceWorkers:'block'});
  const errors=[],images=[],captures=[];
  try {
    // Routing disables the HTTP cache. Only allow the site's static GETs.
    // Never connect to multiplayer relays or send scores, forms or beacons.
    await context.routeWebSocket(/.*/,socket=>socket.close());
    await context.route('**/*',route=>{
      const request=route.request(),target=new URL(request.url());
      const path=target.pathname.slice(base.pathname.length);
      if (request.method()==='GET' && target.origin===base.origin && target.pathname.startsWith(base.pathname) &&
          (!path || path==='index.html' || /^[\w./-]+\.(js|css|woff2?|webp|svg|png|avif|wav|mp3)$/.test(path)))
        return route.continue();
      errors.push('Blocked '+request.method()+' '+target.pathname);
      return route.abort();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(60000);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',response=>{
      const path=new URL(response.url()).pathname.slice(base.pathname.length);
      if (/^assets\/(scenes\/)?[\w-]+\.webp$/.test(path)) images.push({path,response});
    });
    await page.addInitScript(profile=>{
      // Exercise the capable-desktop path even on a memory-limited CI host.
      Object.defineProperty(navigator,'deviceMemory',{value:8,configurable:true});
      localStorage.setItem('typequest-v1',JSON.stringify(profile));
    },{hero,level:level-1,unlocked:level-1,sound:false,cutscenes:false,autoNext:false});
    const navigation=await page.goto(url.href,{waitUntil:'domcontentloaded'});
    assert.equal(navigation.status(),200);
    assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio]),[1920,1080,2]);
    await page.waitForSelector('#actor[data-hero="'+hero+'"][data-art=sprite][data-arts=ready]');
    assert.equal(await page.getAttribute('#actor','data-density'),'2');
    const source=level<=2 ? 4344 : 3548;
    await page.waitForSelector('#art[data-scene=hd][data-source-width="'+source+'"]');
    await page.waitForSelector('#arena[data-ready=true]');
    await page.evaluate(()=>document.fonts.ready);
    // Observe the actual loader. Do not fetch or warm anything in the test.
    const loaded=await page.evaluateHandle(async()=>{
      const {poseImage}=await import('./poses.js');
      const {spriteDensity}=await import('./sprite-manifest.js');
      return name=>{
        const image=poseImage(name);
        if (!image) return false;
        if (spriteDensity(image)!==2) throw Error('Unexpected fallback on '+name);
        return true;
      };
    });
    const names=[hero,hero+'-arts',hero+'-spirit'];
    const waitForPlates=()=>page.waitForFunction(({names,loaded})=>names.every(loaded),{names,loaded});
    await waitForPlates();
    await page.click('#quote');
    await page.mouse.move(0,0);
    await page.waitForSelector('#actor[data-action=idle]');
    const text=await page.textContent('#passage');
    const {quotes}=await import('../quotes.js');
    assert.equal(text,quotes[level-1].text,'Expected the selected historical passage');
    const capture=async state=>{
      const file=String(level).padStart(2,'0')+'-'+hero+'-'+state+'.png';
      const bytes=await page.screenshot({path:join(dir,file),scale:'device'});
      assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[3840,2160]);
      captures.push(file);
    };
    await capture('idle');
    const checkProgress=async cursor=>{
      assert.equal(await page.getAttribute('#count','aria-valuenow'),String(cursor));
      assert.equal(await page.getAttribute('#boss-hp','aria-valuenow'),String(text.length-cursor));
    };
    await page.keyboard.type(text.slice(0,5));
    await checkProgress(5);
    assert.equal(await page.getAttribute('#team-call','data-phase'),'ready');
    let round;
    if (level===1) {
      await page.keyboard.press('ArrowLeft');
      await checkProgress(5);
      names.push('arcanist','arcanist-arts');
      await waitForPlates();
      for (let i=5;i<8;i++) {
        await page.keyboard.type(text[i]);
        await checkProgress(i+1);
        assert.equal(await page.locator('.link-beats .lit').count(),i-4);
      }
      await page.waitForSelector('#motes[data-team="Eclipse Blade"]',{state:'attached'});
      await page.waitForSelector('#actor[data-action=link]');
      // Choose a mid-flight frame for the screenshot. No cadence thresholds.
      await page.waitForTimeout(460);
      await capture('assist');
      await page.keyboard.type(text.slice(8),{delay:75});
      await page.waitForSelector('#panel.results[open] #boss-win');
      await checkProgress(text.length);
      const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('typequest-v1')));
      assert.deepEqual(saved.teams,{eclipse:1});
      assert.equal(saved.plays,1);
      assert.equal(saved.history[0].mode,'solo');
      assert.equal(saved.history[0].accuracy,100);
      assert.ok(saved.xp>0 && saved.unlocked===1);
      round={mode:saved.history[0].mode,accuracy:saved.history[0].accuracy,teams:saved.teams,xp:saved.xp};
      await capture('results');
    }
    // Validate the game's real network payloads, including any prefetched
    // scene. A separate request could succeed despite a stale page cache.
    const assets={};
    for (const {path,response} of images) {
      assert.equal(response.status(),200,path);
      const bytes=await response.body();
      assert.ok(bytes.equals(await readFile(join(__dirname,'..',path))),'Stale or different '+path);
      assets[path]=bytes.length;
    }
    for (const id of [...names,'scenes/'+scene]) {
      const path='assets/'+id+'-2x.webp';
      assert.ok(assets[path],'No browser response for '+path);
    }
    assert.deepEqual(errors,[]);
    console.log(hero,'level',level,Object.keys(assets).length,'matching WebPs',captures.join(', '));
    return {hero,level,source,captures,assets,keys:level===1 ? text.length : 5,round};
  } finally { await context.close(); }
}

(async()=>{
  const dir=process.env.CAPTURE_PAGES ? resolve(process.env.CAPTURE_PAGES) :
    await mkdtemp(join(tmpdir(),'typequest-pages-'));
  await mkdir(dir,{recursive:true});
  console.log('Local evidence',dir);
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-gpu']});
  try {
    const reports=[];
    for (const scenario of cases) reports.push(await inspect(browser,dir,scenario));
    await writeFile(join(dir,'pages.json'),JSON.stringify({url,viewport,dpr:2,reports},null,2)+'\n');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
