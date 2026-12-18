/* S45 round 6 - item 12 control: N paints inside ONE 16 ms game-clock slot during the warm drain.
 * After load the round is started with rAF stubbed and the clock pinned, so every paint lands in the
 * same slot. touchResident resets the warm budget on the not-active -> active edge (js/xlplay.js:3951)
 * and then, while touchWarmRemaining > 0, fires on EVERY paint (the slot guard at :3956 is bypassed)
 * with a start index that depends on the slot ALONE (:3968) - so the same quarter is redrawn while
 * the budget, which counts DRAWS and not distinct sheets, runs out. Read-only. */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r8';
const TREE = process.argv[2], PORT = Number(process.argv[3] || 5288), CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const srv = spawn(process.execPath, [TREE + '/serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
let browser;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 100)); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false, defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 }, args: ['--window-size=1620,980'] });
  const page = (await browser.pages())[0]; const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s38', { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all', { timeout: 180000 });
  await new Promise(r => setTimeout(r, 1500));
  const out = await page.evaluate(async () => {
    const P = SwoobahXLPlay, B = SwoobahBoardXL, cv = document.getElementById('screen'), g = cv.getContext('2d');
    window.requestAnimationFrame = () => 0;
    await new Promise(r => setTimeout(r, 120));
    const paint = () => { P.__pinClock(8000); B.camClock(0); if (window.SwoobahXLMobile) SwoobahXLMobile.beforeDraw(); B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); };
    const t = () => { const x = P.__artReady().touch; return { slot: Math.floor(x.clockMs / x.cadenceMs), clockMs: x.clockMs, batch: x.batch, draws: x.draws, labels: x.labels.slice(), warmRemaining: x.warmRemaining }; };
    const beforeStart = t();
    await P.startRound();
    for (let w = 0; w < 200 && !P.roundRunning(); w++) await new Promise(r => setTimeout(r, 20));
    /* ONE sheet is made undrawable for the whole run: its drawImage throws, which is exactly the
       catch at js/xlplay.js:4010, so the label can never enter the covered set. Warm must still
       terminate - after TOUCH_WARM_MAX_SWEEPS passes js/xlplay.js:4023 forces warmRemaining to 0. */
    const proto = CanvasRenderingContext2D.prototype, orig = proto.drawImage;
    const VICTIM = 'player hot hit U';
    let refused = 0;
    proto.drawImage = function (im) {
      if (im && im.__s45TouchLabel === VICTIM && this.globalCompositeOperation === 'destination-over') { refused += 1; throw new Error('verifier-undrawable-sheet'); }
      return orig.apply(this, arguments);
    };
    const series = [];
    for (let i = 0; i < 40; i++) { paint(); series.push(t()); if (t().warmRemaining === 0 && i > 4) break; }
    proto.drawImage = orig;
    const touchEnd = P.__artReady().touch;
    return { beforeStart, roundRunning: P.roundRunning(), series, refused, victim: VICTIM,
      warmEnd: { remaining: touchEnd.warmRemaining, covered: touchEnd.warmCovered, sweeps: touchEnd.warmSweeps, labels: touchEnd.warmLabels },
      paintsUntilWarmDone: series.findIndex((s) => s.warmRemaining === 0) + 1,
      distinctLabels: [...new Set(series.flatMap((s) => s.labels))].sort(), setSize: P.__artReady().touch.set };

  });
  out.pageerrors = errs;
  writeFileSync(O + '/warmgiveup-' + (process.argv[4] || 'tree') + '.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close(); srv.kill(); }
