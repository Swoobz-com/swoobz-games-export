/* S45 round 6 - items 10 and 13: THE DEMANDED-LOOP-BUCKET RULE (js/xlplay.js:1756).
 * Three scenarios, each on a FRESH page, s41, display cache fully warmed, rAF stubbed, clock pinned:
 *   baseline      no second width. The painted loop bucket W1 must stay active and its stale
 *                 one-shot family (the cyan reaction sheets) must survive the sweep.
 *   undemanded    a SECOND loop record at width W2 with the newest `used` and demanded=false -
 *                 the round-3 defect shape (a later-built loop record that was never demanded).
 *                 Round 6 must keep active = W1 and drop nothing; round 5 (control tree) must
 *                 flip active to W2 and evict the W1 one-shots.
 *   demandedNull  the same record with demanded=true and img=null - exactly the state a lookup at
 *                 js/xlplay.js:1835 leaves behind when the record is not built yet and the paint
 *                 takes the direct path. If this evicts, the demanded gate is bypassable.
 * The one-shot records at W1 are aged past both retention cutoffs first (250 ms plain / 1000 ms
 * demanded, js/xlplay.js:1760) - otherwise retention, not the bucket rule, is what keeps them.
 * Read-only: the served tree is never written.   node demand.mjs <treeDir> <port> */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r8/primary';
const TREE = process.argv[2], PORT = Number(process.argv[3] || 5282), TAG = process.argv[4] || 'tree';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const srv = spawn(process.execPath, [TREE + '/serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
let browser; const report = { tree: TREE, tag: TAG, scenarios: {} };
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 100)); }
  for (const scenario of ['baseline', 'undemanded', 'demandedNull']) {
    browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
      defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
      args: ['--window-size=1620,980', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'] });
    const page = (await browser.pages())[0]; const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load' });
    await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all', { timeout: 180000 });
    await page.waitForFunction('SwoobahXLPlay.__castS41().ready', { timeout: 180000 });
    await page.evaluate(() => { SwoobahXLPlay.__s41DispWarm(true); });
    await page.waitForFunction('(function(){var c=SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.oneShotQueued===0;})()', { timeout: 180000 });
    const r = await page.evaluate(async (scenario) => {
      const P = SwoobahXLPlay, B = SwoobahBoardXL, C = window.SwoobahCastS41;
      const cv = document.getElementById('screen'), g = cv.getContext('2d');
      window.requestAnimationFrame = () => 0;
      const paint = () => { P.__pinClock(8000); B.camClock(0); if (window.SwoobahXLMobile) SwoobahXLMobile.beforeDraw(); B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); };
      const fig = P.__castS41().ghosts[0];
      const sh = C.__sheets()[fig];
      const recs = []; for (const clip in sh) for (const skin in sh[clip]) recs.push({ clip, skin, rec: sh[clip][skin] });
      const snap = () => { const loops = [], shots = [];
        for (const e of recs) for (const d of (e.rec.disp || [])) {
          const row = { clip: e.clip, skin: e.skin, cellW: d.cellW, cellH: d.cellH, used: Math.round(d.used), usedPaint: d.usedPaint === undefined ? null : d.usedPaint, demanded: !!d.demanded, img: !!d.img, evicted: !!d.evicted };
          (e.rec.loop ? loops : shots).push(row); }
        const c = P.__castS41().dispCache;
        return { loops, shotCount: shots.length, shotWidths: shots.reduce((m, s) => { m[s.cellW] = (m[s.cellW] || 0) + 1; return m; }, {}),
                 evictedRecords: c.evictedRecords, figRecords: c.figures[fig] ? c.figures[fig].records : null,
                 figOneShotRecords: c.figures[fig] ? c.figures[fig].oneShotRecords : null, totalMb: c.totalMb }; };
      paint(); await new Promise(r => setTimeout(r, 60)); paint();
      /* the painted loop bucket = the most recently USED built loop record. `used` is refreshed by
         every lookup on both trees (js/xlplay.js:1835), while `demanded` only exists for loops in
         round 6 - so `used` is the tree-agnostic selector. */
      const painted = [];
      for (const e of recs) if (e.rec.loop) for (const d of (e.rec.disp || [])) if (d.img) painted.push(d);
      painted.sort((a, b) => b.used - a.used);
      const W1 = painted.length ? painted[0].cellW : null;
      const before = snap();
      /* age every one-shot record at W1 past both retention cutoffs: the reaction family that was
         used once (the cyan f30 reaction) and not since */
      const now = performance.now(); let aged = 0;
      const seq0 = (P.__castS41().dispCache.paintSeq || 0);
      for (const e of recs) if (!e.rec.loop) for (const d of (e.rec.disp || [])) if (d.cellW === W1) { d.used = now - 5000; d.usedPaint = seq0 - 5000; aged += 1; }
      /* the second width: a loop record built for a width the paint never asks for */
      const W2 = W1 + 8; let inserted = 0;
      if (scenario !== 'baseline') {
        for (const e of recs) if (e.rec.loop) {
          const src = (e.rec.disp || []).find((d) => d.cellW === W1);
          if (!src) continue;
          const d2 = { cellW: W2, cellH: src.cellH + 8, key: W2 + 'x' + (src.cellH + 8),
            img: scenario === 'demandedNull' ? null : src.img, rim: null, rimW: 0, rimH: 0,
            ratioX: src.ratioX, ratioY: src.ratioY, rootX: src.rootX, rootY: src.rootY,
            used: now + 1000000, usedPaint: seq0 + 1000000, demanded: scenario === 'demandedNull', building: false, evicted: false };
          e.rec.disp.push(d2); inserted += 1;
        }
      }
      const mid = snap();
      /* BOTH gates: 20 paints (r8 needs 15) spread over 400 ms (r7 needs 250 ms). The lever now
         fires on either clock, which the r6/r7 wall-only harness could not do on the r8 tree. */
      for (let k = 0; k < 20; k++) { await new Promise(r => setTimeout(r, 20)); paint(); }
      const after = snap();
      return { fig, W1, W2, aged, inserted, before, mid, after, activeAfter: after.loops.filter((l) => l.demanded).map((l) => l.cellW) };
    }, scenario);
    r.pageerrors = errs;
    report.scenarios[scenario] = r;
    console.log(scenario, JSON.stringify({ W1: r.W1, W2: r.W2, aged: r.aged, inserted: r.inserted,
      shotsAtW1before: r.before.shotWidths[r.W1], shotsAtW1after: r.after.shotWidths[r.W1],
      evictedBefore: r.before.evictedRecords, evictedAfter: r.after.evictedRecords,
      figOneShotBefore: r.before.figOneShotRecords, figOneShotAfter: r.after.figOneShotRecords, pageerrors: errs.length }));
    await browser.close(); browser = null;
  }
  writeFileSync(O + '/demand-' + TAG + '.json', JSON.stringify(report, null, 1));
} finally { if (browser) await browser.close(); srv.kill(); }
