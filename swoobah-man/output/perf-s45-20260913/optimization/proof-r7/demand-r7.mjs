/* S45 round 7 — item 1 PROOF: a loop record that a lookup returned NULL for must not outrank the
 * bucket the paint is drawing from (verify-r6 item 13, js/xlplay.js:1835).
 *
 * THE STATE IS REACHED THROUGH THE REAL PATH — nothing about `demanded` is fabricated:
 *   p0   paint at the native canvas size. W1 = the painted loop bucket (the most recently USED built
 *        loop record — the tree-agnostic selector, `used` is refreshed by every lookup on both trees).
 *        This paint also runs the eviction sweep, so the 250 ms gate re-arms from here.
 *   age  every one-shot record at W1 is aged to now-5000 ms, past BOTH retention cutoffs (250 ms
 *        plain / 1000 ms demanded, js/xlplay.js:1760) — otherwise retention, and not the bucket rule,
 *        is what keeps the family and the test measures nothing.
 *   p1   paint at the EXCURSION size (a bucket the board asks for when the layout changes, found by
 *        the probe page below): s41DispFind misses, s41DispStart creates the record demanded:false /
 *        building:true / img:null, the frame takes the direct path. The sweep is still gated.
 *   ---  a SYNCHRONOUS busy wait of 270 ms. No microtask can run, so `decode().then(build)`
 *        (js/xlplay.js:2122) cannot land the copy — the record stays unbuilt — and the sweep's 250 ms
 *        gate arms. This is the long-frame stall the game really has, not a hook.
 *   p2   paint at the excursion size again: the lookup FINDS the still-unbuilt record and returns
 *        null. On r6 it stamps demanded:true, so at js/xlplay.js:1756 that record — newest `used`,
 *        no image — becomes this figure's active bucket, and the sweep in this same paint evicts (and
 *        tombstones) the W1 one-shot family the game was actually drawing. On r7 only a record handed
 *        back WITH an image is demanded, so the active bucket stays W1.
 *
 * The metric is the SURVIVOR: how many one-shot records still exist at W1 afterwards.
 * PASS = r7 keeps them and the r6 control loses them. Read-only: the served tree is never written.
 *   node demand-r7.mjs <treeDir> <tag> [port]
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r7';
const TREE = process.argv[2], TAG = process.argv[3] || 'new', PORT = Number(process.argv[4] || 5202);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const srv = spawn(process.execPath, [TREE + '/serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let browser; const report = { tree: TREE, tag: TAG };

async function open() {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
    args: ['--window-size=1620,980', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'] });
  const page = (await browser.pages())[0]; const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all', { timeout: 180000 });
  await page.waitForFunction('SwoobahXLPlay.__castS41().ready', { timeout: 180000 });
  await page.evaluate(() => { SwoobahXLPlay.__s41DispWarm(true); });
  await page.waitForFunction('(function(){var c=SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.oneShotQueued===0;})()', { timeout: 180000 });
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await sleep(150);
  return { page, errs };
}

try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }

  /* ── the PROBE page: which canvas size makes the board ask for a different loop bucket? ── */
  let probe;
  { const { page, errs } = await open();
    probe = await page.evaluate(async () => {
      const P = SwoobahXLPlay, B = SwoobahBoardXL, C = window.SwoobahCastS41;
      const cv = document.getElementById('screen'), g = cv.getContext('2d');
      const paint = (w, h) => { P.__pinClock(8000); B.camClock(0); if (window.SwoobahXLMobile) SwoobahXLMobile.beforeDraw(); B.draw(g, w, h, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); };
      const fig = P.__castS41().ghosts[0], sh = C.__sheets()[fig];
      const recs = []; for (const clip in sh) for (const skin in sh[clip]) recs.push(sh[clip][skin]);
      const loopWidths = () => { const s = new Set(); for (const r of recs) if (r.loop) for (const d of (r.disp || [])) s.add(d.cellW); return s; };
      paint(cv.width, cv.height); await new Promise(r => setTimeout(r, 200)); paint(cv.width, cv.height);
      const base = [...loopWidths()].sort((a, b) => a - b);
      const tried = [];
      for (const k of [0.93, 0.90, 0.87, 1.08, 1.12, 0.84, 0.80, 1.20]) {
        const w = Math.round(cv.width * k), h = Math.round(cv.height * k);
        paint(w, h); await new Promise(r => setTimeout(r, 250));
        const now = [...loopWidths()].sort((a, b) => a - b);
        const fresh = now.filter((x) => !base.includes(x));
        tried.push({ k, w, h, fresh });
        if (fresh.length) return { native: [cv.width, cv.height], base, tried, pick: { k, w, h, W2: fresh[0] } };
      }
      return { native: [cv.width, cv.height], base, tried, pick: null };
    });
    probe.pageerrors = errs.slice();
    await browser.close(); browser = null;
  }
  report.probe = probe;
  console.log('probe: native', probe.native, 'base loop widths', probe.base, 'pick', JSON.stringify(probe.pick));
  if (!probe.pick) throw new Error('no canvas size moved the loop bucket — the scenario cannot be reached this way');

  /* ── the SCENARIO page ── */
  { const { page, errs } = await open();
    const r = await page.evaluate(async (pick) => {
      const P = SwoobahXLPlay, B = SwoobahBoardXL, C = window.SwoobahCastS41;
      const cv = document.getElementById('screen'), g = cv.getContext('2d');
      const paint = (w, h) => { P.__pinClock(8000); B.camClock(0); if (window.SwoobahXLMobile) SwoobahXLMobile.beforeDraw(); B.draw(g, w, h, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); };
      const fig = P.__castS41().ghosts[0], sh = C.__sheets()[fig];
      const recs = []; for (const clip in sh) for (const skin in sh[clip]) recs.push({ clip, skin, rec: sh[clip][skin] });
      const snap = () => { const loops = [], shotWidths = {}; let shots = 0;
        for (const e of recs) for (const d of (e.rec.disp || [])) {
          if (e.rec.loop) loops.push({ clip: e.clip, skin: e.skin, cellW: d.cellW, used: Math.round(d.used), demanded: !!d.demanded, img: !!d.img, building: !!d.building, evicted: !!d.evicted });
          else { shots += 1; shotWidths[d.cellW] = (shotWidths[d.cellW] || 0) + 1; } }
        const c = P.__castS41().dispCache;
        return { loops, shots, shotWidths, evictedRecords: c.evictedRecords, cancelledQueued: c.cancelledQueued,
                 figOneShotRecords: c.figures[fig] ? c.figures[fig].oneShotRecords : null, totalMb: c.totalMb }; };

      /* p0 — the painted bucket, and the sweep's gate re-arms from this paint */
      paint(cv.width, cv.height); await new Promise(r => setTimeout(r, 300)); paint(cv.width, cv.height);
      const built = [];
      for (const e of recs) if (e.rec.loop) for (const d of (e.rec.disp || [])) if (d.img) built.push(d);
      built.sort((a, b) => b.used - a.used);
      const W1 = built.length ? built[0].cellW : null;
      const before = snap();
      /* age the W1 one-shot family past both cutoffs */
      const now = performance.now(); let aged = 0;
      for (const e of recs) if (!e.rec.loop) for (const d of (e.rec.disp || [])) if (d.cellW === W1) { d.used = now - 5000; aged += 1; }

      /* p1 — the excursion: the lookup misses, s41DispStart creates the unbuilt record */
      paint(pick.w, pick.h);
      const afterP1 = snap();
      /* a SYNCHRONOUS stall: no microtask runs (the copy cannot land) and the 250 ms sweep gate arms */
      const spin0 = performance.now(); while (performance.now() - spin0 < 270) { /* block on purpose */ }
      /* p2 — the lookup FINDS the still-unbuilt record and returns null */
      paint(pick.w, pick.h);
      const afterP2 = snap();
      const unbuiltAtP2 = afterP1.loops.filter((l) => l.cellW !== W1 && !l.img).length;
      const demandedUnbuilt = afterP2.loops.filter((l) => !l.img && l.demanded).length;
      return { fig, W1, W2: pick.W2, pick, aged, before, afterP1, afterP2, unbuiltAtP2, demandedUnbuilt,
               survivorAtW1: afterP2.shotWidths[W1] || 0, shotsAtW1Before: before.shotWidths[W1] || 0,
               demandedWidths: [...new Set(afterP2.loops.filter((l) => l.demanded).map((l) => l.cellW))].sort((a, b) => a - b) };
    }, probe.pick);
    r.pageerrors = errs.slice();
    report.scenario = r;
    console.log(TAG, JSON.stringify({ W1: r.W1, W2: r.W2, aged: r.aged, shotsAtW1Before: r.shotsAtW1Before,
      survivorAtW1: r.survivorAtW1, demandedWidths: r.demandedWidths, demandedUnbuiltLoopRecords: r.demandedUnbuilt,
      evictedBefore: r.before.evictedRecords, evictedAfter: r.afterP2.evictedRecords,
      figOneShotBefore: r.before.figOneShotRecords, figOneShotAfter: r.afterP2.figOneShotRecords, pageerrors: errs.length }, null, 1));
    console.log(TAG, r.survivorAtW1 === r.shotsAtW1Before && r.shotsAtW1Before > 0 ? 'W1 FAMILY SURVIVED' : 'W1 FAMILY EVICTED');
    await browser.close(); browser = null;
  }
  writeFileSync(O + '/demand-' + TAG + '.json', JSON.stringify(report, null, 1));
} finally { if (browser) await browser.close(); srv.kill(); }
