// Compare rigid detail stamps against their original vector paths on an
// isolated 2D canvas. Timings include pixel readback, not presentation.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

async function verify() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:8080/encounters.js');
    const results=await page.evaluate(async()=>{
      const {encounters}=await import('./encounters.js');
      const {createGuardianAtlas,drawGuardianState}=await import('./boss-guardians.js');
      const canvas=document.createElement('canvas');
      const c=canvas.getContext('2d',{willReadFrequently:true});
      const atlas=createGuardianAtlas();
      function draw(magic,state,t,full,cached) {
        c.clearRect(-104,-104,208,208);
        drawGuardianState(c,magic.index,magic,state,t,full,cached?atlas:null);
      }
      const read=()=>c.getImageData(0,0,canvas.width,canvas.height).data;
      const summary=[];
      for(const zoom of [1,2]) {
        canvas.width=canvas.height=208*zoom;
        c.setTransform(zoom,0,0,zoom,104*zoom,104*zoom);
        const times=[[],[]];
        let error=0,delta=0,count=0;
        for(const magic of encounters) {
          // Replace all variants, including identical geometry with new ink.
          for(const full of [false,true]) {
            atlas.prepare(magic,full,zoom);
            const crown=atlas.slots.get('crown');
            if (!crown || atlas.slots.size<4) throw Error('Missing guardian details');
            atlas.prepare(magic,full,zoom);
            if (atlas.slots.get('crown')!==crown) throw Error('Rebaked the same costume');
            draw(magic,'idle',.34,full,true);
            const sheet=atlas.sheet;
            const pixels=sheet.getContext('2d').getImageData(0,0,sheet.width,sheet.height).data;
            for(const [key,{x,y,w,h}] of atlas.slots) {
              const occupied=(x,y)=>pixels[4*(y*sheet.width+x)+3]!==0;
              for(let i=x;i<x+w;i++) if(occupied(i,y)||occupied(i,y+h-1)) throw Error('Vertical clip '+[magic.index,key]);
              for(let i=y;i<y+h;i++) if(occupied(x,i)||occupied(x+w-1,i)) throw Error('Horizontal clip '+[magic.index,key]);
            }
            const state=full?'fury':'damage', t=full?.62:.2;
            draw(magic,state,t,full,false);
            const reference=read();
            draw(magic,state,t,full,true);
            const output=read();
            let area=0,diff=0,a=0,b=0;
            for(let i=0;i<reference.length;i+=4) {
              const ra=reference[i+3],oa=output[i+3];
              if(!(ra || oa)) continue;
              area++;
              a+=ra; b+=oa;
              for(let j=0;j<3;j++) diff+=Math.abs(reference[i+j]*ra-output[i+j]*oa)/255;
            }
            error=Math.max(error,diff/(3*area));
            delta=Math.max(delta,Math.abs(a-b)/a);
            count++;
            if(full) for(let i=0;i<4;i++) for(let k=0;k<2;k++) {
              const cached=(i+k)%2;
              const start=performance.now();
              draw(magic,'attack',.25+.12*i,true,cached);
              c.getImageData(0,0,1,1);
              times[cached].push(performance.now()-start);
            }
          }
        }
        const timings=times.map(entries=>{
          entries.sort((a,b)=>a-b);
          return [entries[entries.length/2],entries[Math.floor(entries.length*.95)]].map(t=>t.toFixed(2)).join('/');
        });
        summary.push({zoom,count,error,delta,vector:timings[0],atlas:timings[1]});
      }
      return summary;
    });
    console.log('Isolated guardian, median/p95 ms');
    console.table(results);
    for(const result of results) {
      assert.equal(result.count,128);
      assert.ok(result.error<12,'Mean absolute channel error');
      assert.ok(result.delta<.02,'Silhouette area mismatch');
    }
  } finally { await browser.close(); }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
