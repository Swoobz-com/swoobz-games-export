/* S38 MOBILE FRAME — capture + measure harness.
 *
 *   node output/mobile-s38/_probe.mjs desktop before
 *   node output/mobile-s38/_probe.mjs desktop after
 *   node output/mobile-s38/_probe.mjs phone 412 915 2.625
 *
 * Headed Chrome (device-truth law: headless lies). Never asserts money, never runs a gate.
 */
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'output/mobile-s38/';
const MODE = process.argv[2] || 'desktop';
const TAG = process.argv[3] || 'now';
const VW = Number(process.argv[4] || (MODE === 'phone' ? 412 : 1600));
const VH = Number(process.argv[5] || (MODE === 'phone' ? 915 : 900));
const DPR = Number(process.argv[6] || (MODE === 'phone' ? 2.625 : 1));

mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: [`--window-size=${Math.round(VW) + 16},${Math.round(VH) + 120}`, '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: MODE === 'phone', hasTouch: MODE === 'phone' },
});
const page = (await browser.pages())[0];
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
/* every sheet in AND lit AND its ember copy built -- a run that samples before the warm
 * copies land photographs a different picture and the diff reads as a change (S37 law). */
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 30000 });
await sleep(1200);
await page.evaluate('window.pinDrift(0)');
await sleep(400);

/* ---- THE DETERMINISTIC DUMP -------------------------------------------------
 * The idle picture is stable inside one page load but NOT across two, because every
 * cast phase is a function of `play.clockMs`, which accumulates real frame deltas.
 * So the dump pins that clock and repaints the frame SYNCHRONOUSLY through the same
 * two calls the page's paint() makes, then reads the pixels in the same tick. Two
 * runs then differ only by something that actually changed. */
const dump = async (hideGhosts) => page.evaluate((hide) => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
  const cv = document.getElementById('screen');
  const g = cv.getContext('2d', { willReadFrequently: true });
  const pl = P.__play();
  pl.clockMs = 8000;
  /* The four ambient ghosts carry a per-load phase the play gate ALSO hides for its ink
   * assertions (__ghostsVisible(false), S32). With them visible two loads differ by ~5k px
   * of ghost; with them hidden the picture is a pure function of the code. */
  P.__ghostsVisible(!hide);
  if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
  B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(g);
  const d = g.getImageData(0, 0, cv.width, cv.height);
  let s = '';
  const a = new Uint8Array(d.data.buffer);
  const CH = 0x8000;
  for (let i = 0; i < a.length; i += CH) s += String.fromCharCode.apply(null, a.subarray(i, i + CH));
  P.__ghostsVisible(true);
  return { w: cv.width, h: cv.height, b64: btoa(s) };
}, !!hideGhosts);
const A = await dump(true);
await sleep(500);
const B2 = await dump(true);
const stable = A.b64 === B2.b64;
const G = await dump(false);
console.log(`canvas ${A.w}x${A.h} idle-stable=${stable}`);
writeFileSync(`${OUT}px-${MODE}-${TAG}.bin`, Buffer.from(A.b64, 'base64'));
writeFileSync(`${OUT}pxg-${MODE}-${TAG}.bin`, Buffer.from(G.b64, 'base64'));
writeFileSync(`${OUT}px-${MODE}-${TAG}.json`, JSON.stringify({ w: A.w, h: A.h, stable }, null, 2));

/* ---- measurements ---- */
const meas = await page.evaluate(() => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
  const cv = document.getElementById('screen');
  const r = cv.getBoundingClientRect();
  const cell = P.__cellPx ? P.__cellPx(P.playerCell()[0], P.playerCell()[1]) : null;
  const dpr = cv.width / r.width;
  return {
    vw: innerWidth, vh: innerHeight, dpr,
    canvasCSS: [r.width, r.height], canvasTop: r.top,
    boardFrac: r.height / innerHeight,
    cellDevicePx: cell, cellCSS: cell / dpr,
    viewScale: B.view.scale, viewW: B.view.w, viewH: B.view.h,
    playerCell: P.playerCell(),
    artRadiusCells: P.PLAYER_ART_RADIUS_CELLS,
    bodyClass: document.body.className,
  };
});
console.log(JSON.stringify(meas, null, 2));
writeFileSync(`${OUT}meas-${MODE}-${TAG}.json`, JSON.stringify(meas, null, 2));
await page.screenshot({ path: `${OUT}full-${MODE}-${TAG}.png` });
await browser.close();
