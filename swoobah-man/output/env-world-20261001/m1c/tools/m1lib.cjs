/* M1 shared harness lib (port 5479 only). NODE_PATH=<export>/node_modules */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.M1PORT || 5479), BASEURL = 'http://127.0.0.1:' + PORT + '/';
const M1 = path.join(__dirname, '..');
const SNAP = path.join(M1, 'source-snapshot');
const V6 = path.join(M1, '..', 'zone1', 'engine', 'source-snapshot', 'envworld.v6-9ddd9ab0.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VP = {
  desktop: { width: 1600, height: 900, deviceScaleFactor: 1 },
  phone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};
const ROIS = {
  SN1: { x: 2030, y: 296, w: 110, h: 100 }, FN1: { x: 2350, y: 575, w: 140, h: 130 }, steam: { x: 2262, y: 50, w: 160, h: 230 }, FB: { x: 2280, y: 140, w: 140, h: 140 },
  P03: { x: 1900, y: 250, w: 250, h: 160 }, S15: { x: 1990, y: 740, w: 90, h: 85 }, P10: { x: 2150, y: 760, w: 150, h: 150 },
  E1: { x: 1960, y: 600, w: 170, h: 200 }, bank: { x: 1880, y: 590, w: 320, h: 140 }, zone: { x: 1790, y: 56, w: 650, h: 894 },
};
async function launch(extra) {
  return puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 900000, args: ['--force-color-profile=srgb', '--no-first-run'].concat(extra || []) });
}
/* opts: rm (reduced motion from the start), intercept {suffix: {body, type} | fn(req)}, hold {suffix: promise-gate object}, noWaitEnv, onNewDoc (function), query */
async function openPage(browser, vp, query, opts) {
  opts = opts || {};
  const page = await browser.newPage();
  await page.setViewport(VP[vp]);
  const errs = [], reqs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  page.on('requestfinished', (r) => reqs.push(r.url().replace(BASEURL, '') + ' ' + (r.response() ? r.response().status() : '-')));
  page.on('requestfailed', (r) => reqs.push(r.url().replace(BASEURL, '') + ' FAILED'));
  if (opts.rm) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (opts.intercept || opts.hold) {
    await page.setRequestInterception(true);
    page.on('request', async (r) => {
      const u = r.url().split('?')[0];
      for (const k of Object.keys(opts.hold || {})) if (u.endsWith(k)) { await opts.hold[k].promise; return r.continue(); }
      for (const k of Object.keys(opts.intercept || {})) if (u.endsWith(k)) {
        const v = opts.intercept[k];
        if (typeof v === 'function') { const res = await v(r); if (res === 'continue') return r.continue(); return r.respond(res); }
        return r.respond({ status: v.status || 200, contentType: v.type || (k.endsWith('.json') ? 'application/json' : k.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8'), body: v.body });
      }
      return r.continue();
    });
  }
  if (opts.onNewDoc) for (const fn of [].concat(opts.onNewDoc)) await page.evaluateOnNewDocument(fn);
  await page.goto(BASEURL + 'boardxl.html' + (query || ''), { waitUntil: opts.waitUntil || 'load' });
  if (opts.early) return { page, errs, reqs };
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady()', { timeout: 120000 });
  if (query && /env=new/.test(query) && !opts.noWaitEnv) await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 120000 });
  return { page, errs, reqs };
}
async function settleArt(page) {
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
  await sleep(500);
  await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })');
  await sleep(500);
}
async function freeze(page, vp) {
  await page.evaluate((vp) => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); P.__pinClock(7000); if (vp === 'phone') P.__placeAt(55, 3); window.pinDrift(1234); }, vp);
  await sleep(800);
}
async function pinAt(page, T) { await page.evaluate(`window.__envPin(${T})`); for (let k = 0; k < 4; k++) { await sleep(90); await page.evaluate('window.pinDrift(1234)'); } await sleep(200); }
async function shot(page) { return page.evaluate("document.getElementById('screen').toDataURL('image/png')"); }
function savePng(dataUrl, file) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64')); }
/* page-side helpers: pixel compare of two data URLs, restricted to plate-px rects (via the board view) */
async function installCmp(page) {
  await page.evaluate((ROIS) => {
    window.__m1 = {
      ROIS,
      rect(r) { const v = window.SwoobahBoardXL.view, c = document.getElementById('screen'); const x = Math.round(v.x + r.x * v.scale), y = Math.round(v.y + r.y * v.scale), w = Math.round(r.w * v.scale), h = Math.round(r.h * v.scale);
        const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(c.width, x + w), y1 = Math.min(c.height, y + h); return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) }; },
      async dec(url) { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; },
      cmp(a, b, r) { let n = 0, mx = 0, sum = 0, cnt = 0; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const i = (y * a.w + x) * 4; const d = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]), Math.abs(a.d[i + 2] - b.d[i + 2])); if (d > 2) n++; if (d > mx) mx = d; sum += d; cnt++; }
        let nz = 0; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const i = (y * a.w + x) * 4; if (a.d[i] !== b.d[i] || a.d[i + 1] !== b.d[i + 1] || a.d[i + 2] !== b.d[i + 2] || a.d[i + 3] !== b.d[i + 3]) nz++; }
        return { px: cnt, anyDiff: nz, over2: n, max: mx, mean: cnt ? +(sum / cnt).toFixed(5) : 0 }; },
      async cmpUrls(u1, u2, rects) { const a = await this.dec(u1), b = await this.dec(u2); const out = { size: [a.w, a.h, b.w, b.h] }; if (a.w !== b.w || a.h !== b.h) { out.sizeMismatch = true; return out; }
        out.full = this.cmp(a, b, { x: 0, y: 0, w: a.w, h: a.h }); for (const k of Object.keys(rects || this.ROIS)) out[k] = this.cmp(a, b, this.rect((rects || this.ROIS)[k])); return out; },
    };
  }, ROIS);
}
module.exports = { puppeteer, fs, path, CHROME, PORT, BASEURL, M1, SNAP, V6, sleep, VP, ROIS, launch, openPage, settleArt, freeze, pinAt, shot, savePng, installCmp };
