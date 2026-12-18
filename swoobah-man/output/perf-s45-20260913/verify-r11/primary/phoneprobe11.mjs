/* VERIFY-R11 PRIMARY - ADDENDUM 10: WHAT THE PHONE BODY BLIT ACTUALLY IS.
 * Docblocks :1550-1552 / :1560-1561 / :1449-1454 claim the kernel is the only resample and that the
 * phone draws the same raster. On an uncacheable width (:2641) the body is drawn from rec.img onto
 * the SCREEN ctx at :2686. (1) transform + smoothing at the blit; (2) is a resample INTO A
 * SCREEN-SIZED CANVAS the same raster as the kernel's into a lone (w,h) pad; (3) does disp off move
 * a pixel on the phone. usage: node phoneprobe11.mjs <port> [treeDir] [tag] */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r11/primary';
const PORT = Number(process.argv[2] || 5292), ROOT = process.argv[3] || G, TAG = process.argv[4] || 'new';
if (PORT < 5200) throw new Error('port >= 5200');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
function listening(p) { try { return execSync('netstat -ano | findstr LISTENING | findstr :' + p, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean); } catch (e) { return []; } }
if (listening(PORT).length) throw new Error('port held ' + PORT);
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
let browser = null; const out = { tag: TAG, tree: ROOT, errs: [] };
const PAINT = '(function(){ var P=window.SwoobahXLPlay,B=window.SwoobahBoardXL,cv=document.getElementById("screen"),g=cv.getContext("2d"); P.__pinClock(8000); B.camClock(0); if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw(); B.draw(g, cv.width, cv.height, {grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()}); P.draw(g); })()';
const INSTR = `(async function(paintSrc){
  const P = window.SwoobahXLPlay, cv = document.getElementById('screen');
  const log = [];
  const real = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (img, a1, a2, a3, a4, a5, a6, a7, a8) {
    if (this.canvas && this.canvas.id === 'screen' && arguments.length === 9) {
      const m = this.getTransform();
      log.push({ sx: a1, sw: a3, sh: a4, dx: a5, dy: a6, dw: a7, dh: a8, sm: this.imageSmoothingEnabled,
        q: this.imageSmoothingQuality, t: [m.a, m.b, m.c, m.d],
        src: (img && img.src) ? String(img.src).slice(-24) : ('canvas' + (img ? img.width + 'x' + img.height : '?')) });
    }
    return real.apply(this, arguments);
  };
  eval(paintSrc);
  CanvasRenderingContext2D.prototype.drawImage = real;
  const drawn = [];
  for (let i = 0; i < 4; i++) { const x = P.__s41Drawn ? P.__s41Drawn(i) : null;
    if (x) drawn.push({ fig: x.figure, clip: x.clip, skin: x.skin, frame: x.frame, sq: x.sq,
      disp: x.disp ? [x.disp.cellW, x.disp.cellH] : null, rect: x.rect ? Array.prototype.slice.call(x.rect) : null }); }
  const surf = [], sheets = window.SwoobahCastS41.__sheets();
  for (const d of drawn) {
    const rec = sheets[d.fig] && sheets[d.fig][d.clip] && sheets[d.fig][d.clip][d.skin];
    if (!rec || !rec.img || !d.rect) continue;
    const w = Math.round(d.rect[2]), h = Math.round(d.rect[3]);
    if (!(w > 0 && h > 0)) continue;
    const big = document.createElement('canvas'); big.width = cv.width; big.height = cv.height;
    const bg = big.getContext('2d', { willReadFrequently: true });
    bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = 'high';
    bg.drawImage(rec.img, d.frame * rec.cell[0], 0, rec.cell[0], rec.cell[1], 200, 200, w, h);
    const A = bg.getImageData(200, 200, w, h).data;
    const kc = P.__s41DispScratch(rec, d.frame, w, h);
    const K = kc.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    let px = 0, mx = 0;
    for (let i = 0; i < A.length; i += 4) { let dd = 0;
      for (let c = 0; c < 4; c++) { const v = Math.abs(A[i + c] - K[i + c]); if (v > dd) dd = v; }
      if (dd) { px += 1; if (dd > mx) mx = dd; } }
    surf.push({ fig: d.fig, clip: d.clip, frame: d.frame, w, h, px, max: mx });
  }
  const c = P.__castS41().dispCache;
  const cls = { total: 0, exact: 0, resample: 0, fracDest: 0, nonIdentityTransform: 0, smoothingOff: 0, qualityNotHigh: 0 };
  for (const L of log) {
    cls.total += 1;
    if (L.sw === L.dw && L.sh === L.dh) cls.exact += 1; else cls.resample += 1;
    if (L.dx !== Math.round(L.dx) || L.dy !== Math.round(L.dy) || L.dw !== Math.round(L.dw) || L.dh !== Math.round(L.dh)) cls.fracDest += 1;
    if (!(L.t[0] === 1 && L.t[1] === 0 && L.t[2] === 0 && L.t[3] === 1)) cls.nonIdentityTransform += 1;
    if (!L.sm) cls.smoothingOff += 1;
    if (L.q !== 'high') cls.qualityNotHigh += 1;
  }
  return { dpr: window.devicePixelRatio, canvas: [cv.width, cv.height], drawn, surf, cls,
    sample: log.filter((L) => L.dw < 200).slice(0, 12),
    census: { built: c.built, builtEver: c.builtEver, totalMb: c.totalMb, scratchBlits: c.scratchBlits,
      rimScratchBlits: c.rimScratchBlits, copyCells: c.copyCells, paintSeq: c.paintSeq, keysCap: c.keysCap } };
})`;
const SHOT = `(async function(){
  const cv = document.getElementById('screen');
  const bm = await createImageBitmap(cv), sc = document.createElement('canvas');
  sc.width = cv.width; sc.height = cv.height;
  const sg = sc.getContext('2d', { willReadFrequently: true });
  sg.drawImage(bm, 0, 0); bm.close();
  const a = new Uint8Array(sg.getImageData(0, 0, cv.width, cv.height).data.buffer);
  let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  return btoa(s);
})()`;
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=520,1000', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'], defaultViewport: null });
  const page = (await browser.pages())[0];
  page.on('pageerror', (e) => out.errs.push(e.message));
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  await sleep(2500);
  await page.evaluate('(function(){ if (window.pinDrift) window.pinDrift(0); window.SwoobahXLPlay.__pinClock(8000); window.requestAnimationFrame = function(){ return 0; }; })()');
  await sleep(300);
  out.main = await page.evaluate('(' + INSTR + ')(' + JSON.stringify(PAINT) + ')');
  await page.evaluate(PAINT);
  const on = Buffer.from(await page.evaluate(SHOT), 'base64');
  await page.evaluate('window.SwoobahXLPlay.__s41DispOff(true)');
  await page.evaluate(PAINT);
  const off = Buffer.from(await page.evaluate(SHOT), 'base64');
  await page.evaluate('window.SwoobahXLPlay.__s41DispOff(false)');
  let px = 0, mx = 0;
  for (let i = 0; i < on.length; i += 4) { let d = 0;
    for (let c = 0; c < 4; c++) { const v = Math.abs(on[i + c] - off[i + c]); if (v > d) d = v; }
    if (d) { px += 1; if (d > mx) mx = d; } }
  out.dispOff = { px, max: mx, onMd5: md5(on), offMd5: md5(off) };
  console.log(JSON.stringify({ canvas: out.main.canvas, dpr: out.main.dpr, cls: out.main.cls, surf: out.main.surf,
    drawn: out.main.drawn, census: out.main.census, dispOff: out.dispOff, errs: out.errs }, null, 1));
  writeFileSync(resolve(O, 'phoneprobe-' + TAG + '.json'), JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
