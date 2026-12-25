// Start npm start first. Covers desktop input and the two mobile delete paths.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function play(browser, phone) {
  const page = await browser.newPage({
    hasTouch:phone, isMobile:phone, reducedMotion:phone ? 'reduce' : 'no-preference',
    viewport:phone ? {width:390,height:844} : {width:1440,height:900}
  });
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero:'vanguard',level:0,unlocked:63,sound:false,autoNext:false
  })));
  await page.goto('http://127.0.0.1:8080/');
  await page.waitForSelector('#quote .current');
  await page.click('#quote');
  const text = await page.textContent('#passage');
  const snapshot = ()=>page.evaluate(()=>{
    const get = selector=>document.querySelector(selector);
    return {
      position:Number(get('#count').getAttribute('aria-valuenow')),
      typed:document.querySelectorAll('#quote .typed').length,
      caret:Array.from(document.querySelectorAll('#quote .letter')).indexOf(get('#quote .current')),
      hp:Number(get('#boss-hp').getAttribute('aria-valuenow')),
      phase:get('#landscape').dataset.phase, streak:get('#streak').textContent,
      charge:get('#charge').textContent,
      points:get('#points').textContent, rate:get('#rate').textContent, xp:get('#xp').textContent,
      runes:document.querySelectorAll('#rune-track [data-result=won]').length,
      charged:get('#power').classList.contains('charged'),
      overdrive:get('#game').hasAttribute('data-overdrive'),
      art:get('#stage-art').classList.contains('claimed')
    };
  });
  const erase = async(count=1)=>{
    for (let i=0;i<count;i++) {
      if (!phone) await page.keyboard.press('Backspace');
      else await page.locator('#capture').evaluate((input,cancelable)=>{
        const inputType='deleteContentBackward';
        const native=input.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,cancelable,inputType}));
        if(native) {
          input.value='';
          input.dispatchEvent(new InputEvent('input',{bubbles:true,inputType}));
        }
      },i%2===0);
    }
  };
  await erase();
  assert.equal((await snapshot()).position,0);
  const marks = [0,4,10,16,Math.ceil(text.length/3),Math.ceil(text.length*2/3),text.length-1];
  const saved=[await snapshot()];
  for(let i=1;i<marks.length;i++) {
    await page.keyboard.type(text.slice(marks[i-1],marks[i]));
    const current=await snapshot();
    assert.equal(current.position,marks[i]);
    assert.equal(current.caret,marks[i]);
    assert.equal(current.hp,text.length-marks[i]);
    saved.push(current);
  }
  assert.equal(saved.at(-1).overdrive,true);
  assert.equal(saved.at(-1).runes,3);
  assert.equal(saved[3].art,true);
  for(let i=marks.length-1;i>0;i--) {
    await erase(marks[i]-marks[i-1]);
    assert.deepEqual(await snapshot(),saved[i-1]);
  }
  // Replaying everything should give exactly the same damage and points.
  await page.keyboard.type(text.slice(0,-1));
  assert.deepEqual(await snapshot(),saved.at(-1));
  await page.keyboard.press('Escape');
  await page.keyboard.type(text.slice(0,5)+'#');
  assert.equal(await page.locator('#quote .current.wrong').count(),1);
  await erase();
  assert.equal(await page.locator('#quote .current.wrong').count(),0);
  assert.equal((await snapshot()).position,5);
  assert.equal(await page.textContent('#accuracy'),'83%');
  await page.keyboard.type(text.slice(5,15));
  assert.equal(await page.locator('#quote .fixed').count(),1);
  assert.equal(await page.locator('#rune-track [data-result=lost]').count(),1);
  await page.click('#campaign');
  await page.fill('#find-level','test');
  await page.keyboard.press('Backspace');
  assert.equal(await page.inputValue('#find-level'),'tes');
  await page.keyboard.press('Escape');
  assert.equal((await snapshot()).position,15);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log((phone?'Touch':'Keyboard')+' deletion, HP, streak, score, stage art and Overdrive passed.');
}

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await play(browser,false);
    await play(browser,true);
  } finally { await browser.close(); }
})().catch(err=>{ console.error(err); process.exitCode=1; });
