/* VERIFY-R8 PRIMARY INSTRUMENT. Descendant of verify-r7/primary/ghostpath.mjs (the PASS instrument),
 * with FOUR additions, all mine:
 *   (1) GP_CAST: s41 | s38  (the PASS condition is "both casts"; r7 hard-coded s41)
 *   (2) the drawn record now carries `rim` (js/xlplay.js:5873) as well as cellW/cellH/key/ratio -
 *       js/xlplay.js:2236-2237 takes a DIFFERENT rim source when d.rim is missing, so a load can
 *       change draw path with an IDENTICAL {cellW,cellH} signature. r7's instrument was blind to it.
 *   (3) MAGNITUDE: any load whose frame md5 differs from load 0 is diffed pixel by pixel against
 *       load 0 - px count, max |delta|, bbox, per-channel - and both raw RGBA buffers are written.
 *   (4) paintSeq (js/xlplay.js:1553) is recorded at the FIRST capture of the load (brief item 4:
 *       paint-ordinality drift) and at every capture.
 * usage: GP_CAST=s41 node ghostpath8.mjs <treeDir> <loads> <tag> [port]
 */
import { spawn, execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r10';   /* R9: verifier harness copied verbatim, output repointed (BRIEF-R9 rules) */
const TREE = resolve(process.argv[2]), LOADS = Number(process.argv[3] || 6), TAG = process.argv[4] || 'tree';
const PORT = Number(process.argv[5] || 5290);
const CAST = process.env.GP_CAST || 's41';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const QUERY = process.env.GP_QUERY || '';
const NOWARM = process.env.GP_NOWARM === '1';
const THROTTLE = Number(process.env.GP_THROTTLE || 0);
const PLAYMS = Number(process.env.GP_PLAYMS || 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
let srv = null;
async function up() {
  let held = '';
  try { held = execSync('netstat -ano | findstr LISTENING | findstr :' + PORT, { encoding: 'utf8' }).trim(); } catch (e) { held = ''; }
  if (held) throw new Error('port ' + PORT + ' held: ' + held);
  srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) return; } catch (e) { } await sleep(100); }
  throw new Error('server did not come up');
}
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const PICK = [0, 1, 30, 59, 88, 89];
const OUTD = resolve(O, 'gp-' + TAG);
mkdirSync(OUTD, { recursive: true });
const out = { noWarm: NOWARM, throttle: THROTTLE, playMs: PLAYMS, tree: TREE, cast: CAST, xlplay: md5(readFileSync(resolve(TREE, 'js', 'xlplay.js'))), query: QUERY, loads: [], diffs: [] };
const base = {};                     // key -> Buffer of load 0's RGBA
let W = 0, H = 0;
function diffBuf(a, b) {
  let px = 0, max = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let i = 0; i < a.length; i += 4) {
    let d = 0;
    for (let c = 0; c < 4; c++) { const v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; }
    if (d) { px += 1; if (d > max) max = d; const p = i / 4, x = p % W, y = (p - x) / W;
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  }
  return { px, max, bbox: px ? [x0, y0, x1, y1] : null, box: px ? [x1 - x0 + 1, y1 - y0 + 1] : null };
}
try {
  await up();
  for (let L = 0; L < LOADS; L++) {
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
      args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
      defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
    const page = (await browser.pages())[0];
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    if (THROTTLE > 1) { const cdp = await page.createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE }); }
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=' + CAST + QUERY, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
    if (CAST === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(1000);
    await page.evaluate('window.pinDrift(0)');
    await sleep(300);
    if (CAST === 's41' && !NOWARM) {
      await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm()');
      await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 120000 });
    }
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    if (PLAYMS > 0) await sleep(PLAYMS);                      // let the budgeted slice run under real rAF
    await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
    await sleep(250);
    await page.evaluate('window.SwoobahXLPlay.__s41Drawn && window.SwoobahXLPlay.__s41Drawn(0)');
    const rec = { load: L, frames: {}, errs: 0, paintSeqFirst: null };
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
        for (let i = 0; i < 4; i++) { const x = P.__s41Drawn ? P.__s41Drawn(i) : null;
          drawn.push(x ? { fig: x.figure, clip: x.clip, frame: x.frame, sq: Math.round(x.sq * 100) / 100,
            disp: x.disp ? { cellW: x.disp.cellW, cellH: x.disp.cellH, key: x.disp.key, rim: x.disp.rim,
              rx: Math.round(x.disp.ratioX * 1e6) / 1e6, ry: Math.round(x.disp.ratioY * 1e6) / 1e6 } : null } : null); }
        let census = null;
        try { const c = P.__castS41().dispCache; if (c) census = { built: c.built, builtEver: c.builtEver, building: c.building,
          queued: c.queued, oneShotQueued: c.oneShotQueued, evictedRecords: c.evictedRecords, cancelledShots: c.cancelledShots,
          cancelledQueued: c.cancelledQueued, syncBuilds: c.syncBuilds, oneShotSync: c.oneShotSync, oneShotAsync: c.oneShotAsync,
          paintSeq: c.paintSeq, sweepPaints: c.sweepPaints, retainPaints: c.retainPaints, demandRetainPaints: c.demandRetainPaints }; } catch (e) { census = null; }
        return { b64: btoa(s), drawn, census, w: cv.width, h: cv.height };
      }, trace[f], cam);
      const key = 'cam' + cam + '-f' + f;
      const buf = Buffer.from(r.b64, 'base64');
      W = r.w; H = r.h;
      if (rec.paintSeqFirst === null) rec.paintSeqFirst = r.census ? r.census.paintSeq : null;
      const h = md5(buf);
      rec.frames[key] = { md5: h, drawn: r.drawn, census: r.census, paintSeq: r.census ? r.census.paintSeq : null };
      if (L === 0) base[key] = buf;
      else if (base[key] && h !== md5(base[key])) {
        const dd = diffBuf(base[key], buf);
        const sig0 = JSON.stringify(out.loads[0].frames[key].drawn), sigN = JSON.stringify(r.drawn);
        out.diffs.push({ load: L, key, ...dd, dispSameAsLoad0: sig0 === sigN, drawn0: out.loads[0].frames[key].drawn, drawnN: r.drawn,
          paintSeq0: out.loads[0].frames[key].paintSeq, paintSeqN: rec.frames[key].paintSeq });
        writeFileSync(resolve(OUTD, 'raw-' + key + '-load0.bin'), base[key]);
        writeFileSync(resolve(OUTD, 'raw-' + key + '-load' + L + '.bin'), buf);
        console.log('  DIFF load ' + L + ' ' + key + ': px ' + dd.px + ' max|d| ' + dd.max + ' bbox ' + JSON.stringify(dd.bbox) + ' box ' + JSON.stringify(dd.box) + ' dispIdentical ' + (sig0 === sigN));
      }
    }
    rec.errs = errs.length;
    out.loads.push(rec);
    const F = rec.frames['cam3750-f88'];
    console.log('load ' + L + ' pageerrors ' + errs.length + ' | f88cam3750 md5 ' + F.md5 + ' disp ' +
      JSON.stringify(F.drawn.map((d) => d && d.disp && (d.disp.cellW + (d.disp.rim ? 'R' : '-')))) +
      ' evicted ' + (F.census ? F.census.evictedRecords : 'n/a') + ' built ' + (F.census ? F.census.built : 'n/a') +
      ' paintSeq ' + rec.paintSeqFirst + '->' + F.paintSeq);
    await browser.close();
  }
} finally { if (srv) { try { srv.kill(); } catch (e) { } } }
const keys = Object.keys(out.loads[0].frames);
console.log('');
console.log('DISTINCT RASTERS PER FRAME over ' + out.loads.length + ' loads (' + TAG + ' cast ' + CAST + ', xlplay ' + out.xlplay + ', query ' + JSON.stringify(QUERY) + '):');
out.summary = {};
let bad = 0;
for (const k of keys) {
  const ms = out.loads.map((l) => l.frames[k].md5);
  const uniq = [...new Set(ms)];
  const disp = out.loads.map((l) => JSON.stringify(l.frames[k].drawn.map((d) => d && d.disp && [d.disp.cellW, d.disp.cellH, d.disp.key, d.disp.rim])));
  const uniqDisp = [...new Set(disp)];
  if (uniq.length > 1 || uniqDisp.length > 1) bad += 1;
  out.summary[k] = { distinctMd5: uniq.length, md5s: ms, distinctDisp: uniqDisp.length, disp: uniqDisp };
  console.log('  ' + k + ': ' + uniq.length + ' distinct raster(s), ' + uniqDisp.length + ' distinct disp signature(s) ' + JSON.stringify(uniqDisp));
}
const seqs = out.loads.map((l) => l.paintSeqFirst).filter((v) => v !== null && v !== undefined);
if (seqs.length) console.log('paintSeq at FIRST capture: min ' + Math.min(...seqs) + ' max ' + Math.max(...seqs) + ' spread ' + (Math.max(...seqs) - Math.min(...seqs)) + ' over ' + seqs.length + ' loads');
out.paintSeqFirst = { min: seqs.length ? Math.min(...seqs) : null, max: seqs.length ? Math.max(...seqs) : null, all: seqs };
out.canvas = [W, H];
out.verdict = bad === 0 ? 'PASS 1/1 on all keys' : 'FAIL ' + bad + ' key(s) vary';
console.log(out.verdict + ' | diffs recorded: ' + out.diffs.length + ' | pageerrors total ' + out.loads.reduce((a, l) => a + l.errs, 0));
writeFileSync(resolve(O, 'ghostpath-' + TAG + '.json'), JSON.stringify(out, null, 1));
