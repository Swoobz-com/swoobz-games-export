/* S45 round 7, addendum item 15 - THE EVICTION HORIZON, MEASURED ON THIS TREE INSTEAD OF DERIVED.
 * REVISIT-BOUND.md divides a 170 MB bench budget by a layer-only traffic census to get "9.5 s at
 * 4x". This measures it directly: `?touch=off` so nothing refreshes anything, then ONE 64x64
 * destination-over draw of a chosen sheet at t0 (the touch, by hand, once), then a REAL-geometry
 * draw of that same sheet at t = 2/5/8/10/12/15 s with a live round running under a 4x throttle.
 * The step from ~0 ms to the 55-85 ms first-decode cost IS the horizon. A never-touched control
 * sheet is drawn at the same times, which is what the cost looks like with no residency at all.
 * usage: node lru.mjs <treeDir> <tag> [port] [rate]
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r8';
const TREE = process.argv[2], TAG = process.argv[3] || 'tree', PORT = Number(process.argv[4] || 5286), RATE = Number(process.argv[5] || 4);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const srv = spawn(process.execPath, [TREE + '/serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
let browser = null;
const HOOK = function () {
  window.__imgs = [];
  const Orig = window.Image;
  window.Image = function () { const im = new Orig(); window.__imgs.push(im); return im; };
  window.Image.prototype = Orig.prototype;
};
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 100)); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
    args: ['--window-size=1620,980', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'] });
  const page = (await browser.pages())[0]; const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const cdp = await page.target().createCDPSession();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await page.evaluateOnNewDocument(HOOK);
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s38&touch=off', { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all', { timeout: 240000 });
  const labels = await page.evaluate('window.__imgs.filter(function(i){return i.__s45TouchLabel !== undefined;}).map(function(i){return i.__s45TouchLabel + " " + i.naturalWidth + "x" + i.naturalHeight;})');
  console.log(TAG + ': labelled sheets visible to the probe: ' + labels.length);
  labels.forEach((l) => console.log('    ' + l));
  await page.evaluate('SwoobahXLPlay.startRound()');
  const r = await page.evaluate(async () => {
    const pick = (lab) => window.__imgs.filter((i) => i.__s45TouchLabel === lab)[0];
    const A = pick('player hit U'), Bc = pick('player hot hit U');
    const cv = document.getElementById('screen'), g = cv.getContext('2d');
    const scratch = document.createElement('canvas'); scratch.width = 512; scratch.height = 512;
    const sg = scratch.getContext('2d');
    const realDraw = (im) => { const t0 = performance.now(); sg.clearRect(0, 0, 512, 512);
      sg.drawImage(im, 0, 0, Math.min(256, im.naturalWidth), Math.min(256, im.naturalHeight), 0, 0, 256, 256);
      return Math.round((performance.now() - t0) * 1000) / 1000; };
    /* t0: ONE 64x64 destination-over touch of A, by hand. Bc is never touched - the control. */
    g.save(); g.globalCompositeOperation = 'destination-over'; g.globalAlpha = 1;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const warmMs = (function () { const t0 = performance.now(); g.drawImage(A, 0, 0, 256, 256, 0, 0, 64, 64); return Math.round((performance.now() - t0) * 1000) / 1000; })();
    g.restore();
    const rows = [];
    const t0 = performance.now();
    for (const at of [2000, 5000, 8000, 10000, 12000, 15000]) {
      while (performance.now() - t0 < at) await new Promise((r) => setTimeout(r, 50));
      rows.push({ tSec: Math.round((performance.now() - t0) / 100) / 10, touchedMs: realDraw(A), controlMs: realDraw(Bc) });
    }
    return { warmMs, rows, touch: SwoobahXLPlay.__artReady().touch, sizes: [A.naturalWidth + 'x' + A.naturalHeight, Bc.naturalWidth + 'x' + Bc.naturalHeight] };
  });
  r.pageerrors = errs; r.rate = RATE; r.tag = TAG; r.labels = labels;
  console.log('  one hand-made 64x64 destination-over touch of "player hit U" cost ' + r.warmMs + ' ms; sizes ' + JSON.stringify(r.sizes) + '; touch.off=' + r.touch.off + ' totalDraws=' + r.touch.totalDraws);
  console.log('  t(s) | 256x256 real draw of the TOUCHED sheet | same of the NEVER-TOUCHED control');
  for (const row of r.rows) console.log('  ' + String(row.tSec).padStart(5) + ' | ' + String(row.touchedMs).padStart(10) + ' ms | ' + String(row.controlMs).padStart(10) + ' ms');
  console.log('  pageerrors ' + errs.length);
  writeFileSync(O + '/lru-' + TAG + '.json', JSON.stringify(r, null, 1));
} finally { if (browser) await browser.close(); srv.kill(); }
