// Run with npm start and Playwright. Keep the test CPU-only and isolate
// the real player, team view and image decoder from background animation.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';

async function check(browser) {
  const page=await browser.newPage({viewport:{width:1366,height:800}});
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{
    const file=new URL(r.url()).pathname.split('/').at(-1);
    if (/^(stride|(vanguard|arcanist|ranger)(-arts|-spirit)?)-2x\.webp$/.test(file)) requests.push(file);
  });
  await page.route('**/app.js*',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await page.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{value:8}));
  await page.goto(url);
  await page.evaluate(async()=>{
    const {createPlayer}=await import('./player.js');
    const player=createPlayer(document.getElementById('ground'),document.getElementById('actor'),()=>true);
    player.equip('vanguard');
    const {createTeamView}=await import('./team-view.js');
    window.team=createTeamView(()=>'');
    team.equip(player.hero);
    const {poseImage}=await import('./poses.js');
    const {spriteDensity}=await import('./sprite-manifest.js');
    window.hasPlate=(name,n)=>!!poseImage(name) && spriteDensity(poseImage(name))===n;
  });
  const ready=n=>page.waitForFunction(n=>
    +document.getElementById('actor').dataset.density===n &&
    hasPlate('vanguard-arts',n) && hasPlate('vanguard-spirit',n),n);
  await ready(1);
  assert.deepEqual(requests,[]);
  await page.setViewportSize({width:3840,height:2160});
  await ready(2);
  const leader=['vanguard-2x.webp','vanguard-arts-2x.webp','vanguard-spirit-2x.webp'];
  assert.deepEqual(requests.slice().sort(),leader);
  await page.evaluate(()=>{team.warm(0);team.warm(0);});
  await page.waitForFunction(()=>hasPlate('arcanist',2) && hasPlate('arcanist-arts',2));
  assert.deepEqual(requests.slice().sort(),['arcanist-2x.webp','arcanist-arts-2x.webp',...leader]);
  // Compare the actual 2x silhouettes against their 1x source at logical
  // scale, including the foot line, headwear and weapon attachments.
  const report=await page.evaluate(async()=>{
    const {spriteManifest,spriteDensity}=await import('./sprite-manifest.js');
    const {warmPoses,poses,poseImage}=await import('./poses.js');
    const {actionCels}=await import('./flourish.js');
    const {headwear,mounts,actionMounts}=await import('./armaments.js');
    const canvas=document.createElement('canvas');
    const c=canvas.getContext('2d',{willReadFrequently:true});
    let frames=0,anchors=0;
    for (const [id,{width,height,sources}] of Object.entries(spriteManifest)) {
      if (!sources[2]) continue;
      await warmPoses(id);
      const sheet=poseImage(id);
      if (spriteDensity(sheet)!==2 || !(sheet instanceof HTMLImageElement))
        throw Error('Missing direct high-density image for '+id);
      const original=new Image();
      original.src='assets/'+sources[1];
      await original.decode();
      canvas.width=width; canvas.height=height;
      // The 1x surface squares the source alpha. The dense WebP already
      // includes this mask, so its logical comparison needs one draw only.
      c.drawImage(original,0,0);
      const raw=c.getImageData(0,0,width,height).data;
      c.globalCompositeOperation='destination-in';
      c.drawImage(original,0,0);
      const base=c.getImageData(0,0,width,height).data;
      c.globalCompositeOperation='source-over';
      c.clearRect(0,0,width,height);
      c.drawImage(sheet,0,0,width,height);
      const dense=c.getImageData(0,0,width,height).data;
      let rawError=0,maskedError=0;
      for (let p=3;p<raw.length;p+=4) {
        if (raw[p]===0 || raw[p]===255) continue;
        rawError+=Math.abs(raw[p]-dense[p]);
        maskedError+=Math.abs(base[p]-dense[p]);
      }
      if (maskedError>=rawError) throw Error('Expected a baked alpha matte on '+id);
      const [hero,type]=id.split('-');
      if (!poses[hero] || type==='spirit') continue;
      const arts=type==='arts';
      const cels=(arts ? actionCels : poses)[hero];
      for (const [i,[x,y,r,b]] of cels.entries()) {
        const right=arts ? r : x+r,bottom=arts ? b : y+b;
        let last1=0,last2=0,covered=0,changed=0;
        for (let v=y;v<bottom;v++) for (let u=x;u<right;u++) {
          const offset=(v*width+u)*4+3;
          const a=base[offset]>=128,d=dense[offset]>=128;
          if (a) last1=v;
          if (d) last2=v;
          if (a || d) covered++;
          if (a!==d) changed++;
        }
        if (!covered || changed>covered*.025 || Math.abs(last1-last2)>2)
          throw Error('Misaligned '+id+' cel '+i+' at '+last1+' / '+last2+', changed '+changed+'/'+covered);
        const points=[...(arts ? actionMounts : mounts)[hero][i]];
        const pin=headwear[hero][i+(arts?12:0)];
        if (pin) points.push(...pin.slice(0,2));
        for (let j=0;j<points.length;j+=2) {
          const px=points[j],py=points[j+1];
          let ink=0;
          for(let v=py-2;v<=py+2;v++) for(let u=px-2;u<=px+2;u++) {
            if (dense[(v*width+u)*4+3]>=128) ink++;
          }
          if (ink<4) throw Error('Detached socket on '+id+' cel '+i+' at '+px+', '+py);
          anchors++;
        }
        frames++;
      }
    }
    return {frames,anchors};
  });
  assert.equal(report.frames,72);
  assert.equal(requests.length,10);
  await page.setViewportSize({width:1366,height:800});
  await ready(1);
  assert.deepEqual(errors,[]);
  console.log('10 dense sheets, lazy ally, monitor switch,',report.frames,'cels and',report.anchors,'sockets passed.');
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-gpu']});
  try { await check(browser); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
