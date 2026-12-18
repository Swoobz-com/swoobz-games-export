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
if (!GAME || !EXPECTED_MD5) throw new Error('VGAME and VMD5 are required');
mkdirSync(OUT, { recursive: true });
const md5 = (b) => createHash('md5').update(b).digest('hex');
const chromeCount = () => { try { return Number(execFileSync('powershell.exe', ['-NoProfile', '-Command', '(Get-Process chrome -ErrorAction SilentlyContinue | Measure-Object).Count'], { encoding: 'utf8' }).trim()); } catch { return -1; } };
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
let server, browser;
try {
  const src = readFileSync(XLPLAY);
  if (md5(src) !== EXPECTED_MD5) throw new Error(`local xlplay md5 ${md5(src)} != expected ${EXPECTED_MD5}`);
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
  if (servedMd5 !== EXPECTED_MD5) throw new Error(`served md5 ${servedMd5} != ${EXPECTED_MD5}`);
  const grep = src.toString('utf8').split('s41DispFillSlice').length - 1;
  const chromeExeBeforeLaunch = chromeCount();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false, protocolTimeout: 600000, args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--disable-features=CalculateNativeWinOcclusion','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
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
  while (grep > 0 && Date.now() - t0 < WAIT_MS) { got = await page.evaluate(() => window.__A7.d.length); if (got >= N_SLICES) break; await new Promise((r) => setTimeout(r, 500)); }
  const A = await page.evaluate(() => ({ d: window.__A7.d.slice(), total: window.__A7.total, named: window.__A7.named }));
  const d = A.d.slice().sort((x, y) => x - y);
  const q = (p) => d.length ? +d[Math.min(d.length - 1, Math.ceil(p * d.length) - 1)].toFixed(3) : null;
  const absent = grep === 0;
  const row = { criterion: CRITERION, tag: TAG, treeMd5: EXPECTED_MD5, servedMd5, xlplaySource: XLPLAY, throttle: THR, settleMs: SETTLE_MS, chromeExeBeforeLaunch, displayRefresh, pageErrors: errs.length, pageErrorMessages: errs.slice(0, 8),
    grepFillSlice: grep, schedulerCallsSeen: A.named, slicesTimed: A.d.length, windowSec: +((Date.now() - t0) / 1000).toFixed(1), fixedN: N_SLICES,
    p50: q(0.5), p95: q(0.95), p99: q(0.99), max: d.length ? +d[d.length - 1].toFixed(3) : null, overLine: d.filter((x) => x > LINE_MS).length, lineMs: LINE_MS,
    status: absent ? 'N-A asserted absence (grep s41DispFillSlice 0, scheduler calls seen ' + A.named + ')' : (A.d.length < N_SLICES ? 'INVALID (fewer than 500 slices in ' + WAIT_MS / 1000 + ' s)' : (errs.length ? 'INVALID (page errors)' : (q(0.95) <= LINE_MS ? 'GREEN-ARM' : 'OVER-LINE-ARM'))),
    samplesMs: A.d.map((x) => +x.toFixed(3)) };
  writeFileSync(join(OUT, `vero-${TAG}.json`), JSON.stringify({ row }, null, 1));
  console.log(JSON.stringify({ ...row, samplesMs: undefined }));
} finally {
  try { if (browser) await browser.close(); } catch { }
  if (server) await new Promise((res) => { try { server.closeAllConnections(); server.close(res); } catch { res(); } });
}
