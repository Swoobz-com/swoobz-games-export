/* S45 round 7 — item 2 PROOF: the warm drain must cover EVERY sheet before it declares itself done.
 * Same deterministic control the verifier used (verify-r6/primary/warmpin.mjs): after load the round
 * is started with rAF stubbed and the game clock PINNED at 8000, so every paint lands in slot 500 and
 * the slot guard at js/xlplay.js:3970 is bypassed while the warm budget is open. On the r6 tree the
 * start index came from the slot alone, so the same window was redrawn and the budget (a DRAW count)
 * ran out with 3 of 12 sheets resident. On r7 the cursor advances over the label-sorted roster across
 * paints and the budget is distinct-sheet COVERAGE, so warm-up cannot finish early.
 *
 * PASS for this run = at the first paint where warmRemaining reads 0, the union of the labels drawn
 * so far is the WHOLE roster (12 of 12). Read-only: the served tree is never written.
 *   node warmpin-r7.mjs <treeDir> <tag> [port]
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r7';
const TREE = process.argv[2], TAG = process.argv[3] || 'new', PORT = Number(process.argv[4] || 5201);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const srv = spawn(process.execPath, [TREE + '/serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
let browser;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 100)); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false, defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 }, args: ['--window-size=1620,980', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'] });
  const page = (await browser.pages())[0]; const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s38', { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all', { timeout: 180000 });
  await new Promise(r => setTimeout(r, 1500));
  const out = await page.evaluate(async () => {
    const P = SwoobahXLPlay, B = SwoobahBoardXL, cv = document.getElementById('screen'), g = cv.getContext('2d');
    window.requestAnimationFrame = () => 0;
    await new Promise(r => setTimeout(r, 120));
    const paint = () => { P.__pinClock(8000); B.camClock(0); if (window.SwoobahXLMobile) SwoobahXLMobile.beforeDraw(); B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); };
    const t = () => { const x = P.__artReady().touch; return { slot: Math.floor(x.clockMs / x.cadenceMs), clockMs: x.clockMs, batch: x.batch, windows: x.windows === undefined ? null : x.windows, draws: x.draws, labels: x.labels.slice(), warmRemaining: x.warmRemaining, warmCovered: x.warmCovered === undefined ? null : x.warmCovered, warmSweeps: x.warmSweeps === undefined ? null : x.warmSweeps }; };
    const beforeStart = t();
    await P.startRound();
    for (let w = 0; w < 200 && !P.roundRunning(); w++) await new Promise(r => setTimeout(r, 20));
    const series = [], seen = new Set(); let coveredAtZero = null, paintsToZero = null;
    for (let i = 0; i < 8; i++) {
      paint(); const s = t();
      for (const l of s.labels) seen.add(l);
      s.unionSoFar = seen.size;
      series.push(s);
      if (s.warmRemaining === 0 && coveredAtZero === null) { coveredAtZero = seen.size; paintsToZero = i + 1; }
    }
    const setSize = P.__artReady().touch.set;
    return { beforeStart, roundRunning: P.roundRunning(), series, distinctLabels: [...seen].sort(), setSize,
             coveredAtZero, paintsToZero, allSlotsSame: series.every(s => s.slot === series[0].slot),
             PASS: coveredAtZero === setSize && series.every(s => s.slot === series[0].slot) };
  });
  out.tree = TREE; out.tag = TAG; out.pageerrors = errs;
  writeFileSync(O + '/warmpin-' + TAG + '.json', JSON.stringify(out, null, 1));
  console.log(TAG, 'setSize', out.setSize, 'paints to warmRemaining 0:', out.paintsToZero, 'distinct labels covered at that point:', out.coveredAtZero, 'all paints in one slot:', out.allSlotsSame, 'PASS', out.PASS, 'pageerrors', errs.length);
  for (const s of out.series) console.log(' slot', s.slot, 'batch', s.batch, 'windows', s.windows, 'draws', s.draws, 'warmRemaining', s.warmRemaining, 'covered', s.warmCovered, 'union', s.unionSoFar, '|', s.labels.join(' / '));
} finally { if (browser) await browser.close(); srv.kill(); }
