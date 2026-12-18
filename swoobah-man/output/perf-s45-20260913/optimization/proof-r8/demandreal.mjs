/* S45 round 7 item 3 - THE DEMANDED-BEFORE-NULL STATE, REACHED THROUGH THE REAL LOOKUP.
 * Nothing about `demanded` is fabricated here: the state is produced by the ordinary path the
 * round-6 verdict named - a bucket change makes s41DispFind miss, s41DispStart creates the record
 * (demanded:false, building:true, img:null), and the NEXT paint at that size finds it unbuilt.
 * On the r6 tree js/xlplay.js:1835 marks it demanded anyway, it becomes the figure's active bucket
 * in s41DispEvictStale (:1756) and the one-shot family of the bucket actually being painted is
 * evicted. On r7 (:1842) only a record handed back WITH an image is marked.
 * A synchronous busy wait keeps the microtask queue closed so the build cannot land, and it also
 * ages past the 250 ms sweep gate. usage: node demandreal.mjs <treeDir> <tag> [port]
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r8';
const TREE = process.argv[2], TAG = process.argv[3] || 'tree', PORT = Number(process.argv[4] || 5284);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const srv = spawn(process.execPath, [TREE + '/serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
let browser = null;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 100)); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
    args: ['--window-size=1620,980', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'] });
  const page = (await browser.pages())[0]; const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all', { timeout: 180000 });
  await page.waitForFunction('SwoobahXLPlay.__castS41().ready', { timeout: 180000 });
  await page.evaluate(() => { SwoobahXLPlay.__s41DispWarm(true); });
  await page.waitForFunction('(function(){var c=SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.oneShotQueued===0;})()', { timeout: 180000 });
  const r = await page.evaluate(async () => {
    const P = SwoobahXLPlay, B = SwoobahBoardXL, C = window.SwoobahCastS41;
    const cv = document.getElementById('screen'), g = cv.getContext('2d');
    window.requestAnimationFrame = () => 0;
    const W0 = cv.width, H0 = cv.height;
    const paintAt = (w, h) => { cv.width = w; cv.height = h; P.__pinClock(8000); B.camClock(0);
      if (window.SwoobahXLMobile) SwoobahXLMobile.beforeDraw();
      B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); };
    const fig = P.__castS41().ghosts[0];
    const sh = C.__sheets()[fig];
    const recs = []; for (const clip in sh) for (const skin in sh[clip]) recs.push({ clip, skin, rec: sh[clip][skin] });
    const snap = () => { const loops = [], shots = [];
      for (const e of recs) for (const d of (e.rec.disp || [])) {
        const row = { clip: e.clip, cellW: d.cellW, demanded: !!d.demanded, img: !!d.img, building: !!d.building };
        (e.rec.loop ? loops : shots).push(row); }
      const c = P.__castS41().dispCache;
      return { loopWidths: [...new Set(loops.map((l) => l.cellW))].sort((a, b) => a - b),
        demandedLoopWidths: [...new Set(loops.filter((l) => l.demanded).map((l) => l.cellW))].sort((a, b) => a - b),
        demandedUnbuiltLoops: loops.filter((l) => l.demanded && !l.img).length,
        shotWidths: shots.reduce((m, s) => { m[s.cellW] = (m[s.cellW] || 0) + 1; return m; }, {}),
        evictedRecords: c.evictedRecords, builtEver: c.builtEver, built: c.built }; };
    paintAt(W0, H0); await new Promise((r) => setTimeout(r, 60)); paintAt(W0, H0);
    const painted = []; for (const e of recs) if (e.rec.loop) for (const d of (e.rec.disp || [])) if (d.img) painted.push(d);
    painted.sort((a, b) => b.used - a.used);
    const W1 = painted.length ? painted[0].cellW : null;
    const now = performance.now(); let aged = 0;
    for (const e of recs) if (!e.rec.loop) for (const d of (e.rec.disp || [])) if (d.cellW === W1) { d.used = now - 5000; aged += 1; }
    const before = snap();
    paintAt(Math.round(W0 * 0.82), Math.round(H0 * 0.82));
    const afterMiss = snap();
    const t0 = performance.now(); while (performance.now() - t0 < 270) { }
    paintAt(Math.round(W0 * 0.82), Math.round(H0 * 0.82));
    const afterSecond = snap();
    paintAt(W0, H0);
    const after = snap();
    cv.width = W0; cv.height = H0;
    return { fig, W1, aged, before, afterMiss, afterSecond, after };
  });
  r.pageerrors = errs;
  console.log(TAG + ' W1 ' + r.W1 + ' aged ' + r.aged);
  console.log('  before      loops ' + JSON.stringify(r.before.loopWidths) + ' demanded ' + JSON.stringify(r.before.demandedLoopWidths) + ' shotsAtW1 ' + r.before.shotWidths[r.W1] + ' builtEver ' + r.before.builtEver);
  console.log('  afterMiss   loops ' + JSON.stringify(r.afterMiss.loopWidths) + ' demanded ' + JSON.stringify(r.afterMiss.demandedLoopWidths) + ' demandedUnbuilt ' + r.afterMiss.demandedUnbuiltLoops);
  console.log('  afterSecond loops ' + JSON.stringify(r.afterSecond.loopWidths) + ' demanded ' + JSON.stringify(r.afterSecond.demandedLoopWidths) + ' demandedUnbuilt ' + r.afterSecond.demandedUnbuiltLoops);
  console.log('  after sweep demanded ' + JSON.stringify(r.after.demandedLoopWidths) + ' evicted ' + r.after.evictedRecords + ' builtEver ' + r.after.builtEver + ' pageerrors ' + errs.length);
  console.log('  SURVIVOR one-shots at W1: ' + (r.before.shotWidths[r.W1] || 0) + ' -> ' + (r.after.shotWidths[r.W1] || 0));
  writeFileSync(O + '/demandreal-' + TAG + '.json', JSON.stringify(r, null, 1));
} finally { if (browser) await browser.close(); srv.kill(); }
