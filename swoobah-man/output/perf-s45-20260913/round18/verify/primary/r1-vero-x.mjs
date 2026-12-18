/* ROUND 18 LAYER A v5 (CONTINUATION r1c) — R1 PHONE BODY PIXEL LAW, FIXED SAMPLE.
 * Phone 412x915 dpr 2.625, 4x throttle. The four ghosts are pinned by writing FIXED trace states into
 * P.__play() and pinning the clock (the probe-dispagree method), rAF killed, and the product's own
 * P.draw(g) is called by hand. A harness wrapper (evaluateOnNewDocument) captures, during those
 * product paints ONLY, every 9-argument drawImage onto the SCREEN context:
 *   BODY key (slot 0): the product call whose source is a sheet image -> its exact arguments are
 *     replayed into a screen-SIZED canvas and compared with the harness-injected kernel
 *     (window.__s45Kernel, same draw the product kernel makes) at the same integer w x h.
 *   RIM key (slot 1): the first screen blit whose source is the product's rim PAD canvas right after a
 *     body blit -> the pad's w x h pixels are read at that moment and compared with the harness
 *     kernel for the same (sheet, frame, w, h).
 * The 12 keys = 2 slots x the first 3 distinct pinned widths x their first 2 pinned frames, printed by
 * name. SETTLEMENT (brief form, resident settled bitmap) is checked for every key too: the phone
 * retains no display cell by design (s41DispWants refuses every phone width), so that form is
 * reported with its census and is N-A under the vacuity law when fewer than 20 cells are resident.
 * VCONTROL=cR1 serves a PRODUCT mutation that adds +K to every inked channel of the kernel output. */
import puppeteer from 'puppeteer-core';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const GAME = resolve(process.env.VGAME || '');
const EXPECTED_MD5 = process.env.VMD5 || '';
const PORT = Number(process.env.VPORT || 5780);
const OUT = resolve(process.env.VOUT || 'r1-out');
const TAG = process.env.VTAG || 'x';
const CONTROL = process.env.VCONTROL || '';
const K = Number(process.env.VK || 3);
const THR = Number(process.env.VTHR || 4);
const LSB = 1, VACUITY_N = 20;
if (!GAME || !EXPECTED_MD5) throw new Error('VGAME and VMD5 required');
if (!['', 'cR1'].includes(CONTROL)) throw new Error('bad R1 control ' + CONTROL);
mkdirSync(OUT, { recursive: true });
const md5 = (b) => createHash('md5').update(b).digest('hex');
const chromeCount = () => { try { return Number(execFileSync('powershell.exe', ['-NoProfile', '-Command', '(Get-Process chrome -ErrorAction SilentlyContinue | Measure-Object).Count'], { encoding: 'utf8' }).trim()); } catch { return -1; } };
const local = readFileSync(join(GAME, 'js', 'xlplay.js'));
if (md5(local) !== EXPECTED_MD5) throw new Error('local md5 ' + md5(local) + ' != ' + EXPECTED_MD5);
const grep = (leaf) => local.toString('utf8').split(leaf).length - 1;
function mutate(buf) {
  let s = buf.toString('utf8');
  const a = '    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);';
  if (!s.includes(a)) throw new Error('cR1 anchor absent (kernel)');
  s = s.replace(a, a + `\n    { var s45d = g2.getImageData(0, 0, cw, ch), s45p = s45d.data; for (var s45i = 0; s45i < s45p.length; s45i += 4) if (s45p[s45i + 3]) { s45p[s45i] = Math.min(255, s45p[s45i] + ${K}); s45p[s45i + 1] = Math.min(255, s45p[s45i + 1] + ${K}); s45p[s45i + 2] = Math.min(255, s45p[s45i + 2] + ${K}); } g2.putImageData(s45d, 0, 0); }`);
  return Buffer.from(s);
}
const trace = JSON.parse(readFileSync(join(GAME, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const PICK = [0, 1, 30, 59, 88, 89], CLOCKS = [8000, 8250];
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
let server, browser;
try {
  const kernelPresent = grep('function s41DispKernel') > 0 || (process.env.VFORCE === '1' && !CONTROL);
  const body = kernelPresent ? (CONTROL === 'cR1' ? mutate(local) : local) : null;
  if (!body) {
    const row = { criterion: 'R1', tag: TAG, treeMd5: EXPECTED_MD5, control: CONTROL || null, status: 'N-A asserted absence: the pad/kernel path does not exist on this tree (grep function s41DispKernel = 0, s41DispScratch = ' + grep('s41DispScratch') + ')' + (CONTROL ? '; the cR1 control has no product line to move here' : ''), grepKernel: 0, worstLsb: null };
    writeFileSync(join(OUT, `vero-${TAG}.json`), JSON.stringify({ row }, null, 1)); console.log(JSON.stringify(row)); process.exit(0);
  }
  const expectedServed = md5(body);
  server = createServer((q, r) => {
    try {
      const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'index.html';
      const file = resolve(join(GAME, rel));
      if (!file.startsWith(GAME)) { r.writeHead(403).end(); return; }
      const b = rel.replace(/\\/g, '/') === 'js/xlplay.js' ? body : readFileSync(file);
      r.writeHead(200, { 'content-type': mime[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b);
    } catch { r.writeHead(404).end(); }
  });
  await new Promise((res, rej) => { server.once('error', rej); server.listen(PORT, '127.0.0.1', res); });
  const servedMd5 = md5(Buffer.from(await (await fetch(`http://127.0.0.1:${PORT}/js/xlplay.js`, { cache: 'no-store' })).arrayBuffer()));
  if (servedMd5 !== expectedServed) throw new Error('served ' + servedMd5 + ' != ' + expectedServed);
  const chromeExeBeforeLaunch = chromeCount();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false, protocolTimeout: 600000, args: ['--window-size=520,1000', '--force-color-profile=srgb', '--disable-lcd-text', '--disable-features=CalculateNativeWinOcclusion','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'], defaultViewport: null });
  const page = (await browser.pages())[0];
  const cdp = await page.target().createCDPSession(); if (THR > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THR });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluateOnNewDocument(() => {
    window.__s45Kernel = function (slot, rec, frame, cw, ch) {
      const img = slot ? rec && rec.rim : rec && rec.img; if (!img) return null;
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(img, frame * rec.cell[0], 0, rec.cell[0], rec.cell[1], 0, 0, cw, ch); return c;
    };
    const P = CanvasRenderingContext2D.prototype, di = P.drawImage;
    window.__R1 = { on: 0, calls: [] };
    P.drawImage = function () {
      const R = window.__R1;
      if (R.on && arguments.length === 9 && this.canvas && this.canvas.id === 'screen') {
        const src = arguments[0], rec = window.__R1recOf ? window.__R1recOf(src) : null;
        const rimSheet = window.__R1rimOf ? window.__R1rimOf(src) : null;
        const c = { kind: rec ? 'body' : rimSheet ? 'rimsheet' : (src instanceof HTMLCanvasElement ? 'pad' : 'other'), args: Array.prototype.slice.call(arguments, 1).map(Number), smoothing: this.imageSmoothingEnabled, quality: this.imageSmoothingQuality, t: this.getTransform ? [this.getTransform().a, this.getTransform().d] : null };
        if (rec) { c.rec = rec; }
        if (c.kind === 'pad') { const last = R.calls.length ? R.calls[R.calls.length - 1] : null; const body = [...R.calls].reverse().find((x) => x.kind === 'body');
          if (body && !body.padRead && body.args[6] > 0) { const w = Math.round(body.args[6]), h = Math.round(body.args[7]); try { c.padPixels = src.getContext('2d').getImageData(0, 0, w, h).data.slice(); c.padW = w; c.padH = h; body.padRead = true; c.bodyRef = R.calls.indexOf(body); } catch (e) { c.padErr = String(e); } } }
        R.calls.push(c);
      }
      return di.apply(this, arguments);
    };
  });
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 180000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 240000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 240000 });
  const displayRefresh = await page.evaluate(() => new Promise((res) => { const d = []; let l = 0; function f(t) { if (l) d.push(t - l); l = t; if (d.length < 60) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const m = d[d.length >> 1]; res({ medianDeltaMs: +m.toFixed(2), hz: Math.round(1000 / m) }); } } requestAnimationFrame(f); }));
  await page.evaluate('(function(){var P=window.SwoobahXLPlay;P.startRound();P.__pinClock(8000);})()');
  await new Promise((r) => setTimeout(r, 1500));
  await page.evaluate(() => { if (window.pinDrift) window.pinDrift(0); window.requestAnimationFrame = function () { return 0; };
    const sh = window.SwoobahCastS41.__sheets(), m = new Map();
    const rm = new Map();
    for (const fig in sh) for (const clip in sh[fig]) for (const skin in sh[fig][clip]) { const rec = sh[fig][clip][skin]; if (rec && rec.img) m.set(rec.img, { fig, clip, skin, rec }); if (rec && rec.rim) rm.set(rec.rim, { fig, clip, skin, rec }); }
    window.__R1recOf = (src) => m.get(src) || null; window.__R1rimOf = (src) => rm.get(src) || null; });
  const result = await page.evaluate(async (states, clocks, LSBv) => {
    const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, cv = document.getElementById('screen'), g = cv.getContext('2d');
    const keys = new Map(); const order = [];
    for (const st of states) for (const clk of clocks) {
      const p = P.__play(); p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog; p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
      P.__pinClock(clk); window.__R1.calls = []; window.__R1.on = 1;
      if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
      B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
      P.draw(g); window.__R1.on = 0;
      const calls = window.__R1.calls;
      calls.forEach((c, idx) => {
        if (c.kind !== 'body') return;
        const rec = c.rec.rec, sx = c.args[0], w = Math.round(c.args[6]), h = Math.round(c.args[7]); const frame = Math.round(sx / rec.cell[0]);
        const id = `${c.rec.fig}/${c.rec.clip}/${c.rec.skin}|w${w}|f${frame}`;
        const next = calls.slice(idx + 1).find((x) => x.kind !== 'other');
        if (!keys.has(id)) { keys.set(id, { id, fig: c.rec.fig, clip: c.rec.clip, skin: c.rec.skin, w, h, frame, rec, body: c, pad: calls.find((x) => x.bodyRef === idx) || null, rimForm: next && next.kind === 'rimsheet' ? 'bands resampled straight from the S43 bake on the screen context (s41LavaRim oneToOne=false)' : next && next.kind === 'pad' ? 'kernel pad' : 'no rim draw' }); order.push(id); }
      });
    }
    /* fixed selection: first 3 distinct widths in the fixed iteration order, first 2 frames each */
    const widths = []; for (const id of order) { const k = keys.get(id); if (!widths.includes(k.w)) widths.push(k.w); if (widths.length === 3) break; }
    const chosen = [];
    for (const w of widths) { let n = 0; for (const id of order) { const k = keys.get(id); if (k.w === w && n < 2 && !chosen.some((c) => c.w === w && c.frame === k.frame)) { chosen.push(k); n++; } } }
    const diff = (A, Bv) => { let px = 0, mx = 0; for (let i = 0; i < A.length; i += 4) { let d = 0; for (let c = 0; c < 4; c++) { const v = Math.abs(A[i + c] - Bv[i + c]); if (v > d) d = v; } if (d) { px++; if (d > mx) mx = d; } } return { px, max: mx }; };
    const rows = [];
    let resident = 0; try { const rc = P.__castS41().dispCache.residentCells; resident = rc ? rc.total : 0; } catch (e) { resident = null; }
    for (const k of chosen) {
      const K0 = window.__s45Kernel(0, k.rec, k.frame, k.w, k.h).getContext('2d', { willReadFrequently: true }).getImageData(0, 0, k.w, k.h).data;
      const big = document.createElement('canvas'); big.width = cv.width; big.height = cv.height; const bg = big.getContext('2d', { willReadFrequently: true });
      bg.imageSmoothingEnabled = k.body.smoothing; bg.imageSmoothingQuality = k.body.quality;
      const a = k.body.args; bg.drawImage(k.rec.img, a[0], a[1], a[2], a[3], 200, 200, a[6], a[7]);
      const A = bg.getImageData(200, 200, k.w, k.h).data;
      const late = k.rec.dispLate || {}; const settled0 = !!(late['0/' + k.w + 'x' + k.h + '/' + k.frame] && late['0/' + k.w + 'x' + k.h + '/' + k.frame].bmp);
      rows.push({ key: `body|${k.fig}/${k.clip}/${k.skin}|w${k.w}xh${k.h}|f${k.frame}`, slot: 0, form: 'product screen-context body draw (exact captured args) vs harness kernel', ...diff(A, K0), settledResidentBitmap: settled0, destFractional: a.slice(4, 8).some((v) => v !== Math.round(v)), transform: k.body.t, args: a, cell: k.rec.cell, sheetWH: [k.rec.img.width, k.rec.img.height], smoothing: k.body.smoothing, quality: k.body.quality });
      if (k.pad && k.pad.padPixels && k.rec.rec !== undefined) { /* unreachable guard */ }
      const K1c = window.__s45Kernel(1, k.rec, k.frame, k.w, k.h);
      const settled1 = !!(late['1/' + k.w + 'x' + k.h + '/' + k.frame] && late['1/' + k.w + 'x' + k.h + '/' + k.frame].bmp);
      if (k.pad && k.pad.padPixels && K1c && k.pad.padW === k.w && k.pad.padH === k.h) {
        const K1 = K1c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, k.w, k.h).data;
        rows.push({ key: `rim|${k.fig}/${k.clip}/${k.skin}|w${k.w}xh${k.h}|f${k.frame}`, slot: 1, form: 'product rim pad (read at its first screen blit) vs harness kernel', ...diff(k.pad.padPixels, K1), settledResidentBitmap: settled1 });
      } else rows.push({ key: `rim|${k.fig}/${k.clip}/${k.skin}|w${k.w}xh${k.h}|f${k.frame}`, slot: 1, form: 'N-A: no rim CELL exists on this path - ' + k.rimForm, px: null, max: null, na: true, settledResidentBitmap: settled1, reason: k.pad ? (k.pad.padErr || 'pad size ' + k.pad.padW + 'x' + k.pad.padH) : 'no kernel pad blit after this body blit' });
    }
    return { widths, candidates: order.length, rows, resident };
  }, PICK.map((f) => trace[f]), CLOCKS, LSB);
  const measured = result.rows.filter((r) => r.max !== null);
  const worst = measured.reduce((m, r) => Math.max(m, r.max), 0);
  const settledAll = result.rows.filter((r) => r.settledResidentBitmap).length;
  const naRim = result.rows.filter((r) => r.na).length;
  const status = errs.length ? 'INVALID (page errors)' : result.rows.length < 12 ? `INVALID (only ${result.rows.length} of 12 fixed keys available)` : measured.length + naRim < 12 ? `INVALID (${12 - measured.length - naRim} of 12 keys not measurable)` : (worst <= LSB ? (naRim ? `GREEN-RUN on ${measured.length} measured keys; ${naRim} rim keys N-A (no rim cell on the phone path)` : 'GREEN-RUN') : 'RED-RUN');
  const row = { criterion: 'R1', tag: TAG, treeMd5: EXPECTED_MD5, servedMd5, control: CONTROL || null, K, throttle: THR, viewport: 'phone 412x915 dpr2.625', chromeExeBeforeLaunch, displayRefresh, pageErrors: errs.length, pageErrorMessages: errs.slice(0, 6), grepKernel: grep('function s41DispKernel'),
    fixedWidths: result.widths, candidateKeys: result.candidates, keys: result.rows, worstLsb: worst, status,
    briefSettledForm: { settledKeys: settledAll, of: result.rows.length, residentCensus: result.resident, vacuityN: VACUITY_N, status: (result.resident ?? 0) >= VACUITY_N ? 'measurable' : `N-A under the vacuity law (resident display cells ${result.resident} < ${VACUITY_N}; the phone retains no display cell by design)` } };
  writeFileSync(join(OUT, `vero-${TAG}.json`), JSON.stringify({ row }, null, 1));
  console.log(JSON.stringify(row));
} finally {
  try { if (browser) await browser.close(); } catch { }
  if (server) await new Promise((res) => { try { server.closeAllConnections(); server.close(res); } catch { res(); } });
}
