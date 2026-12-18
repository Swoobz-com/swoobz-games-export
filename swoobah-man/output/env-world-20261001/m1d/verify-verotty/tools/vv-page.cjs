/* verotty M1c (copy of M1b) harness lib part 2: page open with interception, zone census, pins, ROI grab, diff, sniffer reads */
const L = require('./vv-lib.cjs'); const { fs, BASE, ZDIR, VP, sleep, SNIFFER } = L;
/* opts: rm, index (string|null=404), man (string|null=404|undefined=404), z1man, missing:[rel], onNewDoc, nowait, router(u,r), engine */
async function open(browser, vpName, query, opts) {
  opts = opts || {};
  const page = await browser.newPage(); await page.setViewport(VP[vpName || 'desktop']);
  const errs = [], ztReqs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  if (opts.rm) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.setRequestInterception(true);
  page.on('request', async (r) => {
    const u = r.url().split('?')[0].replace(BASE, '');
    try {
      if (opts.router) { const res = await opts.router(u, r); if (res === 'abort') return r.abort(); if (res) return r.respond(res); }
      if (u === 'assets/env-world/zones.json' && opts.index !== undefined) return opts.index === null ? r.respond({ status: 404, body: 'no' }) : r.respond({ status: 200, contentType: 'application/json', body: opts.index });
      if (u === 'assets/env-world/zone1/manifest.json' && opts.z1man !== undefined) return opts.z1man === null ? r.respond({ status: 404, body: 'no' }) : r.respond({ status: 200, contentType: 'application/json', body: opts.z1man });
      if (u === 'js/envworld.js' && opts.engine) return r.respond({ status: 200, contentType: 'text/javascript', body: opts.engine });
      if (u.indexOf('assets/env-world/ztest/') === 0) {
        const rel = u.slice('assets/env-world/ztest/'.length);
        if (rel !== 'manifest.json') ztReqs.push(rel);
        if (rel === 'manifest.json') return !opts.man ? r.respond({ status: 404, body: 'no' }) : r.respond({ status: 200, contentType: 'application/json', body: opts.man });
        if ((opts.missing || []).indexOf(rel) >= 0 || !fs.existsSync(ZDIR + rel)) return r.respond({ status: 404, body: 'no' });
        return r.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(ZDIR + rel) });
      }
    } catch (e) { errs.push('router: ' + e.message); }
    return r.continue();
  });
  await page.evaluateOnNewDocument(SNIFFER);
  if (opts.onNewDoc) await page.evaluateOnNewDocument(opts.onNewDoc);
  await page.goto(BASE + 'boardxl.html' + (query === undefined ? '?env=new' : query), { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady()', { timeout: 120000 });
  if (opts.nowait) return { page, errs, ztReqs };
  await page.waitForFunction('(function(){var E=window.SwoobahEnvWorld;if(!E)return false;var c=E.census();return !!(c.ready||c.failed)&&c.zones.every(function(z){return z.ready||z.failed;});})()', { timeout: 120000 }).catch(() => errs.push('TIMEOUT: zones never terminated'));
  return { page, errs, ztReqs };
}
module.exports = Object.assign({}, L, { open });
const P2 = module.exports;
P2.zonesOf = async function (page) { return page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed, notes: c.notes.filter((n) => /dropped|not loaded/.test(n)), zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, failed: z.failed && String(z.failed).slice(0, 170), cache: z.cacheBuilt, reach: z.reachPx, bm: z.buildMarginPx, km: z.keepMarginPx })), planner: c.planner, mode: window.__envMode(), MiB: c.totalMiB }; }); };
P2.settle = async function (page, vp) {
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
  await page.evaluate('document.fonts.ready'); await sleep(300);
  await page.evaluate((vp) => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); P.__pinClock(7000); if (vp === 'phone') P.__placeAt(55, 3); window.pinDrift(1234); }, vp || 'desktop');
  await sleep(500);
};
P2.pinAt = async function (page, T) { await page.evaluate('window.__envPin(' + T + ')'); for (let k = 0; k < 3; k++) { await sleep(90); await page.evaluate('window.pinDrift(1234)'); } await sleep(150); };
/* raw RGBA of plate-px rects from #screen. rects = {name:[x,y,w,h]} */
P2.grab = async function (page, rects) {
  const o = await page.evaluate((rects) => { const v = window.SwoobahBoardXL.view, c = document.getElementById('screen'), g = c.getContext('2d', { willReadFrequently: true }), out = {};
    for (const k of Object.keys(rects)) { const r = rects[k]; const x0 = Math.max(0, Math.round(v.x + r[0] * v.scale)), y0 = Math.max(0, Math.round(v.y + r[1] * v.scale)); const x1 = Math.min(c.width, Math.round(v.x + (r[0] + r[2]) * v.scale)), y1 = Math.min(c.height, Math.round(v.y + (r[1] + r[3]) * v.scale));
      const w = Math.max(0, x1 - x0), h = Math.max(0, y1 - y0); const d = w && h ? g.getImageData(x0, y0, w, h).data : new Uint8ClampedArray(0); let s = ''; const CH = 32768; for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH)); out[k] = { w, h, b64: btoa(s) }; } return out; }, rects);
  const r = {}; for (const k of Object.keys(o)) r[k] = { w: o[k].w, h: o[k].h, buf: Buffer.from(o[k].b64, 'base64') }; return r;
};
P2.diff = function (a, b) { if (!a || !b || a.w !== b.w || a.h !== b.h) return { px: -1, max: -1, size: [a && a.w, a && a.h, b && b.w, b && b.h] }; let n = 0, mx = 0; const Ln = a.buf.length; for (let i = 0; i < Ln; i += 4) { const d = Math.max(Math.abs(a.buf[i] - b.buf[i]), Math.abs(a.buf[i + 1] - b.buf[i + 1]), Math.abs(a.buf[i + 2] - b.buf[i + 2])); if (d > 0) { n++; if (d > mx) mx = d; } } return { px: n, max: mx, total: Ln / 4 }; };
P2.sniff = async function (page) { return page.evaluate(() => { const s = window.__sn; return { calls: s.calls, nonFinite: s.nonFinite, alphaBad: s.alphaBad, alphaMax: +s.alphaMax.toFixed(4), byMethod: s.byMethod, samples: s.samples }; }); };
P2.sniffReset = async function (page) { await page.evaluate(() => { const s = window.__sn; s.calls = 0; s.nonFinite = 0; s.alphaBad = 0; s.alphaMax = 0; s.byMethod = {}; s.samples = []; }); };
