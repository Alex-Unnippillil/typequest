// With npm start running. Exercise the real menu and keyboard, including
// untrusted punctuation as text, pause/resume and phone-sized controls.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';

async function check(browser,phone) {
  const page=await browser.newPage({viewport:phone ? {width:320,height:650} : {width:1366,height:860},
    hasTouch:phone,reducedMotion:phone ? 'reduce' : 'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero:'vanguard',level:0,cutscenes:false,sound:false,
  })));
  await page.goto(url);
  await page.waitForSelector('#quote .current');
  const passage=await page.textContent('#passage');
  await page.keyboard.type(passage.slice(0,3));
  const progress=()=>page.textContent('#count');
  const paused=await progress();
  await page.click('#power');
  await page.click('[data-action=practice]');
  const cap=page.locator('.range-art kbd');
  const title=page.locator('.range-art strong');
  const keys=page.locator('.range-board');
  assert.equal(await keys.locator('button').count(),50);
  assert.equal(await title.textContent(),'Rising Sun');
  await page.keyboard.press('a');
  const base=await title.textContent();
  const flip=keys.getByRole('button',{name:'Shift',exact:true});
  if (phone) await flip.tap();
  else await flip.click();
  await keys.getByRole('button',{name:'A',exact:true}).click();
  assert.equal(await cap.textContent(),'A');
  assert.notEqual(await title.textContent(),base);
  await page.keyboard.press('Space');
  assert.equal(await cap.textContent(),'Space');
  await page.keyboard.press('Control+a');
  assert.equal(await cap.textContent(),'Space');
  for (const id of ['vanguard','arcanist','ranger']) {
    await page.click('[data-preview="'+id+'"]');
    await page.keyboard.type('aA?');
    assert.equal(await cap.textContent(),'?');
    assert.ok(await title.textContent());
    await page.click('.range-board>div:last-child button:last-child');
    if (!phone) {
      const count=await page.evaluate(()=>{
        const panel=document.querySelector('#panel');
        const moves=new Set();
        for(let k=32;k<=126;k++){
          const key=String.fromCharCode(k);
          panel.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
          moves.add(panel.querySelector('output strong').textContent);
        }
        return moves.size;
      });
      assert.equal(count,95);
      assert.equal(await page.textContent('.range-tip b'),'95 / 95 tried');
    }
  }
  assert.ok(await page.locator('#panel').evaluate(p=>p.scrollWidth<=p.clientWidth+1));
  await page.waitForTimeout(phone ? 150 : 1080);
  const frame=()=>page.locator('.range-art canvas').evaluate(c=>c.toDataURL());
  const image=await frame();
  assert.ok(image.length>5000);
  await page.waitForTimeout(120);
  assert.equal((await frame())===image,true,'idle preview must sleep');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#panel.heroes');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#panel',{state:'hidden'});
  assert.equal(await progress(),paused);
  assert.equal(await page.getAttribute('#actor','data-hero'),'vanguard');
  if (phone) await page.tap('#quote');
  await page.keyboard.type(passage[3]);
  assert.notEqual(await progress(),paused);
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
    await check(b,false);
    await check(b,true);
    console.log('All 285 attack previews, Shift, touch, reduced motion and pause/resume passed.');
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
