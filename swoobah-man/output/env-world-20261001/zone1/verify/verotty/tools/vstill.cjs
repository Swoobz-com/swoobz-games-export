/* verotty pinned stills of plate rects at env times (compositor screenshots). node vstill.cjs <outprefix> --rects JSON --times a,b,c [--phone] [--thief c,r] [--opt k=0] [--mode old] */
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const a = process.argv.slice(2); const OUT = a[0]; const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const PHONE = a.includes('--phone'), OPT = arg('--opt', ''), THIEF = arg('--thief', ''), MODE = arg('--mode', 'new');
const RECTS = JSON.parse(arg('--rects', '[]')), TIMES = arg('--times', '0').split(',').map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const VW = PHONE ? 390 : +arg('--vw', 1600), VH = PHONE ? 844 : +arg('--vh', 900), DPR = PHONE ? 3 : 1;
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force-color-profile=srgb', '--no-first-run'], defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: PHONE, hasTouch: PHONE } });
  const page = await browser.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:5460/boardxl.html?env=new', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all && window.__envReady && window.__envReady()', { timeout: 120000 });
  await sleep(1500);
  await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(800);
  await page.evaluate((th) => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); if (th) { const [c, r] = th.split(',').map(Number); P.__placeAt(c, r); } P.__pinClock(7000); window.pinDrift(1234); }, THIEF);
  for (let k = 0; k < 30; k++) { await sleep(100); await page.evaluate('window.pinDrift(1234)'); }
  if (OPT) await page.evaluate((o) => { o.split(',').forEach((kv) => { const [k, v] = kv.split('='); window.SwoobahEnvWorld.setOpt(k, v !== '0'); }); }, OPT);
  if (MODE === 'old') await page.evaluate("window.__envSet('old')");
  const geo = await page.evaluate((RECTS) => { const B = window.SwoobahBoardXL, v = B.view, c = document.getElementById('screen'), r = c.getBoundingClientRect(), d = window.devicePixelRatio;
    return { scale: v.scale, rects: RECTS.map((R) => { const p0 = [v.x + R.x * v.scale, v.y + R.y * v.scale], p1 = [v.x + (R.x + R.w) * v.scale, v.y + (R.y + R.h) * v.scale]; return { id: R.id, x: p0[0] / d + r.left, y: p0[1] / d + r.top, w: (p1[0] - p0[0]) / d, h: (p1[1] - p0[1]) / d }; }) }; }, RECTS);
  for (const t of TIMES) {
    await page.evaluate((t) => window.__envPin(t), t);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const g of geo.rects) await page.screenshot({ path: `${OUT}-${g.id}-t${t}.png`, clip: { x: g.x, y: g.y, width: g.w, height: g.h, scale: DPR } });
  }
  console.log(JSON.stringify({ scale: geo.scale, rects: geo.rects, errs }));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
