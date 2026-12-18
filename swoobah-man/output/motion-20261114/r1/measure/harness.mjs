/* diag/harness.mjs -- drives the worktree build in headless Chrome and logs per-frame DRAWN positions.
 *   node harness.mjs explore  <fromSeed> <toSeed>                      logic-only seed scan
 *   node harness.mjs synth    <vp> <dt> <seed,seed,...> [tag]          fixed-step, virtual clock, painted
 *   node harness.mjs live     <vp> <seed,seed,...> [tag]               real rAF, real timestamps
 * vp = desktop (1600x900) | phone (390x844, touch, dsf 1).  Writes data/<tag>.ndjson (+ .summary.json). */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = process.env.DIAG_PORT || '5479';
const LIB = readFileSync(join(HERE, 'page-lib.js'), 'utf8');
const VP = {
  desktop: { width: 1600, height: 900, deviceScaleFactor: 1 },
  phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};
const [, , mode, ...rest] = process.argv;
mkdirSync(join(HERE, 'data'), { recursive: true });
const TAIL = Number(process.env.DIAG_TAIL || 400);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(vpName, extraQuery = '') {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true, protocolTimeout: 900000,
    args: ['--no-sandbox', '--force-device-scale-factor=1', '--disable-background-timer-throttling',
           '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.evaluateOnNewDocument(LIB);
  await page.setViewport(VP[vpName]);
  if (process.env.DIAG_RM === '1') await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);   // r1
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new${extraQuery}`, { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
  await page.evaluate(() => window.__D.install());
  const meta = await page.evaluate(() => ({
    env: window.__envMode(), cw: document.getElementById('screen').width, ch: document.getElementById('screen').height,
    dpr: window.devicePixelRatio, portrait: window.SwoobahXLMobile.active(), md5hint: 'n/a',
  }));
  return { browser, page, errs, meta };
}

async function pullFrames(page, file) {
  let total = 0;
  for (;;) {
    const chunk = await page.evaluate(() => window.__D.frames.splice(0, 300));
    if (!chunk.length) break;
    appendFileSync(file, chunk.map((f) => JSON.stringify(f)).join('\n') + '\n');
    total += chunk.length;
  }
  return total;
}

if (mode === 'explore') {
  const [a, b] = rest.map(Number);
  const { browser, page, errs, meta } = await open('desktop');
  console.log('meta', JSON.stringify(meta));
  const out = [];
  for (let s = a; s <= b; s++) {
    const ev = await page.evaluate((s) => window.__D.runLogic(s, 16.667, 9000), s);
    out.push(ev);
    console.log(JSON.stringify(ev));
  }
  writeFileSync(join(HERE, 'data', `explore-${a}-${b}.json`), JSON.stringify(out, null, 1));
  if (errs.length) console.log('PAGE ERRORS', errs.slice(0, 5));
  await browser.close();
}

if (mode === 'synth') {
  const [vp, dtS, seedS, tag0] = rest;
  const dt = Number(dtS), seeds = seedS.split(',').map(Number);
  const tag = tag0 || `synth-${vp}-${dtS}`;
  const file = join(HERE, 'data', tag + '.ndjson');
  writeFileSync(file, '');
  const { browser, page, errs, meta } = await open(vp);
  console.log('meta', JSON.stringify(meta));
  const sum = { mode, vp, dt, meta, rounds: [] };
  for (const s of seeds) {
    const r = await page.evaluate((s, dt, tail) => window.__D.runSynthetic(s, dt, 14000, tail), s, dt, TAIL);
    const n = await pullFrames(page, file);
    r.written = n; sum.rounds.push(r);
    console.log(JSON.stringify(r));
  }
  sum.errs = errs.slice(0, 10);
  sum.libErrs = await page.evaluate(() => window.__D.errs.slice(0, 10));
  writeFileSync(join(HERE, 'data', tag + '.summary.json'), JSON.stringify(sum, null, 1));
  await browser.close();
}

if (mode === 'live') {
  const [vp, seedS, tag0] = rest;
  const seeds = seedS.split(',').map(Number);
  const tag = tag0 || `live-${vp}`;
  const file = join(HERE, 'data', tag + '.ndjson');
  writeFileSync(file, '');
  const { browser, page, errs, meta } = await open(vp);
  console.log('meta', JSON.stringify(meta));
  /* PREWARM: the drawImage hook computes each sprite frame's ink centroid once (getImageData, 100-200 ms on a
     first sight). Doing that inside a live 60 Hz round would itself drop frames exactly on the new clips. So
     replay every seed once on the virtual clock first (same page = same cache), discard those frames. */
  if (process.env.DIAG_WARM !== '0') {
    const tw = Date.now();
    for (const s of seeds) {
      await page.evaluate((s) => window.__D.runSynthetic(s, 16.667, 14000, 20), s);
      await page.evaluate(() => { window.__D.frames.length = 0; });
    }
    console.log('prewarm done', Math.round((Date.now() - tw) / 100) / 10, 's');
  }
  await page.evaluate(() => { window.SwoobahXLPlay.__setManual(false); window.unpinDrift(); window.__D.setVirtual(false); window.__D.vsync = true; });
  const sum = { mode, vp, meta, rounds: [] };
  const CAP = Number(process.env.DIAG_CAP || 7200);
  for (const s of seeds) {
    await page.evaluate(async (s) => {
      const D = window.__D;
      D.rid++; D.prev = {}; D.roundFrames = 0; D.settledFrame = null; D.lastTs = -1;
      D.live = true; D.sampleOn = true;
      await D.fresh(s, true);
    }, s);
    const t0 = Date.now();
    let st;
    for (;;) {
      await sleep(500);
      st = await page.evaluate(() => ({ ph: window.__D.phase(), rf: window.__D.roundFrames, sf: window.__D.settledFrame }));
      if (st.sf !== null && st.rf - st.sf >= TAIL) break;
      if (st.rf >= CAP) break;
      if (Date.now() - t0 > 600000) break;
    }
    await page.evaluate(() => { window.__D.sampleOn = false; });
    const n = await pullFrames(page, file);
    const vs = await page.evaluate(() => JSON.parse(JSON.stringify(window.__D.vstat)));
    const r = { seed: s, rf: st.rf, phase: st.ph, capped: st.sf === null, vstat: vs, wallS: Math.round((Date.now() - t0) / 100) / 10 };
    sum.rounds.push(r);
    console.log(JSON.stringify(r));
  }
  sum.errs = errs.slice(0, 10);
  sum.libErrs = await page.evaluate(() => window.__D.errs.slice(0, 10));
  writeFileSync(join(HERE, 'data', tag + '.summary.json'), JSON.stringify(sum, null, 1));
  await browser.close();
}
