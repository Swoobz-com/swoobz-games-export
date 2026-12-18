/* S45 step 2 — THE CACHE BREAKDOWN (Tim: "uitsplitsing van de 71 MB cache per figuur / sheet /
 * maat; doel: cache op weergavegrootte, < 1 MB per figuur per maat").
 *
 *   node tools/s45/cache-breakdown.mjs            # desktop 1600x900 DPR 1 + phone 412x915 DPR 2.625
 *   node tools/s45/cache-breakdown.mjs desktop    # one platform
 *   PLAY_MS=10000 node tools/s45/cache-breakdown.mjs
 *   node tools/s45/cache-breakdown.mjs report     # re-render the .md from the saved .json, no browser
 *
 * Starts its own server on PORT 5189 (hygiene: only a PID whose command line is THIS folder's
 * serve.mjs on 5189 is ever killed), headed Chrome (device-truth law), loads boardxl.html?cast=s41,
 * warms the display cache the way the S44 harness does (__s41DispWarm + wait for building 0), then
 *   A · reads EVERY display record straight off SwoobahCastS41.__sheets() (fig x clip/skin x width):
 *       cellW x cellH, frames, copy bytes, rim bytes; sums per figure per size and per figure;
 *   B · plays a REAL round for PLAY_MS on the page's own rAF loop (setWant steering on an interval),
 *       then reads the records' LRU stamp (`used`, written by s41Display on every hit) to say which
 *       (fig, sheet, width) records were TOUCHED vs BUILT — cross-checked by 4 Hz sampling of
 *       __s41Drawn(i);
 *   C · costs the four levers of HANDOFF S45 §3 by arithmetic on the measured records (PROJECTED);
 *   D · compares the drawn ghost rect (__ghostRect / __s41Drawn) with the record's cellW x cellH on
 *       >= 3 distinct squares — the "cache is at display size" claim.
 * Writes output/perf-s45/CACHE-BREAKDOWN.{json,md}. Touches no game file or money. Table D exits nonzero when a cached population exists but its three-square size proof fails.
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { createHash } from 'node:crypto';

const HERE = dirname(fileURLToPath(import.meta.url));
const GAME = process.env.VGAME ? resolve(process.env.VGAME) : resolve(HERE, '..', '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 5189;
const OUT = process.env.VOUT ? resolve(process.env.VOUT) : resolve(GAME, 'output/perf-s45');
const PLAY_MS = Number(process.env.PLAY_MS || 10000);
const EXPECTED_MD5 = process.env.VMD5 || '';
if (!EXPECTED_MD5) throw new Error('VMD5 required');
const ONLY = process.argv[2] || 'both';
const SELF_TEST = process.argv.includes('--self-test');
const PLATFORMS = {
  desktop: { VW: 1600, VH: 900, DPR: 1, mobile: false },
  phone:   { VW: 412,  VH: 915, DPR: 2.625, mobile: true },
};
const ONE_SHOTS = ['blink', 'turn', 'move_in', 'move_out'];
const MB = (b) => Math.round(b / 1048576 * 1000) / 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

/* ── hygiene: one live server per game, only OUR stale server may die ─────────────────────── */
function killStaleServer() {
  let lines = '';
  try { lines = execSync('netstat -ano', { encoding: 'utf8' }); } catch { return; }
  const pids = new Set();
  for (const l of lines.split(/\r?\n/)) {
    if (/LISTENING/.test(l) && new RegExp(':' + PORT + '\\s').test(l)) {
      const m = l.trim().split(/\s+/); pids.add(m[m.length - 1]);
    }
  }
  for (const pid of pids) {
    let cmd = '';
    try {
      cmd = execSync(`powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine"`, { encoding: 'utf8' });
    } catch { continue; }
    const ours = /serve\.mjs/.test(cmd) && cmd.toLowerCase().includes('swoobah-man') && new RegExp('\\b' + PORT + '\\b').test(cmd);
    if (ours) { console.log('hygiene: killing stale serve.mjs PID', pid); try { process.kill(Number(pid)); } catch {} }
    else console.log('hygiene: PID', pid, 'on', PORT, 'is NOT ours — leaving it:', cmd.trim().slice(0, 120));
  }
}
const REPORT_MODE = process.argv[2] === 'report';
const NO_BROWSER = REPORT_MODE || SELF_TEST;
if (!NO_BROWSER) killStaleServer();
const server = NO_BROWSER ? null : spawn(process.execPath, [resolve(GAME, 'serve.mjs'), String(PORT)], { cwd: GAME, stdio: 'ignore' });
if (server) await sleep(700);
if (server) { const served=Buffer.from(await (await fetch(`http://127.0.0.1:${PORT}/js/xlplay.js`)).arrayBuffer()); const got=createHash('md5').update(served).digest('hex'); if(got!==EXPECTED_MD5) throw new Error(`served md5 ${got} != ${EXPECTED_MD5}`); }

/* ── page-side readers (serialised by puppeteer; they read exports only) ─────────────────── */
function readRecords() {
  const S = window.SwoobahCastS41.__sheets(), P = window.SwoobahXLPlay, C = window.SwoobahCastS41;
  const out = { figures: {}, clockMs: P.__play().clockMs, warmClips: C.WARM_CLIPS.slice(), census: P.__castS41().dispCache };
  for (const fig in S) {
    const F = { sheets: [] };
    for (const clip in S[fig]) for (const skin in S[fig][clip]) {
      const r = S[fig][clip][skin];
      F.sheets.push({
        clip, skin, frames: r.frames, fps: r.fps, loop: !!r.loop, scale: r.scale,
        cell: r.cell.slice(), cellBoard: r.cellBoard.slice(), srcImg: !!r.img, srcRim: !!r.rim,
        disp: (r.disp || []).map((d) => ({ key: d.key, cellW: d.cellW, cellH: d.cellH, img: !!d.img, rim: !!d.rim, rimW: d.rimW || 0, rimH: d.rimH || 0, used: d.used })),
      });
    }
    out.figures[fig] = F;
  }
  return out;
}
function readBoardKeys() {
  /* the drift-free key widths the board's walkable squares ask for, the way s41DispScan derives them */
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
  const info = { reachable: !!(B && B.MOVE && B.isWalkable && B.view && P.__cellPx), keys: {}, cellPx: [] };
  if (!info.reachable) return info;
  const tile = P.__castS41().tileBoardPx;
  const v = B.view, m = (v.w > 0 && v.baseW > 0) ? v.baseW / v.w : 1;
  info.view = { w: v.w, h: v.h, baseW: v.baseW, drift: m }; info.tileBoardPx = tile;
  const S = window.SwoobahCastS41.__sheets();
  const cbs = {}; for (const fig in S) { const any = Object.values(Object.values(S[fig])[0])[0]; cbs[fig] = any.cellBoard[0]; }
  for (let row = 0; row < B.MOVE.rows; row++) for (let col = 0; col < B.MOVE.cols; col++) {
    if (!B.isWalkable(col, row)) continue;
    const s = P.__cellPx(col, row); info.cellPx.push(s);
    const k = s * m / tile;
    for (const fig in cbs) { const cw = Math.max(1, Math.round(cbs[fig] * k)); (info.keys[fig] = info.keys[fig] || {})[cw] = (info.keys[fig][cw] || 0) + 1; }
  }
  info.cellPxMin = Math.min(...info.cellPx); info.cellPxMax = Math.max(...info.cellPx); info.walkable = info.cellPx.length;
  delete info.cellPx;
  return info;
}

/* Track the LRU stamp from the instant each record is created. Creation itself sets `used`, so
 * a post-play stamp alone cannot distinguish creation from a later request. Wrapping each record
 * list's push captures that baseline before any later paint can advance it. */
function installUseTracker() {
  const C = window.SwoobahCastS41;
  const T = window.__s45UseTracker = { baseline: Object.create(null), advanced: Object.create(null), timer: 0 };
  const nativePush = Array.prototype.push;
  const idOf = (prefix, d) => prefix + '|' + d.key;
  function watchList(list, prefix) {
    if (!list || list.__s45UseTracked) return;
    Object.defineProperty(list, '__s45UseTracked', { value: true });
    for (const d of list) T.baseline[idOf(prefix, d)] = d.used;
    list.push = function () {
      for (const d of arguments) {
        const id = idOf(prefix, d);
        T.baseline[id] = d.used;
        delete T.advanced[id];
      }
      return nativePush.apply(this, arguments);
    };
  }
  function watchRecord(rec, prefix) {
    if (rec.__s45UseTracked) return;
    Object.defineProperty(rec, '__s45UseTracked', { value: true });
    if (rec.disp) { watchList(rec.disp, prefix); return; }
    let list;
    Object.defineProperty(rec, 'disp', { configurable: true, enumerable: true,
      get: () => list, set: (v) => { list = v; watchList(list, prefix); } });
  }
  T.scan = function () {
    const S = C.__sheets();
    for (const fig in S) for (const clip in S[fig]) for (const skin in S[fig][clip]) {
      const rec = S[fig][clip][skin], prefix = fig + '|' + clip + '/' + skin;
      watchRecord(rec, prefix);
      for (const d of rec.disp || []) {
        const id = idOf(prefix, d);
        if (!(id in T.baseline)) T.baseline[id] = d.used;
        else if (d.used > T.baseline[id]) T.advanced[id] = true;
      }
    }
  };
  T.scan();
  T.timer = setInterval(T.scan, 16);
  return true;
}

/* ── one platform ────────────────────────────────────────────────────────────────────────── */
async function runPlatform(name) {
  const { VW, VH, DPR, mobile } = PLATFORMS[name];
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: false,
    args: [`--window-size=${VW + 16},${VH + 120}`, '--force-color-profile=srgb', '--disable-lcd-text'],
    defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: mobile, hasTouch: mobile },
  });
  const chromeExeBeforeLaunch = Number(execSync('powershell -NoProfile -Command "(Get-Process chrome -ErrorAction SilentlyContinue|Measure-Object).Count"',{encoding:'utf8'}).trim());
  const osDisplays = execSync('powershell -NoProfile -Command "Get-CimInstance Win32_VideoController|Select Name,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate,Status|ConvertTo-Json -Compress"',{encoding:'utf8'}).trim();
  const res = { platform: name, viewport: { VW, VH, DPR }, treeMd5: EXPECTED_MD5, chromeExeBeforeLaunch, osDisplays, errors: [] };
  try {
    const page = (await browser.pages())[0];
    page.on('pageerror', (e) => res.errors.push(e.message));
    const t0 = Date.now();
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 30000 });
    await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
    res.displayRefresh = await page.evaluate(()=>new Promise(resolve=>{const d=[];let last=0;function f(t){if(last)d.push(t-last);last=t;if(d.length<60)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];resolve({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m)});}}requestAnimationFrame(f);}));
    await sleep(800);
    /* warm exactly as the S44 harness does (the GAME's scan: under lever b that is loops only),
     * then wait for every warm-clip rim as well; the wall time of the whole build is reported */
    const tw = Date.now();
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
    await page.waitForFunction(
      '(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()',
      { polling: 50, timeout: 120000 });
    res.warmCopiesS = (Date.now() - tw) / 1000;
    /* S45 ROUND 11 (verify-r10 finding 6): the wait for "every warm-clip record also carries a rim"
     * is GONE. It was written when the rim was baked inside the record build and completed with it.
     * Since round 10 the rim is not a build product at all, and since round 11 it lands separately -
     * one deferred bake a paint, and never for a record whose sheet rim had not decoded - so the
     * condition is not reachable from a standing start and the wait can only time out. `warmS` is
     * therefore the copies' own wall time; the rim population is reported by the census
     * (`rimRecords`) instead of waited on. */
    res.warmS = (Date.now() - tw) / 1000;
    res.readyS = (Date.now() - t0) / 1000;
    res.boardxlMd5 = (() => { try { return execSync('md5sum js/boardxl.js js/xlplay.js', { cwd: GAME, encoding: 'utf8' }).trim(); } catch { return '?'; } })();
    res.built = await page.evaluate(readRecords);
    res.boardKeys = await page.evaluate(readBoardKeys);
    await page.evaluate(installUseTracker);

    /* B · a real round on the page's own rAF loop, steered from inside the page */
    const clock0 = res.built.clockMs;
    await page.evaluate('window.SwoobahXLPlay.startRound()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await page.evaluate(`(function(){
      var P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, dirs = ['right','down','left','up'], i = 0;
      P.setWant('right');
      window.__s45Steer = setInterval(function () {
        var p = P.__play(); var pl = p.player || p.thief || {};
        i += 1; P.setWant(dirs[(i + (pl.col|0)) % 4]);
      }, 650);
      window.__s45Samples = []; window.__s45Sq = [];
      window.__s45Sampler = setInterval(function () {
        for (var g = 0; g < 4; g++) {
          var d = P.__s41Drawn(g); if (!d) continue;
          var gh = P.__play().ghosts && P.__play().ghosts[g];
          window.__s45Samples.push({ g: g, figure: d.figure, clip: d.clip, skin: d.skin, key: d.disp && d.disp.key,
            rect: d.rect, sq: d.sq,
            drift: B && B.view && B.view.w > 0 && B.view.baseW > 0 ? B.view.baseW / B.view.w : 1,
            disp: d.disp, col: gh && gh.col, row: gh && gh.row, cellBoard: d.cellBoard, scale: d.scale });
        }
      }, 250);
    })()`);
    await sleep(PLAY_MS);
    const after = await page.evaluate(`(function(){
      clearInterval(window.__s45Steer); clearInterval(window.__s45Sampler);
      var P = window.SwoobahXLPlay, p = P.__play(), T = window.__s45UseTracker;
      if (T) { T.scan(); clearInterval(T.timer); }
      return { samples: window.__s45Samples, usedAdvanced: T ? Object.keys(T.advanced) : [], clockMs: p.clockMs, running: P.roundRunning(),
               ghostRects: [0,1,2,3].map(function(i){ return P.__ghostRect(i); }),
               drawn: [0,1,2,3].map(function(i){ var d = P.__s41Drawn(i); return d && { figure: d.figure, clip: d.clip, rect: d.rect, sq: d.sq, disp: d.disp, cellBoard: d.cellBoard }; }) };
    })()`);
    res.play = { ms: PLAY_MS, clock0, clock1: after.clockMs, running: after.running, ghostRects: after.ghostRects, drawnAtEnd: after.drawn };
    res.samples = after.samples;
    res.usedAdvanced = after.usedAdvanced;
    res.afterPlay = await page.evaluate(readRecords);
    res.afterCensus = res.afterPlay.census;
    /* the paint's own cost, synchronously: N repaints of the current state through the page's two
     * draw calls, timed in-page. A REPAINT COST, not a frame-time histogram (that is histogram.mjs). */
    res.repaint = await page.evaluate(`(function(){
      var B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, cv = document.getElementById('screen'), g = cv.getContext('2d');
      var ts = [];
      for (var i = 0; i < 60; i++) { var t0 = performance.now();
        if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g);
        ts.push(performance.now() - t0); }
      ts.sort(function (a, b) { return a - b; });
      return { n: ts.length, mean: +(ts.reduce(function (a, b) { return a + b; }, 0) / ts.length).toFixed(3), p50: +ts[30].toFixed(3), p95: +ts[57].toFixed(3), max: +ts[59].toFixed(3) };
    })()`);
  } finally {
    await browser.close().catch(() => {});
  }
  return res;
}

/* ── the arithmetic ──────────────────────────────────────────────────────────────────────── */
function recBytes(sh, d, rimHalf) {
  const copy = d.cellW * d.cellH * sh.frames * 4;
  let rim = 0;
  /* S45: the record carries the rim's OWN size (half the copy's under lever a); `rimHalf` is the
   * projection for a record that still holds a full-size rim (levers off) */
  if (d.rim) rim = (d.rimW && d.rimH) ? d.rimW * d.rimH * sh.frames * 4
    : rimHalf ? Math.ceil(d.cellW / 2) * Math.ceil(d.cellH / 2) * sh.frames * 4 : copy;
  return { copy, rim, total: copy + rim };
}
const leversOn = (census) => !!(census && census.levers && (census.levers.rimHalf || census.levers.lazyOneShots || census.levers.bucketRatio > 1));
const BUDGET_MB = 60, BUDGET_FIGURES = 6, MIN_DISPLAY_SIZE_SQUARES = 3;
function tableA(built) {
  const figs = {};
  for (const fig in built.figures) {
    const F = built.figures[fig]; const rows = []; const perSize = {}; let total = 0, rimTotal = 0, srcBytes = 0;
    for (const sh of F.sheets) {
      srcBytes += sh.cell[0] * sh.cell[1] * sh.frames * 4 * (sh.srcRim ? 2 : 1);
      for (const d of sh.disp) {
        if (!d.img) continue;
        const b = recBytes(sh, d, false);
        rows.push({ sheet: sh.clip + '/' + sh.skin, frames: sh.frames, key: d.key, w: d.cellW, h: d.cellH, copyBytes: b.copy, rimBytes: b.rim, bytes: b.total, rim: d.rim });
        perSize[d.cellW] = perSize[d.cellW] || { w: d.cellW, h: d.cellH, sheets: 0, bytes: 0, rimBytes: 0 };
        perSize[d.cellW].sheets += 1; perSize[d.cellW].bytes += b.total; perSize[d.cellW].rimBytes += b.rim;
        total += b.total; rimTotal += b.rim;
      }
    }
    const sizes = Object.values(perSize).sort((a, b) => a.w - b.w).map((s) => ({ ...s, mb: MB(s.bytes), underTarget: s.bytes < 1048576 }));
    const mbs = sizes.map((s) => s.mb);
    figs[fig] = { records: rows.length, keys: sizes.length, rows, sizes, totalBytes: total, totalMb: MB(total), rimShare: total ? Math.round(rimTotal / total * 1000) / 10 : 0,
                  srcMb: MB(srcBytes), perSizeMb: mbs.length ? { min: Math.min(...mbs), median: mbs.slice().sort((a, b) => a - b)[Math.floor(mbs.length / 2)], max: Math.max(...mbs) } : null };
  }
  const totalBytes = Object.values(figs).reduce((a, f) => a + f.totalBytes, 0);
  const n = Object.keys(figs).length;
  const meanMb = n ? MB(totalBytes / n) : 0;
  return { figures: figs, totalBytes, totalMb: MB(totalBytes), censusMb: built.census.totalMb, censusMatch: Math.abs(built.census.totalBytes - totalBytes) === 0,
           meanPerFigureMb: meanMb, sixFigureMb: MB(totalBytes / Math.max(1, n) * BUDGET_FIGURES), budgetMb: BUDGET_MB, perFigureBudgetMb: BUDGET_MB / BUDGET_FIGURES,
           underBudget: totalBytes / Math.max(1, n) * BUDGET_FIGURES < BUDGET_MB * 1048576 };
}
function peakPopulation(res) {
  const before = tableA(res.built), after = tableA(res.afterPlay);
  const afterIsPeak = after.totalBytes >= before.totalBytes;
  return { before, after, peak: { ...(afterIsPeak ? after : before), population: afterIsPeak ? 'afterPlay' : 'beforePlay' } };
}
function recordKey(fig, sh, d) { return fig + '|' + sh.clip + '/' + sh.skin + '|' + d.key; }
function tableB(res) {
  const out = {}, advanced = new Set(res.usedAdvanced || []);
  const sampled = new Set(res.samples.filter((s) => s.key).map((s) => s.figure + '|' + s.clip + '/' + s.skin + '|' + s.key));
  for (const fig in res.afterPlay.figures) {
    const F = res.afterPlay.figures[fig]; let built = 0, touched = 0, bBuilt = 0, bTouched = 0; const keysTouched = new Set(), keysBuilt = new Set(), sheetsTouched = new Set(); let sampledCount = 0;
    for (const sh of F.sheets) for (const d of sh.disp) {
      if (!d.img) continue;
      const id = recordKey(fig, sh, d), b = recBytes(sh, d, false).total; built += 1; bBuilt += b; keysBuilt.add(d.cellW);
      const sampledHit = sampled.has(id);
      const hit = advanced.has(id);
      if (hit) { touched += 1; bTouched += b; keysTouched.add(d.cellW); sheetsTouched.add(sh.clip + '/' + sh.skin); }
      if (sampledHit) sampledCount += 1;
    }
    out[fig] = { recordsBuilt: built, recordsTouched: touched, bytesBuilt: bBuilt, bytesTouched: bTouched, mbBuilt: MB(bBuilt), mbTouched: MB(bTouched),
                 keysBuilt: keysBuilt.size, keysTouched: keysTouched.size, keysTouchedList: [...keysTouched].sort((x, y) => x - y),
                 sheetsTouched: [...sheetsTouched].sort(), recordsSeenBySampler: sampledCount,
                 touchRule: 'record counted only when its used stamp advanced beyond the baseline captured at creation (or at play start for an existing record)' };
  }
  return out;
}
function collapseKeys(widths, tol) {
  const ws = [...new Set(widths)].sort((a, b) => b - a); const groups = [];
  for (const w of ws) { const g = groups[groups.length - 1]; if (g && g.ref / w <= 1 + tol) g.members.push(w); else groups.push({ ref: w, members: [w] }); }
  return groups;
}
function tableC(res, A) {
  /* every lever alone and cumulative a -> d, per figure per size; PROJECTED arithmetic on the measured records */
  const out = { figures: {}, note: 'projected — arithmetic on the measured records, nothing applied' };
  for (const fig in res.built.figures) {
    const F = res.built.figures[fig]; const cur = A.figures[fig];
    const calc = (opts) => {
      const perSize = {}; let total = 0;
      const widths = [...new Set(F.sheets.flatMap((sh) => sh.disp.filter((d) => d.img).map((d) => d.cellW)))];
      const groups = opts.collapse ? collapseKeys(widths, 0.07) : widths.map((w) => ({ ref: w, members: [w] }));
      const refs = new Set(groups.map((g) => g.ref));
      for (const sh of F.sheets) {
        if (opts.lazyOneShots && ONE_SHOTS.includes(sh.clip)) continue;
        for (const d of sh.disp) {
          if (!d.img || !refs.has(d.cellW)) continue;
          const b = recBytes(sh, d, !!opts.rimHalf).total;
          perSize[d.cellW] = (perSize[d.cellW] || 0) + b; total += b;
        }
      }
      const sizes = Object.entries(perSize).map(([w, b]) => ({ w: +w, mb: MB(b), under: b < 1048576 })).sort((a, b) => a.w - b.w);
      const mbs = sizes.map((s) => s.mb);
      return { keys: sizes.length, totalMb: MB(total), perSize: sizes, perSizeMb: mbs.length ? { min: Math.min(...mbs), max: Math.max(...mbs) } : null, allUnder1MB: sizes.every((s) => s.under) };
    };
    const oneShotWorstCase = (() => { /* lazy one-shots still cost one key each when first used */
      let b = 0; for (const sh of F.sheets) if (ONE_SHOTS.includes(sh.clip)) { const d = sh.disp.find((x) => x.img); if (d) b += recBytes(sh, d, false).total; } return MB(b);
    })();
    out.figures[fig] = {
      asBuilt: calc({}),
      a_rimHalf: calc({ rimHalf: true }),
      b_lazyOneShots: calc({ lazyOneShots: true }), b_oneShotsIfUsedAtOneSizeMb: oneShotWorstCase,
      c_collapse7pct: calc({ collapse: true }),
      cumulative_ab: calc({ rimHalf: true, lazyOneShots: true }),
      cumulative_abc: calc({ rimHalf: true, lazyOneShots: true, collapse: true }),
    };
    /* d · 1.5x source on phone — the phone side (cache may be empty there: see boardKeys/maxRatio) */
    const src2x = F.sheets.reduce((a, sh) => a + sh.cell[0] * sh.cell[1] * sh.frames * 4 * (sh.srcRim ? 2 : 1), 0);
    out.figures[fig].d_source = { src2xMb: MB(src2x), src15xMb: MB(src2x * 0.5625), srcNoteRim: 'source rim (idle/move) counted at source size' };
  }
  return out;
}
function displaySizeCheck(res) {
  /* D · drawn rect vs record size on >= 3 DISTINCT cached-path board squares. Multiple figures or
   * repeated 4 Hz samples on one coordinate are one square; direct-path samples do not count. */
  const seen = new Map();
  const drift = Number(res.boardKeys && res.boardKeys.view && res.boardKeys.view.drift) || 1;
  const tile = Number(res.boardKeys && res.boardKeys.tileBoardPx);
  const census = (res.afterPlay && res.afterPlay.census) || (res.built && res.built.census) || {};
  const configuredRatio = Number(census.levers && census.levers.bucketRatio);
  const bucketRatio = Number.isFinite(configuredRatio) && configuredRatio > 1 ? configuredRatio : 1;
  for (const s of res.samples || []) {
    if (!s || !s.disp || !s.rect || !Number.isInteger(s.col) || !Number.isInteger(s.row)) continue;
    const k = s.col + ',' + s.row;
    const numeric = Array.isArray(s.cellBoard) && s.cellBoard.length >= 2 && Array.isArray(s.rect) && s.rect.length >= 4 &&
      Number.isFinite(tile) && tile > 0 && Number.isFinite(s.sq) && Number.isFinite(s.cellBoard[0]) && Number.isFinite(s.cellBoard[1]) &&
      Number.isFinite(s.rect[2]) && Number.isFinite(s.rect[3]) && Number.isFinite(s.disp.cellW) && Number.isFinite(s.disp.cellH);
    const sampleDrift = Number.isFinite(s.drift) && s.drift > 0 ? s.drift : drift;
    const expectedW = numeric ? Math.max(1, Math.round(s.cellBoard[0] * (s.sq * sampleDrift / tile))) : NaN;
    const expectedH = numeric ? Math.max(1, Math.round(s.cellBoard[1] * expectedW / s.cellBoard[0])) : NaN;
    const expectedRefW = numeric ? (() => {
      if (!(bucketRatio > 1)) return expectedW;
      const bucket = Math.floor(Math.log(expectedW) / Math.log(bucketRatio));
      const ref = Math.ceil(Math.pow(bucketRatio, bucket + 1)) - 1;
      return ref < expectedW ? expectedW : ref;
    })() : NaN;
    const expectedRecH = numeric ? Math.max(1, Math.round(s.cellBoard[1] * expectedRefW / s.cellBoard[0])) : NaN;
    const expectedKey = numeric ? expectedRefW + 'x' + expectedRecH : '';
    const scaleW = numeric ? expectedW / s.disp.cellW : NaN;
    /* Exact twins of s41DispReqW, s41DispRefW, s41DispHeight, and s41DispStart's key. */
    const sizeEqual = numeric && s.rect[2] === expectedW && s.rect[3] === expectedH &&
      s.disp.cellW === expectedRefW && s.disp.cellH === expectedRecH && s.disp.key === expectedKey;
    const okScale = sizeEqual && expectedW <= expectedRefW && (bucketRatio > 1 ? expectedRefW / expectedW < bucketRatio : expectedRefW === expectedW);
    const row = { figure: s.figure, square: [s.col, s.row], sq: s.sq, rectW: s.rect[2], rectH: s.rect[3], recW: s.disp.cellW, recH: s.disp.cellH,
      scaleW: Number.isFinite(scaleW) ? Math.round(scaleW * 10000) / 10000 : null,
      errPct: Number.isFinite(scaleW) ? Math.round((1 - scaleW) * 10000) / 100 : null,
      match: sizeEqual && okScale, sizeEqual, exact: numeric && expectedW === s.disp.cellW && expectedH === s.disp.cellH,
      directW: expectedW, directH: expectedH };
    const prior = seen.get(k);
    if (!prior) seen.set(k, row);
    else {
      prior.match = prior.match && row.match; prior.sizeEqual = prior.sizeEqual && row.sizeEqual;
      prior.exact = prior.exact && row.exact;
    }
  }
  const rows = [...seen.values()];
  const cached = (res.samples || []).filter((s) => s && s.rect).length;
  const withDisp = (res.samples || []).filter((s) => s && s.rect && s.disp).length;
  const errs = rows.map((r) => r.errPct).filter(Number.isFinite);
  const coverageOk = rows.length >= MIN_DISPLAY_SIZE_SQUARES;
  return { squares: rows.slice(0, 12), distinctSquares: rows.length, requiredDistinctSquares: MIN_DISPLAY_SIZE_SQUARES, coverageOk,
           allMatch: coverageOk && rows.every((r) => r.match), exactCount: rows.filter((r) => r.exact).length,
           maxErrPct: errs.length ? Math.max(...errs) : 0, minErrPct: errs.length ? Math.min(...errs) : 0,
           samplesWithRect: cached, samplesOnCachedPath: withDisp,
           coverageNote: coverageOk ? `${rows.length} distinct cached-path squares (minimum ${MIN_DISPLAY_SIZE_SQUARES})`
             : `FAIL: ${rows.length} distinct cached-path squares; minimum ${MIN_DISPLAY_SIZE_SQUARES} required` };
}
function displaySizeVerdict(A, D) {
  if (!A || !(A.totalBytes > 0)) return 'PASS'; // no retained phone record by construction; nothing can be resampled from cache
  return D && D.distinctSquares >= MIN_DISPLAY_SIZE_SQUARES && D.allMatch ? 'PASS' : 'FAIL';
}

function selfTest() {
  const MB_BYTES = 1048576;
  const snapshot = (rows) => {
    const disp = rows.map((r) => ({ key: r.key, cellW: r.bytes / 4, cellH: 1, img: true, rim: false, rimW: 0, rimH: 0, used: r.used }));
    const totalBytes = rows.reduce((n, r) => n + r.bytes, 0);
    return { clockMs: 0, census: { totalBytes, totalMb: MB(totalBytes) }, figures: { cyan: { sheets: [
      { clip: 'idle', skin: 'U', frames: 1, cell: [2, 1], cellBoard: [1, 1], srcRim: false, disp }
    ] } } };
  };
  const built = snapshot([{ key: 'pre', bytes: 9 * MB_BYTES, used: 10 }]);
  const afterPlay = snapshot([
    { key: 'pre', bytes: 9 * MB_BYTES, used: 20 },
    { key: 'lazy', bytes: 2 * MB_BYTES, used: 30 },
  ]);
  const base = { built, afterPlay, usedAdvanced: ['cyan|idle/U|pre'], samples: [], boardKeys: { tileBoardPx: 1 } };
  const populations = peakPopulation(base);
  if (populations.before.sixFigureMb !== 54 || populations.after.sixFigureMb !== 66 ||
      populations.peak.population !== 'afterPlay' || populations.peak.underBudget) {
    throw new Error('60 MB verdict did not use the 66 MB post-play peak');
  }
  console.log('cache 54 MB pre / 66 MB post → over budget');
  if (tableB(base).cyan.recordsTouched !== 1) throw new Error('creation-only lazy record counted as touched');
  const advanced = { ...base, usedAdvanced: [...base.usedAdvanced, 'cyan|idle/U|lazy'] };
  if (tableB(advanced).cyan.recordsTouched !== 2) throw new Error('used advancement after lazy creation was not counted');
  console.log('cache touched → used advanced after creation; creation alone not counted');
  const D = displaySizeCheck({ samples: [], boardKeys: { tileBoardPx: 1 } });
  if (D.allMatch || D.coverageOk) throw new Error('zero cached-path samples passed the size check');
  console.log('0 samples → FAIL');
}
if (SELF_TEST) { selfTest(); process.exit(0); }

/* ── run ─────────────────────────────────────────────────────────────────────────────────── */
const REPORT_ONLY = ONLY === 'report';
const report = REPORT_ONLY ? JSON.parse(readFileSync(resolve(OUT, 'CACHE-BREAKDOWN.json'), 'utf8'))
  : { when: new Date().toISOString(), head: (() => { try { return execSync('git log --oneline -1', { cwd: GAME, encoding: 'utf8' }).trim(); } catch { return '?'; } })(), playMs: PLAY_MS, platforms: {} };
try {
  for (const name of Object.keys(PLATFORMS)) {
    if (REPORT_ONLY) break;
    if (ONLY !== 'both' && ONLY !== name) continue;
    console.log('==', name);
    const res = await runPlatform(name);
    const populations = peakPopulation(res), A = populations.peak, D = displaySizeCheck(res);
    D.verdict = displaySizeVerdict(A, D);
    const r = { viewport: res.viewport, treeMd5: res.treeMd5, chromeExeBeforeLaunch: res.chromeExeBeforeLaunch,
                displayRefresh: res.displayRefresh, osDisplays: res.osDisplays,
                readyS: res.readyS, errors: res.errors, census: res.built.census, boardKeys: res.boardKeys,
                A, ABefore: populations.before, AAfter: populations.after,
                B: tableB(res), C: tableC(res, A), D, play: res.play,
                afterPlayCensusMb: res.afterCensus.totalMb, afterCensus: res.afterCensus, samplesN: res.samples.length,
                warmS: res.warmS, warmCopiesS: res.warmCopiesS, repaint: res.repaint, boardxlMd5: res.boardxlMd5 };
    report.platforms[name] = r;
    console.log(name, 'census before/after', res.built.census.totalMb, '/', res.afterCensus.totalMb, 'MB · budgeted peak', A.population, A.totalMb, 'MB · match', A.censusMatch, '· samples', res.samples.length, '· ready', res.readyS.toFixed(1), 's');
    console.log('   lever b: syncBuilds', res.afterCensus.syncBuilds, 'oneShotSync', res.afterCensus.oneShotSync, 'async', res.afterCensus.oneShotAsync, 'queued', res.afterCensus.oneShotQueued, 'buildMax', res.afterCensus.shotBuildMsMax, 'sliceMax', res.afterCensus.shotSliceMsMax);
    for (const fig in A.figures) console.log('  ', fig, 'records', A.figures[fig].records, 'keys', A.figures[fig].keys, 'MB', A.figures[fig].totalMb, 'per-size', JSON.stringify(A.figures[fig].perSizeMb), '· touched', r.B[fig].recordsTouched + '/' + r.B[fig].recordsBuilt);
  }
} finally {
  try { if (server) server.kill(); } catch {}
}
const displaySizeFailures = Object.entries(report.platforms).filter(([, r]) => displaySizeVerdict(r.A, r.D) === 'FAIL').map(([name]) => name);
report.tableDVerdict = displaySizeFailures.length ? 'FAIL' : 'PASS';
report.tableDFailures = displaySizeFailures;
if (!REPORT_ONLY) writeFileSync(resolve(OUT, 'CACHE-BREAKDOWN.json'), JSON.stringify(report, null, 1));

/* ── the markdown ────────────────────────────────────────────────────────────────────────── */
const L = [];
const anyLevers = Object.values(report.platforms).some((r) => leversOn(r.census));
L.push('# S45 step 2 — CACHE BREAKDOWN' + (anyLevers ? ' AFTER THE THREE LEVERS (a) rim half-res (b) one-shots lazy (c) widths collapsed <= 7 %' : '') + ' (measured ' + report.when + ', ' + report.head.slice(0, 8) + ')');
L.push('');
L.push('Tim: "Uitsplitsing van de 71 MB cache per figuur / sheet / maat. Doel: cache op weergavegrootte, < 1 MB per figuur per maat." Re-run: `node tools/s45/cache-breakdown.mjs` (own server on 5189, headed Chrome, ' + (PLAY_MS / 1000) + ' s of live play per platform). Bytes = decoded RGBA, w x h x frames x 4; a rim copy (idle/move only) is counted at ITS OWN size (half the copy\'s under lever a).' +
  (anyLevers ? ' The BEFORE numbers are `CACHE-BREAKDOWN-before-levers.md` (same tool, same method, 2026-09-10T10:09Z). Budget (Tim): ' + BUDGET_MB + ' MB desktop for ' + BUDGET_FIGURES + ' figures = ' + (BUDGET_MB / BUDGET_FIGURES) + ' MB a figure; the six-figure number is PROJECTED (mean of the measured figures x 6).' : ' Everything in Table C is PROJECTED arithmetic on the measured records; nothing was applied.'));
for (const name in report.platforms) {
  const r = report.platforms[name];
  L.push(''); L.push('## ' + name.toUpperCase() + ' — ' + r.viewport.VW + 'x' + r.viewport.VH + ' DPR ' + r.viewport.DPR + (r.errors.length ? ' · PAGE ERRORS: ' + r.errors.join(' | ') : ''));
  const bk = r.boardKeys;
  if (bk.reachable) L.push(`Board: ${bk.walkable} walkable squares, cellPx ${bk.cellPxMin.toFixed(2)}–${bk.cellPxMax.toFixed(2)}, tileBoardPx ${bk.tileBoardPx}, drift factor ${bk.view.drift.toFixed(4)}; key widths the board asks for: ` + Object.entries(bk.keys).map(([f, k]) => f + ' ' + Object.keys(k).join('/')).join(' · ') + `. Cache rule: a width caches only if <= cell/2 (maxRatio ${r.census.maxRatio}).`);
  else L.push('Board key derivation NOT reachable from the page (B.MOVE / B.view / __cellPx missing).');
  if (r.census.levers) L.push(`Levers on this page: arg ${JSON.stringify(r.census.levers.arg)} → rim half-res ${r.census.levers.rimHalf}, one-shots lazy ${r.census.levers.lazyOneShots}, bucket ratio ${r.census.levers.bucketRatio}` + (r.census.levers.bucketRatio > 1 ? ' (record widths = the buckets\' reference widths; a blit shrinks by < 6.54 %, see D)' : '') + '.');
  L.push(`Census before play (engine): ${r.census.totalMb} MB, built ${r.census.built}; after ${PLAY_MS / 1000} s play: ${r.afterPlayCensusMb} MB. Budgeted peak population: ${r.A.population || 'legacy pre-play'} at ${r.A.totalMb} MB (record sum matches that census: ${r.A.censusMatch})` +
    (r.afterCensus && r.afterCensus.oneShotSync !== undefined ? ` (one-shot first uses during play: ${r.afterCensus.oneShotSync} built synchronously, ${r.afterCensus.oneShotAsync} fell to the async build)` : '') + '.');
  if (r.warmS !== undefined) L.push(`Cache build (wall, the harness warm = the game's board scan started all at once): copies ${r.warmCopiesS.toFixed(2)} s, copies + rims ${r.warmS.toFixed(2)} s; page ready ${r.readyS.toFixed(1)} s. Synchronous repaint cost after play (60 repaints in-page, board + cast; NOT a frame-time histogram): mean ${r.repaint.mean} / p50 ${r.repaint.p50} / p95 ${r.repaint.p95} / max ${r.repaint.max} ms.` + (r.boardxlMd5 ? ` Tree at measurement: ${r.boardxlMd5.replace(/\s+/g, ' ')}.` : ''));
  if (r.A.sixFigureMb !== undefined) L.push(`Peak-population per figure mean ${r.A.meanPerFigureMb} MB → six figures PROJECTED ${r.A.sixFigureMb} MB vs the ${r.A.budgetMb} MB budget: ${r.A.underBudget ? 'UNDER' : 'OVER'} (per-figure budget ${r.A.perFigureBudgetMb} MB).`);
  L.push(''); L.push(`### Table A — per figure per size and per figure at the budgeted peak population (${r.A.population || 'legacy pre-play'})`);
  for (const fig in r.A.figures) {
    const F = r.A.figures[fig];
    const cf = r.census.figures && r.census.figures[fig];
    L.push(''); L.push(`**${fig}** — ${F.records} records over ${F.keys} sizes${cf && cf.oneShotRecords !== undefined ? ` (${cf.oneShotRecords} of them one-shots${leversOn(r.census) && r.census.levers.lazyOneShots ? ', built lazily' : ''})` : ''}, ${F.totalMb} MB (rim share ${F.rimShare} %; 2x source decodes to ${F.srcMb} MB). Per size min/median/max ${F.perSizeMb ? F.perSizeMb.min + ' / ' + F.perSizeMb.median + ' / ' + F.perSizeMb.max : '—'} MB vs target 1 MB.`);
    if (F.sizes.length) {
      L.push(''); L.push('| width x height | sheets | rim bytes | MB per figure per size | < 1 MB |'); L.push('|---|---|---|---|---|');
      for (const s of F.sizes) L.push(`| ${s.w}x${s.h} | ${s.sheets} | ${MB(s.rimBytes)} MB | **${s.mb}** | ${s.underTarget ? 'yes' : 'NO'} |`);
      /* per sheet at the median size */
      const mid = F.sizes[Math.floor(F.sizes.length / 2)].w;
      L.push(''); L.push(`Per sheet at width ${mid} (one size; the other sizes scale with w x h):`);
      L.push(''); L.push('| sheet | frames | copy | rim | total |'); L.push('|---|---|---|---|---|');
      for (const row of F.rows.filter((x) => x.w === mid)) L.push(`| ${row.sheet} | ${row.frames} | ${MB(row.copyBytes)} MB | ${row.rimBytes ? MB(row.rimBytes) + ' MB' : '—'} | ${MB(row.bytes)} MB |`);
    } else L.push('No display records: every board width is above cell/2, the paint takes the direct 2x blit (cache 0 MB; the shrink is done per frame by the compositor).');
  }
  L.push(''); L.push('### Table B — touched in ' + (PLAY_MS / 1000) + ' s of live play vs built (counted only when the record’s used stamp advanced beyond its creation/play-start baseline; the 4 Hz sampler is a cross-check only)');
  L.push(''); L.push('| figure | records built | records touched | keys built | keys touched (widths) | MB built | MB touched | sheets touched | records seen by sampler |'); L.push('|---|---|---|---|---|---|---|---|---|');
  for (const fig in r.B) { const b = r.B[fig]; L.push(`| ${fig} | ${b.recordsBuilt} | ${b.recordsTouched} | ${b.keysBuilt} | ${b.keysTouched} (${b.keysTouchedList.join('/')}) | ${b.mbBuilt} | ${b.mbTouched} | ${b.sheetsTouched.join(', ') || '—'} | ${b.recordsSeenBySampler} |`); }
  L.push(`Round still running at the end: ${r.play.running}; play clock ${r.play.clock0} -> ${r.play.clock1} ms; ${r.samplesN} sampler rows.`);
  if (r.afterCensus && r.afterCensus.syncBuilds !== undefined) L.push(`Lever (b) after play: **syncBuilds ${r.afterCensus.syncBuilds}** (record builds under a blit — must be 0) · one-shots built in the budgeted slice ${r.afterCensus.oneShotSync} · fell to the async build ${r.afterCensus.oneShotAsync} · still queued ${r.afterCensus.oneShotQueued} · budget ${r.afterCensus.shotBudgetMs} ms/paint, longest single build ${r.afterCensus.shotBuildMsMax} ms, longest slice ${r.afterCensus.shotSliceMsMax} ms.`);
  if (!leversOn(r.census)) {
    L.push(''); L.push('### Table C — the levers, PROJECTED (nothing applied); MB per figure per size = min–max over sizes, then total');
    L.push(''); L.push('| figure | as built | (a) rim half-res | (b) one-shots lazy | (c) collapse keys <= 7 % | (a)+(b) | (a)+(b)+(c) |'); L.push('|---|---|---|---|---|---|---|');
    const cell = (c) => c.perSizeMb ? `${c.perSizeMb.min}–${c.perSizeMb.max} / ${c.keys} keys / ${c.totalMb} MB${c.allUnder1MB ? ' ok' : ''}` : '0 MB (no records)';
    for (const fig in r.C.figures) { const c = r.C.figures[fig]; L.push(`| ${fig} | ${cell(c.asBuilt)} | ${cell(c.a_rimHalf)} | ${cell(c.b_lazyOneShots)} (+${c.b_oneShotsIfUsedAtOneSizeMb} MB if all 4 one-shots hit at one size) | ${cell(c.c_collapse7pct)} | ${cell(c.cumulative_ab)} | ${cell(c.cumulative_abc)} |`); }
    const figs = Object.values(r.C.figures);
    if (figs.length) {
      const avg = (pick) => Math.round(figs.reduce((a, c) => a + pick(c), 0) / figs.length * 6 * 100) / 100;
      L.push(`Six-figure extrapolation (mean of the measured figures x 6, projected): as built ${avg((c) => c.asBuilt.totalMb)} MB · (a) ${avg((c) => c.a_rimHalf.totalMb)} · (b) ${avg((c) => c.b_lazyOneShots.totalMb)} · (c) ${avg((c) => c.c_collapse7pct.totalMb)} · (a)+(b) ${avg((c) => c.cumulative_ab.totalMb)} · (a)+(b)+(c) ${avg((c) => c.cumulative_abc.totalMb)} MB.`);
    }
  } else {
    L.push(''); L.push('### Table C — not projected: the levers are APPLIED on this page; Table A is the measurement. The pre-lever projection for the same board is in `CACHE-BREAKDOWN-before-levers.md` Table C.');
  }
  L.push('(d) 1.5x source on the phone, per figure: ' + Object.entries(r.C.figures).map(([f, c]) => `${f} 2x source ${c.d_source.src2xMb} MB -> 1.5x ${c.d_source.src15xMb} MB`).join('; ') + '. On this platform the display cache holds ' + r.A.totalMb + ' MB, so (d) moves the SOURCE footprint, not the cache — see the cache rule above.');
  L.push(''); L.push('### D — is the cache at display size? At least ' + MIN_DISPLAY_SIZE_SQUARES + ' distinct cached-path board squares; repeated figures/samples on one coordinate count once. The drawn rect must equal the numerically expected requested size, and the record height/key must equal its expected size' + (leversOn(r.census) && r.census.levers.bucketRatio > 1 ? '; under lever (c) the record is the bucket\'s reference width and the blit SHRINKS it by < 6.54 %' : '') + '.');
  L.push(''); L.push('| figure | square | sq px | drawn rect w x h | record w x h | scale w | error % | ok | expected requested w x h |'); L.push('|---|---|---|---|---|---|---|---|---|');
  for (const s of r.D.squares) L.push(`| ${s.figure} | ${s.square.join(',')} | ${s.sq.toFixed(2)} | ${s.rectW}x${s.rectH} | ${s.recW}x${s.recH} | ${s.scaleW} | ${s.errPct} | ${s.match ? 'yes' : 'NO'} | ${s.directW}x${s.directH} |`);
  const dVerdict = r.D.verdict || displaySizeVerdict(r.A, r.D);
  L.push(`Table D verdict: **${dVerdict}**. ${r.D.distinctSquares} distinct integer board squares sampled, all within the rule: ${r.D.allMatch}; coverage: ${r.D.coverageNote || (r.D.samplesOnCachedPath ? 'cached-path samples present' : 'FAIL: zero samples on the cached path')}; ${r.D.exactCount} drawn 1:1; scale error ${r.D.minErrPct}–${r.D.maxErrPct} %; ${r.D.samplesOnCachedPath} of ${r.D.samplesWithRect} sampled blits used a cached record.`);
}
/* findings that follow from the numbers alone */
L.push(''); L.push('## Findings (from the measured numbers)');
for (const name in report.platforms) {
  const r = report.platforms[name], bk = r.boardKeys;
  if (!bk.reachable) continue;
  for (const fig in bk.keys) {
    const cellW = 120; /* every s41 sheet is a 120-px-wide 2x cell (manifest) */
    const ws = Object.entries(bk.keys[fig]).map(([w, n]) => [+w, n]).sort((a, b) => a[0] - b[0]);
    const cached = ws.filter(([w]) => w <= cellW * r.census.maxRatio).reduce((a, [, n]) => a + n, 0);
    const up = ws.filter(([w]) => w > cellW).reduce((a, [, n]) => a + n, 0);
    const total = ws.reduce((a, [, n]) => a + n, 0);
    L.push(`- ${name} ${fig}: sprite widths ${ws[0][0]}–${ws[ws.length - 1][0]} px against a ${cellW}-px 2x source cell; ${cached}/${total} squares fall under the cache rule (<= ${cellW * r.census.maxRatio} px), ${up}/${total} squares are drawn LARGER than the 2x source (an upscale on the direct path).`);
  }
  for (const fig in r.A.figures) {
    const F = r.A.figures[fig];
    if (!F.sizes.length) { L.push(`- ${name} ${fig}: no display records (every board width is above cell/2; the cache question does not arise on this platform).`); continue; }
    const under = F.sizes.filter((s) => s.underTarget).length;
    L.push(`- ${name} ${fig}: ${F.records} records over ${F.keys} sizes = ${F.totalMb} MB; ${under}/${F.sizes.length} sizes under Tim's 1 MB per-figure-per-size target (largest size ${F.sizes[F.sizes.length - 1].w} px: ${F.sizes[F.sizes.length - 1].mb} MB); rim share ${F.rimShare} %.`);
  }
  if (r.A.sixFigureMb !== undefined && r.A.totalBytes) L.push(`- ${name}: peak-population six figures PROJECTED ${r.A.sixFigureMb} MB vs the ${r.A.budgetMb} MB budget → ${r.A.underBudget ? 'UNDER' : 'OVER'}.`);
}
L.push(''); L.push(`Overall Table D verdict: **${report.tableDVerdict}**${displaySizeFailures.length ? ' — failed platforms: ' + displaySizeFailures.join(', ') : ''}.`);
writeFileSync(resolve(OUT, 'CACHE-BREAKDOWN.md'), L.join('\n') + '\n');
console.log('wrote', resolve(OUT, 'CACHE-BREAKDOWN.md'), '· Table D', report.tableDVerdict);
if (report.tableDVerdict === 'FAIL') process.exitCode = 1;
