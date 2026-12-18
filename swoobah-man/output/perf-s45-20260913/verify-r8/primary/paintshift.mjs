/* VERIFY-R8 item 4 + addendum 11: DOES A PAINT-ORDINALITY SPREAD CHANGE THE FRAME?
 * The sweep lattice is seq + S41_DISP_EVICT_SWEEP_PAINTS (15) and the cutoffs are seq-15 / seq-60
 * (js/xlplay.js:1783, :1801). So the eviction state is periodic in the paint ordinal with period 15.
 * This walks the WHOLE period: load k does k extra top-level draw()s (k = 0..16) between the warm
 * and the capture, then replays the same 90-frame trace and records the 12 frame md5s, the retained
 * bucket map and the census. If every offset gives the same rasters and the same retained
 * population, no drift of a few paints can cross a window boundary on a captured frame - which is
 * the whole argument, over the period, not a 24-load sample. Any offset that differs is diffed.
 * usage: node paintshift.mjs <treeDir> <maxOffset> <tag> <port>
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r8/primary';
const TREE = resolve(process.argv[2]), MAXK = Number(process.argv[3] || 16), TAG = process.argv[4] || 'shift', PORT = Number(process.argv[5] || 5297);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const PICK = [0, 1, 30, 59, 88, 89];
let srv = null;
async function up() {
  let held = '';
  try { held = execSync('netstat -ano | findstr LISTENING | findstr :' + PORT, { encoding: 'utf8' }).trim(); } catch (e) { held = ''; }
  if (held) throw new Error('port ' + PORT + ' held: ' + held);
  srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) return; } catch (e) { } await sleep(100); }
  throw new Error('server did not come up');
}
const PAINT1 = `(function(){ var cv=document.getElementById('screen'), g=cv.getContext('2d'); window.SwoobahXLPlay.draw(g); return true; })()`;
const BUCKETS = `(function(){
  var P=window.SwoobahXLPlay, C=window.SwoobahCastS41, c=P.__castS41().dispCache, sh=C.__sheets(), b={}, n=0;
  for (var fig in sh) for (var clip in sh[fig]) for (var skin in sh[fig][clip]) {
    var rec=sh[fig][clip][skin], list=rec.disp||[];
    for (var q=0;q<list.length;q++){ var d=list[q]; n++; var k=fig+'/'+d.cellW+(rec.loop?'L':'S'); b[k]=(b[k]||0)+1; }
  }
  return { records:n, buckets:b, built:c.built, builtEver:c.builtEver, evicted:c.evictedRecords,
    cancelledQueued:c.cancelledQueued, cancelledShots:c.cancelledShots, paintSeq:c.paintSeq===undefined?null:c.paintSeq };
})()`;
const out = { preramp: Number(process.env.PRERAMP || 0), tree: TREE, tag: TAG, xlplay: md5(readFileSync(resolve(TREE, 'js', 'xlplay.js'))), maxK: MAXK, runs: [], diffs: [] };
const base = {}; let W = 0, H = 0;
function diffBuf(a, b) {
  let px = 0, max = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let i = 0; i < a.length; i += 4) { let d = 0;
    for (let c = 0; c < 4; c++) { const v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; }
    if (d) { px += 1; if (d > max) max = d; const p = i / 4, x = p % W, y = (p - x) / W;
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; } }
  return { px, max, bbox: px ? [x0, y0, x1, y1] : null };
}
try {
  await up();
  for (let K = 0; K <= MAXK; K++) {
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
      args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
      defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
    const page = (await browser.pages())[0];
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(1000);
    await page.evaluate('window.pinDrift(0)');
    await sleep(300);
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm()');
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 120000 });
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
    await sleep(250);
    const PRE = Number(process.env.PRERAMP || 0);
    for (let i = 0; i < PRE; i++) await page.evaluate(PAINT1);   // drive the sweep into its steady state so eviction is LIVE
    for (let i = 0; i < K; i++) await page.evaluate(PAINT1);     // THE SHIFT: K extra top-level paints
    await page.evaluate('window.SwoobahXLPlay.__s41Drawn && window.SwoobahXLPlay.__s41Drawn(0)');
    const rec = { K, frames: {}, errs: 0 };
    rec.stateBefore = await page.evaluate(BUCKETS);
    for (const cam of [0, 3750]) for (const f of PICK) {
      const r = await page.evaluate(async (st, camMs) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play();
        p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog;
        p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
        P.__pinClock(st.clockMs); B.camClock(camMs);
        const cv = document.getElementById('screen'), g = cv.getContext('2d');
        if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(g);
        const bm = await createImageBitmap(cv), sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height;
        const sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(bm, 0, 0); bm.close();
        const d = sg.getImageData(0, 0, cv.width, cv.height), a = new Uint8Array(d.data.buffer); let s = '';
        for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
        const drawn = [];
        for (let i = 0; i < 4; i++) { const x = P.__s41Drawn(i);
          drawn.push(x ? { fig: x.figure, clip: x.clip, disp: x.disp ? [x.disp.cellW, x.disp.cellH, x.disp.rim] : null } : null); }
        return { b64: btoa(s), drawn, w: cv.width, h: cv.height };
      }, trace[f], cam);
      const key = 'cam' + cam + '-f' + f, buf = Buffer.from(r.b64, 'base64');
      W = r.w; H = r.h;
      const h = md5(buf);
      rec.frames[key] = { md5: h, drawn: r.drawn };
      if (K === 0) base[key] = buf;
      else if (base[key] && h !== md5(base[key])) {
        const dd = diffBuf(base[key], buf);
        out.diffs.push({ K, key, ...dd, drawn0: out.runs[0].frames[key].drawn, drawnK: r.drawn });
        console.log('  DIFF K=' + K + ' ' + key + ': px ' + dd.px + ' max|d| ' + dd.max + ' bbox ' + JSON.stringify(dd.bbox));
      }
    }
    rec.stateAfter = await page.evaluate(BUCKETS);
    rec.errs = errs.length;
    out.runs.push(rec);
    console.log('K=' + K + ' errs ' + errs.length + ' | before: rec ' + rec.stateBefore.records + ' evicted ' + rec.stateBefore.evicted + ' paintSeq ' + rec.stateBefore.paintSeq +
      ' | after: rec ' + rec.stateAfter.records + ' evicted ' + rec.stateAfter.evicted + ' paintSeq ' + rec.stateAfter.paintSeq +
      ' | f88cam3750 ' + rec.frames['cam3750-f88'].md5);
    await browser.close();
  }
} finally { if (srv) { try { srv.kill(); } catch (e) { } } }
const keys = Object.keys(out.runs[0].frames);
let bad = 0;
console.log('');
for (const k of keys) {
  const u = [...new Set(out.runs.map((r) => r.frames[k].md5))];
  if (u.length > 1) bad += 1;
  console.log('  ' + k + ': ' + u.length + ' distinct raster(s) over K=0..' + MAXK);
}
const bmaps = [...new Set(out.runs.map((r) => JSON.stringify(r.stateAfter.buckets)))];
const evs = out.runs.map((r) => r.stateAfter.evicted), recs = out.runs.map((r) => r.stateAfter.records);
console.log('retained bucket maps distinct: ' + bmaps.length + ' | records ' + [...new Set(recs)].join(',') + ' | evictedRecords ' + [...new Set(evs)].join(','));
out.summary = { distinctRasterKeys: bad, bucketMaps: bmaps.length, records: [...new Set(recs)], evicted: [...new Set(evs)], diffs: out.diffs.length };
console.log((bad === 0 && bmaps.length === 1 ? 'PASS' : 'FAIL') + ' - one raster and one retained population across the whole 15-paint lattice period');
writeFileSync(resolve(O, 'paintshift-' + TAG + '.json'), JSON.stringify(out, null, 1));
