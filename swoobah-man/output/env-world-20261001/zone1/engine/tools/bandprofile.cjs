/* How wide is the STILL BAND around the five bank cobbles? The flow mask (innerAlpha of P10) with and without masks[P10].flowExclude, on the same page, sampled on every plate pixel of the
 * west bank (1895..2185 x 598..745). Python then groups the ratio (with exclude / without) by the distance to the nearest cobble body pixel:
 *   NODE_PATH=... node bandprofile.cjs   ->  ../band-profile-raw.json ;  python bandprofile.py  ->  ../band-profile.json
 * The "without" load request-intercepts manifest.json and deletes the flowExclude list; nothing on disk changes. */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.ENVPORT || 5450);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const X0 = 1895, Y0 = 598, X1 = 2185, Y1 = 745;
async function dump(browser, stripExclude) {
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on('request', async (r) => {
    if (stripExclude && r.url().endsWith('/zone1/manifest.json')) {
      const m = JSON.parse(fs.readFileSync('C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/manifest.json', 'utf8'));
      m.masks.forEach((k) => { delete k.flowExclude; });
      r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(m) });
    } else r.continue();
  });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'load' });
  await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
  const g = await page.evaluate((X0, Y0, X1, Y1) => { const E = window.SwoobahEnvWorld, w = X1 - X0, h = Y1 - Y0, o = new Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = E.innerAlpha('P10', X0 + x, Y0 + y); return { w, h, a: o, notes: E.census().notes }; }, X0, Y0, X1, Y1);
  await page.close(); return g;
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 600000 });
  try {
    const withEx = await dump(browser, false), without = await dump(browser, true);
    fs.writeFileSync(path.join(__dirname, '..', 'band-profile-raw.json'), JSON.stringify({ x0: X0, y0: Y0, with: withEx.a, without: without.a, w: withEx.w, h: withEx.h, notesWith: withEx.notes, notesWithout: without.notes }));
    console.log('ok', withEx.notes.filter((n) => /exclude/.test(n)), without.notes.filter((n) => /exclude/.test(n)));
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
