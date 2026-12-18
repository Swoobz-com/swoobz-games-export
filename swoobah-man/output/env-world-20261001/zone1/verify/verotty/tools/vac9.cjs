const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-first-run'], defaultViewport: { width: 1600, height: 900 } });
  for (const q of ['?env=new', '']) {
    const page = await browser.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto('http://127.0.0.1:5460/boardxl.html' + q, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 120000 });
    if (q) await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
    await sleep(1500);
    const st = () => page.evaluate(() => ({ mode: window.__envMode(), env: window.SwoobahEnvWorld ? Math.round(window.SwoobahEnvWorld.now()) : null, play: Math.round(window.SwoobahXLPlay.__play().clockMs), perf: Math.round(performance.now()) }));
    const log = [await st()];
    for (let i = 0; i < 4; i++) { await page.keyboard.press('e'); await sleep(700); log.push(await st()); }
    const setOld = await page.evaluate(() => window.__envSet('old')); await sleep(500); log.push(await st());
    const setNew = await page.evaluate(() => window.__envSet('new')); await sleep(500); log.push(await st());
    console.log(q || 'default', JSON.stringify({ log, setOld, setNew, errs }));
    await page.close();
  }
  await browser.close();
})();
