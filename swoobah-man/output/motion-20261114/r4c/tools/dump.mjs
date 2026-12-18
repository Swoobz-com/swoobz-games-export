/* r4c T2: the pinned canvas dump of tools/s41/_probe-s41.mjs (MODE dump), the harness the js/xlplay.js:1835-1842
 * finding came from (output/live-s41/README.md section 8): headed Chrome, default page, pinDrift(0) + __pinClock(8000)
 * + __ghostsVisible(false), repainted through the page's own two draw calls and read in the same tick.
 * Changes from the original: URL = the DEFAULT page (no ?cast; s38 is the default set), port and output from argv,
 * md5 of the buffer instead of a .bin, and it records whether js/xlsfx.js was in at dump time.
 * node dump.mjs <port> <tag>  -> appends one JSON line to ../data/dump.ndjson */
import { appendFileSync } from 'node:fs';
import crypto from 'node:crypto';
import puppeteer from 'puppeteer-core';
const [, , PORT, TAG] = process.argv;
const VW = 1600, VH = 900;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false,
  args: [`--window-size=${VW + 16},${VH + 120}`, '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: VW, height: VH, deviceScaleFactor: 1 },
});
const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url || '')) errs.push(m.text()); });
const reqs = []; page.on('request', (r) => reqs.push(r.url().replace(/^https?:\/\/[^/]+\//, '')));
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 30000 });
await sleep(+(process.env.SETTLE || 1200));   // r4c: SETTLE, see BUILD-LOG T2 (the r3c warm starts 1500 ms after the art)
await page.evaluate('window.pinDrift(0)');
await sleep(400);
const paint = async () => page.evaluate(() => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
  const cv = document.getElementById('screen');
  const g = cv.getContext('2d', { willReadFrequently: true });
  P.__pinClock(8000);
  P.__ghostsVisible(false);
  if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
  B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(g);
  const d = g.getImageData(0, 0, cv.width, cv.height);
  let s = '';
  const a = new Uint8Array(d.data.buffer);
  for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  P.__ghostsVisible(true);
  return { w: cv.width, h: cv.height, b64: btoa(s), sfx: typeof window.SwoobahXLSfx, tag: !!document.querySelector('script[src="js/xlsfx.js"]') };
});
const A = await paint();
await sleep(300);
const B2 = await paint();
const md5 = crypto.createHash('md5').update(Buffer.from(A.b64, 'base64')).digest('hex');
if (process.env.BINDIR) { const { writeFileSync } = await import('node:fs'); writeFileSync(`${process.env.BINDIR}/${TAG}-${md5.slice(0, 8)}-A.bin`, Buffer.from(A.b64, 'base64')); writeFileSync(`${process.env.BINDIR}/${TAG}-${md5.slice(0, 8)}-B.bin`, Buffer.from(B2.b64, 'base64')); }
const row = { tag: TAG, port: PORT, w: A.w, h: A.h, md5, md5B: crypto.createHash('md5').update(Buffer.from(B2.b64, 'base64')).digest('hex'), stable: A.b64 === B2.b64, sfx: A.sfx, sfxScriptInDom: A.tag, xlsfxRequested: reqs.includes('js/xlsfx.js'), reqs: reqs.length, errs };
appendFileSync(new URL('../data/dump.ndjson', import.meta.url), JSON.stringify(row) + '\n');
console.log(JSON.stringify(row));
await browser.close();
