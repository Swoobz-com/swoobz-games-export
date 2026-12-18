/* VERIFY-R11 PRIMARY - ADDENDUM 13 + item 7 extended to the ROUND-11 SITES.
 * s41DispLandRim is called at js/xlplay.js:2356 inside s41DispBuildShot with NO try (and at :2592
 * inside s41Resample's export callback). The drain's own call (:2259) IS guarded. A rim-strip throw
 * on the :2356 path leaves d.img set (:2355) with exportSprite unreached, and escapes into either
 * the demand catch (:2230) or the drain's rethrow (:2313) - which leaves ctx.restore() (:6446)
 * unreached. Forced here, one throw, on the live board. usage: node throwrim11.mjs <port> */
import { spawn, execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r11/primary';
const PORT = Number(process.argv[2] || 5295);
if (PORT < 5200) throw new Error('port >= 5200');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function listening(p) { try { return execSync('netstat -ano | findstr LISTENING | findstr :' + p, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean); } catch (e) { return []; } }
if (listening(PORT).length) throw new Error('port held ' + PORT);
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
let browser = null; const out = { port: PORT, errs: [] };
const TRIAL = async function (st) {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, cv = document.getElementById('screen'), g = cv.getContext('2d');
  const setState = (clk) => { const p = P.__play();
    p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog;
    p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
    P.__pinClock(clk); B.camClock(0); };
  const paint = (clk) => { setState(clk === undefined ? 8000 : clk);
    if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
    B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
    P.draw(g); };
  const read = async () => { const bm = await createImageBitmap(cv), c = document.createElement('canvas');
    c.width = cv.width; c.height = cv.height;
    const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(bm, 0, 0); bm.close();
    return q.getImageData(0, 0, c.width, c.height).data; };
  const diff = (a, b) => { let n = 0, m = 0; for (let i = 0; i < a.length; i += 4) { let d = 0;
    for (let k = 0; k < 4; k++) d = Math.max(d, Math.abs(a[i + k] - b[i + k])); if (d) { n++; if (d > m) m = d; } }
    return { differing: n, maxDelta: m }; };
  const cen = () => { const c = P.__castS41().dispCache;
    return { paintDepth: c.paintDepth, building: c.building, oneShotQueued: c.oneShotQueued, queued: c.queued,
      rimRecords: c.rimRecords, rimUnproved: c.rimUnproved, rimDeferred: c.rimDeferred, rimQueued: c.rimQueued,
      evictBy: JSON.parse(JSON.stringify(c.evictBy)), builtEver: c.builtEver, built: c.built,
      demandFailed: c.demandFailed, demandSync: c.demandSync, syncBuilds: c.syncBuilds }; };
  const ctxState = () => { const m = g.getTransform();
    return { alpha: g.globalAlpha, comp: g.globalCompositeOperation, sm: g.imageSmoothingEnabled,
      q: g.imageSmoothingQuality, t: [m.a, m.b, m.c, m.d, m.e, m.f] }; };
  const stripRims = () => { const S = window.SwoobahCastS41.__sheets(); let n = 0;
    for (const f in S) for (const c in S[f]) for (const s in S[f][c]) {
      const rec = S[f][c][s], list = rec && rec.disp;
      if (!list) continue;
      for (const d of list) if (d.rim) { d.rim = null; d.rimW = 0; d.rimH = 0; d.rimWanted = false; n += 1; } }
    return n; };
  paint(8000); await new Promise((r) => setTimeout(r, 120)); paint(8000);
  const ref = await read(), before = cen(), ctxBefore = ctxState();
  const stripped = stripRims();
  /* ARM B: drop every ONE-SHOT record too, so the next paints must BUILD one (s41DispBuildShot),
   * which is the call site with no try (:2356) - the drain's own call (:2259) is guarded. */
  (function () { const S = window.SwoobahCastS41.__sheets();
    for (const f in S) for (const c in S[f]) for (const s2 in S[f][c]) {
      const rec = S[f][c][s2];
      if (rec && rec.disp && !rec.loop) rec.disp.length = 0; } })();
  const dr = CanvasRenderingContext2D.prototype.drawImage;
  let fired = 0, where = null;
  CanvasRenderingContext2D.prototype.drawImage = function () {
    if (!fired) { const s = new Error().stack || '';
      if (s.indexOf('s41DispLandRim') >= 0) { fired += 1; where = s.split(String.fromCharCode(10)).slice(1, 5).join(' <- '); throw new Error('verifier-rim-strip-once'); } }
    return dr.apply(this, arguments); };
  let escaped = null;
  try { for (let k = 0; k < 8 && !fired; k++) paint(8000 + 16 * k); } catch (e) { escaped = e.message; }
  CanvasRenderingContext2D.prototype.drawImage = dr;
  const at = cen(), ctxAt = ctxState();
  paint(8100); const p1 = cen();
  paint(8116); const p2 = cen();
  paint(8000); const after = await read();
  return { stripped, fired, where, escaped, before, at, p1, p2, ctxBefore, ctxAt, ctxAfter: ctxState(),
    pixels: diff(ref, after), paintDepthSeries: [at.paintDepth, p1.paintDepth, p2.paintDepth] };
};
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  page.on('pageerror', (e) => out.errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  await sleep(1500);
  await page.evaluate('(function(){ if (window.pinDrift) window.pinDrift(0); window.requestAnimationFrame = function(){ return 0; }; })()');
  await sleep(300);
  out.trial = await page.evaluate(TRIAL, trace[88]);
  out.pageerrors = out.errs;
  console.log(JSON.stringify(out.trial, null, 1));
  writeFileSync(resolve(O, 'throwrim11-armB.json'), JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
