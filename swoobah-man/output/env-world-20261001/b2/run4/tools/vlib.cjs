/* B2 run 3 copy (outputs to run3, port 5487, baselines READ from verify-r1/baseline, waits for census().settled). Was: VEROTTY B2 verify-r1 harness lib: copy of the maker's vlib, repointed (port 5486, VV = verify-r1, baselines from git show). */
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const PORT = Number(process.env.VPORT || 5491), BASE = 'http://127.0.0.1:' + PORT + '/';
const VV = path.join(__dirname, '..'), ENV = path.join(VV, '..', '..'), BASEDIR = path.join(VV, '..', 'verify-r1', 'baseline');
const V6SRC = fs.readFileSync(path.join(BASEDIR, 'envworld.v6.js'), 'utf8');
const V6MAN = fs.readFileSync(path.join(BASEDIR, 'manifest.v6.json'), 'utf8');
const M1SRC = fs.readFileSync(path.join(BASEDIR, 'envworld.m1.js'), 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => crypto.createHash('md5').update(b).digest('hex');
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } };
let server = null;
async function startServer() {
  try { const r0 = await fetch(BASE + 'boardxl.html'); if (r0.ok) return 0; } catch (e) {}
  server = cp.spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: WT, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { const r = await fetch(BASE + 'boardxl.html'); if (r.ok) return server.pid; } catch (e) {} await sleep(200); }
  throw new Error('server did not come up');
}
function stopServer() { if (server) { try { server.kill(); } catch (e) {} server = null; } }
async function launch(extra, headless) { return puppeteer.launch({ executablePath: CHROME, headless: headless === undefined ? true : headless, protocolTimeout: 900000, args: ['--force-color-profile=srgb', '--no-first-run'].concat(extra || []) }); }
/* arm: 'v7' (worktree as is) | 'v6' (v6 engine + v6 manifest by interception) | {engine, manifest} custom bodies */
async function open(browser, vp, query, arm, extra) {
  extra = extra || {};
  const page = await browser.newPage(); await page.setViewport(VP[vp]);
  const errs = [], reqs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('requestfinished', (r) => reqs.push(r.url().replace(BASE, '') + ' ' + (r.response() ? r.response().status() : '-')));
  page.on('requestfailed', (r) => reqs.push(r.url().replace(BASE, '') + ' FAILED'));
  if (extra.rm) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  let eng = null, man = null;
  if (arm === 'v6') { eng = V6SRC; man = V6MAN; } else if (arm && typeof arm === 'object') { eng = arm.engine || null; man = arm.manifest || null; }
  const routes = Object.assign({}, extra.routes || {});
  if (eng) routes['js/envworld.js'] = { body: eng, type: 'text/javascript' };
  if (man) routes['assets/env-world/zone1/manifest.json'] = { body: man, type: 'application/json' };
  if (Object.keys(routes).length || extra.router) {
    await page.setRequestInterception(true);
    page.on('request', async (r) => {
      const u = r.url().split('?')[0].replace(BASE, '');
      if (extra.router) { const res = await extra.router(u, r); if (res) return res === 'abort' ? r.abort() : r.respond(res); }
      const v = routes[u]; if (v) return r.respond({ status: v.status || 200, contentType: v.type, body: v.body });
      return r.continue();
    });
  }
  if (extra.preGoto) await extra.preGoto(page);
  if (extra.onNewDoc) await page.evaluateOnNewDocument(extra.onNewDoc);
  await page.goto(BASE + 'boardxl.html' + (query || ''), { waitUntil: 'load' });
  if (extra.early) return { page, errs, reqs };
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady()', { timeout: 120000 });
  if (/env=new/.test(query || '') && !extra.noEnvWait) { await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 120000 }); await page.waitForFunction('(function(){var E=window.SwoobahEnvWorld;var c=E&&E.census();return !!c && (c.settled === undefined || c.settled === true || !!c.failed);})()', { timeout: 120000 }); /* run 3: a zone may join after ready; wait until every zone has finished */ }
  return { page, errs, reqs };
}
async function settle(page, vp) {
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
  await page.evaluate('document.fonts.ready'); await sleep(400);
  await page.evaluate((vp) => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(false); P.__pinClock(7000); if (vp === 'phone') P.__placeAt(55, 3); window.pinDrift(1234); }, vp);
  await sleep(700);
}
async function quiet(page) {
  for (let i = 0; i < 40; i++) {
    const st = await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res(window.SwoobahEnvWorld && window.SwoobahEnvWorld.staleFrame ? window.SwoobahEnvWorld.staleFrame() : false)))));
    if (!st) return true; await sleep(50);
  }
  return false;
}
async function pinShot(page, T) {
  await page.evaluate((T) => { window.__envPin(T); window.pinDrift(1234); }, T); await sleep(120);
  await page.evaluate(() => window.pinDrift(1234)); await quiet(page); await sleep(80);
  return page.evaluate("document.getElementById('screen').toDataURL('image/png')");
}
async function comparator(browser) {
  const p = await browser.newPage();
  await p.evaluate(() => {
    window.dec = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
    window.cmp = async (u1, u2, rect) => {
      const a = await dec(u1), b = await dec(u2); if (a.w !== b.w || a.h !== b.h) return { sizeMismatch: [a.w, a.h, b.w, b.h] };
      const r = rect || { x: 0, y: 0, w: a.w, h: a.h }; let n = 0, mx = 0, over2 = 0, cnt = 0, bx0 = 1e9, by0 = 1e9, bx1 = -1, by1 = -1;
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const i = (y * a.w + x) * 4; cnt++;
        const d = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]), Math.abs(a.d[i + 2] - b.d[i + 2]), Math.abs(a.d[i + 3] - b.d[i + 3]));
        if (d) { n++; if (d > 2) over2++; if (d > mx) mx = d; if (x < bx0) bx0 = x; if (y < by0) by0 = y; if (x > bx1) bx1 = x; if (y > by1) by1 = y; }
      }
      return { px: cnt, diffPx: n, over2: over2, max: mx, bbox: n ? [bx0, by0, bx1, by1] : null };
    };
  });
  return { cmp: (a, b, rect) => p.evaluate((a, b, rect) => window.cmp(a, b, rect), a, b, rect || null), page: p };
}
function save(dataUrl, file) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64')); }
function writeJson(name, obj) { fs.writeFileSync(path.join(VV, name), JSON.stringify(obj, null, 1)); }
module.exports = { BASEDIR, M1SRC, launch, open, settle, pinShot, quiet, comparator, save, writeJson, startServer, stopServer, sleep, md5, VV, ENV, WT, BASE, V6SRC, V6MAN, PORT };
