/* VERIFY-R11 PRIMARY - item 5: WHAT THE SCREEN drawImage CALLS OF ONE PAINT ARE, BY LABEL.
 * The builder claims 15-19 -> 24-28 and that the whole +9 is the resident touch. The resident touch
 * is the only class that draws with globalCompositeOperation 'destination-over' (js/xlplay.js
 * touchResident), so it labels itself; everything else is a visible draw. Sprite-sized calls are
 * split into exact 1:1 and resampling. usage: node callcount11.mjs <tree> <tag> <port>
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r12/primary';
const ROOT = resolve(process.argv[2] || G), TAG = process.argv[3] || 'new', PORT = Number(process.argv[4] || 5262);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
let browser = null;
const COUNT = async function (frames) {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, cv = document.getElementById('screen');
  const g = cv.getContext('2d');
  const real = CanvasRenderingContext2D.prototype.drawImage;
  let log = [];
  CanvasRenderingContext2D.prototype.drawImage = function (img, a1, a2, a3, a4, a5, a6, a7, a8) {
    if (this.canvas && this.canvas.id === 'screen') {
      const nine = arguments.length === 9;
      log.push({ touch: this.globalCompositeOperation === 'destination-over',
        sprite: nine ? (a7 < 200 && a8 < 200) : false,
        exact: nine ? (a3 === a7 && a4 === a8) : null,
        intDest: nine ? (a5 === Math.round(a5) && a6 === Math.round(a6)) : null,
        dw: nine ? a7 : null, sw: nine ? a3 : null });
    }
    return real.apply(this, arguments);
  };
  const out = [];
  for (let f = 0; f < frames; f++) {
    log = [];
    P.__pinClock(8000 + f * 16); B.camClock(0);
    if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
    B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
    P.draw(g);
    const sp = log.filter((L) => L.sprite && !L.touch);
    out.push({ total: log.length, touch: log.filter((L) => L.touch).length,
      sprite: sp.length, spriteExact: sp.filter((L) => L.exact).length,
      spriteResample: sp.filter((L) => !L.exact).length,
      spriteFracDest: sp.filter((L) => !L.intDest).length });
  }
  CanvasRenderingContext2D.prototype.drawImage = real;
  return out;
};
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1200);
  await page.evaluate('window.pinDrift(0)');
  await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
  await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 180000 });
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  await sleep(500);
  await page.evaluate('(function(){ window.requestAnimationFrame = function(){ return 0; }; })()');
  await sleep(200);
  const frames = await page.evaluate(COUNT, 5);
  const sum = (k) => frames.map((f) => f[k]);
  const out = { tag: TAG, tree: ROOT, frames, totals: { total: sum('total'), touch: sum('touch'),
    sprite: sum('sprite'), spriteExact: sum('spriteExact'), spriteResample: sum('spriteResample'),
    spriteFracDest: sum('spriteFracDest') }, errs };
  console.log(TAG, JSON.stringify(out.totals));
  writeFileSync(resolve(O, 'callcount12v-' + TAG + '.json'), JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
