// Optional end-to-end coverage with two isolated profiles. All WebSocket
// traffic terminates here. No test identity or score reaches a public board.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function main() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const events = new Map(), observers = new Map(), writes = [], errors = [];
  let accept = false;
  function route(ws) {
    function send(...frame) { ws.send(JSON.stringify(frame)); }
    ws.onClose(()=>observers.delete(ws));
    ws.onMessage(raw=>{
      const [type, arg, filter] = JSON.parse(raw);
      if (type==='CLOSE') return observers.delete(ws);
      if (type==='REQ') {
        observers.set(ws, event=>{
          if (!filter.authors || filter.authors.includes(event.pubkey)) send('EVENT',arg,event);
        });
        for (const event of events.values()) observers.get(ws)(event);
        return send('EOSE',arg);
      }
      if (type==='EVENT') {
        writes.push(arg.id);
        send('OK',arg.id,true,'');
        if (!accept) return; // A positive write response with no stored record.
        events.set(arg.pubkey,arg);
        for(const update of observers.values()) update(arg);
      }
    });
  }
  async function client() {
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:844}});
    page.setDefaultTimeout(10000);
    page.on('pageerror',error=>errors.push(error.message));
    await page.routeWebSocket(/.*/,route);
    await page.addInitScript(()=>{
      if (!localStorage.getItem('typequest-v1')) localStorage.setItem('typequest-v1',
        JSON.stringify({hero:'ranger',autoNext:false,sound:false}));
    });
    await page.goto('http://127.0.0.1:8080/');
    await page.waitForSelector('#quote .current');
    return page;
  }
  async function board(page) {
    await page.click('#board');
    await page.waitForFunction(()=>document.querySelector('#rankState')?.textContent.startsWith('Live'));
  }
  async function submit(page,name) {
    await page.keyboard.type(await page.textContent('#passage'),{delay:55});
    await page.click('[data-action=submit]');
    await page.fill('#nickname',name);
    await page.click('[data-action=publish]');
  }
  try {
    const a=await client(), b=await client();
    await board(b);
    await submit(a,'North');
    await a.waitForFunction(()=>document.querySelector('#publishState')?.textContent.includes('Retry'));
    assert.equal(await b.locator('#ranks button').count(),0);
    assert.equal(new Set(writes).size,1);
    await a.reload();
    await board(a);
    assert.equal(await a.locator('#ranks button').count(),0);
    assert.ok(await a.isVisible('#syncBest'));
    assert.ok(await a.locator('#panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    accept=true;
    await a.click('[data-action=syncScores]');
    await a.waitForSelector('#ranks .self');
    await b.waitForSelector('#ranks button');
    assert.equal(new Set(writes).size,1);
    assert.equal(await b.textContent('#ranks b'),'North');
    assert.equal(await b.evaluate(()=>localStorage.getItem('typequest-public-scores-v1')),null);
    await b.keyboard.press('Escape');
    await submit(b,'South');
    await a.waitForSelector('#ranks button:nth-child(2)');
    await b.waitForSelector('#ranks button:nth-child(2)');
    const order=page=>page.locator('#ranks b').evaluateAll(els=>els.map(el=>el.textContent.replace(' (you)','')));
    assert.deepEqual(await order(a),await order(b));
    assert.equal(await a.locator('#ranks .self').count(),1);
    await a.selectOption('#ranking','1');
    assert.equal(await a.locator('#ranks button').count(),0);
    await a.selectOption('#ranking','0');
    assert.equal(await a.locator('#ranks button').count(),2);
    assert.deepEqual(errors,[]);
    console.log('Retry, live cross-profile rankings, privacy and level filters passed.');
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1});
