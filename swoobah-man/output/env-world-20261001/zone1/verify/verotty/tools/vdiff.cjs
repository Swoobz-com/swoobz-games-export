/* pinned env-time A/B full-canvas diffs with options */
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb', '--no-first-run'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:5460/boardxl.html?env=new', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all && window.__envReady && window.__envReady()', { timeout: 120000 });
  await sleep(1500);
  await page.evaluate(() => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); P.__pinClock(7000); window.pinDrift(1234); });
  await sleep(800);
  const snap = async (t) => page.evaluate((t) => { window.__envPin(t); const c = document.getElementById('screen'); return Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data); }, t);
  const cases = [['all-on', ''], ['all-off', 'flow,halo,flash,bubbles,events,stones,plants,steam,patches,oldAmbience,capGlow']];
  const out = {};
  for (const [name, off] of cases) {
    await page.evaluate((off) => { const E = window.SwoobahEnvWorld; ['flow','halo','flash','bubbles','events','stones','plants','steam','patches','oldAmbience','capGlow'].forEach((k) => E.setOpt(k, true)); off.split(',').filter(Boolean).forEach((k) => E.setOpt(k, false)); }, off);
    for (let w = 0; w < 4; w++) await snap(5000);
    const A = await snap(9480), Bv = await snap(20000), A2 = await snap(9480);
    let n = 0, n2 = 0, mx = 0, rep = 0; const pts = [];
    for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - Bv[i]), Math.abs(A[i + 1] - Bv[i + 1]), Math.abs(A[i + 2] - Bv[i + 2])); if (d > 0) n++; if (d > 6) { n2++; if (pts.length < 20 && (i / 4) % 7 === 0) pts.push([(i / 4) % 1568, Math.floor(i / 4 / 1568), d]); } if (d > mx) mx = d;
      if (A[i] !== A2[i] || A[i + 1] !== A2[i + 1] || A[i + 2] !== A2[i + 2]) rep++; }
    out[name] = { px_changed: n, px_gt6: n2, max: mx, repeat_mismatch_px: rep, sample: pts };
    console.log(name, JSON.stringify(out[name]));
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
