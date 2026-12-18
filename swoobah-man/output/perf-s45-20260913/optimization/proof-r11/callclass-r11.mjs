/* VERIFY-R10 PRIMARY — items 12, 13 and the calls/scratchBlits half of item 6.
 * Wraps drawImage for ONE paint and classifies every call on the SCREEN context:
 *   1:1 integer blit | shrink (src>dst) | grow | non-integer destination.
 * Reports rim-class calls (source = the 2x sheet cell, dest = the sprite rect) and the per-paint
 * delta of the census counter scratchBlits. Run on NEW and on HEAD for the comparison.
 * usage: node callclass.mjs <treeDir> <tag> <port> [cast]
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r11';
const ROOT = resolve(process.argv[2] || G), TAG = process.argv[3] || 'new', PORT = Number(process.argv[4] || 5330);
const CAST = process.argv[5] || 's41';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
let browser = null;
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=' + CAST + '&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  if (CAST === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1200);
  await page.evaluate('window.pinDrift(0)'); await sleep(200);
  if (CAST === 's41') {
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 180000 });
  }
  await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  await sleep(400);
  await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
  await sleep(200);
  const rows = [];
  for (const f of [0, 30, 59, 88, 89]) {
    const r = await page.evaluate((st) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, cv = document.getElementById('screen');
      const g = cv.getContext('2d');
      const p = P.__play();
      p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog;
      p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
      P.__pinClock(st.clockMs); B.camClock(0);
      const before = (function () { try { return P.__castS41().dispCache.scratchBlits; } catch (e) { return null; } })();
      const calls = [];
      const orig = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (img) {
        if (this.canvas === cv && arguments.length === 9) {
          const a = arguments;
          calls.push({ sw: a[3], sh: a[4], dx: a[5], dy: a[6], dw: a[7], dh: a[8],
            srcW: img.width || 0, srcH: img.height || 0 });
        }
        return orig.apply(this, arguments);
      };
      try {
        if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(g);
      } finally { CanvasRenderingContext2D.prototype.drawImage = orig; }
      const after = (function () { try { return P.__castS41().dispCache.scratchBlits; } catch (e) { return null; } })();
      const drawn = []; for (let i = 0; i < 4; i++) { const x = P.__s41Drawn ? P.__s41Drawn(i) : null;
        drawn.push(x ? { fig: x.figure, clip: x.clip, disp: x.disp ? [x.disp.cellW, x.disp.cellH] : null, rect: x.rect ? Array.prototype.slice.call(x.rect) : null } : null); }
      return { calls, scratchBefore: before, scratchAfter: after, drawn };
    }, trace[f]);
    /* R11: classify by the RECTS, not by the source IMAGE's width. verify-r10's `rimClass`
     * heuristic (srcW >= 100 && dest < 100) counts a 1:1 blit out of a 40-cell STRIP as a rim-class
     * shrink, which is exactly what a record rim is - so it cannot see the change it is measuring.
     * `resample` is the number that matters: a call whose source rect is not the size of its
     * destination rect, or whose destination is not on whole pixels. */
    const cls = { total: r.calls.length, oneToOne: 0, shrink: 0, grow: 0, fracDest: 0, spriteSized: 0, rimClass: 0,
                  resample: 0, fracSrc: 0, touch: 0, sprite1to1: 0, spriteResample: 0 };
    const shrinks = [];
    for (const c of r.calls) {
      const same = c.sw === c.dw && c.sh === c.dh;   // R11: rect-vs-rect, the only definition that binds
      if (same) cls.oneToOne += 1; else if (c.sw > c.dw) { cls.shrink += 1; shrinks.push(+(c.sw / c.dw).toFixed(2)); }
      else cls.grow += 1;
      if (c.dx !== Math.round(c.dx) || c.dy !== Math.round(c.dy) || c.dw !== Math.round(c.dw) || c.dh !== Math.round(c.dh)) cls.fracDest += 1;
      if (c.dw < 100 && c.dh < 100) { cls.spriteSized += 1; if (c.sw >= 100) cls.rimClass += 1; }
      const isTouch = c.dx === 0 && c.dy === 0 && c.dw === 64 && c.dh === 64;
      if (isTouch) cls.touch += 1;
      const intDest = c.dx === Math.round(c.dx) && c.dy === Math.round(c.dy) && c.dw === Math.round(c.dw) && c.dh === Math.round(c.dh);
      const res = !same || !intDest;
      if (res) cls.resample += 1;
      if (c.sx !== Math.round(c.sx) || c.sy !== Math.round(c.sy) || c.sw !== Math.round(c.sw) || c.sh !== Math.round(c.sh)) cls.fracSrc += 1;
      if (!isTouch && c.dw < 100 && c.dh < 100) { if (res) cls.spriteResample += 1; else cls.sprite1to1 += 1; }
    }
    rows.push({ frame: f, ...cls, shrinkRatios: shrinks.filter((x) => x > 1.5), scratchPerPaint: r.scratchAfter === null ? null : r.scratchAfter - r.scratchBefore,
      drawn: r.drawn.filter((x) => x) });
    console.log(TAG, 'f' + f, JSON.stringify({ total: cls.total, resample: cls.resample, oneToOne: cls.oneToOne,
      sprite1to1: cls.sprite1to1, spriteResample: cls.spriteResample, touch: cls.touch, fracDest: cls.fracDest,
      fracSrc: cls.fracSrc, rimClassHeuristic: cls.rimClass, scratchPerPaint2: rows[rows.length - 1].scratchPerPaint, bigShrinks: rows[rows.length - 1].shrinkRatios }));
  }
  writeFileSync(resolve(O, 'callclass-' + TAG + '.json'), JSON.stringify({ tree: ROOT, cast: CAST, errs, rows }, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
