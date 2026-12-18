/* ROUND 20 COPY (BRIEF-R20 criterion v7 + USER-RULINGS-R20) of the round-19 harness. Changes, each named:
 *  - ITEM 8 MINOR 6: the Chrome flags are read back from the LAUNCHED browser (CDP
 *    Browser.getBrowserCommandLine); every row carries row.launchedCmdline + row.launchedFlagsOk and the
 *    analyzer marks a row without them INVALID. (Puppeteer merges --disable-features into one switch.)
 *  - A4 only (R20-1 / E1 = YES): a snapshot at SECS-30 gives the U3 last-30-s window (lateEvicted growth
 *    and observed-bytes growth); row.a4r20 prints MEASURED two-figure MiB and PROJECTED six-figure MiB
 *    (MEASURED x 3, never measured) with the strip count HEAD's saturation term reads. The existing served
 *    kind `budgetup` (12 -> 30 MiB/figure) is the cA4 must-fail, read on this SAME instrument.
 *  - A7 only (R20-2 / ESC-4): VCONTROL 'nodeadlineforcewant' serves nodeadline AND forcewant in ONE arm
 *    and runs the width sweep across the whole 500-slice sample (long queue); 'nodeadline' alone stays.
 *  - LOADED law: measured by the driver (la-run-r20.mjs) around each launch, not in this file.
 * Nothing else changed; no assertion removed. */
/* ROUND 19 COPY (BRIEF-R19 criterion v6) of the round-18 continuation harness. Changes, each named by its ruling:
 *  - U2: VCONTROL 'a3force' (A3) and 'cA4' (A4) serve the EXISTING product mutation forcewant (removes the
 *    S41_DISP_MAX_RATIO cap in s41DispWants) PLUS the width sweep, in the SAME arm the gate reads.
 *  - U3: every row carries r19.observedLast10GrowthPct and paints/s for the A4 saturation precondition.
 *  - ITEM 5: every row carries r19.walkItersInPaint, recordBytesCached, the harness-walked allocated record
 *    bytes and the arm's late misses (directCells + directRimCells delta), so the in-paint walk line and the
 *    cached == walked equality are read on EVERY arm.
 *  - A7 (U4): VCONTROL 'nodeadline' serves the product with the slice deadline removed (s41DispFillSlice
 *    drains the whole queue in one call); the r13-backup arm is retired.
 * Nothing else changed; no assertion removed. */
/* ROUND 18 LAYER A v5 (CONTINUATION a7c) — A7 SLICE BUDGET, FIXED SAMPLE.
 * One arm = one launch: 10 s settle, then the next 500 CONSECUTIVE off-paint fill slices are timed by a
 * harness wrapper installed with evaluateOnNewDocument around requestIdleCallback callbacks whose
 * function is the product's s41DispFillSlice (the only scheduler call site, js/xlplay.js:3109). The line
 * is p95 <= 4.0 ms per arm; the max is reported and does not decide. Tree selection is only VGAME;
 * VXLPLAY (must-fail arm only) serves another xlplay source (optimization/_xlplay-r13-backup.js) and its
 * md5 is asserted over HTTP exactly like the tree's. HEAD has no s41DispFillSlice (grep 0): its row is
 * an asserted absence, never a crash. */
import puppeteer from 'puppeteer-core';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const CRITERION = 'A7';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const GAME = resolve(process.env.VGAME || '');
const EXPECTED_MD5 = process.env.VMD5 || '';
const XLPLAY = process.env.VXLPLAY ? resolve(process.env.VXLPLAY) : join(GAME, 'js', 'xlplay.js');
const PORT = Number(process.env.VPORT || 5750);
const OUT = resolve(process.env.VOUT || 'a7-out');
const TAG = process.env.VTAG || 'x';
const THR = Number(process.env.VTHR || 4);
const SETTLE_MS = Number(process.env.VSETTLE_MS || 10000);
const N_SLICES = 500, LINE_MS = 4.0, WAIT_MS = Number(process.env.VWAIT_MS || 120000);
const SEED = Number(process.env.VSEED || 20260910) >>> 0;
const CONTROL = process.env.VCONTROL || '';
if (CONTROL && CONTROL !== 'nodeadline' && CONTROL !== 'nodeadlineforcewant') throw new Error('A7 VCONTROL must be empty, nodeadline or nodeadlineforcewant');   /* ROUND 20 R20-2: + nodeadlineforcewant */
if (!GAME || !EXPECTED_MD5) throw new Error('VGAME and VMD5 are required');
mkdirSync(OUT, { recursive: true });
const md5 = (b) => createHash('md5').update(b).digest('hex');
const chromeCount = () => { try { return Number(execFileSync('powershell.exe', ['-NoProfile', '-Command', '(Get-Process chrome -ErrorAction SilentlyContinue | Measure-Object).Count'], { encoding: 'utf8' }).trim()); } catch { return -1; } };
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
let server, browser;
try {
  const src0 = readFileSync(XLPLAY);
  if (md5(src0) !== EXPECTED_MD5) throw new Error(`local xlplay md5 ${md5(src0)} != expected ${EXPECTED_MD5}`);
  /* U4: the nodeadline PRODUCT mutation - the slice deadline break is removed, so one call drains the queue */
  const DEADLINE = "        if (!all && root.performance && (root.performance.now() - t0) >= S41_DISP_FILL_SLICE_MS) break;";
  if (CONTROL === 'nodeadline' && !src0.toString('utf8').includes(DEADLINE)) throw new Error('nodeadline anchor absent');
  if (CONTROL === 'nodeadlineforcewant' && !src0.toString('utf8').includes(DEADLINE)) throw new Error('nodeadline anchor absent');   /* ROUND 20 */
  const FORCEWANT = '    return rec.scale > 1 && cw <= rec.cell[0] * S41_DISP_MAX_RATIO;';   /* ROUND 20 R20-2: the forcewant kind (tools/s45/_probe-dispagree.mjs) in the SAME arm */
  if (CONTROL === 'nodeadlineforcewant' && !src0.toString('utf8').includes(FORCEWANT)) throw new Error('forcewant anchor absent');
  const src = CONTROL === 'nodeadline' ? Buffer.from(src0.toString('utf8').replace(DEADLINE, '        /* A7 nodeadline mutant: no slice deadline */'))
    : CONTROL === 'nodeadlineforcewant' ? Buffer.from(src0.toString('utf8').replace(DEADLINE, '        /* A7 nodeadline mutant: no slice deadline */').replace(FORCEWANT, '    return rec.scale > 1;'))
    : src0;   /* ROUND 20: + the nodeadlineforcewant branch */
  const SERVED_EXPECTED = md5(src);
  server = createServer((q, r) => {
    try {
      const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'index.html';
      const file = resolve(join(GAME, rel));
      if (!file.startsWith(GAME)) { r.writeHead(403).end('forbidden'); return; }
      const body = rel.replace(/\\/g, '/') === 'js/xlplay.js' ? src : readFileSync(file);
      r.writeHead(200, { 'content-type': mime[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(body);
    } catch { r.writeHead(404).end('not found'); }
  });
  await new Promise((res, rej) => { server.once('error', rej); server.listen(PORT, '127.0.0.1', res); });
  const servedMd5 = md5(Buffer.from(await (await fetch(`http://127.0.0.1:${PORT}/js/xlplay.js`, { cache: 'no-store' })).arrayBuffer()));
  if (servedMd5 !== SERVED_EXPECTED) throw new Error(`served md5 ${servedMd5} != ${SERVED_EXPECTED}`);
  const grep = src.toString('utf8').split('s41DispFillSlice').length - 1;
  const chromeExeBeforeLaunch = chromeCount();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false, protocolTimeout: 600000, args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--disable-features=CalculateNativeWinOcclusion','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  /* ROUND 20 MINOR 6: flags read back from the LAUNCHED browser */
  const launchedCmd=await (async()=>{let le=null;for(const make of [()=>browser.target().createCDPSession(),()=>page.createCDPSession()]){try{const s=await make();const r=await s.send('Browser.getBrowserCommandLine');await s.detach().catch(()=>{});return {cmd:r.arguments,error:null};}catch(e){le=String(e&&e.message||e).split('\n')[0];}}return {cmd:null,error:le};})();
  const launchedFlagsOk=(()=>{const cmd=launchedCmd.cmd;if(!Array.isArray(cmd))return false;const df=cmd.filter(a=>typeof a==='string'&&a.startsWith('--disable-features='));const last=df.length?df[df.length-1].slice('--disable-features='.length).split(','):[];return last.includes('CalculateNativeWinOcclusion')&&['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'].every(f=>cmd.includes(f));})();
  const cdp = await page.target().createCDPSession(); if (THR > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THR });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluateOnNewDocument((seed, cap) => {
    let rng = seed >>> 0; const orig = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = function (arr) { if (!(arr instanceof Uint8Array)) return orig(arr); for (let i = 0; i < arr.length; i++) { rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5; arr[i] = rng & 255; } return arr; };
    const A = window.__A7 = { on: 0, d: [], cap, total: 0, named: 0 };
    const ric = window.requestIdleCallback && window.requestIdleCallback.bind(window);
    if (ric) window.requestIdleCallback = function (cb, opts) {
      if (cb && cb.name === 's41DispFillSlice') {
        A.named++;
        return ric(function (dl) { const t0 = performance.now(); try { return cb(dl); } finally { const ms = performance.now() - t0; A.total++; if (A.on && A.d.length < A.cap) A.d.push(ms); } }, opts);
      }
      return ric(cb, opts);
    };
  }, SEED, N_SLICES);
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 180000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 240000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 240000 });
  const displayRefresh = await page.evaluate(() => new Promise((res) => { const d = []; let last = 0; function f(ts) { if (last) d.push(ts - last); last = ts; if (d.length < 90) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const m = d[d.length >> 1]; res({ medianDeltaMs: +m.toFixed(2), hz: Math.round(1000 / m) }); } } requestAnimationFrame(f); }));
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  await new Promise((r) => setTimeout(r, SETTLE_MS));
  await page.evaluate(() => { window.__A7.on = 1; });
  const t0 = Date.now();
  let got = 0;
  /* ROUND 20 R20-2: under nodeadlineforcewant the width sweep runs across the WHOLE 500-slice sample (the long queue) */
  const SWEEP = [2400, 1000, 2800, 1200, 3200, 1400, 3600, 900, 2600, 1100, 3000, 1300, 3400, 1500, 3800, 1700, 2200, 1900, 4000, 1600]; let sweepSteps = 0;
  if (CONTROL === 'nodeadlineforcewant') { while (grep > 0 && Date.now() - t0 < WAIT_MS) { await page.setViewport({ width: SWEEP[sweepSteps % SWEEP.length], height: 900, deviceScaleFactor: 1 }); sweepSteps++; await new Promise((r) => setTimeout(r, 500)); got = await page.evaluate(() => window.__A7.d.length); if (got >= N_SLICES) break; } await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 }); }
  else
  while (grep > 0 && Date.now() - t0 < WAIT_MS) { got = await page.evaluate(() => window.__A7.d.length); if (got >= N_SLICES) break; await new Promise((r) => setTimeout(r, 500)); }
  const A = await page.evaluate(() => ({ d: window.__A7.d.slice(), total: window.__A7.total, named: window.__A7.named }));
  const d = A.d.slice().sort((x, y) => x - y);
  const q = (p) => d.length ? +d[Math.min(d.length - 1, Math.ceil(p * d.length) - 1)].toFixed(3) : null;
  const absent = grep === 0;
  const row = { criterion: CRITERION, tag: TAG, control: CONTROL || null, treeMd5: EXPECTED_MD5, servedMd5, xlplaySource: XLPLAY, throttle: THR, settleMs: SETTLE_MS, chromeExeBeforeLaunch, displayRefresh, pageErrors: errs.length, pageErrorMessages: errs.slice(0, 8),
    grepFillSlice: grep, schedulerCallsSeen: A.named, slicesTimed: A.d.length, windowSec: +((Date.now() - t0) / 1000).toFixed(1), fixedN: N_SLICES,
    p50: q(0.5), p95: q(0.95), p99: q(0.99), max: d.length ? +d[d.length - 1].toFixed(3) : null, overLine: d.filter((x) => x > LINE_MS).length, lineMs: LINE_MS,
    status: absent ? 'N-A asserted absence (grep s41DispFillSlice 0, scheduler calls seen ' + A.named + ')' : (A.d.length < N_SLICES ? 'INVALID (fewer than 500 slices in ' + WAIT_MS / 1000 + ' s)' : (errs.length ? 'INVALID (page errors)' : (q(0.95) <= LINE_MS ? 'GREEN-ARM' : 'OVER-LINE-ARM'))),
    samplesMs: A.d.map((x) => +x.toFixed(3)) };
  row.launchedCmdline = launchedCmd; row.launchedFlagsOk = launchedFlagsOk; row.sweepSteps = sweepSteps;   /* ROUND 20 */
  writeFileSync(join(OUT, `vero-${TAG}.json`), JSON.stringify({ row }, null, 1));
  console.log(JSON.stringify({ ...row, samplesMs: undefined }));
} finally {
  try { if (browser) await browser.close(); } catch { }
  if (server) await new Promise((res) => { try { server.closeAllConnections(); server.close(res); } catch { res(); } });
}
