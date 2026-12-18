/* verotty AC6: reduced motion on mid-run, then off: does anything pop? Region diffs A(reduced) -> B(first frames after un-reduce) vs B -> C (normal motion 100 ms later). */
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const OUT = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RECTS = [{ id: 'SN1', x: 2040, y: 306, w: 90, h: 80 }, { id: 'steam', x: 2262, y: 50, w: 160, h: 230 }, { id: 'FB', x: 2280, y: 140, w: 140, h: 140 }, { id: 'P03', x: 1900, y: 250, w: 250, h: 160 }, { id: 'S15', x: 1990, y: 740, w: 90, h: 85 }];
(async () => {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force-color-profile=srgb', '--no-first-run'], defaultViewport: { width: 3400, height: 1900 } });
  const page = await browser.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:5460/boardxl.html?env=new', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.__envReady && window.__envReady()', { timeout: 120000 });
  await page.evaluate(() => { window.SwoobahXLPlay.__ghostsVisible(false); });
  await sleep(9000);
  const geo = await page.evaluate((RECTS) => { const v = window.SwoobahBoardXL.view, r = document.getElementById('screen').getBoundingClientRect(); return RECTS.map((R) => ({ id: R.id, x: v.x + R.x * v.scale + r.left, y: v.y + R.y * v.scale + r.top, width: R.w * v.scale, height: R.h * v.scale })); }, RECTS);
  const shotAll = async (tag) => { const o = {}; for (const g of geo) { const p = `${OUT}-${g.id}-${tag}.png`; await page.screenshot({ path: p, clip: { x: g.x, y: g.y, width: g.width, height: g.height } }); o[g.id] = p; } return o; };
  const n0 = await shotAll('N0'); await sleep(100); const n1 = await shotAll('N1');      /* normal motion reference: 100 ms apart */
  const clk0 = await page.evaluate(() => window.SwoobahEnvWorld.now());
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await sleep(300); const r0 = await shotAll('R0'); await sleep(1500); const r1 = await shotAll('R1');
  const clkR = await page.evaluate(() => [window.SwoobahEnvWorld.now(), window.SwoobahEnvWorld.reduced(), window.SwoobahEnvWorld.eventInfo()]);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const b = await shotAll('B'); await sleep(100); const c = await shotAll('C'); await sleep(2000); const d = await shotAll('D');
  const clkB = await page.evaluate(() => window.SwoobahEnvWorld.now());
  console.log(JSON.stringify({ clk0, clkR, clkB, errs }));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
