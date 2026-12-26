// Local-only, deterministic filmstrip of real input. Set CAPTURE_COMBAT to
// an output directory for review. No screenshots are loaded by the game.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {mkdir,writeFile}=require('node:fs/promises');
const {join}=require('node:path');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';
const out=process.env.CAPTURE_COMBAT;
const names={vanguard:'Phoenix Requiem',arcanist:'Astral Collapse',ranger:'Jade Tempest'};
const moves={vanguard:['Eclipse Blade','Ember Volley'],arcanist:['Eclipse Blade','Moonbow'],ranger:['Ember Volley','Moonbow']};

async function arena(browser,hero,options={},phone=false) {
  const viewport=phone ? {width:390,height:844} : {width:1600,height:980};
  const page=await browser.newPage({viewport,hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(9000);
  await page.routeWebSocket(/.*/,s=>s.close());
  await page.clock.install();
  await page.addInitScript(value=>{
    localStorage.setItem('typequest-v1',JSON.stringify(value));
    // Inspect actual camera keyframes including their targets. Nothing
    // in this probe changes placement, clock times or rendering.
    window.impulses=[];
    const animate=Element.prototype.animate;
    Element.prototype.animate=function(frames,config) {
      if (frames?.[1]?.translate && frames[0].translate==='0px 0px') {
        const offsets=frames.map(f=>Math.hypot(...f.translate.split(' ').map(parseFloat)));
        window.impulses.push([this.tagName,this.closest('#landscape')?.id,config.duration,Math.max(...offsets)]);
      }
      return animate.call(this,frames,config);
    };
  },{hero,level:0,unlocked:63,cutscenes:false,autoNext:false,sound:false,...options});
  await page.goto(url);
  await page.waitForSelector('#actor[data-art=sprite][data-arts=ready]',{state:'attached'});
  await page.waitForSelector('#art[data-scene=hd]');
  await page.evaluate(()=>document.fonts.ready);
  await page.click('#quote');
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1150));
  const text=await page.textContent('#passage');
  const cdp=await page.context().newCDPSession(page);
  async function capture(name) {
    if (!out) return;
    // CSS titles use the document timeline. Let the short entrance
    // complete while the sampled JS battle clock stays on this frame.
    await page.waitForTimeout(220);
    const {data}=await cdp.send('Page.captureScreenshot',{format:'webp',quality:90});
    await writeFile(join(out,name+'.webp'),Buffer.from(data,'base64'));
  }
  const advance=ms=>page.clock.fastForward(ms);
  const pos=async()=>Number(await page.getAttribute('#count','aria-valuenow'));
  const type=async(to,interval=95)=>{
    for (const key of text.slice(await pos(),to)) {
      await advance(interval);
      await page.keyboard.type(key);
    }
    assert.equal(await pos(),to);
    assert.equal(await page.getAttribute('#boss-hp','aria-valuenow'),String(text.length-to));
  };
  const close=async()=>{
    const impulses=await page.evaluate(()=>window.impulses);
    for (const [tag,parent,duration,travel] of impulses) {
      assert.equal(tag,'CANVAS');
      assert.equal(parent,'landscape');
      assert.ok(duration===144 ? travel<=4 : duration===104 && travel<=3);
    }
    if (options.shake===false) assert.equal(impulses.length,0);
    await page.close();
    assert.deepEqual(errors,[]);
  };
  return {page,text,advance,type,pos,capture,close};
}

async function ordered(browser,hero,slot) {
  const name=moves[hero][slot];
  const {page,advance,type,capture,close}=await arena(browser,hero,{intensity:slot?'soft':'full'});
  const panel=()=>page.locator('#game').boundingBox();
  const initial=await panel();
  await type(5);
  assert.equal(await page.getAttribute('#team-call','data-phase'),'ready');
  const label=await page.locator('.partner').nth(slot).getAttribute('data-move');
  assert.equal(label,name);
  await advance(150);
  const study=hero==='vanguard' && !slot;
  if (study) await capture('ready');
  assert.deepEqual(await page.evaluate(()=>window.impulses),[]);
  await page.keyboard.press(slot?'ArrowRight':'ArrowLeft');
  for (let beat=0;beat<3;beat++) {
    if (beat) await type(5+beat);
    await advance(55);
    assert.equal(await page.locator('.link-beats .lit').count(),beat);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'capture');
    assert.deepEqual(await panel(),initial);
    if (study) await capture('call-'+beat);
  }
  await type(8);
  assert.equal(await page.locator('.link-beats .lit').count(),3);
  await advance(265);
  assert.equal(await page.getAttribute('#motes','data-team'),name);
  assert.equal(await page.getAttribute('#actor','data-action'),'link');
  if (study) await capture('entrance');
  await advance(360);
  await capture(hero+'-'+(slot?'right':'left'));
  await advance(215);
  if (study) await capture('impact');
  assert.ok(await page.evaluate(()=>window.impulses.some(a=>a[2]===104)));
  await advance(165);
  if (study) await capture('retreat');
  await advance(130);
  assert.equal(await page.getAttribute('#motes','data-team'),null);
  assert.deepEqual(await panel(),initial);
  await close();
}

async function solo(browser,hero) {
  const {page,text,advance,type,capture,close}=await arena(browser,hero);
  await type(35);
  assert.equal(await page.textContent('#power-state'),'Empowered');
  if (hero==='vanguard') await capture('empowered');
  await type(50);
  assert.equal(await page.textContent('#power-state'),'Finisher ready');
  const end=text.indexOf(' ',49)+1;
  await type(end);
  assert.equal(await page.getAttribute('#motes','data-finale'),names[hero]);
  await advance(205);
  assert.equal(await page.getAttribute('#actor','data-action'),'combo');
  if (hero==='arcanist') await capture('collapse-prep');
  await advance(260);
  await capture(hero+'-solo');
  await type(end+1,75);
  assert.equal(await page.getAttribute('#motes','data-finale'),names[hero]);
  await advance(105);
  assert.ok(await page.evaluate(()=>window.impulses.some(a=>a[2]===144)));
  if (hero==='ranger') await capture('tempest-impact');
  await page.keyboard.type('#');
  await page.keyboard.press('Backspace');
  await advance(25);
  assert.equal(await page.getAttribute('#actor','data-action'),'combo','Clearing a typo should preserve the actor');
  assert.equal(await page.getAttribute('#motes','data-finale'),names[hero]);
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await type(end+1);
  assert.equal(await page.getAttribute('#motes','data-finale'),null,'A rewind must not re-emit a spent finisher');
  await close();
}

async function lastKey(browser) {
  // Level 3 has no space after the 50th correct key. Link and finisher
  // land together on the final period, after the score is already settled.
  const {page,text,type,advance,capture,close}=await arena(browser,'vanguard',{level:2,shake:false});
  await type(text.length-3);
  await page.keyboard.press('ArrowRight');
  await type(text.length);
  const profile=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('typequest-v1')));
  assert.deepEqual((await profile()).teams,{ember:1});
  assert.equal((await profile()).plays,1);
  assert.match(await page.textContent('#team-status'),/Ember Volley! 250 team points/);
  await advance(400);
  assert.equal(await page.getAttribute('#motes','data-finale'),names.vanguard);
  await advance(400);
  await advance(90);
  await advance(320);
  assert.equal(await page.getAttribute('#motes','data-team'),'Ember Volley');
  await capture('last-key');
  await advance(450);
  assert.ok(await page.isVisible('#panel.results'));
  assert.equal((await profile()).plays,1);
  assert.match(await page.textContent('#panel.results'),/Phoenix Requiem/);
  await close();
}

async function phone(browser) {
  const {page,type,advance,capture,close}=await arena(browser,'ranger',{intensity:'lite',shake:false,dimFlashes:true},true);
  await type(5);
  await page.locator('.partner').last().tap({force:true});
  await type(7);
  assert.equal(await page.locator('.link-beats .lit').count(),2);
  await advance(42);
  assert.equal(await page.locator('#key-sparks i').count(),24);
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await capture('phone-charge');
  await type(8);
  await advance(615);
  await capture('phone-flight');
  await type(13,75);
  await page.locator('.partner').first().tap({force:true});
  await type(16,75);
  await advance(300);
  assert.equal(await page.getAttribute('#motes','data-team'),'Ember Volley');
  assert.equal(await page.locator('#key-sparks i').count(),24);
  await close();
}
(async()=>{
  if (out) await mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for (const hero of Object.keys(moves)) {
      for (const i of [0,1]) await ordered(browser,hero,i);
      await solo(browser,hero);
      console.log(hero+' passed both assist orders, protected finisher, camera bounds and rewind.');
    }
    await lastKey(browser);
    await phone(browser);
    console.log('Final-key assist, receipt, mobile, Light mode and shake opt-out passed.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
