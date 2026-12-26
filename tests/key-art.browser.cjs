// Run against npm start. Keep radius, tilt and hand fixed within a pass so
// a changed trajectory or palette cannot make a reused weapon pass this test.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.TYPEQUEST_URL || 'http://127.0.0.1:8080/';

async function verify() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
    const page=await browser.newPage();
    await page.goto(new URL('key-art.js',url).href);
    const result=await page.evaluate(async()=>{
      const {drawKeyAttack}=await import('./key-art.js');
      const {keyMove}=await import('./key-motion.js');
      const {heroes}=await import('./heroes.js');
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=176;
      const c=canvas.getContext('2d',{willReadFrequently:true});
      const times=[.03,.14,.29,.43,.58,.73,.94];
      const counts=[];
      let frames=0;
      for (const full of [false,true]) {
        const sequences=new Map();
        const scale=full ? 1 : -1;
        c.setTransform(scale,0,0,1,88,88);
        c.globalAlpha=.75;
        c.fillStyle='#123456';
        c.strokeStyle='#654321';
        c.lineWidth=3;
        c.lineCap='square';
        c.lineJoin='bevel';
        for (const {id} of heroes) for (let code=32;code<=126;code++) {
          const char=String.fromCharCode(code);
          const move=keyMove(id,char,1);
          const label=id+' '+JSON.stringify(char)+(full?' full':' soft');
          if (move?.char!==char || move.id!==id) throw Error('Missing move '+label);
          const sequence=[];
          for (const t of times) {
            c.clearRect(-88,-88,176,176);
            drawKeyAttack(c,move,t,20,.17,full);
            const m=c.getTransform();
            if (m.a!==scale || m.b!==0 || m.c!==0 || m.d!==1 || m.e!==88 || m.f!==88 ||
                c.globalAlpha!==.75 || c.lineWidth!==3 || c.lineCap!=='square' || c.lineJoin!=='bevel' ||
                c.fillStyle!=='#123456' || c.strokeStyle!=='#654321') throw Error('Canvas state leak '+label);
            const pixels=c.getImageData(0,0,176,176).data;
            // Compare visible silhouettes inside this run, never snapshots
            // from a specific browser or GPU. Ignore RGB and faint glows.
            let shape=0, area=0;
            for (let i=3;i<pixels.length;i+=4) {
              if (pixels[i]<64) continue;
              const p=i>>2, x=p%176;
              if (x===0 || x===175 || p<176 || p>=175*176) throw Error('Clipped '+label);
              shape=Math.imul(shape,31)+p|0;
              area++;
            }
            if (area<40) throw Error('Invisible attack '+label+' at '+t);
            sequence.push(shape);
            frames++;
          }
          if (new Set(sequence).size<3) throw Error('Static attack '+label);
          const signature=sequence.join(',');
          if (sequences.has(signature)) throw Error('Repeated attack '+label+' and '+sequences.get(signature));
          sequences.set(signature,label);
        }
        counts.push(sequences.size);
      }
      return {counts,frames};
    });
    assert.deepEqual(result.counts,[285,285]);
    console.log('Verified 285 distinct animated attacks at each detail level in',result.frames,'frames.');
  } finally {await browser.close();}
}
verify().catch(e=>{console.error(e);process.exitCode=1;});
