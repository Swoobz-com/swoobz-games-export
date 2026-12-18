/* t16b verotty: held-load harness on top of the t16 lib (own instrument). */
const L = require('./vlib.cjs');
const { VP, BASEURL } = L;
/* installed before any page script: SwoobahEnvWorld.load() has its completion callback HELD until window.__heldCb() is called; until window.__hold is false,
 * E.ready() answers false, so the board loop never calls E.update() (the env clock cannot run during the hold). */
function trap() {
  window.__hold = true; let _E;
  Object.defineProperty(window, 'SwoobahEnvWorld', { configurable: true, enumerable: true, get() { return _E; }, set(v) {
    _E = v;
    if (v && typeof v.load === 'function' && !v.__trapped) {
      v.__trapped = true; const ol = v.load, or = v.ready;
      v.ready = function () { return window.__hold ? false : or.call(v); };
      v.load = function (cb) { return ol.call(v, function (ok) { window.__loadOk = ok; window.__heldCb = function () { window.__heldCb = null; cb(ok); }; if (!window.__hold) window.__heldCb(); }); };
    }
  } });
}
async function openHeld(browser, vp, query, opts = {}) {
  const page = await browser.newPage(); await page.setViewport(VP[vp]);
  const errs = [], reqs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('requestfinished', (r) => reqs.push(r.url().replace(BASEURL, '') + ' ' + (r.response() ? r.response().status() : '-')));
  if (opts.rm) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (opts.intercept) {
    await page.setRequestInterception(true);
    page.on('request', (r) => { const u = r.url().split('?')[0]; for (const k of Object.keys(opts.intercept)) if (u.endsWith(k)) return r.respond({ status: 200, contentType: k.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8', body: opts.intercept[k] }); r.continue(); });
  }
  await page.evaluateOnNewDocument(L.preload);
  await page.evaluateOnNewDocument(trap);
  await page.goto(BASEURL + 'boardxl.html' + (query || ''), { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.__heldCb', { timeout: 120000 });
  return { page, errs, reqs };
}
module.exports = Object.assign({}, L, { trap, openHeld });
