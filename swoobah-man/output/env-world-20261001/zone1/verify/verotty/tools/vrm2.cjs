/* AC6 isolated: drift pinned, env clock pinned. normal@T0 -> reduce (R) -> un-reduce, then env pinned at T0, T0+33, T0+66, T0+200, T0+1000 */
const puppeteer = require('puppeteer-core');
const OUT = process.argv[2]; const T0 = 9953;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RECTS = [{ id: 'SN1', x: 2040, y: 306, w: 90, h: 80 }, { id: 'steam', x: 2262, y: 50, w: 160, h: 230 }, { id: 'FB', x: 2280, y: 140, w: 140, h: 140 }, { id: 'P03', x: 1900, y: 250, w: 250, h: 160 }, { id: 'S15', x: 1990, y: 740, w: 90, h: 85 }, { id: 'P10', x: 2150, y: 760, w: 150, h: 150 }];
(async () => {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force-color-profile=srgb', '--no-first-run'], defaultViewport: { width: 3400, height: 1900 } });
  const page = await browser.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:5460/boardxl.html?env=new', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.__envReady && window.__envReady()', { timeout: 120000 });
  await page.evaluate(() => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); P.__pinClock(7000); window.pinDrift(1234); });
  await sleep(1500);
  const geo = await page.evaluate((RECTS) => { const v = window.SwoobahBoardXL.view, r = document.getElementById('screen').getBoundingClientRect(); return RECTS.map((R) => ({ id: R.id, x: v.x + R.x * v.scale + r.left, y: v.y + R.y * v.scale + r.top, width: R.w * v.scale, height: R.h * v.scale })); }, RECTS);
  const shot = async (tag) => { await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); for (const g of geo) await page.screenshot({ path: `${OUT}-${g.id}-${tag}.png`, clip: { x: g.x, y: g.y, width: g.width, height: g.height } }); };
  await page.evaluate((t) => window.__envPin(t), T0); await shot('N');
  await page.evaluate((t) => window.__envPin(t + 33), T0); await shot('N33');
  await page.evaluate((t) => window.__envPin(t), T0);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await sleep(300); await shot('R');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]); await sleep(300);
  const st = await page.evaluate(() => ({ reduced: window.SwoobahEnvWorld.reduced(), now: window.SwoobahEnvWorld.now() }));
  for (const d of [0, 33, 66, 200, 1000, 3500]) { await page.evaluate((t) => window.__envPin(t), T0 + d); await shot('U' + d); }
  console.log(JSON.stringify({ st, errs }));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
