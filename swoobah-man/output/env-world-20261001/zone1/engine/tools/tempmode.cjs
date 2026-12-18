const puppeteer = require('puppeteer-core'); const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, defaultViewport: { width: 1600, height: 900 } });
  const p = await b.newPage(); const msgs = [];
  await p.setRequestInterception(true);
  p.on('request', r => { if (r.url().endsWith('/assets/env-world/zone1/manifest.json')) r.respond({ status: 404, body: 'nope' }); else r.continue(); });
  p.on('pageerror', e => msgs.push('pageerror ' + e.message));
  await p.goto('http://127.0.0.1:5450/boardxl.html?env=new&envtemp=1');        /* the stencil half-state exists ONLY behind this explicit debug flag; without it a missing manifest fails closed (tools/faults.cjs) */
  await p.waitForFunction('window.__envReady && window.__envReady() && window.BOARD_XL_READY && SwoobahXLPlay.__artReady().all', { timeout: 60000 }); await sleep(800);
  await p.evaluate('SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); window.__envPin(8000)'); await sleep(900); await p.evaluate('window.pinDrift(1234)'); await sleep(300);
  const c = await p.evaluate('window.__envCensus()');
  console.log(JSON.stringify({ ready: c.ready, temporary: c.temporary, notes: c.notes, MiB: c.totalMiB, layers: c.layers.length, msgs }));
  const u = await p.evaluate("document.getElementById('screen').toDataURL('image/png')"); fs.writeFileSync('temp-mode.png', Buffer.from(u.split(',')[1], 'base64'));
  await b.close();
})();
