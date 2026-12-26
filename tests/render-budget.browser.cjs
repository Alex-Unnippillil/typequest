// Run separately from other tests. Keep the timed input below the length of
// level 39. See docs/DEVELOPMENT.md for headed GPU and frame-budget checks.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {parseArgs}=require('node:util');

const viewports={
  laptop:[1366,768,1],
  '4k':[3840,2160,1],
  phone:[390,844,1],
  hidpi:[1920,1080,2],
};
const {values:options}=parseArgs({options:{
  viewport:{type:'string'}, headed:{type:'boolean'}, channel:{type:'string'},team:{type:'boolean'},
  repeat:{type:'string',default:'1'},
  'require-gpu':{type:'boolean'}, 'min-fps':{type:'string'}, 'p95-ms':{type:'string'},
  'max-ms':{type:'string'},
}});

async function graphics(browser) {
  const cdp=await browser.newBrowserCDPSession();
  try {
    const {gpu}=await cdp.send('SystemInfo.getInfo');
    const renderer=gpu.auxAttributes?.glRenderer || gpu.devices[0]?.deviceString || 'unknown';
    const {gpu_compositing:compositing,'2d_canvas':canvas2D,rasterization}=gpu.featureStatus || {};
    console.log('Chromium',browser.version(),{renderer,compositing,canvas2D,rasterization});
    const software=/swiftshader|llvmpipe|softpipe|software|microsoft basic render|unknown/i.test(renderer);
    return !software && [compositing,canvas2D].every(s=>/^enabled($|_)/.test(s));
  } finally { await cdp.detach(); }
}

async function measure(page) {
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero:'arcanist',level:38,unlocked:63,sound:false,
  })));
  await page.goto(process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/');
  await page.waitForSelector('#arena[data-ready=true]');
  await page.waitForTimeout(1500);
  const metrics=await page.evaluate(async(team)=>{
    const text=document.querySelector('#passage').textContent;
    const input=document.querySelector('#capture');
    const press=key=>input.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
    const battle=document.querySelector('#motes canvas').getContext('2d');
    // Observe the existing foreground paint boundary, not every scheduled
    // callback. Multiple clears during the same display tick count only once.
    // Reading pixels or forcing presentation here would stall the GPU.
    const clear=battle.clearRect;
    const paints=[],ticks=[],dispatch=[];
    let firstClear;
    battle.clearRect=function(...args) {
      firstClear ??= performance.now();
      const now=document.timeline.currentTime;
      if (now!==null && now!==paints.at(-1)) paints.push(now);
      return clear.apply(this,args);
    };
    let keys=0,request;
    function tick(now) {
      ticks.push(now);
      request=requestAnimationFrame(tick);
    }
    const start=performance.now();
    request=requestAnimationFrame(tick);
    for(let i=0;i<3;i++) press('#');
    const missBurstMs=performance.now()-start;
    const typing=setInterval(()=>{
      if (team && keys===6) press('ArrowLeft');
      if (team && keys===21) press('ArrowRight');
      const before=performance.now();
      press(text[keys++]);
      dispatch.push(performance.now()-before);
    },95);
    await new Promise(resolve=>setTimeout(resolve,4400));
    clearInterval(typing);
    cancelAnimationFrame(request);
    const elapsed=performance.now()-start;
    delete battle.clearRect;
    function cadence(times) {
      const gaps=times.slice(1).map((time,i)=>time-times[i]);
      const firstSecond=gaps.filter((_,i)=>times[i]<start+1000);
      gaps.sort((a,b)=>a-b);
      const percentile=q=>gaps[Math.ceil(q*gaps.length)-1];
      return {
        frames:times.length, fps:times.length*1000/elapsed,
        medianMs:percentile(.50), p95Ms:percentile(.95), maxMs:gaps.at(-1),
        over25ms:gaps.filter(ms=>ms>25).length,
        openingMs:Math.max(0,...firstSecond),
      };
    }
    dispatch.sort((a,b)=>a-b);
    return {
      inputP95:dispatch[Math.ceil(.95*dispatch.length)-1],
      missBurstMs, firstClearMs:firstClear-start,
      keys, damage:text.length-Number(document.querySelector('#boss-hp').getAttribute('aria-valuenow')),
      calls:document.querySelectorAll('.partner.used').length,
      viewport:[innerWidth,innerHeight,devicePixelRatio],
      raf:cadence(ticks), battle:cadence(paints),
    };
  },!!options.team);
  assert.deepEqual(errors,[]);
  if (options.team) assert.equal(metrics.calls,2,'Both allies should have fired during the benchmark');
  assert.equal(metrics.keys,metrics.damage);
  assert.ok(metrics.keys>0 && metrics.raf.frames>1);
  assert.ok(metrics.battle.frames>1,'No active battle paints. Check motion settings and #motes.');
  return metrics;
}

async function main() {
  const repeat=Number(options.repeat);
  assert.ok(Number.isSafeInteger(repeat) && repeat>=1,'--repeat requires a positive integer.');
  const selected=options.viewport ? [options.viewport] : ['laptop','4k','phone'];
  for(const name of selected) assert.ok(Object.hasOwn(viewports,name),'Choose laptop, 4k, phone or hidpi.');
  for(const key of ['min-fps','p95-ms','max-ms']) if(options[key]!==undefined) {
    const n=Number(options[key]);
    assert.ok(Number.isFinite(n) && n>0,'--'+key+' requires a positive number.');
  }
  const browser=await chromium.launch({
    headless:!options.headed,
    ...(options.channel ? {channel:options.channel} : {executablePath:process.env.CHROMIUM_PATH}),
  });
  try {
    const report=[],failures=[];
    // Use a clean page and storage each time. Keep the graphics process
    // alive so the first launch can be compared with subsequent runs.
    for(let run=1;run<=repeat;run++) for(const name of selected) {
      const [width,height,dpr]=viewports[name];
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr});
      const {keys,damage,viewport,raf,battle,inputP95,firstClearMs,missBurstMs}=await measure(page);
      assert.deepEqual(viewport,viewports[name]);
      await page.close();
      for(const [loop,m] of Object.entries({raf,battle})) {
        report.push({run,width,height,dpr,loop,keys,damage,frames:m.frames,
          fps:m.fps.toFixed(2),medianMs:m.medianMs.toFixed(2),p95Ms:m.p95Ms.toFixed(2),
          maxMs:m.maxMs.toFixed(2),over25ms:m.over25ms,inputP95ms:inputP95.toFixed(2),
          openingMs:m.openingMs.toFixed(2),firstClearMs:firstClearMs.toFixed(2),missBurstMs:missBurstMs.toFixed(2)});
      }
      if (battle.fps<Number(options['min-fps'])) failures.push(name+' below minimum battle FPS');
      if (battle.p95Ms>Number(options['p95-ms'])) failures.push(name+' exceeds battle p95 budget');
      if (Math.max(firstClearMs,battle.maxMs)>Number(options['max-ms'])) failures.push(name+' exceeds maximum battle gap');
    }
    console.table(report);
    const accelerated=await graphics(browser);
    if (options['require-gpu'] && !accelerated) failures.push('Hardware compositing and accelerated Canvas 2D not confirmed');
    if (failures.length) throw new Error(failures.join(' / '));
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
