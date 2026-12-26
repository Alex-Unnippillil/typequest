// Start npm start, then run this script with Playwright installed. Render
// every pose on a native canvas and exercise the real passage handlers.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function main() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e));
    await page.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
      hero:'vanguard',unlocked:63,autoNext:false,sound:false,
    })));
    await page.goto('http://127.0.0.1:8080/');
    await page.waitForSelector('#arena[data-ready=true]',{state:'attached'});
    const report=await page.evaluate(async()=>{
      const {encounters}=await import('./encounters.js');
      const {paintBossCast}=await import('./boss-effects.js');
      const {heroes,heroPlacement}=await import('./heroes.js');
      const {regalia}=await import('./regalia.js');
      const {sprites}=await import('./frames.js');
      const art=await Promise.all(Array.from({length:8},async(_,i)=>{
        const image=new Image();
        image.src='assets/boss-'+i+'.webp';
        await image.decode();
        return image;
      }));
      const canvas=document.createElement('canvas');
      const c=canvas.getContext('2d',{willReadFrequently:true});
      const frames=new Set(),unlit=[];
      let samples=0;
      for (const [i,magic] of encounters.entries()) {
        const [x,y,width,height]=sprites[i];
        const [a,b]=regalia[i];
        canvas.width=width;canvas.height=height;
        c.drawImage(art[i>>3],x,y,width,height,0,0,width,height);
        if (c.getImageData((a-80)*height/180+width/2,b*height/180,1,1).data[3]<150) unlit.push(i+1);
        const hero=heroes[i%3];
        for (const bossSpecial of [false,true]) {
          const e={magic,hero,phase:i%3,bossSpecial,side:i%2?1:-1,
            take:{reversed:!bossSpecial,party:i%3===2}};
          for (const [w,h] of [[360,220],[900,356]]) {
            canvas.width=w;canvas.height=h;
            const rig=heroPlacement(w,h,hero.id);
            for(const t of [.05,.27,.37,.45,.57,.72,.84,.96]) {
              c.clearRect(0,0,w,h);
              paintBossCast(c,e,t,w,h,rig,w>700);
              if (!c.getTransform().isIdentity || c.globalAlpha!==1) throw Error('Unbalanced frame '+i);
              if (t===.27 && w===360) frames.add(canvas.toDataURL());
              samples++;
            }
          }
        }
      }
      return {samples,distinct:frames.size,unlit};
    });
    assert.deepEqual(report,{samples:2048,distinct:128,unlit:[]});
    const detached=await page.evaluate(async()=>{
      const {heroes}=await import('./heroes.js');
      const {warmPoses,poseImage}=await import('./poses.js');
      const {headwear,mounts,actionMounts}=await import('./armaments.js');
      const missing=[];
      const plate=document.createElement('canvas');
      plate.width=1536; plate.height=1024;
      const c=plate.getContext('2d',{willReadFrequently:true});
      // The socket must actually touch the underlying artwork. Allow a
      // small antialiased tip or a one-pixel edge on the bow to count.
      for (const {id} of heroes) for (const arts of [false,true]) {
        const name=id+(arts ? '-arts' : '');
        if (!await warmPoses(name)) throw Error('Missing '+name);
        c.clearRect(0,0,plate.width,plate.height);
        c.drawImage(poseImage(name),0,0,plate.width,plate.height);
        const alpha=c.getImageData(0,0,plate.width,plate.height).data;
        for (const [i,points] of (arts ? actionMounts : mounts)[id].entries()) {
          const check=(x,y)=>{
            let solid=0;
            for(let v=y-2;v<=y+2;v++) for(let u=x-2;u<=x+2;u++) {
              if(alpha[(v*plate.width+u)*4+3]>=128) solid++;
            }
            if (solid<4) missing.push({name,i,x,y});
          };
          const pin=headwear[id][i+(arts ? 12 : 0)];
          if(pin) check(...pin);
          for(let j=0;j<points.length;j+=2) check(points[j],points[j+1]);
        }
      }
      return missing;
    });
    assert.deepEqual(detached,[]);
    const type=keys=>page.evaluate(keys=>{
      for(const key of keys) document.querySelector('#capture')
        .dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
    },keys);
    const passage=await page.textContent('#passage');
    for(const [width,height] of [[320,568],[568,320],[768,1024],[1440,900]]) {
      await page.setViewportSize({width,height});
      await page.keyboard.press('Escape');
      await type('###');
      assert.equal(await page.getAttribute('#landscape','data-duel'),'draw');
      const rect=await page.locator('#reply').boundingBox();
      assert.ok(rect && rect.x>=0 && rect.x+rect.width<=width);
      assert.equal(await page.getAttribute('#boss-hp','aria-valuenow'),String(passage.length));
      await type(passage.slice(0,3));
      assert.equal(await page.textContent('#reply span'),'Reversal');
      await page.keyboard.press('Escape');
      assert.equal(await page.isVisible('#reply'),false);
      // Restarting clears the spell, but the next triple still falls inside
      // the 35-second window. It should launch the regular Fury animation.
      await type('###');
      assert.equal(await page.getAttribute('#boss-fury','aria-valuenow'),'3');
      assert.equal(await page.getAttribute('#spell','class'),'ultimate');
      assert.equal(await page.getAttribute('#landscape','data-duel'),null);
      assert.equal(await page.isVisible('#reply'),false);
      // Each viewport needs its own first automatic challenge.
      await page.reload();
      await page.waitForSelector('#arena[data-ready=true]',{state:'attached'});
    }
    await type(passage.slice(0,4));
    assert.equal(await page.isVisible('#reply'),true);
    await type(passage.slice(4,7));
    assert.equal(await page.textContent('#reply span'),'Reversal');
    await page.waitForSelector('#landscape[data-duel="release"]',{state:'attached'});
    await page.waitForSelector('#reply[hidden]',{state:'attached'});
    const hp=await page.getAttribute('#boss-hp','aria-valuenow');
    await page.click('#author');
    await page.click('.duel-study button');
    await page.keyboard.press('Escape');
    assert.equal(await page.getAttribute('#boss-hp','aria-valuenow'),hp);
    await page.reload();
    await page.waitForSelector('#arena[data-ready=true]',{state:'attached'});
    await page.emulateMedia({reducedMotion:'reduce'});
    await type('###');
    assert.equal(await page.isVisible('#reply'),false);
    assert.equal(await page.isVisible('#motes'),false);
    await page.click('#author');
    assert.equal(await page.isVisible('.duel-study button'),false);
    assert.deepEqual(errors,[]);
    console.log('Rendered',report.samples,'cinematic frames, verified all 64 costume anchors and 72 hero poses, reflection, replay and reduced motion.');
  } finally {
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
