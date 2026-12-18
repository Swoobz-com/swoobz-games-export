/* smoke: load ?env=new, wait for env-ready, print the census summary and any page errors.  NODE_PATH=<export>/node_modules node smoke.cjs [--phone] [--port 5475] */
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const PORT = Number((args[args.indexOf('--port') + 1]) || 5475);
const phone = args.includes('--phone');
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb', '--no-first-run'] });
  try {
    const page = await browser.newPage();
    await page.setViewport(phone ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1600, height: 900, deviceScaleFactor: 1 });
    const errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 1500));
    const c = await page.evaluate('(function(){var c=window.SwoobahEnvWorld.census();return {ready:c.ready,failed:c.failed,zones:c.zones,layers:c.layers.length,pools:c.pools,totalMiB:c.totalMiB,cacheKey:c.cacheKey,builds:c.cacheBuilds,clock:c.clock,lantern:c.lantern,planner:c.planner,notes:c.notes}})()');
    console.log(JSON.stringify({ c, errs }, null, 1).slice(0, 3500));
  } finally { await browser.close(); }
})();
