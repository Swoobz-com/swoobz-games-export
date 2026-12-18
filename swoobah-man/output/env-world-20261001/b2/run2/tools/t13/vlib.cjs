/* t13r2 (codotty): copy of verotty's t16 vlib.cjs; changed: PORT 5473, extra ROIs (FN1, lant, P03/P10 already), opts.trap (hold the env load callback until __envRelease()). */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 5485, BASEURL = 'http://127.0.0.1:' + PORT + '/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VP = {
  desktop: { width: 1600, height: 900, deviceScaleFactor: 1 },
  phone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};
/* plate-px ROIs */
const ROIS = {
  SN1: { x: 2030, y: 296, w: 110, h: 100 }, steam: { x: 2262, y: 50, w: 160, h: 230 }, FB: { x: 2280, y: 140, w: 140, h: 140 },
  P03: { x: 1900, y: 250, w: 250, h: 160 }, S15: { x: 1990, y: 740, w: 90, h: 85 }, P10: { x: 2150, y: 760, w: 150, h: 150 },
  E1: { x: 1960, y: 600, w: 170, h: 200 }, bank: { x: 1880, y: 590, w: 320, h: 140 }, zone: { x: 1790, y: 56, w: 650, h: 894 },
  FN1: { x: 2355, y: 578, w: 120, h: 126 }, lant: { x: 2290, y: 120, w: 140, h: 170 },
  zone2: { x: 860, y: 0, w: 930, h: 420 }, S01: { x: 1690, y: 280, w: 56, h: 46 }, ST1: { x: 880, y: 0, w: 170, h: 270 }, P04: { x: 989, y: 241, w: 295, h: 122 }, P05: { x: 1512, y: 239, w: 281, h: 123 },
};
async function launch() {
  return puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 900000, args: ['--force-color-profile=srgb', '--no-first-run'] });
}
/* the in-page instrument: drawImage hook for SN1 frames, ellipse counter, paint boundaries, pixel grabs */
function preload() {
  window.__vt = { snOn: false, map: null, log: [], paints: [], ell: 0, ellPerPaint: [] };
  const P = CanvasRenderingContext2D.prototype, di = P.drawImage, el = P.ellipse;
  P.drawImage = function (img) { const V = window.__vt; if (V.map && V.map.has(img)) V.log.push([V.map.get(img), +this.globalAlpha.toFixed(4), this.globalCompositeOperation, this.canvas && this.canvas.id]); return di.apply(this, arguments); };
  P.ellipse = function () { if (this.canvas && this.canvas.id === 'screen') window.__vt.ell++; return el.apply(this, arguments); };
}
async function openPage(browser, vp, query, opts = {}) {
  const page = await browser.newPage();
  await page.setViewport(VP[vp]);
  const errs = [], reqs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('requestfinished', (r) => reqs.push(r.url().replace(BASEURL, '') + ' ' + (r.response() ? r.response().status() : '-')));
  page.on('requestfailed', (r) => reqs.push(r.url().replace(BASEURL, '') + ' FAILED'));
  if (opts.rm) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (opts.z2off) {      /* run2: zone 2's manifest 404 (single-zone reference) */
    await page.setRequestInterception(true);
    page.on('request', (r) => { const u = r.url().split('?')[0]; if (u.endsWith('/assets/env-world/zone2/manifest.json')) return r.respond({ status: 404, contentType: 'text/plain', body: 'run2 z2off' }); r.continue(); });
  } else if (opts.intercept) {
    await page.setRequestInterception(true);
    page.on('request', (r) => { const u = r.url(); for (const k of Object.keys(opts.intercept)) if (u.split('?')[0].endsWith(k)) return r.respond({ status: 200, contentType: k.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8', body: opts.intercept[k] }); r.continue(); });
  }
  if (opts.trap) await page.evaluateOnNewDocument(() => {
    let api = null; window.__envLoaded = false;
    Object.defineProperty(window, 'SwoobahEnvWorld', { configurable: true, get() { return api; }, set(v) { api = v; const ld = v.load; v.load = function (cb) { return ld.call(v, function (ok) { if (window.pinDrift) window.pinDrift(1234); window.__envLoaded = true; window.__envOk = ok; window.__envRelease = function () { cb(ok); }; }); }; } });
  });
  if (!opts.noHook) await page.evaluateOnNewDocument(preload);
  if (opts.seed) await page.evaluateOnNewDocument(() => {
    let s = 0x2545f491; const r = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Math.random = r; crypto.getRandomValues = function (a) { for (let i = 0; i < a.length; i++) a[i] = Math.floor(r() * 256); return a; };
  });
  await page.goto(BASEURL + 'boardxl.html' + (query || ''), { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady()', { timeout: 120000 });
  if (opts.trap) await page.waitForFunction('window.__envLoaded === true', { timeout: 120000 });
  else if (query && /env=new/.test(query)) await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 120000 });
  return { page, errs, reqs };
}
/* page-side helpers installed after load */
async function install(page) {
  await page.evaluate((ROIS) => {
    const V = window.__vt; const E = window.SwoobahEnvWorld;
    if (E && !V.wrapped && E.sheetFrames) {
      const f = E.sheetFrames('SN1'); V.map = new Map(); f.stone.forEach((im, i) => V.map.set(im, 's' + i)); if (f.ring) f.ring.forEach((im, i) => V.map.set(im, 'r' + i));
      V.count = f.count; V.period = f.periodMs;
      const db = E.drawBack; E.drawBack = function () { V.paints.push({ at: V.log.length, ell0: V.ell }); return db.apply(this, arguments); };
      V.wrapped = true;
    }
    V.ROIS = ROIS;
    V.cv = document.createElement('canvas');
    V.rect = (r) => { const v = window.SwoobahBoardXL.view; const c = document.getElementById('screen'); let x = Math.round(v.x + r.x * v.scale), y = Math.round(v.y + r.y * v.scale), w = Math.round(r.w * v.scale), h = Math.round(r.h * v.scale);
      const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(c.width, x + w), y1 = Math.min(c.height, y + h); return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) }; };
    V.full = () => { const c = document.getElementById('screen'); V.cv.width = c.width; V.cv.height = c.height; const g = V.cv.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, c.width, c.height); g.drawImage(c, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    V.snaps = {};
    V.cmp = (a, b, rect, W) => { let n = 0, mx = 0, sum = 0, cnt = 0; for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) { const i = (y * W + x) * 4; const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > mx) mx = d; if (d > 2) n++; sum += d; cnt++; } return { n2: n, max: mx, mean: cnt ? +(sum / cnt).toFixed(4) : 0, px: cnt }; };
    V.raf2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    V.measure = (label, vsSnaps) => { const c = document.getElementById('screen'); const W = c.width; const d = V.full(); const out = { label };
      const E = window.SwoobahEnvWorld; if (E) { const cc = E.census().clock; out.clock = cc.now; out.mt = cc.mt; out.tw = cc.tw; out.reduced = cc.reduced; out.idx = E.sheetIndex ? E.sheetIndex('SN1', cc.mt) : null; out.ev = E.eventInfo(); }
      const all = { x: 0, y: 0, w: W, h: c.height };
      if (V.prev) { out.dPrev = { all: V.cmp(d, V.prev, all, W) }; for (const k of Object.keys(V.ROIS)) out.dPrev[k] = V.cmp(d, V.prev, V.rect(V.ROIS[k]), W); }
      for (const s of (vsSnaps || [])) if (V.snaps[s]) { out['vs_' + s] = { all: V.cmp(d, V.snaps[s], all, W) }; for (const k of Object.keys(V.ROIS)) out['vs_' + s][k] = V.cmp(d, V.snaps[s], V.rect(V.ROIS[k]), W); }
      const P = V.paints, L = V.log; out.paints = P.length; const per = [];
      for (let i = 0; i < P.length; i++) { const a = P[i].at, b = i + 1 < P.length ? P[i + 1].at : L.length; per.push(L.slice(a, b).map((e) => e.join('/'))); }
      out.sn1 = per.length ? per[per.length - 1] : null; out.sn1AllPaints = per; out.ellLast = P.length ? (V.ell - P[P.length - 1].ell0) : null;
      V.paints = []; V.log = []; V.prev = d; V.lastFrame = d; return out; };
    V.snap = (name) => { V.snaps[name] = V.lastFrame; };
    V.crop = (r, scale) => { const c = document.getElementById('screen'); const R = V.rect(r); const o = document.createElement('canvas'); o.width = R.w * (scale || 1); o.height = R.h * (scale || 1); const g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, R.x, R.y, R.w, R.h, 0, 0, o.width, o.height); return o.toDataURL('image/png'); };
  }, ROIS);
}
async function settle(page) { await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); }
async function step(page, dt) { await page.evaluate((dt) => window.__envStep(dt), dt); await settle(page); }
async function measure(page, label, vs) { return page.evaluate((l, v) => window.__vt.measure(l, v), label, vs || []); }
async function savePng(page, file, roi, scale) { const u = await page.evaluate((r, s) => window.__vt.crop(r, s), roi, scale || 1); fs.writeFileSync(file, Buffer.from(u.split(',')[1], 'base64')); }
async function setRM(page, on) {
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: on ? 'reduce' : 'no-preference' }]);
  if (await page.evaluate('!!window.SwoobahEnvWorld')) await page.waitForFunction((on) => window.SwoobahEnvWorld.reduced() === on, { timeout: 5000 }, on);
  await settle(page);
}
async function freezePlay(page, vp) {
  await page.evaluate((vp) => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); P.__pinClock(7000); if (vp === 'phone') P.__placeAt(55, 3); window.pinDrift(1234); }, vp);
  await sleep(800); await settle(page);
}
module.exports = { launch, openPage, install, step, measure, savePng, setRM, freezePlay, settle, sleep, ROIS, VP, PORT, BASEURL, fs };
