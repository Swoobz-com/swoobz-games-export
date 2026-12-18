/* DEFAULT-URL PROOF — pinned-clock canvas hash of boardxl.html.
 *
 *   NODE_PATH=<repo>/node_modules node hashproof.cjs --root <worktree> --port 5450 --label before [--query "" ] [--phone]
 *
 * Starts nothing: the caller owns the server (node serve.mjs 5450 in the worktree). Loads the page,
 * waits for every readiness flag, pins the board drift (pinDrift) and the play clock (__pinClock),
 * waits for the one still paint, then hashes the canvas twice (PNG bytes and raw RGBA) and loads it
 * a second time in a fresh page to prove the hash is repeatable. Also records every network request
 * URL (the resource graph) and every console error.
 */
const puppeteer = require('puppeteer-core');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const PORT = Number(arg('--port', 5450));
const LABEL = arg('--label', 'run');
const QUERY = arg('--query', '');
const PHONE = args.includes('--phone');
const HEAD = args.includes('--head');      // t13 v5: serve git HEAD's boardxl.html (664c71f7, saved as t13/boardxl.orig.html) by request interception, same Chrome and same server as the 'after' run; nothing on disk changes
const HEAD_FILE = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/engine/t13/boardxl.orig.html' /* t13r2 copy: absolute */;
const OUT = arg('--out', path.join(__dirname, '..', 'hash-' + LABEL + (PHONE ? '-phone' : '-desktop') + (QUERY ? '-q' : '') + '.json'));
const PIN_DRIFT_MS = 1234, PIN_CLOCK_MS = 7000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

async function once(browser) {
  const page = await browser.newPage();
  const reqs = [], errs = [];
  if (HEAD) { await page.setRequestInterception(true); page.on('request', (r) => { if (/\/boardxl\.html(\?|$)/.test(r.url())) r.respond({ status: 200, contentType: 'text/html', body: fs.readFileSync(HEAD_FILE) }); else r.continue(); }); }
  page.on('request', (r) => { const u = r.url(); reqs.push(u.startsWith('data:') ? 'data:' + sha(u).slice(0, 12) : u.replace(/^http:\/\/127\.0\.0\.1:\d+/, '')); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html${QUERY ? '?' + QUERY : ''}`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
  if (QUERY.indexOf('env=new') >= 0) await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
  await sleep(600);
  /* the footer's height depends on when the web fonts land; settle the layout once so the canvas box (and with it the phone zoom) is the same in every load */
  await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })');
  await sleep(700);
  await page.evaluate('window.dispatchEvent(new Event("resize"))');
  await sleep(400);
  await page.evaluate(`window.SwoobahXLPlay.__setManual(true); window.SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(${PIN_DRIFT_MS}); window.SwoobahXLPlay.__pinClock(${PIN_CLOCK_MS});`);
  await sleep(900);
  await page.evaluate(`window.SwoobahXLPlay.__pinClock(${PIN_CLOCK_MS}); window.pinDrift(${PIN_DRIFT_MS});`);
  /* the portrait follow-cam eases on performance.now and advances only when a paint runs; a pinned page paints
   * once per pinDrift, so step it until the focus has converged (half-life 110 ms, dt cap 64 ms per paint) */
  for (let k = 0; k < 30; k++) { await sleep(120); await page.evaluate(`window.pinDrift(${PIN_DRIFT_MS})`); }
  await sleep(500);
  const r = await page.evaluate(() => {
    const c = document.getElementById('screen');
    const g = c.getContext('2d');
    const d = g.getImageData(0, 0, c.width, c.height).data;
    return { w: c.width, h: c.height, png: c.toDataURL('image/png'), rawLen: d.length, raw: Array.from(d.subarray(0, 0)) };
  });
  const raw = await page.evaluate(() => {
    const c = document.getElementById('screen');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let h1 = 0x811c9dc5;   // FNV-1a over RGBA, as a cross-check that does not depend on the PNG encoder
    for (let i = 0; i < d.length; i++) { h1 ^= d[i]; h1 = Math.imul(h1, 16777619) >>> 0; }
    return h1;
  });
  const png = Buffer.from(r.png.split(',')[1], 'base64');
  const cam = await page.evaluate(() => { const B = window.SwoobahBoardXL; const c = B.camera(); return { view: JSON.stringify(B.view), cam: JSON.stringify(c) }; });
  if (args.includes('--cam')) console.log('cam', cam.view, cam.cam);
  if (args.includes('--keep')) fs.writeFileSync(OUT.replace(/\.json$/, '-' + Date.now() + '.png'), png);
  const rafCalls = await page.evaluate('1');
  await page.close();
  return { w: r.w, h: r.h, pngSha256: sha(png), rawFnv1a: raw, resources: reqs.slice().sort(), errors: errs };
}

(async () => {
  const VW = PHONE ? 390 : 1600, VH = PHONE ? 844 : 900, DPR = PHONE ? 3 : 1;
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run', '--disable-background-timer-throttling'],
    defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: PHONE, hasTouch: PHONE },
  });
  try {
    const a = await once(browser);
    const b = await once(browser);
    const res = { label: LABEL, url: `/boardxl.html${QUERY ? '?' + QUERY : ''}`, viewport: { VW, VH, DPR }, pins: { driftMs: PIN_DRIFT_MS, clockMs: PIN_CLOCK_MS },
      run1: { w: a.w, h: a.h, pngSha256: a.pngSha256, rawFnv1a: a.rawFnv1a },
      run2: { w: b.w, h: b.h, pngSha256: b.pngSha256, rawFnv1a: b.rawFnv1a },
      repeatable: a.pngSha256 === b.pngSha256 && a.rawFnv1a === b.rawFnv1a,
      resourceCount: a.resources.length, resources: a.resources, errors: a.errors.concat(b.errors),
      at: new Date().toISOString() };
    fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
    console.log(JSON.stringify({ label: LABEL, vp: res.viewport, png1: a.pngSha256.slice(0, 16), png2: b.pngSha256.slice(0, 16), fnv1: a.rawFnv1a, fnv2: b.rawFnv1a, repeatable: res.repeatable, resources: res.resourceCount, errors: res.errors.length }));
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
