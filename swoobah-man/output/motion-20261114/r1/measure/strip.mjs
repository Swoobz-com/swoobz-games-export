/* diag/strip.mjs -- node strip.mjs <vp> <spec.json>   spec = [{name, seed, k0, k1, crop:[x,y,w,h], sc}]  (dt 16.667)
 * writes data/strips/<name>/f<k>.png + data/strips/<name>/meta.json */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = process.env.DIAG_PORT || '5479';
const LIB = readFileSync(join(HERE, 'page-lib.js'), 'utf8') + '\n' + '';
const SLIB = readFileSync(join(HERE, 'strip-lib.js'), 'utf8');
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const [, , vpName, specFile] = process.argv;
const specs = JSON.parse(readFileSync(specFile, 'utf8'));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 900000,
  args: ['--no-sandbox', '--force-device-scale-factor=1', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument(LIB);
await page.setViewport(VP[vpName]);
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
await page.evaluate(() => window.__D.install());
await page.evaluate(SLIB);
const bySeed = new Map();
for (const s of specs) { if (!bySeed.has(s.seed)) bySeed.set(s.seed, []); bySeed.get(s.seed).push(s); }
for (const [seed, ss] of bySeed) {
  const res = await page.evaluate((seed, ss) => window.__D.runStrip(seed, 16.667, ss), seed, ss);
  console.log('seed', seed, JSON.stringify(res.run));
  ss.forEach((s, i) => {
    const dir = join(HERE, 'data', 'strips', s.name); mkdirSync(dir, { recursive: true });
    const meta = [];
    for (const t of res.out[i]) {
      writeFileSync(join(dir, `f${String(t.k).padStart(5, '0')}.png`), Buffer.from(t.url.split(',')[1], 'base64'));
      meta.push({ k: t.k, ph: t.ph, clk: t.clk, hs: t.hs });
    }
    writeFileSync(join(dir, 'meta.json'), JSON.stringify({ spec: s, frames: meta }, null, 1));
    console.log(' ', s.name, meta.length, 'frames');
  });
}
await browser.close();
