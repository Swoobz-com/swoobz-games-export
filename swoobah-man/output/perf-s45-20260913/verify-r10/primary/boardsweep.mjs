/* VERIFY-R10 PRIMARY — item 1 (stronger form) + item 11 ON THE LIVE BOARD.
 * The agreement law, swept over camera distance and trace frames instead of 12 fixed keys.
 * Per key: paint CACHED, paint DIRECT (__s41DispOff(true)), diff the WHOLE canvas in the page.
 * usage: node boardsweep.mjs <port> <cast> <tag> [step] [delayMs]
 */
import { spawn, execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r10/primary';
const PORT = Number(process.argv[2] || 5253), CAST = process.argv[3] || 's41', TAG = process.argv[4] || 'sweep';
const STEP = Number(process.argv[5] || 250), DELAY = Number(process.argv[6] || 0);
if (PORT < 5200) throw new Error('port >= 5200');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const FRAMES = [0, 1, 30, 59, 88, 89], CAMS = [];
for (let c = 0; c <= 7500; c += STEP) CAMS.push(c);
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
let browser = null; const out = { cast: CAST, step: STEP, delayMs: DELAY, keys: [], worst: null, errs: [] };
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  page.on('pageerror', (e) => out.errs.push(e.message));
  if (DELAY) await page.evaluateOnNewDocument('window.__vrDelay = ' + DELAY + ';');
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=' + CAST + '&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  if (CAST === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1000);
  await page.evaluate('window.pinDrift(0)'); await sleep(300);
  if (CAST === 's41') {
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm(true)');
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()', { timeout: 180000 });
  }
  await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  await sleep(400);
  await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
  await sleep(250);
  for (const cam of CAMS) for (const f of FRAMES) {
    const r = await page.evaluate(async (st, camMs) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
      const cv = document.getElementById('screen');
      const snap = async () => {
        const p = P.__play();
        p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog;
        p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
        P.__pinClock(st.clockMs); B.camClock(camMs);
        const g = cv.getContext('2d');
        if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(g);
        const bm = await createImageBitmap(cv), sc = document.createElement('canvas');
        sc.width = cv.width; sc.height = cv.height;
        const sg = sc.getContext('2d', { willReadFrequently: true });
        sg.drawImage(bm, 0, 0); bm.close();
        const dat = sg.getImageData(0, 0, cv.width, cv.height).data;
        const drawn = [];
        for (let i = 0; i < 4; i++) { const x = P.__s41Drawn ? P.__s41Drawn(i) : null;
          drawn.push(x ? { fig: x.figure, clip: x.clip, skin: x.skin, frame: x.frame,
            disp: x.disp ? [x.disp.cellW, x.disp.cellH] : null, rect: x.rect ? x.rect.slice() : null } : null); }
        return { dat, drawn, w: cv.width, h: cv.height };
      };
      const A = await snap();
      P.__s41DispOff(true);
      const Bq = await snap();
      P.__s41DispOff(false);
      const a = A.dat, b = Bq.dat; let px = 0, mx = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let i = 0; i < a.length; i += 4) { let d = 0;
        for (let c = 0; c < 4; c++) { const v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; }
        if (d) { px += 1; if (d > mx) mx = d; const p = i / 4, x = p % A.w, y = (p - x) / A.w;
          if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; } }
      return { px, max: mx, bbox: px ? [x0, y0, x1, y1] : null, cachedDrawn: A.drawn, directDrawn: Bq.drawn,
        cachedRecords: A.drawn.filter((x) => x && x.disp).length, directRecords: Bq.drawn.filter((x) => x && x.disp).length };
    }, trace[f], cam);
    const key = 'cam' + cam + '-f' + f;
    out.keys.push({ key, ...r });
    if (!out.worst || r.max > out.worst.max) out.worst = { key, ...r };
    if (r.max >= 2) console.log('VIOLATION', key, 'px', r.px, 'max', r.max, 'bbox', JSON.stringify(r.bbox),
      'cachedRecs', r.cachedRecords, 'directRecs', r.directRecords,
      JSON.stringify(r.cachedDrawn.filter((x) => x && x.disp).map((x) => [x.fig, x.clip, x.skin, x.frame, x.disp])));
  }
  const viol = out.keys.filter((k) => k.max >= 2);
  out.summary = { keys: out.keys.length, violations: viol.length, maxOverall: Math.max(0, ...out.keys.map((k) => k.max)),
    keysWithAnyDiff: out.keys.filter((k) => k.px > 0).length, pageErrors: out.errs.length,
    keysServedFromRecord: out.keys.filter((k) => k.cachedRecords > 0).length,
    directEverUsedRecord: out.keys.filter((k) => k.directRecords > 0).length };
  console.log('SUMMARY', TAG, JSON.stringify(out.summary));
  writeFileSync(resolve(O, 'boardsweep-' + TAG + '.json'), JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
