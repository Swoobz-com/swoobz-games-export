/* scratch (t13): two fresh loads pinned at the same env time: where do the pixels differ?  node twoloads.cjs [--v4]  (v4 = serve snapshot envworld.js 9309b9df by request interception, nothing on disk changes) */
const puppeteer = require('puppeteer-core'); const fs = require('fs'); const path = require('path');
const V4 = process.argv.includes('--v4'); const T = +(process.argv[process.argv.indexOf('--t') + 1] || 9000);
const PORT = 5473; /* t13r2 copy */ const SETTLE = process.argv.includes('--settle') ? +process.argv[process.argv.indexOf('--settle') + 1] : 150; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const grabs = [];
  try {
    for (let n = 0; n < 3; n++) {
      const page = await browser.newPage();
      if (V4) { await page.setRequestInterception(true); page.on('request', (r) => { if (/\/js\/envworld\.js/.test(r.url())) r.respond({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(__dirname, '..', 'source-snapshot', 'envworld.js')) }); else r.continue(); }); }
      await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'load' });
      await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all && window.SwoobahXLPlay.__warmReady().ghosts > 0 && window.__envReady && window.__envReady()', { timeout: 120000 });
      await sleep(500); await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(500);
      await page.evaluate('window.SwoobahXLPlay.__setManual(true); window.SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); window.SwoobahXLPlay.__pinClock(7000);');
      await page.evaluate(`window.__envPin(${T})`); for (let k = 0; k < 4; k++) { await sleep(90); await page.evaluate('window.pinDrift(1234)'); } await sleep(SETTLE);
      const u = await page.evaluate("document.getElementById('screen').toDataURL('image/png')");
      const px = await page.evaluate(async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height); return { w: im.width, h: im.height, b64: btoa(String.fromCharCode.apply(null, Array.from(d.data.subarray(0, 0)))) , data: Array.from(d.data) }; }, u);
      grabs.push(px); await page.close();
    }
    const diff = (a, b) => { let n = 0, mx = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let i = 0; i < a.data.length; i += 4) { const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])); if (d > 0) { n++; if (d > mx) mx = d; const p = i / 4, x = p % a.w, y = (p / a.w) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } } return { px: n, maxChannelDelta: mx, bbox: [x0, y0, x1, y1] }; };
    console.log(JSON.stringify({ v4: V4, t: T, size: [grabs[0].w, grabs[0].h], load1vs2: diff(grabs[0], grabs[1]), load1vs3: diff(grabs[0], grabs[2]) }));
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
