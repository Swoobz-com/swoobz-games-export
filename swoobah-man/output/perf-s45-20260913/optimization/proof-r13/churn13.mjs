/* PROOF-R13 (copied from verify-r12/primary/churn12v.mjs, repointed, and extended with the ONE term
 * the round-13 pass line turns on: WHERE the off-screen draw happened). requestAnimationFrame is
 * wrapped before any page script runs, so every off-screen drawImage and every getImageData is
 * attributed to IN-PAINT (inside a rAF callback = inside castDraw) or OFF-PAINT (a timer, an idle
 * callback, a decode().then). Tree-agnostic: HEAD, r12 and r13 are all measured by the same wrapper.
 * ITEM 2 of round 12 was: THE CHURN, COUNTED AND ATTRIBUTED.
 * Tree-agnostic instrument: HEAD's census has no builtEver/evictBy, so the load-bearing counters
 * are taken at the PROTOTYPE level and are identical on every tree:
 *   toDataURL calls      = PNG exports (exportSprite is the only caller: js/xlplay.js:4563)
 *   getImageData calls   = ink proofs (s41DispProved) + anything else that reads back
 *   drawImage off-screen = kernel cells + strip assembly; on-screen = paints
 * usage: node churn11.mjs <treeDir> <tag> <port> <idle|play> <cpuRate> <seconds>
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const O = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/optimization/proof-r13';
const ROOT = process.argv[2], TAG = process.argv[3], PORT = Number(process.argv[4] || 5220);
const MODE = process.argv[5] || 'idle', CPU = Number(process.argv[6] || 1), SECS = Number(process.argv[7] || 60);
if (PORT < 5200) throw new Error('port >= 5200');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function listening(p) { try { return execSync('netstat -ano | findstr LISTENING | findstr :' + p, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean); } catch (e) { return []; } }
if (listening(PORT).length) throw new Error('port held: ' + PORT);
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
let browser = null;
const out = { tag: TAG, tree: ROOT, mode: MODE, cpu: CPU, secs: SECS, samples: [], errs: [] };
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  page.on('pageerror', (e) => out.errs.push(e.message));
  await page.evaluateOnNewDocument(`(function(){
    window.__C = { toDataURL: 0, getImageData: 0, gidPx: 0, diOff: 0, diScreen: 0,
                   diOffPaint: 0, diOffIdle: 0, gidPaint: 0, tdPaint: 0, rafs: 0, inPaint: 0 };
    /* WHERE, not only how much: a rAF callback IS the paint on this page (boardxl.html owns the one
     * rAF and calls castDraw from it). Installed before any page script, so the page's own saved
     * reference is this wrapper. */
    var rafo = window.requestAnimationFrame;
    window.requestAnimationFrame = function(cb){
      return rafo.call(window, function(t){ window.__C.rafs += 1; window.__C.inPaint += 1;
        try { return cb(t); } finally { window.__C.inPaint -= 1; } });
    };
    var td = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function(){ window.__C.toDataURL += 1; if (window.__C.inPaint) window.__C.tdPaint += 1; return td.apply(this, arguments); };
    var gi = CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData = function(x,y,w,h){ window.__C.getImageData += 1; window.__C.gidPx += (w*h)|0; if (window.__C.inPaint) window.__C.gidPaint += 1; return gi.apply(this, arguments); };
    var dr = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function(){
      if (this.canvas && this.canvas.id === 'screen') window.__C.diScreen += 1;
      else { window.__C.diOff += 1; if (window.__C.inPaint) window.__C.diOffPaint += 1; else window.__C.diOffIdle += 1; }
      return dr.apply(this, arguments); };
  })()`);
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(2000);
  if (MODE === 'play') await page.evaluate('window.SwoobahXLPlay.startRound()');
  const cdp = await page.target().createCDPSession();
  if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  const read = () => page.evaluate(`(function(){ var c = window.SwoobahXLPlay.__castS41().dispCache, C = window.__C;
    return { t: Math.round(performance.now()), built: c.built, builtEver: c.builtEver === undefined ? null : c.builtEver,
      building: c.building, queued: c.queued, oneShotQueued: c.oneShotQueued,
      evictedRecords: c.evictedRecords === undefined ? null : c.evictedRecords,
      evictBy: c.evictBy || null, paintSeq: c.paintSeq === undefined ? null : c.paintSeq,
      copyCells: c.copyCells === undefined ? null : c.copyCells, rimCopyCells: c.rimCopyCells === undefined ? null : c.rimCopyCells,
      scratchBlits: c.scratchBlits === undefined ? null : c.scratchBlits, rimScratchBlits: c.rimScratchBlits === undefined ? null : c.rimScratchBlits,
      rimRecords: c.rimRecords === undefined ? null : c.rimRecords, rimDeferred: c.rimDeferred === undefined ? null : c.rimDeferred,
      totalMb: c.totalMb === undefined ? Math.round(c.totalBytes / 1048576 * 100) / 100 : c.totalMb, keysCap: c.keysCap,
      prewarmKeys: c.prewarmKeys === undefined ? null : c.prewarmKeys,
      rebuilt: c.rebuilt === undefined ? null : c.rebuilt,
      cellFills: c.cellFills === undefined ? null : c.cellFills,
      rimCellFills: c.rimCellFills === undefined ? null : c.rimCellFills,
      cellProofs: c.cellProofs === undefined ? null : c.cellProofs,
      cellsFilled: c.cellsFilled === undefined ? null : c.cellsFilled,
      cellsTotal: c.cellsTotal === undefined ? null : c.cellsTotal,
      fillsInPaint: c.fillsInPaint === undefined ? null : c.fillsInPaint,
      buildFillsInPaint: c.buildFillsInPaint === undefined ? null : c.buildFillsInPaint,
      fillsOffPaint: c.fillsOffPaint === undefined ? null : c.fillsOffPaint,
      fillSlices: c.fillSlices === undefined ? null : c.fillSlices,
      fillQueued: c.fillQueued === undefined ? null : c.fillQueued,
      fillSliceMsMax: c.fillSliceMsMax === undefined ? null : c.fillSliceMsMax,
      directCells: c.directCells === undefined ? null : c.directCells,
      toDataURL: C.toDataURL, getImageData: C.getImageData, gidPx: C.gidPx, diOff: C.diOff, diScreen: C.diScreen,
      diOffPaint: C.diOffPaint, diOffIdle: C.diOffIdle, gidPaint: C.gidPaint, tdPaint: C.tdPaint, rafs: C.rafs };})()`);
  const n = Math.ceil(SECS / 5) + 1;
  for (let i = 0; i < n; i++) { out.samples.push(await read()); if (i < n - 1) await sleep(5000); }
  const a = out.samples[1], z = out.samples[out.samples.length - 1];
  const dt = (z.t - a.t) / 1000;
  const per = (k) => (a[k] === null || z[k] === null) ? null : +((z[k] - a[k]) / dt).toFixed(2);
  out.window = { secs: +dt.toFixed(1), builtEverPerS: per('builtEver'), evictedPerS: per('evictedRecords'),
    exportsPerS: per('toDataURL'), getImageDataPerS: per('getImageData'),
    gidMPxPerS: a.gidPx === null ? null : +(((z.gidPx - a.gidPx) / dt) / 1e6).toFixed(2),
    kernelCellsPerS: per('copyCells'), rimKernelCellsPerS: per('rimCopyCells'),
    scratchBlitsPerS: per('scratchBlits'), rimScratchPerS: per('rimScratchBlits'),
    offDrawsPerS: per('diOff'), screenDrawsPerS: per('diScreen'), paintsPerS: per('paintSeq'),
    /* THE ROUND-13 PASS LINE, item 4: off-screen draws (= kernel cells + strip copies) that landed
     * INSIDE a rAF callback, and the same term off the paint. Tree-agnostic. */
    offDrawsInPaintPerS: per('diOffPaint'), offDrawsOffPaintPerS: per('diOffIdle'),
    readBackInPaintPerS: per('gidPaint'), exportsInPaintPerS: per('tdPaint'), rafsPerS: per('rafs'),
    fillsInPaintPerS: per('fillsInPaint'), buildFillsInPaintPerS: per('buildFillsInPaint'),
    fillsOffPaintPerS: per('fillsOffPaint'), fillSlicesPerS: per('fillSlices'),
    directCellsPerS: per('directCells'), cellFillsPerS: per('cellFills'), rimCellFillsPerS: per('rimCellFills'),
    fillQueuedEnd: z.fillQueued, fillSliceMsMax: z.fillSliceMsMax,
    evictByDelta: (a.evictBy && z.evictBy) ? { lru: z.evictBy.lru - a.evictBy.lru, stale: z.evictBy.stale - a.evictBy.stale,
      decode: z.evictBy.decode - a.evictBy.decode, other: z.evictBy.other - a.evictBy.other } : null,
    builtNet: [a.built, z.built], mb: [a.totalMb, z.totalMb], keysCap: z.keysCap, prewarmKeys: z.prewarmKeys };
  console.log(TAG, MODE, 'cpu', CPU, JSON.stringify(out.window));
  writeFileSync(resolve(O, 'churn-' + TAG + '-' + MODE + (CPU > 1 ? '-' + CPU + 'x' : '') + '.json'), JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
