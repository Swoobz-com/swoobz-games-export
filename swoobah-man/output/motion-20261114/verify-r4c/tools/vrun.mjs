/* verify-r1 driver.  node vrun.mjs synth|live <after|before> <desktop|phone> <dt|0> <def|env> <seeds,..> <tag> [rm] [hashonly] */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = process.env.VDATA || 'C:/Users/Erstr/swoobz-work/m4/verify-r4c/data';
mkdirSync(DATA, { recursive: true });
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const LIB = readFileSync(join(HERE, 'vlib.js'), 'utf8');
const PORTS = { after: 5494, before: 5496 };   // r4c: after = final CA, before = the worktree build (swoobah-env-world)
const VP = { desktop: { width: 1280, height: 720, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const [, , mode, build, vp, dtS, envS, seedS, tag, ...flags] = process.argv;
const RM = flags.includes('rm'), HASHONLY = flags.includes('hashonly');
const TAIL = Number(process.env.VTAIL || 400);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seeds = seedS.split(',').map(Number);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 1800000,
  args: ['--no-sandbox', '--force-device-scale-factor=1', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const page = await browser.newPage();
const errs = [], reqs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
page.on('requestfailed', (r) => errs.push('requestfailed: ' + r.url()));
page.on('request', (r) => reqs.push(r.url()));
await page.evaluateOnNewDocument(LIB);
await page.setViewport(VP[vp]);
if (RM) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
const url = 'http://127.0.0.1:' + PORTS[build] + '/boardxl.html' + (envS === 'env' ? '?env=new' : '');
await page.goto(url, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 90000 });
await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
if (envS === 'env') await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
// r4e 'rsz': one resize after everything is loaded, so the portrait zoom is picked from the loaded board on every load
// (drift pinned first: the zoom is picked from B.cellSize, which carries the drift of the moment)
if (flags.includes('rsz')) {
  await page.evaluate(() => { window.pinDrift(0); window.dispatchEvent(new Event('resize')); });
  await sleep(1500);   /* let the page's own rAF chain end before the virtual clock is installed */
}
await page.evaluate((lm) => { window.__V.install(); window.__V.loopMode = lm; }, vp === 'phone' || process.env.VLOOP === '1');
// r4a: 'punch' flag = run the camera punch on the pinned synthetic camera (B.__punchAlways), so traces see it
{ const mf = flags.find((x) => x.startsWith('mut=')); if (mf) await page.evaluate((n) => { window.__VMUT = n; }, Number(mf.slice(4))); }
if (flags.includes('cash')) await page.evaluate(() => { window.__VCASH = true; });
if (flags.includes('punch')) await page.evaluate(() => { if (window.SwoobahBoardXL.__punchAlways) window.SwoobahBoardXL.__punchAlways(true); });
const meta = await page.evaluate(() => ({ cw: document.getElementById('screen').width, ch: document.getElementById('screen').height, portrait: window.SwoobahXLMobile ? window.SwoobahXLMobile.active() : null }));
console.log(JSON.stringify({ mode, build, vp, dt: dtS, env: envS, rm: RM, url, meta }));
const file = join(DATA, tag + '.ndjson');
if (!HASHONLY) writeFileSync(file, '');
async function pull() {
  let total = 0;
  for (;;) {
    const chunk = await page.evaluate(() => window.__V.frames.splice(0, 200));
    if (!chunk.length) break;
    if (!HASHONLY) appendFileSync(file, chunk.map((f) => JSON.stringify(f)).join('\n') + '\n');
    total += chunk.length;
  }
  return total;
}
const out = { mode, build, vp, dt: dtS, env: envS, rm: RM, meta, rounds: [], hashes: {} };
if (mode === 'synth') {
  const dt = Number(dtS);
  for (const s of seeds) {
    const r = await page.evaluate((s, dt, tail) => window.__V.runSynthetic(s, dt, 16000, tail), s, dt, TAIL);
    out.hashes[s] = await page.evaluate(() => window.__V.hashes.slice());
    if (HASHONLY) await page.evaluate(() => { window.__V.frames.length = 0; });
    r.written = await pull(); out.rounds.push(r);
    console.log(JSON.stringify(r));
  }
} else if (mode === 'live') {
  await page.evaluate(() => { window.SwoobahXLPlay.__setManual(false); window.unpinDrift(); window.__V.setVirtual(false); window.__V.vsync = true; });
  const CAP = Number(process.env.VCAP || 7200);
  for (const s of seeds) {
    await page.evaluate(async (s) => { const V = window.__V; V.rid++; V.rf = 0; V.settled = null; V.lastTs = -1; V.hashes = []; V.live = true; V.sampleOn = true; await V.fresh(s, true); }, s);
    const t0 = Date.now(); let st;
    for (;;) {
      await sleep(500);
      st = await page.evaluate(() => ({ ph: window.__V.phase(), rf: window.__V.rf, sf: window.__V.settled }));
      await pull();
      if (st.sf !== null && st.rf - st.sf >= TAIL) break;
      if (st.rf >= CAP || Date.now() - t0 > 600000) break;
    }
    await page.evaluate(() => { window.__V.sampleOn = false; });
    await pull();
    const vs = await page.evaluate(() => JSON.parse(JSON.stringify(window.__V.vstat)));
    out.rounds.push({ seed: s, rf: st.rf, phase: st.ph, vstat: vs, wallS: Math.round((Date.now() - t0) / 100) / 10 });
    console.log(JSON.stringify(out.rounds[out.rounds.length - 1]));
  }
}
out.errs = errs.slice(0, 20); out.libErrs = await page.evaluate(() => window.__V.errs.slice(0, 10));
out.netReqNotLocal = reqs.filter((u) => u.indexOf('http://127.0.0.1:' + PORTS[build]) !== 0 && u.indexOf('data:') !== 0 && u.indexOf('blob:') !== 0).slice(0, 10);
writeFileSync(join(DATA, tag + '.summary.json'), JSON.stringify(out));
console.log('errs', JSON.stringify(out.errs), 'lib', JSON.stringify(out.libErrs), 'nonlocal', JSON.stringify(out.netReqNotLocal));
await browser.close();
