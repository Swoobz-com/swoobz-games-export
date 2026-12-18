/* S45 round 6 · item 12 — WARM-DRAIN COVERAGE.
 * While touchWarmRemaining > 0 touchResident fires on EVERY paint, but the start index comes from
 * the 16 ms GAME-clock slot alone (js/xlplay.js:3968), so every paint inside one slot redraws the
 * same quarter while warmRemaining falls by up to `batch` per paint. This harness:
 *   A  wraps rAF, records __artReady().touch AFTER every frame from before startRound until well
 *      after warmRemaining reaches 0, and reports how many DISTINCT labels were drawn in that window
 *   B  captures every Image the page creates (evaluateOnNewDocument) and, the moment warm ends,
 *      times one touch-box drawImage per sheet on the real canvas: warm-touched vs never-touched
 * 1x, no throttle (per the addendum). Read-only.   node warm.mjs [cast] [rate] */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r7';
const CAST = process.argv[2] || 's38', RATE = Number(process.argv[3] || 1), PORT = 5219;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const srv = spawn(process.execPath, [G + '/serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
let browser;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/boardxl.html`)).ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 100)); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
    args: ['--window-size=1620,980', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'] });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.evaluateOnNewDocument(() => {
    const Orig = window.Image; window.__allImgs = [];
    window.Image = function (...a) { const im = new Orig(...a); window.__allImgs.push(im); return im; };
    window.Image.prototype = Orig.prototype;
  });
  if (RATE > 1) { const cdp = await page.target().createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE }); }
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=${CAST}`, { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all', { timeout: 180000 });
  await page.waitForFunction('SwoobahXLPlay.__warmReady().ghosts>0', { timeout: 120000 });
  const res = await page.evaluate(async () => {
    const P = window.SwoobahXLPlay;
    const frames = []; const o = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => o((ts) => { const r = cb(ts); const t = P.__artReady().touch;
      frames.push({ at: Math.round(performance.now() * 10) / 10, clockMs: Math.round(t.clockMs * 100) / 100,
        slot: Math.floor(t.clockMs / t.cadenceMs), draws: t.draws, batch: t.batch, labels: t.labels.slice(),
        warmRemaining: t.warmRemaining, paints: t.paints, totalDraws: t.totalDraws }); return r; });
    const before = P.__artReady().touch;
    P.startRound();
    let k = 0; const steer = setInterval(() => { const pl = P.__play(); if (pl.stalled || !pl.dir) P.setWant(['right','down','left','up'][k++ % 4]); }, 20);
    await new Promise(r => setTimeout(r, 2500));
    clearInterval(steer);
    /* B — per-sheet first touch-box draw cost, right now, on the real canvas */
    const imgs = (window.__allImgs || []).filter(i => i.__s45TouchLabel).sort((a, b) => a.__s45TouchLabel < b.__s45TouchLabel ? -1 : 1);
    const g = document.getElementById('screen').getContext('2d');
    const cost = imgs.map((im) => { const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
      g.save(); g.globalCompositeOperation = 'destination-over'; g.globalAlpha = 1;
      const t0 = performance.now(); g.drawImage(im, 0, 0, Math.min(256, w), Math.min(256, h), 0, 0, 64, 64); const t1 = performance.now();
      g.drawImage(im, 0, 0, Math.min(256, w), Math.min(256, h), 0, 0, 64, 64); const t2 = performance.now(); g.restore();
      return { label: im.__s45TouchLabel, wh: [w, h], firstMs: Math.round((t1 - t0) * 1000) / 1000, secondMs: Math.round((t2 - t1) * 1000) / 1000 }; });
    return { before, after: P.__artReady().touch, frames, cost, imagesSeen: (window.__allImgs || []).length };
  });
  /* the warm window = frames from the first paint after startRound until warmRemaining first reads 0 */
  const f = res.frames;
  let endIdx = f.findIndex(x => x.warmRemaining === 0);
  const warmFrames = endIdx < 0 ? f : f.slice(0, endIdx + 1);
  const drawn = warmFrames.filter(x => x.draws > 0);
  const distinct = new Set(); for (const x of drawn) for (const l of x.labels) distinct.add(l);
  const slots = new Set(drawn.map(x => x.slot));
  const out = { cast: CAST, throttle: RATE, pageerrors: errs, setSize: res.after.set, framesRecorded: f.length,
    warmWindow: { frames: warmFrames.length, paintsThatDrew: drawn.length, distinctSlots: slots.size,
      distinctLabelsTouched: distinct.size, labels: [...distinct].sort(),
      perPaint: drawn.map(x => ({ slot: x.slot, clockMs: x.clockMs, warmRemaining: x.warmRemaining, labels: x.labels })) },
    cost: res.cost, costSummary: null, touchAfter: res.after };
  const touched = new Set(out.warmWindow.labels);
  const grp = (sel) => { const a = res.cost.filter(c => sel(c.label)).map(c => c.firstMs); return { n: a.length, maxFirstMs: a.length ? Math.max(...a) : null, sumFirstMs: Math.round(a.reduce((x, y) => x + y, 0) * 1000) / 1000 }; };
  out.costSummary = { warmTouched: grp(l => touched.has(l)), neverTouchedInWarm: grp(l => !touched.has(l)) };
  writeFileSync(`${O}/warm-${CAST}-${RATE}x.json`, JSON.stringify({ ...out, frames: f }, null, 1));
  console.log(JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close(); srv.kill(); }
