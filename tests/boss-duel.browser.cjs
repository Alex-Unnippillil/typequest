// Start npm start, then run with Playwright. No account or score submission.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

async function verify() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({viewport:{width:1100,height:800}});
    const errors = [];
    page.on('pageerror',err=>errors.push(err));
    await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
      hero:'ranger',unlocked:63,sound:false,cutscenes:false,autoNext:false,
    })));
    await page.goto('http://127.0.0.1:8080/');
    await page.waitForSelector('#quote .current',{state:'attached'});
    const unique = await page.evaluate(async()=>{
      const {encounters} = await import('./encounters.js');
      const {heroes, heroPlacement} = await import('./heroes.js');
      const {paintBossCast} = await import('./boss-effects.js');
      const canvas=document.createElement('canvas');
      const w=canvas.width=480, h=canvas.height=240;
      const c=canvas.getContext('2d',{willReadFrequently:true});
      const frames=new Set();
      for (const [index,magic] of encounters.entries()) {
        const hero=heroes[index%3], rig=heroPlacement(w,h,hero.id);
        for (const bossSpecial of [false,true]) {
          const e = {hero,magic,phase:index%3,bossSpecial,side:1,parry:!bossSpecial};
          for (const t of [.02,.22,.48,.72,.85,.96]) {
            c.clearRect(0,0,w,h);
            paintBossCast(c,e,t,w,h,rig,t!==.22);
            if (!c.getTransform().isIdentity || c.globalAlpha!==1) throw Error('Leaked transform or alpha');
            if (t===.48) frames.add(canvas.toDataURL());
          }
        }
      }
      return frames.size;
    });
    assert.equal(unique,128);
    // Dispatch a burst in one task, before a single paint can run. Each
    // stage begins with an independent gauge, including after a special.
    for (let i=0;i<64;i++) {
      const data=await page.evaluate(async i=>{
        const {encounters} = await import('./encounters.js');
        const {quotes} = await import('./quotes.js');
        const $=s=>document.querySelector(s);
        $('#campaign').click();
        $('[data-level="'+i+'"]').click();
        const press=(key,repeat=false)=>$('#capture').dispatchEvent(new KeyboardEvent('keydown',{key,repeat,bubbles:true}));
        const count=()=>Number($('#boss-fury').getAttribute('aria-valuenow'));
        const counts=[count()];
        const {text}=quotes[i];
        press('#');
        const normal=$('#spell').textContent===encounters[i].counter;
        press('Backspace');
        press('#',true);
        counts.push(count());
        press('#');
        counts.push(count());
        press(text[0]);
        counts.push(count());
        for(let j=0;j<3;j++) { press('#'); counts.push(count()); }
        const cast=$('#spell').classList.contains('ultimate') && $('#spell').textContent===encounters[i].style.name;
        const damage=text.length-Number($('#boss-hp').getAttribute('aria-valuenow'));
        return {counts,normal,cast,damage};
      },i);
      assert.deepEqual(data,{counts:[0,1,2,0,1,2,3],normal:true,cast:true,damage:1},'Level '+(i+1));
    }
    await page.keyboard.press('Escape');
    const passage=await page.textContent('#passage');
    await page.keyboard.type(passage.slice(0,4));
    assert.equal(await page.getAttribute('#spell','class'),'parry');
    assert.equal(await page.getAttribute('#boss-fury','aria-valuenow'),'0');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.keyboard.type('###');
    assert.equal(await page.getAttribute('#boss-fury','aria-valuenow'),'3');
    assert.equal(await page.locator('#motes').isVisible(),false);
    await page.waitForSelector('#boss-fury[aria-valuenow="0"]',{state:'attached'});
    await page.keyboard.type('###'+passage[4]);
    assert.equal(await page.getAttribute('#boss-fury','aria-valuenow'),'0');
    assert.deepEqual(errors,[]);
    console.log('Verified all 128 boss casts, 64 Fury chains, clean parries and reduced motion.');
  } finally { await browser.close(); }
}
verify().catch(e=>{ console.error(e); process.exitCode=1; });
