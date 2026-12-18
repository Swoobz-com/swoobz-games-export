/* PROOF-R12 - verify-r11 finding 8: `s41DispLandRim` inside `s41DispBuildShot` had no `try`.
 *
 * Round 11's `throwrim11.mjs` armed the throw on the rim STRIP path (`s41DispStrip`), which round 12
 * retires - it fires 0 times on this tree, so it proves nothing here. This arms the same throw where
 * the rim work now happens: the ONE kernel call `s41DispLandRim` -> `s41DispCellFill` makes on the
 * sheet's rim Image. The rim Images are tagged by walking the sheet table (they are in-page data:
 * URLs, so there is no path to match on), and the patched `drawImage` throws the first time one of
 * them is drawn into an OFF-SCREEN canvas.
 *
 * PASS = the throw is caught, the paint completes (paintDepth 0 on the throwing paint and the two
 * after it), the body record that had already landed is NOT re-queued and NOT un-built, the ctx
 * state is unchanged, `building` / `oneShotQueued` are clear, and the frame's pixels are the same
 * as the reference frame (the rim is drawn through the kernel either way - the law).
 *
 *   node rimthrow12.mjs [port]
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r12';
const PORT = Number(process.argv[2] || 5249);
if (PORT < 5200) throw new Error('port >= 5200');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function listening(p) { try { return execSync('netstat -ano | findstr LISTENING | findstr :' + p, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean); } catch (e) { return []; } }
if (listening(PORT).length) throw new Error('port held ' + PORT);
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
let browser = null;
const out = { port: PORT, errs: [] };
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) { /* not yet */ } await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  page.on('pageerror', (e) => out.errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); })()');
  await sleep(1200);
  await page.evaluate('(function(){ if (window.pinDrift) window.pinDrift(0); window.requestAnimationFrame = function(){ return 0; }; })()');
  out.trial = await page.evaluate(`(async function(){
    var P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, cv = document.getElementById('screen');
    var g = cv.getContext('2d');
    var paint = function (t) { P.__pinClock(t); B.camClock(0);
      if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
      B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
      P.draw(g); };
    var shot = function () {
      var sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height;
      var sg = sc.getContext('2d', { willReadFrequently: true });
      sg.drawImage(cv, 0, 0);
      return sg.getImageData(0, 0, cv.width, cv.height).data;
    };
    var diff = function (a, b) { var px = 0, mx = 0;
      for (var i = 0; i < a.length; i += 4) { var d = 0;
        for (var c = 0; c < 4; c++) { var v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; }
        if (d) { px += 1; if (d > mx) mx = d; } }
      return { differing: px, maxDelta: mx }; };
    var cen = function () { var c = P.__castS41().dispCache;
      return { paintDepth: c.paintDepth, building: c.building, oneShotQueued: c.oneShotQueued,
        queued: c.queued, rimRecords: c.rimRecords, rimUnproved: c.rimUnproved, rimDeferred: c.rimDeferred,
        built: c.built, builtEver: c.builtEver, syncBuilds: c.syncBuilds, demandFailed: c.demandFailed,
        inBlit: c.inBlit, inDemandBuild: c.inDemandBuild }; };
    var ctxState = function () { return { alpha: g.globalAlpha, comp: g.globalCompositeOperation,
      t: (function(){ var m = g.getTransform(); return [m.a, m.b, m.c, m.d, m.e, m.f]; })() }; };

    /* tag every rim Image, then DROP every rim record so the next builds have to land one */
    var sh = window.SwoobahCastS41.__sheets(), tagged = 0, stripped = 0;
    for (var fig in sh) for (var clip in sh[fig]) for (var skin in sh[fig][clip]) {
      var rec = sh[fig][clip][skin];
      if (rec && rec.rim) { rec.rim.__rim = true; tagged += 1; }
      var list = (rec && rec.disp) || [];
      for (var q = 0; q < list.length; q++) { if (list[q].rim) { list[q].rim = null; list[q].rimCells = null; list[q].rimG = null; list[q].rimFilled = 0; stripped += 1; } }
    }
    paint(8000); paint(8000);
    var ref = shot(), before = cen(), ctxBefore = ctxState();
    /* the two reference paints re-land every rim we stripped, so strip them AGAIN immediately
     * before arming - the armed paint must be one that has to go through the rim kernel */
    var stripped2 = 0;
    for (var fig2 in sh) for (var clip2 in sh[fig2]) for (var skin2 in sh[fig2][clip2]) {
      var rec2 = sh[fig2][clip2][skin2], list2 = (rec2 && rec2.disp) || [];
      for (var q2 = 0; q2 < list2.length; q2++) { if (list2[q2].rim) { list2[q2].rim = null; list2[q2].rimCells = null; list2[q2].rimG = null; list2[q2].rimFilled = 0; stripped2 += 1; } }
    }

    var real = CanvasRenderingContext2D.prototype.drawImage, fired = 0, where = null;
    CanvasRenderingContext2D.prototype.drawImage = function (img) {
      if (!fired && img && img.__rim && this.canvas && this.canvas.id !== 'screen') {
        fired += 1; where = 'rim kernel, off-screen'; throw new Error('verifier-rim-once');
      }
      return real.apply(this, arguments);
    };
    var escaped = null;
    try { paint(8016); } catch (e) { escaped = e.message; }
    CanvasRenderingContext2D.prototype.drawImage = real;
    var at = cen(), ctxAt = ctxState();
    paint(8032); var p1 = cen();
    paint(8048); var p2 = cen();
    paint(8000); var after = shot();
    return { tagged: tagged, stripped: stripped, stripped2: stripped2, fired: fired, where: where, escaped: escaped,
      before: before, at: at, p1: p1, p2: p2, ctxBefore: ctxBefore, ctxAt: ctxAt,
      paintDepthSeries: [at.paintDepth, p1.paintDepth, p2.paintDepth],
      pixels: diff(ref, after) };
  })()`);
  const t = out.trial;
  out.verdict = { fired: t.fired, escaped: t.escaped, paintDepthSeries: t.paintDepthSeries,
    pixels: t.pixels, buildingAfter: t.p2.building, oneShotQueuedAfter: t.p2.oneShotQueued,
    builtEverKept: t.before.builtEver <= t.p2.builtEver,
    ctxUnchanged: JSON.stringify(t.ctxBefore) === JSON.stringify(t.ctxAt),
    pageErrors: out.errs.length };
  writeFileSync(resolve(O, 'rimthrow12.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out.verdict));
} finally {
  if (browser) await browser.close().catch(() => {});
  srv.kill();
}
