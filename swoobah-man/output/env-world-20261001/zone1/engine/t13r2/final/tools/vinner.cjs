const puppeteer = require('puppeteer-core'); const fs = require('fs');
const pts = JSON.parse(fs.readFileSync(process.argv[2]));
(async () => {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-first-run'], defaultViewport: { width: 1600, height: 900 } });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + (process.env.ENVPORT || 5450) + '/boardxl.html?env=new', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.__envReady && window.__envReady()', { timeout: 120000 });
  const r = await page.evaluate((pts) => { const E = window.SwoobahEnvWorld, o = {}; for (const k in pts) { const v = pts[k].map(([x, y]) => E.innerAlpha('P10', x, y)); const pos = v.filter((a) => a > 0); o[k] = { n: v.length, innerAlphaGt0: pos.length, innerAlphaGt128: v.filter((a) => a > 128).length, max: Math.max(...v), mean: Math.round(v.reduce((s, a) => s + Math.max(0, a), 0) / v.length) }; } return o; }, pts);
  console.log(JSON.stringify(r)); await browser.close();
})();
