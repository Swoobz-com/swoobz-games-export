/* VERIFY-R10 PRIMARY — item 11 ON THE LIVE BOARD, TARGETED.
 * kernelall proved record-cell != single-cell-scratch by up to 85 LSB for specific
 * (figure, clip, skin, cellW, frame) tuples. This drives the BOARD onto those tuples (by sweeping
 * each ghost's row and the pinned clock) and then paints CACHED vs DIRECT on the same load.
 * Phase 1 = cheap scan (no pixels) mapping each (row, clock) to what it paints.
 * Phase 2 = pixel capture only on the tuples kernelall flagged >= 2 LSB.
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r11/primary';
const KAP = G + '/output/perf-s45-20260913/verify-r10/primary/kernelall-new.json';  // r11 flags nothing; aim at the tuples the r10 TREE broke
const TAG = process.argv[3] || 'rep1';
const PORT = Number(process.argv[2] || 5254);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const KA = JSON.parse(readFileSync(KAP, 'utf8'));
const BAD = new Set(), BADW = new Set();
for (const r of KA.results) for (const x of r.recs) if (x.ge2) { BADW.add(r.fig + '|' + r.clip + '|' + x.cellW); }
console.log('bad (fig|clip|cellW) records:', BADW.size);
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
let browser = null; const out = { scan: [], hits: [], errs: [] };
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  page.on('pageerror', (e) => out.errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1000);
  await page.evaluate('window.pinDrift(0)'); await sleep(300);
  await page.evaluate('window.SwoobahXLPlay.__s41DispWarm(true)');
  await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()', { timeout: 180000 });
  await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  await sleep(400);
  await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
  await sleep(250);
  await page.evaluate((st) => { window.__base = st; }, trace[88]);
  const setup = `(function(st,row,clk){ var B=window.SwoobahBoardXL,P=window.SwoobahXLPlay,p=P.__play();
    p.ghosts=JSON.parse(JSON.stringify(st.ghosts)); p.col=st.col; p.row=st.row; p.prog=st.prog;
    p.dir=st.dir; p.want=st.want; p.facing=st.facing; p.walkCells=st.walkCells; p.tik=st.tik;
    for (var i=0;i<p.ghosts.length;i++){ p.ghosts[i].row=row; p.ghosts[i].step=(p.ghosts[i].step+row)%40; }
    P.__pinClock(clk); B.camClock(0); })`;
  const paintOnly = `(function(){ var B=window.SwoobahBoardXL,P=window.SwoobahXLPlay;
    var cv=document.getElementById('screen'), g=cv.getContext('2d');
    if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
    B.draw(g, cv.width, cv.height, {grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()});
    P.draw(g);
    var d=[]; for(var i=0;i<4;i++){ var x=P.__s41Drawn(i); d.push(x?{fig:x.figure,clip:x.clip,skin:x.skin,frame:x.frame,disp:x.disp?[x.disp.cellW,x.disp.cellH]:null}:null); }
    return d; })`;
  const ROWS = []; for (let r = 3; r <= 27; r++) ROWS.push(r);
  const CLKS = []; for (let c = 8000; c < 12000; c += 125) CLKS.push(c);
  const combos = [];
  for (const row of ROWS) for (const clk of CLKS) {
    const d = await page.evaluate(`(function(){ ${setup}(window.__base, ${row}, ${clk}); return ${paintOnly}(); })()`);
    const tuples = d.filter((x) => x && x.disp).map((x) => [x.fig, x.clip, x.skin, x.frame, x.disp[0]].join('|'));
    combos.push({ row, clk, tuples });
  }
  const allT = new Set(); combos.forEach((c) => c.tuples.forEach((t) => allT.add(t)));
  out.scanDistinct = allT.size; out.scanPoints = combos.length;
  const wanted = combos.filter((c) => c.tuples.some((t) => { const p = t.split('|'); return BADW.has(p[0] + '|' + p[1] + '|' + p[4]); }));
  console.log('scan points', combos.length, 'distinct tuples', allT.size, 'points touching a flagged record', wanted.length);
  const pick = wanted.filter((_, i) => i % Math.max(1, Math.ceil(wanted.length / 120)) === 0);
  console.log('capturing', pick.length, 'points');
  for (const c of pick) {
    const r = await page.evaluate(async (row, clk, setupSrc, paintSrc) => {
      const P = window.SwoobahXLPlay, cv = document.getElementById('screen');
      const setupF = eval(setupSrc), paintF = eval(paintSrc);
      const grab = async () => { const bm = await createImageBitmap(cv), sc = document.createElement('canvas');
        sc.width = cv.width; sc.height = cv.height; const sg = sc.getContext('2d', { willReadFrequently: true });
        sg.drawImage(bm, 0, 0); bm.close(); return sg.getImageData(0, 0, cv.width, cv.height).data; };
      setupF(window.__base, row, clk); const dA = paintF(); const A = await grab();
      P.__s41DispOff(true);
      setupF(window.__base, row, clk); const dB = paintF(); const B = await grab();
      P.__s41DispOff(false);
      let px = 0, mx = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let i = 0; i < A.length; i += 4) { let d = 0;
        for (let c2 = 0; c2 < 4; c2++) { const v = Math.abs(A[i + c2] - B[i + c2]); if (v > d) d = v; }
        if (d) { px += 1; if (d > mx) mx = d; const p = i / 4, x = p % cv.width, y = (p - x) / cv.width;
          if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; } }
      return { px, max: mx, bbox: px ? [x0, y0, x1, y1] : null, cached: dA, direct: dB };
    }, c.row, c.clk, setup, paintOnly);
    out.hits.push({ row: c.row, clk: c.clk, ...r });
    if (r.max >= 2) console.log('VIOLATION row', c.row, 'clk', c.clk, 'px', r.px, 'max', r.max, JSON.stringify(r.bbox),
      JSON.stringify(r.cached.filter((x) => x && x.disp).map((x) => [x.fig, x.clip, x.skin, x.frame, x.disp])));
  }
  out.summary = { scanPoints: out.scanPoints, scanDistinct: out.scanDistinct, captured: out.hits.length,
    violations: out.hits.filter((h) => h.max >= 2).length, maxOverall: Math.max(0, ...out.hits.map((h) => h.max)),
    anyDiff: out.hits.filter((h) => h.px > 0).length, pageErrors: out.errs.length };
  console.log('SUMMARY', JSON.stringify(out.summary));
  writeFileSync(resolve(O, 'boardtarget-' + TAG + '.json'), JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
