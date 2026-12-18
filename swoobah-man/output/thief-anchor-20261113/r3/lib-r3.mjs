import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json');
export const puppeteer = require('puppeteer-core');
export const HERE = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/r3/';
const BASE = HERE + '../';
export const SRC = { pre1: fs.readFileSync(BASE + 'xlplay.pre.js', 'utf8'), pre2: fs.readFileSync(BASE + 'r2/xlplay.pre-r2.js', 'utf8'), fix: fs.existsSync(HERE + 'xlplay.fix-r3.js') ? fs.readFileSync(HERE + 'xlplay.fix-r3.js', 'utf8') : null };
export const PORT = process.env.VPORT || '5491';
export const URLS = { def: `http://localhost:${PORT}/boardxl.html`, env: `http://localhost:${PORT}/boardxl.html?env=new` };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const launch = () => puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-gl=angle', '--use-angle=gl'] });
export const HOOK = () => {
  const V = window.__V = { n: 0, log: null, skipRange: null, skipSet: null, skipBody: false, skipShadow: false, lastE: null, bodySkipped: 0, shadowSkipped: 0, ell: null };
  const C = CanvasRenderingContext2D.prototype;
  const oe = C.ellipse, od = C.drawImage, of = C.fill, ob = C.beginPath;
  C.beginPath = function () { V.lastE = null; return ob.apply(this, arguments); };
  C.ellipse = function (x, y, rx, ry) { V.lastE = { x, y, rx, ry }; if (V.ell) V.ell.push([x, y, rx, ry]); return oe.apply(this, arguments); };
  C.fill = function () {
    if (V.skipShadow && V.lastE && Math.abs(V.lastE.ry / V.lastE.rx - 0.26 / 0.62) < 0.01) { V.shadowSkipped++; V.lastE = null; return; }
    return of.apply(this, arguments);
  };
  C.drawImage = function (img) {
    if (arguments.length === 9 && arguments[3] === 128 && arguments[4] === 128) {
      const i = V.n++;
      if (V.log) V.log.push([arguments[5], arguments[6], arguments[7], arguments[8], this.globalAlpha]);
      if (V.skipBody || (V.skipRange && i >= V.skipRange[0] && i < V.skipRange[1]) || (V.skipSet && V.skipSet.has(i))) { V.bodySkipped++; return; }
    }
    return od.apply(this, arguments);
  };
};
/* which: 'new' (served) | 'pre1' | 'pre2' (served by request interception) */
export async function openPage(browser, { url, vw = 1600, vh = 900, dpr = 2, which = 'new', mobile = false, noRound = false, seed = false }) {
  const p = await browser.newPage();
  await p.setViewport({ width: vw, height: vh, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  await p.evaluateOnNewDocument(HOOK);
  if (seed) await p.evaluateOnNewDocument(() => { let st = 123456789; crypto.getRandomValues = function (a) { for (let i = 0; i < a.length; i++) { st = (Math.imul(st, 1664525) + 1013904223) >>> 0; a[i] = st >>> 24; } return a; }; });
  if (which !== 'new') {
    await p.setRequestInterception(true);
    p.on('request', (q) => { if (q.url().includes('/js/xlplay.js')) q.respond({ status: 200, contentType: 'application/javascript', body: SRC[which] }); else q.continue(); });
  }
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all, { timeout: 120000 });
  if (url.includes('env=new')) await p.waitForFunction(() => window.__envReady && __envReady(), { timeout: 120000 });
  await sleep(2000);
  if (noRound) { await p.evaluate(() => { SwoobahXLPlay.__setManual(true); window.pinDrift(0); }); await sleep(2500); p.__errs = errs; return p; }
  await p.evaluate(async () => { await SwoobahXLPlay.startRound(); window.pinDrift(0); SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); });
  p.__errs = errs;
  return p;
}
