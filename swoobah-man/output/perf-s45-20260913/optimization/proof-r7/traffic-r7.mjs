/* S45 round 7 · item 3 — THE MEASUREMENT THE REVISIT BOUND IS DERIVED FROM.
 *
 * The per-canvas decoded-image cache does not age on a clock at all: it is a BYTE-BUDGET LRU.
 * output/perf-s45/spike/SPIKE-HUNT.md section 2 measured both halves of that on the bench:
 *   - budget      24 sheets x 7.5 MB drawn once, the oldest 2 re-decode => the canvas keeps ~170 MB
 *   - persistence a warm 64x64 touch "survives 3 s idle, a canvas resize, 150 MB of other sheets and
 *                 60 frames of a 16 MB plate" — so TIME alone evicts nothing; intervening BYTES do
 *   - pressure    100 frames with the path-light layer re-uploaded every 3rd frame = 33 x 4.68 MB =
 *                 155 MB, and the warmed sheet is gone (71 / 62 ms again); observed in the game as
 *                 "evicts the 7.5 MB rope sheets within the first 1.7 s"
 * So the eviction horizon in TIME = 170 MB / (texture bytes per second through THIS canvas). This
 * probe measures the denominator on the tree under test: the path-light layer's own census (rebuilds,
 * adopted bitmaps, blits, uploadInFrame) x the layer surface w x h x 4, over a real round, at 1x and
 * 4x. Read-only.   node traffic-r7.mjs <treeDir> <tag> [cast] [port]
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r7';
const TREE = process.argv[2] || G, TAG = process.argv[3] || 'new-r7', CAST = process.argv[4] || 's38', PORT = Number(process.argv[5] || 5204);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BUDGET_MB = 170;           // measured, SPIKE-HUNT.md section 2 ("Budget")
const srv = spawn(process.execPath, [TREE + '/serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const r2 = (x) => Math.round(x * 100) / 100;
let browser; const out = { tree: TREE, tag: TAG, cast: CAST, budgetMb: BUDGET_MB, runs: [] };
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  for (const rate of [1, 4]) {
    browser = await puppeteer.launch({ executablePath: CHROME, headless: false, defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 }, args: ['--window-size=1620,980', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'] });
    const page = (await browser.pages())[0]; const errs = []; page.on('pageerror', e => errs.push(e.message));
    const cdp = await page.target().createCDPSession();
    if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=' + CAST, { waitUntil: 'load' });
    await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all', { timeout: 180000 });
    await page.waitForFunction('SwoobahXLPlay.__warmReady().ghosts>0', { timeout: 120000 });
    const r = await page.evaluate(async (ms) => {
      const P = SwoobahXLPlay, B = SwoobahBoardXL;
      const L0 = B.__lightsLayer ? B.__lightsLayer() : null;
      let frames = 0; const tick = () => { frames += 1; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
      P.startRound();
      const t0 = performance.now(); let k = 0;
      const steer = setInterval(() => { if (!P.roundRunning()) P.startRound(); const pl = P.__play(); if (pl.stalled || !pl.dir) P.setWant(['right', 'down', 'left', 'up'][k++ % 4]); }, 20);
      await new Promise(r => setTimeout(r, ms));
      clearInterval(steer);
      const L1 = B.__lightsLayer ? B.__lightsLayer() : null;
      return { wallMs: performance.now() - t0, frames, L0, L1, touch: P.__artReady().touch };
    }, 10000);
    const L0 = r.L0, L1 = r.L1, secs = r.wallMs / 1000;
    const surfMb = L1 && L1.w && L1.h ? (L1.w * L1.h * 4) / 1048576 : null;
    const dBuilds = L1 && L0 ? L1.builds - L0.builds : null;
    const dBitmaps = L1 && L0 ? L1.bitmaps - L0.bitmaps : null;
    const dBlits = L1 && L0 ? L1.blits - L0.blits : null;
    const dDirect = L1 && L0 ? L1.direct - L0.direct : null;
    /* an UPLOAD is a new surface handed to the compositor: an adopted bitmap, or a direct paint that
     * re-rasterises the layer's canvas. blits of an already-adopted bitmap re-use the texture. */
    const uploads = (dBitmaps || 0) + (dDirect || 0);
    const mbPerSec = surfMb === null ? null : r2(uploads * surfMb / secs);
    out.runs.push({ rate, wallMs: r2(r.wallMs), frames: r.frames, fps: r2(r.frames / secs),
      layer: L1 && { mode: L1.mode, src: L1.src, w: L1.w, h: L1.h, surfaceMb: r2(surfMb), uploadInFrame: L1.uploadInFrame,
        dBuilds, dBitmaps, dBlits, dDirect, uploadsCounted: uploads, uploadsPerSec: r2(uploads / secs) },
      layerTrafficMbPerSec: mbPerSec,
      horizonSec: mbPerSec ? r2(BUDGET_MB / mbPerSec) : null,
      spikeHuntReferenceMbPerSec: r2(155 / (100 / 60)),       // 33 uploads x 4.68 MB over 100 frames at 60 Hz
      spikeHuntReferenceHorizonSec: r2(BUDGET_MB / (155 / (100 / 60))),
      touch: { draws: r.touch.totalDraws, paints: r.touch.paints, batch: r.touch.batch, windows: r.touch.windows, maxMs: r.touch.maxMs, warmRemaining: r.touch.warmRemaining },
      pageerrors: errs.length });
    console.log(JSON.stringify(out.runs[out.runs.length - 1], null, 1));
    await browser.close(); browser = null;
  }
  writeFileSync(O + '/traffic-' + TAG + '.json', JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close(); srv.kill(); }
