/* R11 PROOF — verify-r10 MAJOR 3, the half the verifier did not run: IS THE RIM TEMPORALLY STABLE
 * over 60 consecutive frames of a WALKING ghost?
 *
 * Method. The rim cannot be isolated by colour, so it is isolated by its own seam: every frame is
 * painted TWICE with no state change in between - once with the bounce on, once with
 * `__lavaBounceOff(true)` - and the difference image over that ghost's own destination rect IS the
 * rim's contribution, exactly. Per frame it reports the rim's pixel count and its mean |dL*|.
 * The ghost is walked by P.update(16.7) between frames, so poses and lava proximity change the way
 * they do in play.
 *
 * TWO ARMS. `flicker on` is the shipped product; `flicker off` (`__lavaFlickerOff(true)`) removes
 * the intended S43 +-15 % breathing. The law: with the flicker off the series must be SMOOTH (the
 * only movement left is pose and proximity), and with it on every frame must sit inside the
 * flicker envelope of the same frame's flicker-off value. A per-frame resample would show up as
 * high-frequency noise in the flicker-OFF arm, which is the shimmer the verifier asked about.
 * usage: node rimstable.mjs <tree> <tag> <port>
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r11';
const ROOT = resolve(process.argv[2] || G), TAG = process.argv[3] || 'new', PORT = Number(process.argv[4] || 5267);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FRAMES = 60, FLICKER_BAND = 0.15;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
let browser = null;
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1200);
  await page.evaluate('window.pinDrift(0)'); await sleep(200);
  await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
  await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 180000 });
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  await sleep(400);
  await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
  await sleep(200);
  const out = { tag: TAG, tree: ROOT, frames: FRAMES, arms: {} };
  for (const flicker of [true, false]) {
    const arm = await page.evaluate(async (FRAMES, flickerOff) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, cv = document.getElementById('screen');
      const g = cv.getContext('2d');
      P.__lavaFlickerOff(flickerOff);
      const sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height;
      const sg = sc.getContext('2d', { willReadFrequently: true });
      const paint = () => { if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(g); };
      const grab = async (rect) => { const bm = await createImageBitmap(cv); sg.drawImage(bm, 0, 0); bm.close();
        return sg.getImageData(rect[0], rect[1], rect[2], rect[3]).data; };
      const lum = (r, gg, b) => 0.2126 * r + 0.7152 * gg + 0.0722 * b;
      const rows = [];
      for (let f = 0; f < FRAMES; f++) {
        P.update(16.7);
        paint();
        const d0 = P.__s41Drawn(0);
        if (!d0 || !d0.rect) { rows.push(null); continue; }
        const rect = [Math.max(0, Math.floor(d0.rect[0]) - 2), Math.max(0, Math.floor(d0.rect[1]) - 2),
                      Math.ceil(d0.rect[2]) + 4, Math.ceil(d0.rect[3]) + 4];
        const A = await grab(rect);
        P.__lavaBounceOff(true); paint(); const Bb = await grab(rect); P.__lavaBounceOff(false);
        paint();
        let px = 0, sum = 0, mx = 0;
        for (let i = 0; i < A.length; i += 4) {
          const dl = Math.abs(lum(A[i], A[i + 1], A[i + 2]) - lum(Bb[i], Bb[i + 1], Bb[i + 2]));
          if (dl > 2) { px += 1; sum += dl; if (dl > mx) mx = dl; }
        }
        rows.push({ f, fig: d0.figure, clip: d0.clip, frame: d0.frame, disp: d0.disp ? [d0.disp.cellW, d0.disp.cellH] : null,
          rect, rimPx: px, meanDL: px ? +(sum / px).toFixed(3) : 0, maxDL: +mx.toFixed(1) });
      }
      P.__lavaFlickerOff(false);
      return rows;
    }, FRAMES, !flicker);
    const good = arm.filter((r) => r && r.rimPx > 0);
    const series = good.map((r) => r.meanDL);
    const steps = [];
    for (let i = 1; i < good.length; i++) {
      if (good[i].f !== good[i - 1].f + 1) continue;
      const rel = Math.abs(series[i] - series[i - 1]) / Math.max(1e-6, series[i - 1]);
      steps.push({ f: good[i].f, rel: +rel.toFixed(4), sameCell: good[i].frame === good[i - 1].frame && good[i].disp && good[i - 1].disp && good[i].disp[0] === good[i - 1].disp[0] });
    }
    const sameCellSteps = steps.filter((s) => s.sameCell).map((s) => s.rel);
    out.arms[flicker ? 'flickerOn' : 'flickerOff'] = { rows: arm, framesWithRim: good.length,
      meanDLmin: Math.min(...series), meanDLmax: Math.max(...series),
      meanDLmean: +(series.reduce((a, b) => a + b, 0) / series.length).toFixed(3),
      stepRelMax: steps.length ? Math.max(...steps.map((s) => s.rel)) : null,
      stepRelMaxSameCell: sameCellSteps.length ? +Math.max(...sameCellSteps).toFixed(4) : null,
      sameCellSteps: sameCellSteps.length, band: FLICKER_BAND };
    const a = out.arms[flicker ? 'flickerOn' : 'flickerOff'];
    console.log(TAG, flicker ? 'flicker ON ' : 'flicker OFF', 'frames with a rim', a.framesWithRim,
      '| mean dL* min/mean/max', a.meanDLmin, a.meanDLmean, a.meanDLmax,
      '| frame-to-frame relative step max', a.stepRelMax, '(same cell + same width:', a.stepRelMaxSameCell, 'over', a.sameCellSteps, 'steps )');
  }
  out.errs = errs;
  writeFileSync(resolve(O, 'rimstable-' + TAG + '.json'), JSON.stringify(out, null, 1));
  console.log('errs', errs.length);
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
