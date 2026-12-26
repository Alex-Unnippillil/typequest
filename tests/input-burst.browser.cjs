// Run against npm start. Use the browser's keyboard path with a controlled
// passage clock, so a slower renderer cannot turn the 160 WPM case into 40.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';

async function open(browser,phone=false) {
  const page=await browser.newPage({
    viewport:phone ? {width:390,height:844} : {width:1366,height:768},
    isMobile:phone,hasTouch:phone,reducedMotion:phone ? 'reduce' : 'no-preference',
  });
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.routeWebSocket(/.*/,socket=>socket.close());
  if (!phone) await page.clock.install();
  await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
    hero:'vanguard',level:17,unlocked:63,sound:false,cutscenes:true,autoNext:true,
  })));
  await page.goto(url);
  await page.waitForSelector('#arena[data-ready=true]');
  if (phone) await page.tap('#quote');
  else {
    await page.click('#quote');
    await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+500));
  }
  const text=await page.textContent('#passage');
  assert.match(text,/^That's one small step for man\. One giant/);
  async function check(n,misses=0) {
    const snapshot=await page.evaluate(()=>{
      const get=id=>document.getElementById(id);
      const count=id=>Number(get(id).getAttribute('aria-valuenow'));
      const typed=[...get('quote').querySelectorAll('.letter.typed')];
      return {
        position:count('count'), hp:count('boss-hp'), accuracy:get('accuracy').textContent,
        typed:typed.map(node=>node.textContent).join(''), caret:get('quote').querySelector('.current')?.textContent,
        focused:document.activeElement===get('capture'),
      };
    });
    assert.deepEqual(snapshot,{
      position:n,hp:text.length-n,accuracy:Math.floor(100*n/(n+misses))+'%',
      typed:text.slice(0,n),caret:text[n],focused:true,
    },'After '+n+' accepted characters and '+misses+' errors');
  }
  return {page,text,check,async close(){await page.close();assert.deepEqual(errors,[]);}};
}

async function keyboard(browser,wpm) {
  const {page,text,check,close}=await open(browser);
  const step=()=>page.clock.fastForward(12000/wpm);
  const key=async k=>{await step();await page.keyboard.press(k);};
  const points=async()=>Number((await page.textContent('#points')).replaceAll(',',''));
  const won=()=>page.locator('#rune-track [data-result=won]').count();
  // Rewind the first challenge while it is still winding up. Neither the
  // replay nor the phase break can refund the 35-second cinematic cooldown.
  for (const k of text.slice(0,4)) await key(k);
  assert.equal(await page.isVisible('#reply'),true);
  await key('Backspace');
  await check(3);
  assert.equal(await page.isVisible('#reply'),false);

  for (let i=3;i<39;i++) {
    if (i===14) {
      // A held switch repeats, then the second real L arrives on its own.
      await step();
      await page.keyboard.down('l');
      await page.keyboard.down('l');
      await page.keyboard.up('l');
    } else await key(text[i]);
    await check(i+1);
    if (i===36) {
      await page.keyboard.press('ArrowLeft');
      await check(37);
    }
  }
  assert.equal(await page.isVisible('#reply'),false);
  const before=await points();
  async function charged() {
    await check(39);
    assert.equal(await points(),before);
    assert.equal(await won(),2);
    assert.equal(await page.textContent('#power-state'),'Empowered');
    assert.equal(await page.getAttribute('#team-call','data-beat'),'2');
    assert.equal(await page.getAttribute('#game','data-overdrive'),null);
  }
  await charged();
  for (let repeat=0;repeat<2;repeat++) {
    // The T of "giant" is key 40, a Vanguard cast, rune 3 and assist 3/3.
    await key(text[39]);
    await check(40);
    assert.equal(await points(),before+40+400+1000+250);
    assert.equal(await won(),3);
    assert.equal(await page.textContent('#power-state'),'');
    assert.equal(await page.getAttribute('#team-call','data-phase'),'cast');
    assert.notEqual(await page.getAttribute('#game','data-overdrive'),null);
    assert.equal(await page.isVisible('#cut-in'),false);
    if (!repeat) {
      await key('Backspace');
      await charged();
    }
  }

  await key('#');
  await check(40,1);
  await key('Backspace');
  await check(40,1);
  for (const k of text.slice(40)) await key(k);
  assert.equal(await page.isVisible('#interlude'),true);
  // Typing the next opening letter skips travel and starts exactly once.
  const next=await page.evaluate(async()=> (await import('./quotes.js')).quotes[18].text);
  await page.keyboard.press(next[0]);
  assert.equal(await page.textContent('#passage'),next);
  assert.equal(await page.getAttribute('#count','aria-valuenow'),'1');
  assert.equal(await page.getAttribute('#boss-hp','aria-valuenow'),String(next.length-1));
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('typequest-v1')));
  assert.equal(saved.plays,1);
  assert.deepEqual(saved.teams,{eclipse:1});
  assert.equal(saved.history[0].accuracy,98);
  // Two undo/retype pairs, one miss and one clear add six input intervals.
  assert.equal(saved.history[0].wpm,Math.round(text.length*wpm/(text.length-1+6)));
  await close();
  console.log(wpm+' WPM cadence: exact cursor, HP, awards, cinematic interruptions and saved result passed.');
}

async function mobile(browser) {
  const {page,text,check,close}=await open(browser,true);
  const input=page.locator('#capture');
  // Include automatic curly punctuation and both IME event orders.
  // Drafts and pasted text cannot advance play.
  for (const k of text.slice(0,14)) await page.keyboard.insertText(k==="'" ? '’' : k);
  await check(14);
  await input.evaluate(el=>{
    const commit=data=>el.dispatchEvent(new CompositionEvent('compositionend',{data,bubbles:true}));
    const edit=(data,inputType='insertText',isComposing=false)=>
      el.dispatchEvent(new InputEvent('input',{data,inputType,isComposing,bubbles:true}));
    edit('ll','insertFromPaste');
    edit('ll');
    el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
    edit('x','insertCompositionText',true);
    commit('l');
    edit('l'); // Duplicate after the commit.
    edit('l'); // Independent repeated character in the same event batch.
  });
  await check(16);
  for (const cancelable of [true,false]) {
    await input.evaluate((el,cancelable)=>{
      const inputType='deleteContentBackward';
      if (el.dispatchEvent(new InputEvent('beforeinput',{inputType,bubbles:true,cancelable})))
        el.dispatchEvent(new InputEvent('input',{inputType,bubbles:true}));
    },cancelable);
    await check(cancelable ? 15 : 14);
  }
  await input.evaluate(el=>{
    el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
    el.dispatchEvent(new InputEvent('input',{inputType:'insertText',data:'l',bubbles:true}));
    el.dispatchEvent(new CompositionEvent('compositionend',{data:'l',bubbles:true}));
  });
  await check(15);
  // In this event order the next physical tap follows the commit task.
  await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,0)));
  await page.keyboard.insertText('l');
  await check(16);
  assert.equal(await page.locator('#rune-track [data-result=won]').count(),1);
  await close();
  console.log('Touch input: IME event ordering, repeated letters, smart punctuation and both delete paths passed.');
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for (const wpm of [100,160]) await keyboard(browser,wpm);
    await mobile(browser);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
