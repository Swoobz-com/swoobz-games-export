/* scratch (t13): SN1 + ring close-up contact sheet at env times that land on frames 21,22,23,0,1,2 (wrap in the middle), and with reduced motion held. node sn1stills.cjs [--phone] */
const puppeteer = require('puppeteer-core'); const fs = require('fs'); const path = require('path');
const PHONE = process.argv.includes('--phone'); const PORT = 5473; /* t13r2 copy */ const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force-color-profile=srgb', '--no-first-run'], defaultViewport: PHONE ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1600, height: 900, deviceScaleFactor: 1 } });
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all && window.__envReady && window.__envReady()', { timeout: 120000 });
    await sleep(900); await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(500);
    await page.evaluate('SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); SwoobahXLPlay.__pinClock(7000);');
    if (PHONE) await page.evaluate('SwoobahXLPlay.__placeAt(55, 3)');
    const ts = [6650, 7350, 7700, 8050, 8400, 8750, 9100]; // frames 19..21 22 23 0 1 2 (350 ms each)
    const shots = [];
    for (const T of ts) {
      await page.evaluate(`window.__envPin(${T})`); for (let k = 0; k < 4; k++) { await sleep(90); await page.evaluate('window.pinDrift(1234)'); } await sleep(200);
      const r = await page.evaluate(async () => { const B = window.SwoobahBoardXL, v = B.view, E = window.SwoobahEnvWorld; const c = document.getElementById('screen'); const im = new Image(); im.src = c.toDataURL('image/png'); await im.decode();
        const x0 = Math.round(v.x + 2000 * v.scale), y0 = Math.round(v.y + 270 * v.scale), w = Math.round(170 * v.scale), h = Math.round(160 * v.scale), Z = 4;
        const o = document.createElement('canvas'); o.width = w * Z; o.height = h * Z; const g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, x0, y0, w, h, 0, 0, w * Z, h * Z);
        return { url: o.toDataURL('image/png'), idx: E.sheetIndex('SN1', E.motionPhase()), mt: E.motionPhase() }; });
      shots.push(r); fs.writeFileSync(path.join(__dirname, `sn1-${PHONE ? 'phone' : 'desktop'}-t${T}.png`), Buffer.from(r.url.split(',')[1], 'base64'));
    }
    console.log(JSON.stringify(shots.map((s, i) => ({ t: ts[i], mt: Math.round(s.mt), frame: s.idx }))));
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
