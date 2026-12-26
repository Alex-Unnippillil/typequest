// Capture the README from the running game. No HUD substitutions, asset
// montages or public scores. Optional arguments select individual shots.
const { chromium } = require('playwright');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

const output = path.resolve(__dirname, '../docs/gameplay');
const selected = process.argv.slice(2);
const origin = process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';
const shots = [
  {name:'heroes'},
  {name:'rome', hero:'ranger', level:1, keys:3, wait:215},
  {name:'cleave', hero:'vanguard', level:5, keys:10, wait:240, cutscenes:false},
  {name:'volley', hero:'ranger', level:2, keys:15, wait:260, cutscenes:false},
  {name:'starfall', hero:'arcanist', level:6, keys:12, wait:315, cutscenes:false},
  {name:'eclipse', hero:'vanguard', level:1, keys:8, ally:'ArrowLeft', wait:672, cutscenes:false},
  {name:'ember', hero:'ranger', level:5, keys:8, ally:'ArrowLeft', wait:684, cutscenes:false},
  {name:'moonbow', hero:'arcanist', level:4, keys:8, ally:'ArrowRight', wait:677, cutscenes:false},
  {name:'challenge', hero:'vanguard', level:39, keys:4, wait:380},
  {name:'overdrive', hero:'arcanist', level:4, keys:42, wait:70},
  {name:'phone', hero:'ranger', level:12, keys:13, wait:540, phone:true, cutscenes:false},
  {name:'results', hero:'ranger', level:1, finish:true},
  {name:'practice',hero:'ranger',level:1,menu:'#heroes',cutscenes:false},
  {name:'map',hero:'arcanist',level:2,menu:'#campaign'},
  {name:'settings',hero:'ranger',level:1,menu:'[data-action=settings]'},
];

async function capture(browser, shot) {
  const {name, hero, level, keys, wait, phone, finish, menu, cutscenes=true}=shot;
  const viewport = phone ? {width:430,height:932} : {width:1600,height:980};
  const page = await browser.newPage({viewport,deviceScaleFactor:phone ? 2 : 1});
  if (shot.ally || name==='practice') await page.clock.install();
  const errors = [];
  page.on('pageerror',err=>errors.push(err.message));
  await page.routeWebSocket(/.*/,socket=>socket.close());
  if (hero) await page.addInitScript(profile=>{
    localStorage.setItem('typequest-v1',JSON.stringify(profile));
  },{hero,level:level-1,unlocked:63,autoNext:false,cutscenes,sound:false});
  await page.goto(origin);
  await page.waitForSelector(hero ? '#arena[data-ready=true]' : '#panel.launch[open]');
  await page.evaluate(()=>document.fonts.ready);
  if (hero) {
    await page.waitForSelector('#actor[data-art=sprite][data-arts=ready]',{state:'attached'});
    await page.waitForSelector('#art[data-scene=hd]');
    await page.waitForTimeout(1250);
    const text = await page.textContent('#passage');
    if (menu) {
      await page.click(menu);
      await page.waitForSelector('#panel[open]');
      await page.mouse.move(0,0);
      await page.waitForTimeout(680);
      if (name==='practice') {
        await page.click('[data-action=practice]');
        await page.mouse.move(0,0);
        await page.waitForTimeout(670);
        await page.keyboard.type('arrow');
        await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1050));
        await page.keyboard.type('W');
        await page.clock.fastForward(145);
        await page.clock.fastForward(107);
      }
    } else if (shot.ally) {
      await page.keyboard.type(text.slice(0,keys-3),{delay:90});
      await page.keyboard.press(shot.ally);
      await page.waitForSelector('#team-call[data-phase=chosen]');
      // The projectile crosses the arena in 358 ms. Hold a deterministic
      // battle frame while Chromium encodes the whole viewport.
      await page.waitForTimeout(360);
      await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+300));
      for (const key of text.slice(keys-3,keys)) {
        await page.clock.fastForward(95);
        await page.keyboard.type(key);
      }
      await page.clock.fastForward(80);
      await page.clock.fastForward(wait-80);
      await page.waitForSelector('#motes[data-team]');
      await page.waitForTimeout(230);
    } else await page.keyboard.type(finish ? text : text.slice(0,keys),{delay:90});
    if (finish) {
      await page.waitForSelector('#panel.results[open]');
      await page.waitForTimeout(1450);
    } else if (!menu) {
      if (!shot.ally) await page.waitForTimeout(wait);
      assert.equal(await page.getAttribute('#count','aria-valuenow'),String(keys));
      assert.equal(await page.getAttribute('#boss-hp','aria-valuenow'),String(text.length-keys));
      if (name==='overdrive') await page.waitForSelector('#cut-in.ultimate');
      if (name==='challenge') await page.waitForSelector('#reply:not([hidden])');
    }
  } else await page.waitForTimeout(1100);
  // Capture displayed pixels in WebP directly, without an image-processing dependency.
  const cdp=await page.context().newCDPSession(page);
  const clip=menu ? {...await page.locator('#panel').boundingBox(),scale:1} : undefined;
  const {data}=await cdp.send('Page.captureScreenshot',{format:'webp',quality:92,clip});
  assert.deepEqual(errors,[]);
  const file=Buffer.from(data,'base64');
  await writeFile(path.join(output,name+'.webp'),file);
  console.log(name, Math.round(file.length/1024)+' KiB');
  await page.close();
}

(async()=>{
  const jobs=shots.filter(s=>!selected.length || selected.includes(s.name));
  assert.ok(jobs.length,'Unknown screenshot name');
  await mkdir(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for (const shot of jobs) await capture(browser,shot);
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
