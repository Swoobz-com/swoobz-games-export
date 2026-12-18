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
  const ALL=['flow','halo','flash','bubbles','events','stones','plants','steam','patches','oldAmbience','capGlow']; const cases = [['all-on','']].concat(ALL.map((k) => ['only-' + k, ALL.filter((x) => x !== k).join(',')]));
  const out = {};
  for (const [name, off] of cases) {
    await page.evaluate((off) => { const E = window.SwoobahEnvWorld; ['flow','halo','flash','bubbles','events','stones','plants','steam','patches','oldAmbience','capGlow'].forEach((k) => E.setOpt(k, true)); off.split(',').filter(Boolean).forEach((k) => E.setOpt(k, false)); }, off);
    for (let w = 0; w < 4; w++) await snap(5000);
    const A = await snap(9480), Bv = await snap(20000), A2 = await snap(9480); const LM = await page.evaluate(() => { const B = window.SwoobahBoardXL, c = document.getElementById('screen'); const m = document.createElement('canvas'); m.width = c.width; m.height = c.height; const g = m.getContext('2d'); g.fillStyle='#fff'; for (let r = 0; r <= 21; r++) for (let cc = 36; cc <= 56; cc++) { if (!B.laneAt(cc, r)) continue; const p = [B.moveToCanvas(cc, r), B.moveToCanvas(cc + 1, r), B.moveToCanvas(cc + 1, r + 1), B.moveToCanvas(cc, r + 1)]; g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < 4; i++) g.lineTo(p[i][0], p[i][1]); g.closePath(); g.fill(); } const d = g.getImageData(0,0,m.width,m.height).data; const o=[]; for (let i=0;i<d.length;i+=4) o.push(d[i+3]>200?1:0); return o; });
    let n = 0, n2 = 0, mx = 0, rep = 0; const pts = [];
    for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - Bv[i]), Math.abs(A[i + 1] - Bv[i + 1]), Math.abs(A[i + 2] - Bv[i + 2])); if (d > 0 && LM[i/4]) n++; if (d > 6 && LM[i/4]) { n2++; if (pts.length < 20 && (i / 4) % 7 === 0) pts.push([(i / 4) % 1568, Math.floor(i / 4 / 1568), d]); } if (LM[i/4] && d > mx) mx = d;
      if (A[i] !== A2[i] || A[i + 1] !== A2[i + 1] || A[i + 2] !== A2[i + 2]) rep++; }
    out[name] = { px_changed: n, px_gt6: n2, max: mx, repeat_mismatch_px: rep, sample: pts };
    console.log(name, JSON.stringify(out[name]));
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
