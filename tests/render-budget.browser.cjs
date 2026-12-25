// Reproducible end-to-end cadence check. Run separately from other tests
// on the local server. Keep the total below the length of level 39.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

async function measure(page) {
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero:'arcanist',level:38,unlocked:63,sound:false,
  })));
  await page.goto(process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/');
  await page.waitForSelector('#arena[data-ready=true]');
  await page.waitForTimeout(1500);
  const metrics=await page.evaluate(async()=>{
    const text=document.querySelector('#passage').textContent;
    const input=document.querySelector('#capture');
    const press=key=>input.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
    let keys=0,frames=0;
    const start=performance.now();
    const gaps=[];
    let request,previous;
    function tick(now) {
      if (previous!==undefined) gaps.push(now-previous);
      previous=now;
      frames++;
      request=requestAnimationFrame(tick);
    }
    request=requestAnimationFrame(tick);
    for(let i=0;i<3;i++) press('#');
    const typing=setInterval(()=>press(text[keys++]),95);
    await new Promise(resolve=>setTimeout(resolve,4400));
    clearInterval(typing);
    cancelAnimationFrame(request);
    const elapsed=performance.now()-start;
    gaps.sort((a,b)=>a-b);
    const percentile=q=>gaps.length ? gaps[Math.ceil(q*gaps.length)-1].toFixed(1) : 'n/a';
    return {
      keys, damage:text.length-Number(document.querySelector('#boss-hp').getAttribute('aria-valuenow')),
      frames, fps:(frames*1000/elapsed).toFixed(1),
      medianMs:percentile(.50), p95Ms:percentile(.95),
    };
  });
  assert.deepEqual(errors,[]);
  assert.equal(metrics.keys,metrics.damage);
  assert.ok(metrics.keys>0 && metrics.frames>1);
  return metrics;
}

async function main() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const report=[];
    for (const [width,height] of [[1366,768],[3840,2160],[390,844]]) {
      const page=await browser.newPage({viewport:{width,height}});
      report.push({width,height,...await measure(page)});
      await page.close();
    }
    console.table(report);
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
