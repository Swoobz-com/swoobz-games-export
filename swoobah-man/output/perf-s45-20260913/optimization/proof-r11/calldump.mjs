/* R11 diagnostic: dump every screen drawImage of ONE pinned paint, with the source image's size,
 * so each call can be attributed (board / body / rim band / blink). usage: node calldump.mjs <tree> <tag> <port> */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r11';
const ROOT = resolve(process.argv[2] || G), TAG = process.argv[3] || 'new', PORT = Number(process.argv[4] || 5263);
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
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1200);
  await page.evaluate('window.pinDrift(0)'); await sleep(200);
  await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
  await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 180000 });
  await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  await sleep(400);
  await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
  await sleep(200);
  const r = await page.evaluate((st) => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, cv = document.getElementById('screen');
    const g = cv.getContext('2d');
    const p = P.__play();
    p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog;
    p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
    P.__pinClock(st.clockMs); B.camClock(0);
    const calls = [];
    const orig = CanvasRenderingContext2D.prototype.drawImage;
    let phase = 'board';
    window.__phase = (v) => { phase = v; };
    CanvasRenderingContext2D.prototype.drawImage = function (img) {
      if (this.canvas === cv && arguments.length === 9) {
        const a = arguments;
        calls.push({ phase, sx: a[1], sy: a[2], sw: a[3], sh: a[4], dx: a[5], dy: a[6], dw: a[7], dh: a[8],
          srcW: img.width || img.naturalWidth || 0, srcH: img.height || img.naturalHeight || 0,
          kind: img instanceof HTMLCanvasElement ? 'canvas' : 'image', alpha: this.globalAlpha });
      }
      return orig.apply(this, arguments);
    };
    try {
      if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
      B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
      phase = 'play';
      P.draw(g);
    } finally { CanvasRenderingContext2D.prototype.drawImage = orig; }
    return { calls };
  }, trace[0]);
  for (const c of r.calls) console.log(TAG, c.phase, 'src', c.srcW + 'x' + c.srcH, c.kind, 'rect', [c.sx, c.sy, c.sw, c.sh].map((v) => Math.round(v * 100) / 100).join(','),
    '->', [c.dx, c.dy, c.dw, c.dh].map((v) => Math.round(v * 100) / 100).join(','), 'ratio', Math.round(c.sw / c.dw * 100) / 100, 'a', Math.round(c.alpha * 100) / 100);
  writeFileSync(resolve(O, 'calldump-' + TAG + '.json'), JSON.stringify(r, null, 1));
  console.log('errs', errs.length);
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
