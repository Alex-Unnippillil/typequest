// Run with Node and Playwright. Each invite opens in a fresh browser profile
// on an isolated LAN server, with no public relay or clipboard access.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {once} = require('node:events');

async function verify(browser,url) {
  const errors = [];
  async function page(width,height) {
    const tab = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    tab.on('pageerror',e=>errors.push(e));
    tab.setDefaultTimeout(8000);
    return tab;
  }
  const host = await page(1366,768);
  await host.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
    Object.defineProperty(navigator,'share',{value:async data=>{window.shared=data.url;}});
    localStorage.setItem('typequest-v1',JSON.stringify({hero:'ranger',sound:false}));
  });
  await host.goto(url);
  await host.click('#multi');
  await host.fill('#nickname','Nova');
  await host.click('#room-arcanist');
  await host.click('[data-action=host]');
  const link = await host.inputValue('#link');
  assert.match(link,/#room=[0-9a-f]{32}$/);
  await host.click('[data-action=copy]');
  assert.equal(await host.evaluate(()=>window.copied),link);
  await host.click('[data-action=share]');
  assert.equal(await host.evaluate(()=>window.shared),link);
  await host.click('[data-action=copy-code]');
  const code = await host.evaluate(()=>window.copied);
  assert.equal(code,link.split('#room=')[1]);

  // A first-time visitor never has to finish solo onboarding to join.
  const guest = await page(390,844);
  await guest.goto(link);
  await guest.waitForSelector('#panel.invitePrompt');
  assert.equal(await guest.evaluate(()=>location.hash),'');
  await guest.click('#room-ranger');
  await guest.fill('#nickname','Nova');
  await guest.press('#nickname','Enter');
  await host.waitForSelector('.seat:has-text("Nova 2")');
  assert.match(await guest.textContent('.seats'),/Arcanist.*Ranger/);
  await guest.click('[data-action=rename]');
  await guest.fill('#nickname','Quartz');
  await host.click('#room-vanguard');
  await guest.waitForSelector('.seat:has-text("Vanguard")');
  assert.equal(await guest.inputValue('#nickname'),'Quartz');
  await guest.press('#nickname','Enter');
  await host.waitForSelector('.seat:has-text("Quartz")');
  await guest.click('#room-arcanist');
  await host.waitForSelector('.seat:has-text("Arcanist")');

  // Pasted URLs and codes use the same route. Reject malformed input locally.
  const extra = await page(320,568);
  await extra.goto(url+'#room=bad');
  await extra.waitForSelector('#roomCode[aria-invalid=true]');
  await extra.fill('#roomCode',link+'&direct=1');
  assert.match(await extra.textContent('#joinHint'),/IP address/);
  await extra.fill('#roomCode',link);
  await extra.click('[data-action=join-code]');
  await extra.waitForSelector('#panel.lobby');
  await extra.click('[data-action=leave]');
  await host.waitForSelector('.seat:nth-child(3)',{state:'detached'});
  await extra.click('#multi');
  await extra.fill('#roomCode','  '+code.toUpperCase()+'  ');
  await extra.press('#roomCode','Enter');
  await host.waitForSelector('.seat:nth-child(3)');

  await host.setViewportSize({width:320,height:568});
  for (const tab of [host,guest,extra]) {
    await tab.waitForSelector('.seat:nth-child(3)');
    assert.ok(await tab.locator('#panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  // Clipboard restrictions still allow manual selection of either token.
  await host.evaluate(()=>{
    navigator.clipboard.writeText=async()=>{throw Error('Denied');};
    document.execCommand=()=>false;
  });
  for (const [action,text] of [['copy-code',code],['copy',link]]) {
    await host.click('[data-action='+action+']');
    await host.waitForSelector('#copyNotice:has-text("selected")');
    assert.equal(await host.locator('#link').evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),text);
  }

  // Leaving before the countdown ends brings everyone back to the lobby.
  await host.selectOption('#countdownTime','5');
  await host.click('[data-action=start]');
  await guest.waitForSelector('#countdown');
  await extra.close();
  for (const tab of [host,guest]) {
    await tab.waitForSelector('#panel.lobby');
    assert.equal(await tab.locator('#countdown').isVisible(),false);
    assert.equal(await tab.locator('body.playing').count(),0);
  }
  await host.selectOption('#mode','coop');
  await guest.waitForSelector('#panel-title:has-text("Co-op")');
  await host.selectOption('#countdownTime','0');
  await host.click('[data-action=start]');
  await guest.waitForSelector('body.playing');
  assert.equal(await guest.locator('body.in-versus').count(),0);
  assert.deepEqual(errors,[]);
}

(async()=>{
  const {createGameServer}=await import('../server.mjs');
  const server=createGameServer(null);
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    await verify(browser,'http://127.0.0.1:'+server.address().port+'/');
    console.log('Private invites, roster edits, narrow screens, clipboard fallback and interrupted countdown passed.');
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
