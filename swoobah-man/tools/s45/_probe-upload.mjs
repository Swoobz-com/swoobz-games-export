/* S45 round 3 — GPU TEXTURE-UPLOAD COUNTER for the path-light layer, by instrument (CDP Tracing).
 *
 *   node tools/s45/_probe-upload.mjs [--src bitmap|offbitmap|offscreen|canvas|direct] [--ms 6000] [--rate 1] [--cast s38]
 *   node tools/s45/_probe-upload.mjs --all            # every source variant in turn, one Chrome at a time
 *
 * Headed Chrome (device truth), own server on 5192 (hygiene law), a REAL round with the histogram's seeded
 * steering policy, CDP `Tracing` for the measured window with the categories that carry canvas image
 * transfers and GPU uploads (cc, gpu, disabled-by-default-gpu.service, disabled-by-default-skia.gpu,
 * disabled-by-default-cc.debug, blink). The trace is reduced to: count of every event name matching
 * /upload|transfercache|teximage|maketexture|writepixels|copysubtexture|CreateSharedImage|GpuImageDecodeCache/i,
 * per second; the layer's own counters (rebuilds, bitmaps, blits) over the same window; plus the raw
 * top-40 event-name census so a name we did not predict is still visible. Uploads should track the
 * REBUILD count (~3/s), not the frame count (~60/s). Every number is labelled by the event name it counts.
 * Output: output/perf-s45/round3/upload-<src>.json + one summary line per variant. */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5192);
const OUT = resolve(GAME, 'output', 'perf-s45', 'round3');
mkdirSync(OUT, { recursive: true });
const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? (args[i + 1] !== undefined && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const MS = Number(flag('--ms', 6000)), RATE = Number(flag('--rate', 1)), CAST = flag('--cast', 's38');
const SRCS = flag('--all', false) ? ['direct', 'bitmap', 'canvas', 'offscreen', 'offbitmap'] : [flag('--src', 'bitmap')];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r2 = (x) => Math.round(x * 100) / 100;
const UPLOAD_RE = /upload|transfercache|teximage|maketexture|writepixels|copysubtexture|createsharedimage|gpuimagedecodecache|UploadImage|CopyTexture|AllocateTexture|SkImage_Ganesh|MakeFromBitmap|onWritePixels|updateBackendTexture|SharedImage|Mailbox|StaticBitmapImage|CanvasResource|Canvas2DLayerBridge|TransferCache|GrGpu|createTexture|Texture/i;

function listening(port) { try { return execSync(`netstat -ano | findstr LISTENING | findstr :${port}`, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean); } catch (e) { return []; } }
if (listening(PORT).length) { console.log(`port ${PORT} is held by another process; refusing (hygiene law)`); process.exit(2); }
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: GAME, stdio: ['ignore', 'ignore', 'inherit'] });
process.on('exit', () => { try { srv.kill(); } catch (e) { /* gone */ } });
for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/boardxl.html`)).ok) break; } catch (e) { /* not yet */ } await sleep(100); }

/* the histogram's steering policy, verbatim in spirit: seeded LCG lane picks, restart when the round ends */
function installPolicy(seed, intervalMs) {
  const P = window.SwoobahXLPlay; const NAMES = ['right', 'down', 'left', 'up']; const VECS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let s = seed >>> 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const st = window.__pol = { restarts: 0, starting: false }; let lastCell = '';
  st.timer = setInterval(function () {
    const p = P.__play();
    if (!P.roundRunning()) { if (!st.starting) { st.starting = true; st.restarts++; Promise.resolve(P.startRound()).then(() => { st.starting = false; }, () => { st.starting = false; }); } return; }
    const here = p.col + ',' + p.row, onSquare = p.prog === 0 || p.prog < 0.12;
    if (!p.dir || p.stalled || (onSquare && here !== lastCell)) { lastCell = here; const cur = p.dir ? VECS.findIndex((v) => v[0] === p.dir[0] && v[1] === p.dir[1]) : -1; let pick = NAMES[Math.floor(rnd() * 4)]; for (let k = 0; k < 3 && cur >= 0 && !p.stalled && pick === NAMES[(cur + 2) % 4]; k++) pick = NAMES[Math.floor(rnd() * 4)]; P.setWant(pick); }
  }, intervalMs);
  return true;
}

const summary = [];
for (const src of SRCS) {
  const url = `http://127.0.0.1:${PORT}/boardxl.html?cast=${CAST}${src === 'direct' ? '&lights=direct' : '&lightsrc=' + src}`;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  try {
    const page = (await browser.pages())[0];
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    /* DIRECT INSTRUMENT (the spike hunter's idiom): time every drawImage whose SOURCE is the light layer
     * (an ImageBitmap / OffscreenCanvas / HTMLCanvasElement of the screen canvas's size) on the on-screen
     * canvas. A CPU->GPU upload of the 4,7 MB layer lands in that call (or the flush right after it); a
     * GPU-resident source costs microseconds. Hooked before the game scripts run. */
    await page.evaluateOnNewDocument(() => {
      const H = window.__blit = { calls: 0, ms: [], firstAfterRebuild: [], lastBuilds: 0, kinds: {} };
      const orig = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (src) {
        const isLayer = src && (src instanceof ImageBitmap || (typeof OffscreenCanvas === 'function' && src instanceof OffscreenCanvas) || src instanceof HTMLCanvasElement) && src.width === this.canvas.width && src.height === this.canvas.height && this.canvas.id === 'screen';
        if (!isLayer) return orig.apply(this, arguments);
        const t0 = performance.now(); const r = orig.apply(this, arguments); const dt = performance.now() - t0;
        H.calls++; if (H.ms.length < 100000) H.ms.push(dt); const k = src.constructor.name; H.kinds[k] = (H.kinds[k] || 0) + 1;
        const L = window.SwoobahBoardXL && window.SwoobahBoardXL.__lightsLayer && window.SwoobahBoardXL.__lightsLayer();
        if (L && L.builds !== H.lastBuilds) { H.lastBuilds = L.builds; H.firstAfterRebuild.push(dt); }
        return r;
      };
    });
    const cdp = await page.createCDPSession();
    if (RATE !== 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all && window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 120000 });
    if (CAST === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(800);
    await page.evaluate('window.SwoobahXLPlay.startRound()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await page.evaluate(installPolicy, 20260910, 150);
    await sleep(1200);   /* warm-up: the first paints, the cache builds */
    const L0 = await page.evaluate('window.SwoobahBoardXL.__lightsLayer ? window.SwoobahBoardXL.__lightsLayer() : null');
    const f0 = await page.evaluate('performance.now()');
    /* frame counter over the window, from the page's own rAF */
    await page.evaluate('window.__frames = 0; (function f(){ window.__frames++; window.__fr = requestAnimationFrame(f); })()');
    const events = [];
    cdp.on('Tracing.dataCollected', (m) => { for (const e of m.value) events.push(e); });
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['cc', 'gpu', 'disabled-by-default-gpu.service', 'disabled-by-default-skia.gpu', 'disabled-by-default-skia.gpu.cache', 'disabled-by-default-cc.debug', 'blink', 'disabled-by-default-blink.debug', 'viz'], recordMode: 'recordContinuously' }, transferMode: 'ReportEvents' });
    await sleep(MS);
    await cdp.send('Tracing.end'); await done;
    const f1 = await page.evaluate('performance.now()');
    const frames = await page.evaluate('cancelAnimationFrame(window.__fr), window.__frames');
    const L1 = await page.evaluate('window.SwoobahBoardXL.__lightsLayer ? window.SwoobahBoardXL.__lightsLayer() : null');
    const BL = await page.evaluate('(function(){var H=window.__blit;var s=H.ms.slice().sort(function(a,b){return a-b;});var f=H.firstAfterRebuild.slice().sort(function(a,b){return a-b;});var q=function(a,p){return a.length?+a[Math.min(a.length-1,Math.floor(p*a.length))].toFixed(3):null;};return {calls:H.calls,kinds:H.kinds,blitMs:{median:q(s,0.5),p95:q(s,0.95),max:q(s,1)},firstBlitAfterRebuildMs:{n:f.length,median:q(f,0.5),p95:q(f,0.95),max:q(f,1)}};})()');
    await page.evaluate('clearInterval(window.__pol.timer)');
    /* reduce */
    const census = {}; const upl = {}; const perSec = {}; let tMin = Infinity, tMax = -Infinity, uplBytes = 0;
    for (const e of events) { if (e.ph !== 'X' && e.ph !== 'B' && e.ph !== 'I' && e.ph !== 'i' && e.ph !== 'n' && e.ph !== 'b') continue; census[e.name] = (census[e.name] || 0) + 1; if (UPLOAD_RE.test(e.name)) { upl[e.name] = (upl[e.name] || 0) + 1; if (e.ts < tMin) tMin = e.ts; if (e.ts > tMax) tMax = e.ts; const sec = Math.floor(e.ts / 1e6); perSec[sec] = (perSec[sec] || 0) + 1; const a = e.args || {}; for (const k of ['bytes', 'size', 'byte_count', 'width']) if (typeof a[k] === 'number' && k !== 'width') uplBytes += a[k]; } }
    const top = Object.entries(census).sort((a, b) => b[1] - a[1]).slice(0, 40);
    const uplTotal = Object.values(upl).reduce((a, b) => a + b, 0);
    const win = (f1 - f0) / 1000;
    const rebuilds = L1 && L0 ? L1.builds - L0.builds : null, bitmaps = L1 && L0 ? L1.bitmaps - L0.bitmaps : null, blits = L1 && L0 ? L1.blits - L0.blits : null, direct = L1 && L0 ? L1.direct - L0.direct : null;
    const row = { src, url, windowS: r2(win), frames, rate: RATE, layer: L1 ? { rebuilds, bitmaps, blits, direct, uploadInFrame: L1.uploadInFrame, srcKind: L1.src } : null,
      uploadLikeEvents: upl, uploadLikeTotal: uplTotal, uploadLikePerSecond: Object.fromEntries(Object.entries(perSec).sort()), uploadLikePerFrame: r2(uplTotal / frames), uploadLikePerRebuild: rebuilds ? r2(uplTotal / rebuilds) : null,
      layerBlit: BL, eventCensusTop40: top, eventCensusAll: census, totalEvents: events.length, pageerrors: errs.length };
    writeFileSync(resolve(OUT, `upload-${src}.json`), JSON.stringify(row, null, 1));
    const line = `${src.padEnd(9)} rate ${RATE}x window ${r2(win)} s, ${frames} frames | layer: rebuilds ${rebuilds} bitmaps ${bitmaps} blits ${blits} direct ${direct} uploadInFrame ${L1 && L1.uploadInFrame} | LAYER BLIT drawImage ms: median ${BL.blitMs.median} p95 ${BL.blitMs.p95} max ${BL.blitMs.max} over ${BL.calls} calls (${JSON.stringify(BL.kinds)}); FIRST blit after a rebuild: n ${BL.firstBlitAfterRebuildMs.n} median ${BL.firstBlitAfterRebuildMs.median} p95 ${BL.firstBlitAfterRebuildMs.p95} max ${BL.firstBlitAfterRebuildMs.max} | trace GpuImageDecodeCache-class events ${uplTotal} (${r2(uplTotal / frames)}/frame) | errs ${errs.length}`;
    console.log(line); summary.push(line);
    console.log('   top event names: ' + top.slice(0, 14).map(([k, v]) => k + '=' + v).join(' · '));
  } finally { await browser.close(); }
}
writeFileSync(resolve(OUT, 'upload-summary.txt'), summary.join('\n') + '\n');
srv.kill();
