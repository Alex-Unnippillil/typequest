// Exercise the actual hero sheets and projectile pixels without wall-clock
// sleeps, socket timing or interference from weather on the shared canvas.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

async function verify(browser,width,height) {
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference'});
  await page.route('**/app.js*',route=>route.fulfill({contentType:'text/javascript',body:''}));
  await page.goto(process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/');
  await page.evaluate(async()=>{
    const {createRival}=await import('./rival.js');
    const {magicEarly}=await import('./magic-early.js');
    const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.rival=createRival(motion,()=>true);
    window.strike=(time,options={},miss=false,special=false,final=false)=>
      rival.hit(miss,special,final,{}, {magic:magicEarly[0],...options},time);
    const canvas=document.createElement('canvas');
    const c=canvas.getContext('2d',{willReadFrequently:true});
    const w=canvas.width=document.getElementById('landscape').clientWidth;
    const h=document.getElementById('landscape').clientHeight;
    canvas.height=Math.round(h*.7);
    window.frame=(time,contact)=>{
      c.clearRect(0,0,w,h);
      rival.paint(c,time,w,h,true,contact);
      if (!c.getTransform().isIdentity || c.globalAlpha!==1) throw Error('Leaked canvas state');
      const pixels=c.getImageData(0,0,w,canvas.height).data;
      let sum=0,count=0;
      for(let i=3;i<pixels.length;i+=4) if(pixels[i]>15) {
        sum+=Math.floor(i/4)%w;
        count++;
      }
      return {x:count ? sum/count/w : null,active:rival.active,
        pose:document.getElementById('rival-actor').dataset.action};
    };
  });

  for(const hero of ['vanguard','arcanist','ranger']) {
    await page.evaluate(id=>rival.equip(id),hero);
    await page.waitForSelector('#rival-actor[data-art=sprite][data-arts=ready]',{state:'attached'});
    assert.equal(await page.locator('#arena').isVisible(),false);
    const frames=await page.evaluate(()=>{
      rival.entrance(0);
      const entry=frame(120);
      strike(1000,{streak:1});
      const launch=frame(1020),middle=frame(1230),impact=frame(1450);
      strike(2100,{},true);
      const miss=frame(2200);
      // A batch that includes streak five summons once. Another snapshot
      // containing the same milestone cannot extend the spirit's flight.
      strike(3000,{previousStreak:3,streak:7});
      const spirit=frame(3800);
      strike(3900,{previousStreak:7,streak:8});
      const expired=frame(4600);
      strike(5000,{streak:10,overdrive:true,ignition:true},false,true);
      const special=frame(5200);
      rival.reset();
      const reset=frame(5250);
      strike(6000,{streak:11},false,true,true);
      const final=frame(6200),victory=frame(6800),idle=frame(90000);
      return {entry,launch,middle,impact,miss,spirit,expired,special,reset,final,victory,idle};
    });
    const {entry,launch,middle,impact,miss,spirit,expired,special,reset,final,victory,idle}=frames;
    assert.equal(entry.pose,'leap');
    assert.equal(launch.pose,'attack');
    assert.ok(launch.x>middle.x && middle.x>impact.x && impact.x>0 && impact.x<.32);
    assert.deepEqual(miss,{pose:'guard',active:false,x:null});
    assert.ok(spirit.active && spirit.x>0);
    assert.equal(expired.active,false);
    assert.equal(special.pose,'vault');
    assert.equal(final.pose,'finale');
    assert.equal(victory.pose,'victory');
    for(const still of [reset,idle]) assert.deepEqual(still,{pose:'idle',active:false,x:null});

    const exchange=await page.evaluate(()=>{
      strike(91000,{streak:1});
      const incoming=rival.reaction(91442);
      // An incoming bolt is mirrored by the shared canvas. Reuse the
      // contact to test the waiting opponent's response in isolation.
      frame(91442);
      rival.reset();
      const guard=frame(91442,incoming);
      const clear=rival.reaction(91443);
      rival.pose(false,92000);
      const finisher=frame(92200),hold=frame(92800),rest=frame(94000);
      rival.pose(true,95000);
      const loss=frame(95200);
      rival.reset();
      return {guard,clear,finisher,hold,rest,loss};
    });
    assert.equal(exchange.guard.pose,'guard');
    assert.ok(exchange.guard.x>0);
    assert.equal(exchange.clear,undefined);
    assert.deepEqual(exchange.finisher,{pose:'finale',active:true,x:null});
    assert.equal(exchange.hold.pose,'victory');
    assert.equal(exchange.loss.pose,'guard');
    assert.deepEqual(exchange.rest,{pose:'idle',active:false,x:null});
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.deepEqual(await page.evaluate(()=>{
    strike(0,{streak:5},false,true);
    return frame(120);
  }),{pose:'idle',active:false,x:null});
  await page.evaluate(()=>rival.equip(null));
  assert.equal(await page.locator('#rival-actor').isVisible(),false);
  assert.equal(await page.locator('#arena').isVisible(),true);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await verify(browser,1366,768);
    await verify(browser,390,844);
    console.log('All three rival heroes passed at desktop and phone sizes.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
