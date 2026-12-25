// Start the local server and run with Playwright. The rendering benchmark
// includes forced pixel readback. It measures the guardian and its hit FX,
// not the cost of the whole game, compositor, or display refresh interval.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function verify() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const p=await browser.newPage({viewport:{width:1366,height:820}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>localStorage.setItem('typequest-v1',JSON.stringify({
      hero:'vanguard',sound:false,autoNext:false,unlocked:63,
    })));
    await p.goto('http://127.0.0.1:8080/');
    await p.waitForSelector('#arena[data-ready=true]',{state:'attached'});
    await p.waitForSelector('#motes canvas[data-guardian=idle]');
    const result=await p.evaluate(async()=>{
      const {encounters}=await import('./encounters.js');
      const {heroes}=await import('./heroes.js');
      const {createGuardianStage}=await import('./guardian-stage.js');
      const {drawGuardianState}=await import('./boss-guardians.js');
      const canvas=document.createElement('canvas');
      const c=canvas.getContext('2d',{willReadFrequently:true});
      const stage=createGuardianStage(canvas,()=>true);
      canvas.width=canvas.height=208;
      const distinct=new Set();
      const states=['idle','attack','fury','damage','defeat'];
      let samples=0;
      for (const [i,magic] of encounters.entries()) {
        for (const state of states) {
          let first;
          for (const t of [0,.08,.17,.25,.39,.51,.62,.73,.85,.97,1]) {
            c.clearRect(0,0,208,208);
            c.save();
            c.translate(104,104);
            drawGuardianState(c,i,magic,state,t,true);
            c.restore();
            if (!c.getTransform().isIdentity || c.globalAlpha!==1) throw Error('Unbalanced '+i);
            if (t===.39) distinct.add(canvas.toDataURL());
            if (state==='idle' && t===0) first=canvas.toDataURL();
            if (state==='idle' && t===1 && canvas.toDataURL()!==first) throw Error('Loop seam '+i);
            const pixels=c.getImageData(0,0,208,208).data;
            let painted=0;
            for (let n=3;n<pixels.length;n+=4) {
              if (!pixels[n]) continue;
              const x=(n>>2)%208, y=Math.floor(n/832);
              if (x<4 || x>=204 || y<4 || y>=204) throw Error('Clipped '+[i,state,t,x,y]);
              painted++;
            }
            if (state==='defeat' && t===1 ? painted!==0 : t<.8 && painted<100) {
              throw Error('Unexpected visibility '+[i,state,t,painted]);
            }
            samples++;
          }
        }
      }
      const perf=[];
      for (const [w,h,dpr] of [[390,220,2],[1366,400,1],[3840,960,1]]) {
        const scale=Math.min(dpr,Math.sqrt(1600000/(w*h)));
        canvas.width=Math.round(w*scale);
        canvas.height=Math.round(.7*h*scale);
        c.setTransform(scale,0,0,scale,0,0);
        stage.resize(w,h);
        const {x,y}=stage.anchor;
        const ms=[];
        for (const [i,magic] of encounters.entries()) {
          const hero=heroes[i%3];
          for (const full of [true,false]) for (const state of states) {
            stage.reset(magic);
            const cast=['attack','fury'].includes(state) ?
              {start:0,duration:1,bossSpecial:state==='fury'} : null;
            const time=state==='idle'?.32:state==='damage'?.1:.52;
            if (state==='defeat') stage.hit(0,{magic,hero,final:true,full});
            else if (state!=='idle') {
              for(let k=0;k<4;k++) stage.hit(time-.09+k*.02,
                {magic,hero,full,streak:40,overdrive:true,special:k===0});
            }
            c.clearRect(0,0,w,h);
            const start=performance.now();
            stage.paint(c,time,w,h,cast,full);
            stage.particlesAt(c,time,w,h,full);
            c.getImageData(x*scale,y*scale,1,1);
            ms.push(performance.now()-start);
            if(canvas.dataset.guardian!==state) throw Error('Pose mismatch '+[i,state]);
            stage.paint(c,3,w,h,null,full);
            stage.particlesAt(c,3,w,h,full);
            if(stage.active) throw Error('Unreleased '+[i,state]);
          }
        }
        ms.sort((a,b)=>a-b);
        perf.push({width:w,samples:ms.length,median:ms[320].toFixed(2),p95:ms[608].toFixed(2)});
      }
      return {distinct:distinct.size,samples,perf};
    });
    assert.equal(result.distinct,320);
    assert.equal(result.samples,3520);
    console.log('Guardian samples',result.samples,'distinct key poses',result.distinct);
    console.table(result.perf);

    // Observe the short-lived damage pose directly. Polling can miss a
    // reaction between two samples on slower screens.
    await p.evaluate(()=>{
      window.states=[];
      const actor=document.querySelector('#motes canvas');
      new MutationObserver(()=>window.states.push(actor.dataset.guardian))
        .observe(actor,{attributes:true,attributeFilter:['data-guardian']});
    });
    const type=keys=>p.evaluate(keys=>{
      for (const key of keys) document.querySelector('#capture').dispatchEvent(
        new KeyboardEvent('keydown',{key,bubbles:true}));
    },keys);
    const awaitState=state=>p.waitForFunction(s=>window.states.includes(s),state);
    const passage=await p.textContent('#passage');
    await type(passage[0]);
    await awaitState('damage');
    await type('#');
    await awaitState('attack');
    await type('##');
    await awaitState('fury');
    await type(passage.slice(1));
    await awaitState('defeat');
    await p.waitForSelector('dialog.results');
    await p.keyboard.press('Escape');
    await p.waitForSelector('#motes canvas[data-guardian=idle]');
    assert.equal(await p.getAttribute('#boss-hp','aria-valuenow'),String(passage.length));
    await p.setViewportSize({width:320,height:568});
    await p.click('#author');
    for (const pose of ['idle','attack','damage','defeat','fury']) {
      await p.check('.pose-picker input[value='+pose+']');
      assert.ok(await p.locator('.duel-study').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.waitForSelector('.duel-study button',{state:'hidden'});
    await p.keyboard.press('Escape');
    assert.equal(await p.isVisible('#motes'),false);
    assert.equal(await p.getAttribute('#boss-hp','aria-valuenow'),String(passage.length));
    assert.deepEqual(errors,[]);
    console.log('Live pose transitions, knockout, restart, previews and reduced motion passed.');
  } finally { await browser.close(); }
}
verify().catch(err=>{ console.error(err); process.exitCode=1; });
