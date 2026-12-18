/* R11 PROOF — verify-r10 MAJOR 4: WHAT DOES THE PHONE ACTUALLY DO? Phone viewport (412x915 @ 2.625),
 * a real round on the page's own rAF loop, then the census: how many records the cache holds, what
 * the kernel is called for per paint (body / rim), and the cache MB. Also counts the screen
 * drawImage classes of one paint, so "which path" is a number and not a claim.
 * usage: node phonecensus.mjs <tree> <tag> <port>
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r11';
const ROOT = resolve(process.argv[2] || G), TAG = process.argv[3] || 'new', PORT = Number(process.argv[4] || 5274);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
let browser = null;
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=440,960', '--force-color-profile=srgb', '--no-first-run'],
    defaultViewport: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1500);
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  const a = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  await sleep(20000);
  const b = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  const calls = await page.evaluate(() => {
    const cv = document.getElementById('screen');
    const rows = [];
    const orig = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (img) {
      if (this.canvas === cv && arguments.length === 9) { const x = arguments;
        rows.push({ sw: x[3], sh: x[4], dx: x[5], dy: x[6], dw: x[7], dh: x[8], srcW: img.width || 0 }); }
      return orig.apply(this, arguments);
    };
    return new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => {
      CanvasRenderingContext2D.prototype.drawImage = orig; res(rows);
    })));
  });
  const cls = { total: calls.length, resample: 0, oneToOne: 0, fracDest: 0, touch: 0, sprite1to1: 0, spriteResample: 0 };
  for (const c of calls) {
    const same = c.sw === c.dw && c.sh === c.dh;
    const intDest = c.dx === Math.round(c.dx) && c.dy === Math.round(c.dy) && c.dw === Math.round(c.dw) && c.dh === Math.round(c.dh);
    if (same) cls.oneToOne += 1;
    if (!intDest) cls.fracDest += 1;
    const isTouch = c.dx === 0 && c.dy === 0 && c.dw === 64 && c.dh === 64;
    if (isTouch) cls.touch += 1;
    if (!same || !intDest) cls.resample += 1;
    if (!isTouch && c.dw < 200 && c.dh < 200) { if (!same || !intDest) cls.spriteResample += 1; else cls.sprite1to1 += 1; }
  }
  const dP = b.paintSeq - a.paintSeq;
  const per = (x, y) => (dP ? +(((b[x] || 0) - (a[y === undefined ? x : y] || 0)) / dP).toFixed(4) : null);
  const out = { tag: TAG, tree: ROOT, errs, paints: dP,
    records: { start: a.built, end: b.built, builtEver: b.builtEver, totalMb: b.totalMb, rimRecords: b.rimRecords },
    perPaint: { scratchBlits: per('scratchBlits'), rimScratchBlits: per('rimScratchBlits'), copyCells: per('copyCells') },
    census: b, calls: cls, callRows: calls };
  console.log(TAG, 'paints', dP, '| records', a.built, '->', b.built, 'builtEver', b.builtEver, 'cache', b.totalMb, 'MB',
    '| per paint: body-kernel', out.perPaint.scratchBlits, 'rim-kernel', out.perPaint.rimScratchBlits,
    '| one paint screen drawImage', JSON.stringify(cls), '| errs', errs.length);
  writeFileSync(resolve(O, 'phonecensus-' + TAG + '.json'), JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
