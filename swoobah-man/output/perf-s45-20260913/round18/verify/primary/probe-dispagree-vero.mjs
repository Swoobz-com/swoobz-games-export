/* S45 round 10 — THE DISPLAY-AGREEMENT GATE.
 *
 * THE LAW (verify-r9 blocker 1, ruling (ii)): the s41 display cache's CACHED blit and the DIRECT
 * blit of the SAME record at the SAME requested width must agree to <= 1 LSB. Round 9 measured them
 * 173/255 apart over 675 px on one frame, which is why every "flake" since round 3 was really a
 * timing question about which path won a paint.
 *
 * WHAT IT DOES. For each cast (s41, s38) it loads the board ONCE, warms the cache, pins the state,
 * the clock and the camera, kills rAF, and then for every ghostpath key (cams 0 and 3750 x trace
 * frames 0, 1, 30, 59, 88, 89) it paints the SAME frame TWICE in the SAME load:
 *     CACHED  — the shipped path, records retained and used;
 *     DIRECT  — the same paint with the display cache forced off (`__s41DispOff(true)`, the runtime
 *               twin of `?disp=off`), so every 2x blit comes off the one-resample scratch.
 * It diffs the two whole canvases pixel by pixel: px count, max |delta|, bbox, and the per-key
 * drawn signature of both arms (so a key where the CACHED arm did not actually use a record is
 * reported as NO-CACHE instead of passing vacuously). PASS = max |delta| <= 1 on every key, at
 * least one key genuinely served from a record on s41, and no page errors.
 *
 * S45 ROUND 11 - AND THEN OVER EVERY CELL OF EVERY RECORD (verify-r10 blocker 1). The 12-key form
 * above is a PAINT test: it proves the law where the board happens to paint. It was GREEN through a
 * round in which the two paths disagreed by up to 85 LSB on 281 of 1719 cells, because those 12
 * keys touch 12 of about 1700 (figure, clip, skin, frame, width) tuples. A law stated over every
 * cell has to be gated over every cell, so after the keys the gate walks the WHOLE WARM CACHE and
 * for each cell builds three rasters:
 *     REC - the record's own cell, blitted 1:1, which is what a cached paint puts on screen;
 *     KER - `window.__s45Kernel(0, rec, i, cw, ch)`, the harness-injected reference kernel, which is what a direct
 *           paint puts on screen. The gate does not re-implement it: a gate that re-implements the
 *           thing it is testing is how round 10's defect survived its own kernel probe;
 *     REF - one clean resample of the same source cell into a FRESH canvas: faithfulness, i.e. "is
 *           this the sheet drawn once" rather than merely "do the two paths agree".
 * The rim is walked with the body (round 11 put it back on the record, at the record's own size,
 * through the same kernel), so `d.rim` cell vs the harness-injected rim reference is held to the same law.
 * PASS = max |delta| <= 1 on REC-vs-KER and on REC-vs-REF, for every cell of every record.
 *
 * S45 ROUND 12 - A RECORD IS A SPARSE STRIP, SO THE WALK IS OVER THE CELLS THAT ARE FILLED, AND THE
 * GATE FILLS THEM FIRST. Since round 12 a record's cells are drawn when a blit first asks for them
 * (`d.cells[i]` / `d.rimCells[i]` are the masks, and a cell that is not filled is never drawn from -
 * the blit checks). Two consequences for this gate, and it takes both:
 *   1. it calls `__s41DispWarm(true)` again immediately before the walk. That hook now FILLS every
 *      cell of every resident record through the product's own `s41DispCellFill`, so the walk is over
 *      the whole population and not over the handful of cells this board happened to paint - the
 *      coverage round 11 had, restored on the new shape.
 *   2. it still checks the mask and SKIPS an unfilled cell instead of reading a blank one, and
 *      reports `skipped` / `skippedRim`. An unfilled cell is not a raster: nothing draws it. The
 *      pass would be vacuous if everything were skipped, so `cells` must still be > 0 and the
 *      skipped fraction is reported on the console and in the JSON.
 *
 * S45 ROUND 13 - THE FILL IS OFF THE PAINT, SO THE CACHED ARM HAS TO BE MADE CACHED. A blit no
 * longer fills the cell it wants (verify-r12 blocker 1: 92 kernel fills a second inside castDraw);
 * it reads the mask, draws an unresident cell through the kernel at the same pixels, and marks it
 * for a budgeted off-paint slice. Two consequences for this gate, and it takes both:
 *   1. A KEY IS PAINTED ONCE AND THROWN AWAY before the pair is captured, then the resident
 *      population is FILLED through the product's own path (`__s41DispWarm(true)`) and the fill
 *      queue is waited out (`fillQueued === 0`). Without that the CACHED arm of a pinned state whose
 *      records were just created would quietly take the kernel too, and the pair would be
 *      direct-vs-direct: 0 px, and vacuous.
 *   2. "SERVED FROM A RECORD" NOW MEANS THE CELL WAS RESIDENT, not that a record exists at that
 *      size - two different claims since the fill moved off the paint. The paint's own QC record
 *      reports `disp.cellReady` and this gate reads it.
 * It also asserts the rule the fix rests on, on the census: `fillsInPaint === 0` (a lazy fill made
 * with a paint on the stack). `tools/s41/_probe-s44.mjs` H gates the same counter over a probe.
 *
 * S45 ROUND 12 - THE PHONE ARM (verify-r11 finding 6). `s41DispBlitW` ignores `s41DispOff`, so on a
 * phone viewport `__s41DispOff(true)` changes 0 px and the cached-vs-direct diff above has ZERO
 * coverage there. The phone keeps no record at all (every board width is above the ratio), so there
 * is no cached arm to compare; what CAN be compared is the thing the shipped comment claims - that
 * the body's single screen-context resample lands on the same raster the kernel would have made.
 * The arm paints a phone-sized board, reads back the two ghost body rects drawn by the screen
 * resample, and diffs each against the harness-injected reference kernel for the same cell at the same integer size.
 * It REPORTS max |delta| and fails only above PHONE_LSB_MAX, which is stated here rather than
 * assumed: the phone body is a screen-context resample BY DECISION (verify-r10 MAJOR 4) and the
 * measured value on both ghosts in verify-r11 item 10 was 0.
 *
 * It also reads the census the verifier asked for a gate on (verify-r9 MAJOR 3 / finding 4):
 * demandFailed must be 0, demandMsMax must be <= DEMAND_MS_CEIL, syncBuilds must be 0. Round 11 adds
 * the counters the new code is made of: `decodeRejected`/`decodeDead` (a rejected decode must not be
 * terminal) and `scratchBlits` (the direct path must have been exercised at all).
 *
 * THE MUST-FAILS (each one must make this gate go RED, and the gate says so itself):
 *   --control=rounding    the DIRECT arm is captured with one rounding difference reintroduced in
 *                         the page: for SPRITE-SIZED blits only (dest width < 100 px, so the board
 *                         underneath is untouched and the diff can only come from the figures), the
 *                         destination x/y are floored + 0.5 — exactly the sub-pixel term the round-9
 *                         blocker was made of. The agreement assertion must go red.
 *   --control=shotsync    `?shotsync=on` — a record is claimed and built inside the blit guard. The
 *                         census assertion `syncBuilds === 0` must go red, which is what proves that
 *                         assertion is live and that the counter still sees an unsanctioned build.
 *   --control=strip      a harness-served strip mutant — a record is built round 10's way, resampling each source
 *                         cell straight into the wide strip instead of assembling the one kernel's
 *                         one-cell output. This is the shipped blocker itself, and the ALL-CELLS
 *                         pass must go red under it. Without this control the all-cells pass is a
 *                         measurement, not a gate.
 *   --control=nomask      a harness-served product-fill mutant — S45 ROUND 13. The one mask read the whole sparse-strip
 *                         law rests on (`s41DispCellReady`) answers true for any strip that exists,
 *                         so UNFILLED (blank) cells get blitted. verify-r12 built this mutant by
 *                         hand (item 4e) because the gate did not ship it while 141 walked-past
 *                         cells rested on the condition, and measured max |delta| 192-242 over
 *                         541-1163 px on 7 of 12 keys. The agreement assertion must go red.
 *   --control=demandstick a harness-served demand-flag mutant — the demanded build hands its exemption flag back to
 *                         nobody. `inDemandBuild` then reads true between paints and the gate must
 *                         go red: a stuck flag is the one regression that silences `syncBuilds`
 *                         while every other number in this subsystem stays exactly as it was.
 *
 *   node tools/s45/_probe-dispagree.mjs [--port 5203] [--casts s41,s38] [--control=<name>] [--out <dir>]
 *
 * Run from the game dir. One server, one Chrome, port >= 5200, its own PID killed in a finally, and
 * it never kills a PID that is not its own.
 */
import { spawn, execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';

const GAME = process.env.VGAME ? resolve(process.env.VGAME) : resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ARGS = process.argv.slice(2);
const argOf = (name, dflt) => {
  const eq = ARGS.find((a) => a.startsWith('--' + name + '='));
  if (eq) return eq.slice(name.length + 3);
  const i = ARGS.indexOf('--' + name);
  return i >= 0 && ARGS[i + 1] && !ARGS[i + 1].startsWith('--') ? ARGS[i + 1] : dflt;
};
const PORT = Number(argOf('port', 5203));
const CASTS = String(argOf('casts', 's41,s38')).split(',').filter(Boolean);
const CONTROL = argOf('control', '');
const EXTRA_REQUIRED_SYMBOL = argOf('require-symbol', '');
/* Round 18 item 1: one declaration table owns every product dependency. `na` means an older tree
 * gets a named asserted-absence row; `required` means absence is a gate defect and exits RED. */
const DECLARED_PRODUCT_SYMBOLS = [
  { path: 'window.SwoobahXLPlay.__castS41', clause: 's41-census', absent: 'na' },
  { path: 'window.SwoobahXLPlay.__s41DispWarm', clause: 'record-and-late-warm', absent: 'na' },
  { path: 'window.SwoobahXLPlay.__s41DispOff', clause: 'cached-vs-direct-pair', absent: 'na' },
  { path: 'window.SwoobahCastS41.__sheets', clause: 'record-and-late-enumeration', absent: 'na' },
];
if (EXTRA_REQUIRED_SYMBOL) DECLARED_PRODUCT_SYMBOLS.push({ path: EXTRA_REQUIRED_SYMBOL, clause: 'declared-symbol-control', absent: 'required' });
const OUT = resolve(argOf('out', resolve(GAME, 'output', 'perf-s45-20260913', 'optimization', 'proof-r10')));
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const EXPECTED_MD5 = process.env.VMD5 || ''; if (!EXPECTED_MD5) throw new Error('VMD5 required');
const chromeCount=()=>Number(execSync('powershell -NoProfile -Command "(Get-Process chrome -ErrorAction SilentlyContinue|Measure-Object).Count"',{encoding:'utf8'}).trim());
const displays=()=>execSync('powershell -NoProfile -Command "Get-CimInstance Win32_VideoController|Select Name,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate,Status|ConvertTo-Json -Compress"',{encoding:'utf8'}).trim();
const TRACE = resolve(GAME, 'output', 'live-s41', 'trace-live.json');
const PICK = [0, 1, 30, 59, 88, 89], CAMS = [0, 3750];
const LSB_MAX = 1;                 // THE LAW
/* The phone body is ONE resample made on the SCREEN context by decision (verify-r10 MAJOR 4), not a
 * cached-vs-direct pair, so it is held to a STATED bound rather than to the law above. verify-r11
 * item 10 measured it at 0 px / max 0 against the kernel's own raster on both ghosts; this is that
 * measurement turned into a gate, with one LSB of room. */
const PHONE_LSB_MAX = 1;
/* S45 ROUND 13 - THE max |delta| >= 2 FLOOR, WRITTEN DOWN (verify-r9, r10, r11 asked for it and
 * verify-r12 finding 13 recorded that it still was not written). TWO classes of difference live in
 * this subsystem and they are not the same event:
 *   - max |delta| <= 1 is the READ-BACK class: premultiplied alpha round-tripping through a canvas
 *     read, and it is apparatus-dependent - drop `willReadFrequently` from the strip and the
 *     all-cells walk reads 1 where it otherwise reads 0, with the 24 on-screen keys at 0 px either
 *     way (verify-r12 addendum 3). It has also fired once, on the s38 cast, in 1 rep of 17, with no
 *     code change at all. It is INSIDE the law and it is recorded, never excused.
 *   - max |delta| >= 2 is a RASTER difference: another resample, another rect, another source. It
 *     fails, on either cast, in any rep, with no rep-count argument available.
 * The s38 criterion therefore reads: the pin md5 must match AND no key may reach this floor; a
 * 1-LSB key is reported with its cast and key so that a rising RATE is visible to the next round. */
const S38_MAX_DELTA_FLOOR = 2;
const DEMAND_MS_CEIL = 6;          // one copy's worth of work at 4x, with headroom; the cap is 1/paint
if (PORT < 5200) throw new Error('port must be >= 5200 (dev-server hygiene)');
if (CONTROL && !['rounding', 'shotsync', 'demandstick', 'strip', 'nomask', 'rimnomask', 'noservice', 'brokenwarm'].includes(CONTROL)) throw new Error('unknown --control ' + CONTROL);
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');


/* Round 18 H1/R2/R6: controls mutate served product source from this harness. `nomask`
 * changes the PRODUCT s41DispCellReady mask read so an unfilled strip cell is reported ready and
 * blitted blank. It separately shifts late-fill pixels so the late population in the compulsory
 * three-leg coverage conjunction is also product-backed. No shipped URL switch exists. */
function mutantSource(kinds) {
  let src = readFileSync(resolve(GAME, 'js', 'xlplay.js'), 'utf8');
  const apply = (from, to, label) => {
    if (!src.includes(from)) throw new Error(`mutant ${label}: anchor not found`);
    src = src.replace(from, to);
  };
  for (const kind of kinds.filter(Boolean)) {
    if (kind === 'nomask') {
      apply(
        "    return !!mask[i];",
        "    root.__s45NomaskReads = (root.__s45NomaskReads || 0) + 1;\n    if (!mask[i]) root.__s45NomaskBlankBlits = (root.__s45NomaskBlankBlits || 0) + 1;\n    return true;",
        kind + '-mask-read');
      apply(
        "    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);",
        "    var s45LateMutant = /s41DispLateFillOne/.test((new Error()).stack || '');\n    g2.drawImage(img, sx + (s45LateMutant ? 1 : 0), 0, sw, sh, 0, 0, cw, ch);",
        kind + '-late-fill');
      /* Round 18 continuation: the dead run's third leg deleted s41DispFillAll() from the warm. That
       * kept the retained set incomplete, so the warm stayed open and s41DispEvictStale dropped both
       * records before the all-cells walk (continuation run: evictBy.stale 2, 0 records walked) -
       * the full-record leg of this must-fail was vacuous. The warm now runs as shipped; the unfilled
       * product cell is made right before the walk (no paint in between), and the mask mutation
       * above counts every blit it hands an UNFILLED cell (__s45NomaskBlankBlits). */
    }
    else if (kind === 'rimnomask') apply(
      "    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);",
      "    var s45FillMutant = slot && /s41DispLateFillOne/.test((new Error()).stack || ''); g2.drawImage(img, sx + (s45FillMutant ? 1 : 0), 0, sw, sh, 0, 0, cw, ch);",
      kind);
    else if (kind === 'strip') apply(
      "      k = s41DispKernel(slot, img, i * rec.cell[0], rec.cell[0], rec.cell[1], d.cellW, d.cellH);\n      if (prove === 1) { s41DispCellProofs += 1; ok = s41DispProvedCell(k, 0, d.cellW, d.cellH); if (ok) s41DispInkProved(rec, slot); }",
      "      k = null;",
      kind);
    else if (kind === 'demandstick') apply(
      "      s41DispInDemandBuild = false;",
      "      /* harness mutant: deliberately strand the product demand-build flag */",
      kind);
    else if (kind === 'forcewant') apply(
      "    return rec.scale > 1 && cw <= rec.cell[0] * S41_DISP_MAX_RATIO;",
      "    return rec.scale > 1;",
      kind);
    else if (kind === 'noservice') {
      apply("    return !!mask[i];", "    return false;", kind + '-record');
      apply("    if (e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }",
        "    if (false && e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }", kind + '-late');
    }
    else if (kind === 'brokenwarm') apply(
      "    __s41DispWarm: function (oneShotsToo) {",
      "    __s41DispWarm: function (oneShotsToo) { throw new Error('PRODUCT brokenwarm control fired');",
      kind);
    else throw new Error(`unknown served-product mutant ${kind}`);
  }
  return src;
}
async function installMutant(page, kinds) {
  const active = kinds.filter(Boolean);
  if (!active.length) return null;
  const src = mutantSource(active);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === '/js/xlplay.js') {
      req.respond({ status: 200, contentType: 'application/javascript', body: src }).catch(() => {});
    } else req.continue().catch(() => {});
  });
  return md5(Buffer.from(src));
}

async function installHarnessKernel(page) {
  await page.evaluateOnNewDocument(() => {
    window.__s45Kernel = function (slot, rec, frame, cw, ch) {
      const img = slot ? rec && rec.rim : rec && rec.img;
      if (!img) return null;
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(img, frame * rec.cell[0], 0, rec.cell[0], rec.cell[1], 0, 0, cw, ch);
      return c;
    };
  });
}
function sourceCount(path) {
  const leaf = path.split('.').pop();
  const src = readFileSync(resolve(GAME, 'js', 'xlplay.js'), 'utf8');
  return src.split(leaf).length - 1;
}
async function probeDeclaredSymbols(page) {
  const rows = await page.evaluate((decls) => decls.map((d) => {
    let cur = window;
    const parts = d.path.replace(/^window\./, '').split('.');
    for (const part of parts) cur = cur == null ? undefined : cur[part];
    return { ...d, type: typeof cur, present: typeof cur !== 'undefined' };
  }), DECLARED_PRODUCT_SYMBOLS);
  return rows.map((r) => ({ ...r, grepCount: sourceCount(r.path) }));
}

function listening(port) {
  try {
    return execSync('netstat -ano | findstr LISTENING | findstr :' + port, { encoding: 'utf8' })
      .trim().split(/\r?\n/).filter(Boolean).map((l) => Number(l.trim().split(/\s+/).pop()));
  } catch (e) { return []; }
}
let srv = null;
async function up() {
  const held = listening(PORT);
  if (held.length) throw new Error('port ' + PORT + ' held by pid ' + held.join(',') + ' — refusing to kill anything that is not mine');
  srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: GAME, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) return; } catch (e) { /* not yet */ }
    await sleep(100);
  }
  throw new Error('server did not come up on ' + PORT);
}

const trace = JSON.parse(readFileSync(TRACE, 'utf8'));
let W = 0, H = 0;
function diffBuf(a, b) {
  let px = 0, max = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let i = 0; i < a.length; i += 4) {
    let d = 0;
    for (let c = 0; c < 4; c++) { const v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; }
    if (d) {
      px += 1; if (d > max) max = d;
      const p = i / 4, x = p % W, y = (p - x) / W;
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
    }
  }
  return { px, max, bbox: px ? [x0, y0, x1, y1] : null };
}

const report = { when: new Date().toISOString(), port: PORT, control: CONTROL || null, lsbMax: LSB_MAX,
  demandMsCeil: DEMAND_MS_CEIL, launches: [], xlplay: md5(readFileSync(resolve(GAME, 'js', 'xlplay.js'))),
  boardxl: md5(readFileSync(resolve(GAME, 'js', 'boardxl.js'))), declaredSymbols: DECLARED_PRODUCT_SYMBOLS,
  symbolRows: {}, absences: [], casts: {}, failures: [], verdict: null };
let s41ProductAvailable = true;

let browser = null;
try {
  await up();
  const served=Buffer.from(await (await fetch('http://127.0.0.1:'+PORT+'/js/xlplay.js')).arrayBuffer()); const servedMd5=md5(served); if(servedMd5!==EXPECTED_MD5)throw new Error(`served md5 ${servedMd5} != ${EXPECTED_MD5}`);
  for (const cast of CASTS) {
    browser = await puppeteer.launch({ executablePath: CHROME, headless: false, protocolTimeout: 600000,
      args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run','--disable-features=CalculateNativeWinOcclusion','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'],
      defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
    const launch={cast,viewport:'desktop',treeMd5:servedMd5,chromeExeBeforeLaunch:chromeCount(),osDisplays:displays()}; report.launches.push(launch);
    const page = (await browser.pages())[0];
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await installHarnessKernel(page);
    launch.mutantMd5 = await installMutant(page, ['demandstick', 'strip', 'nomask', 'rimnomask', 'noservice', 'brokenwarm'].includes(CONTROL) ? [CONTROL] : []);
    const query = (CONTROL === 'shotsync' || CONTROL === 'demandstick') ? '&shotsync=on' : '';
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=' + cast + '&drawn=on' + query, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
    const symbolRows = await probeDeclaredSymbols(page); report.symbolRows[cast] = symbolRows;
    for (const row of symbolRows) console.log('SYMBOL', cast, row.clause, row.path, 'typeof='+row.type, 'grep='+row.grepCount);
    const requiredMissing = symbolRows.filter((r) => !r.present && r.absent === 'required');
    for (const row of requiredMissing) report.failures.push(`declared required symbol absent: ${row.path} clause=${row.clause} grep=${row.grepCount}`);
    if (cast === 's41') {
      const na = symbolRows.filter((r) => !r.present && r.absent === 'na');
      /* Round 18 continuation (added gate): absence needs the served source to agree (grep 0); a
       * declared symbol the source carries but the page cannot reach is BROKEN, never N-A. */
      for (const row of na.filter((r) => r.grepCount > 0)) report.failures.push(`declared symbol unreachable in page but present in the served source (grep ${row.grepCount}): ${row.path} clause=${row.clause} - broken, not absent`);
      if (na.length) {
        s41ProductAvailable = false;
        for (const row of na) { const n={cast,clause:row.clause,symbol:row.path,grepCount:row.grepCount,status:'N-A asserted absence'}; report.absences.push(n); console.log('N-A',JSON.stringify(n)); }
        report.casts[cast] = { status:'N-A asserted absence', symbols:symbolRows, errs };
        await browser.close(); browser=null; continue;
      }
      await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    }
    launch.displayRefresh=await page.evaluate(()=>new Promise(resolve=>{const d=[];let l=0;function f(t){if(l)d.push(t-l);l=t;if(d.length<60)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];resolve({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m)});}}requestAnimationFrame(f);}));
    await sleep(1000);
    await page.evaluate('window.pinDrift(0)');
    await sleep(300);
    if (cast === 's41') {
      /* Round 18 item 1 (continuation): a declared symbol that is PRESENT but BROKEN is a named RED
       * row, never an absence and never an unreported crash. Added gate; nothing removed. */
      let warmBroken = null;
      try { await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)'); }
      catch (e) { warmBroken = String(e && e.message || e).split('\n')[0]; }
      if (warmBroken !== null) {
        const row = { cast, clause: 'record-and-late-warm', symbol: 'window.SwoobahXLPlay.__s41DispWarm', status: 'RED present-and-broken', error: warmBroken };
        report.presentBroken = (report.presentBroken || []).concat([row]);
        report.failures.push('declared symbol PRESENT-AND-BROKEN: window.SwoobahXLPlay.__s41DispWarm threw on ' + cast + ': ' + warmBroken);
        console.log('PRESENT-AND-BROKEN', JSON.stringify(row));
        s41ProductAvailable = false;
        report.casts[cast] = { status: 'RED present-and-broken', symbols: symbolRows, errs };
        await browser.close(); browser = null; continue;
      }
      /* round 13: and nothing left WANTED - `fillQueued` is the off-paint fill queue */
      await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0&&(c.fillQueued||0)===0);})()', { timeout: 120000 });
      if (CONTROL === 'nomask') await page.evaluate(() => {
        const sh=window.SwoobahCastS41.__sheets();
        for(const fig in sh)for(const clip in sh[fig])for(const skin in sh[fig][clip]){
          const rec=sh[fig][clip][skin],list=rec&&rec.disp;
          for(const d of list||[])if(d&&d.img&&d.cells){
            let i=d.cells.findIndex(v=>v); if(i<0)continue;
            d.img.getContext('2d').clearRect(i*d.cellW,0,d.cellW,d.cellH); d.cells[i]=0; d.filled=Math.max(0,d.filled-1);
            window.__s45NomaskHeldCells=(window.__s45NomaskHeldCells||0)+1; return;
          }
        }
      });
    }
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await sleep(400);
    await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
    await sleep(250);

    const keys = {};
    for (const cam of CAMS) for (const f of PICK) {
      const r = await page.evaluate(async (st, camMs, controlRounding) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
        const cv = document.getElementById('screen');
        const paint = async () => {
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
          const dat = sg.getImageData(0, 0, cv.width, cv.height), a = new Uint8Array(dat.data.buffer);
          let s = '';
          for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
          const drawn = [];
          for (let i = 0; i < 4; i++) {
            const x = P.__s41Drawn ? P.__s41Drawn(i) : null;
            drawn.push(x ? { fig: x.figure, clip: x.clip, frame: x.frame, sq: Math.round(x.sq * 100) / 100,
              disp: x.disp ? [x.disp.cellW, x.disp.cellH, !!x.disp.rim] : null,
              displaySource: x.displaySource || null, displayServed: !!x.displayServed } : null);
          }
          return { b64: btoa(s), drawn, w: cv.width, h: cv.height };
        };
        /* S45 ROUND 13: this state's records are created by a paint, and their cells are filled OFF
         * the paint - so paint once and throw it away, then fill the population through the
         * product's own fill and wait the queue out. Only then is the CACHED arm actually cached.
         * On a tree with no `fillQueued` field the loop reduces to round 12's wait. */
        await paint();
        for (let t = 0; t < 80; t++) {
          if (P.__s41DispWarm) P.__s41DispWarm(true);
          let c = null;
          try { c = P.__castS41().dispCache; } catch (e) { c = null; }
          if (!c || (c.building === 0 && c.queued === 0 && (c.fillQueued || 0) === 0)) break;
          await new Promise((r) => setTimeout(r, 20));
        }
        const cached = await paint();
        /* THE DIRECT ARM — same load, same pinned state, cache forced off */
        let patched = null;
        if (controlRounding) {
          /* MUST-FAIL: one rounding difference, in the DIRECT arm only */
          patched = CanvasRenderingContext2D.prototype.drawImage;
          const orig = patched;
          CanvasRenderingContext2D.prototype.drawImage = function (img, a1, a2, a3, a4, a5, a6, a7, a8) {
            if (arguments.length === 9 && a7 < 100) return orig.call(this, img, a1, a2, a3, a4, Math.floor(a5) + 0.5, Math.floor(a6) + 0.5, a7, a8);
            return orig.apply(this, arguments);
          };
        }
        const off = P.__s41DispOff ? P.__s41DispOff(true) : null;
        const direct = await paint();
        if (P.__s41DispOff) P.__s41DispOff(false);
        if (patched) CanvasRenderingContext2D.prototype.drawImage = patched;
        const c = (function () { try { return P.__castS41().dispCache; } catch (e) { return null; } })();
        return { cached, direct, dispOffWorked: off === true,
          census: c ? { built: c.built, builtEver: c.builtEver, building: c.building, queued: c.queued,
            oneShotQueued: c.oneShotQueued, syncBuilds: c.syncBuilds, demandSync: c.demandSync,
            demandFailed: c.demandFailed, demandMsMax: c.demandMsMax, demandCapped: c.demandCapped,
            decodeRejected: c.decodeRejected, decodeRetried: c.decodeRetried, decodeDead: c.decodeDead,
            scratchBlits: c.scratchBlits, rimScratchBlits: c.rimScratchBlits, copyCells: c.copyCells,
            rimRecords: c.rimRecords, rimUnproved: c.rimUnproved, rimDeferred: c.rimDeferred,
            evictBy: c.evictBy, keysCap: c.keysCap,
            /* S45 round 13: the off-paint fill. `fillsInPaint` is the rule (must be 0);
             * `rimQueued` / `rimBakeMsMax` were read here until round 13 and round 12 had already
             * deleted them from the census, so every run recorded two undefineds (verify-r12 MINOR
             * 6), and `building` was set twice in this same literal. */
            fillsInPaint: c.fillsInPaint, buildFillsInPaint: c.buildFillsInPaint,
            fillsOffPaint: c.fillsOffPaint, fillQueued: c.fillQueued, fillSlices: c.fillSlices,
            fillSliceMsMax: c.fillSliceMsMax, directCells: c.directCells, cellFills: c.cellFills,
            rimCellFills: c.rimCellFills, noMask: c.noMask,
            inBlit: c.inBlit, inDemandBuild: c.inDemandBuild,
            prewarmKeys: c.prewarmKeys, bucketRatio: c.levers.bucketRatio, totalMb: c.totalMb,
            paintSeq: c.paintSeq } : null };
      }, trace[f], cam, CONTROL === 'rounding');
      const key = 'cam' + cam + '-f' + f;
      const A = Buffer.from(r.cached.b64, 'base64'), Bb = Buffer.from(r.direct.b64, 'base64');
      W = r.cached.w; H = r.cached.h;
      const dd = diffBuf(A, Bb);
      /* round 13: SERVED means the cell was resident, not that a record exists at this size (the
       * fill is off the paint now, so those are two claims). A tree that does not report
       * `cellReady` falls back to the round-12 test. */
      const served = (x) => !!(x && (x.displayServed !== undefined ? x.displayServed : (x.disp && (x.disp.cellReady === undefined || x.disp.cellReady))));
      const servedFromRecord = (r.cached.drawn || []).filter(served).length;
      const directUsedRecord = (r.direct.drawn || []).filter(served).length;
      keys[key] = { px: dd.px, max: dd.max, bbox: dd.bbox, cachedMd5: md5(A), directMd5: md5(Bb),
        servedFromRecord, directUsedRecord, dispOffWorked: r.dispOffWorked,
        cachedDrawn: r.cached.drawn, directDrawn: r.direct.drawn, census: r.census };
      if (dd.max >= S38_MAX_DELTA_FLOOR) report.failures.push(cast + ' ' + key + ': max |delta| ' + dd.max + ' over ' + dd.px + ' px (floor ' + S38_MAX_DELTA_FLOOR + '), bbox ' + JSON.stringify(dd.bbox));
      else if (dd.max > 0) (report.lsbNotes = report.lsbNotes || []).push(cast + ' ' + key + ': max |delta| ' + dd.max + ' over ' + dd.px + ' px - the read-back class, inside the law, recorded so its rate is visible');
      if (!r.dispOffWorked && cast === 's41') report.failures.push(cast + ' ' + key + ': __s41DispOff hook did not report true — the DIRECT arm is not forced');
      if (directUsedRecord > 0) report.failures.push(cast + ' ' + key + ': the DIRECT arm still used a record (' + directUsedRecord + ')');
      console.log(cast, key, 'px', dd.px, 'max', dd.max, 'display-cache-served', servedFromRecord, 'direct-cache-served', directUsedRecord);
    }
    /* ---- S45 ROUND 11: THE ALL-CELLS PASS (verify-r10 blocker 1) ---------------------------
     * Every cell of every record in the warm cache, through the product's own kernel. s41 only:
     * s38 holds no records at all, which the keys above already prove. */
    let cells = null;
    if (cast === 's41') {
      /* round 12: fill the resident population before walking it (see the note at the top) */
      await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
      await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 120000 });
      if (CONTROL === 'nomask') await page.evaluate(() => {
        const sh=window.SwoobahCastS41.__sheets();
        for(const fig in sh)for(const clip in sh[fig])for(const skin in sh[fig][clip]){
          const rec=sh[fig][clip][skin],list=rec&&rec.disp;
          for(const d of list||[])if(d&&d.img&&d.cells){
            let i=d.cells.findIndex(v=>v); if(i<0)continue;
            d.img.getContext('2d').clearRect(i*d.cellW,0,d.cellW,d.cellH); d.cells[i]=0; d.filled=Math.max(0,d.filled-1);
            window.__s45NomaskHeldCells=(window.__s45NomaskHeldCells||0)+1; return;
          }
        }
      });
      const sheets = await page.evaluate(() => {
        const sh = window.SwoobahCastS41.__sheets(), out = [];
        for (const fig in sh) for (const clip in sh[fig]) for (const skin in sh[fig][clip]) {
          const rec = sh[fig][clip][skin];
          if (!rec || !rec.img || !rec.disp) continue;
          if (rec.disp.some((d) => d && d.img)) out.push([fig, clip, skin]);
        }
        return out;
      });
      cells = { sheets: sheets.length, records: 0, cells: 0, rimCells: 0, skipped: 0, skippedRim: 0,
                ge2: 0, rimGe2: 0, refGe2: 0,
                maxRecVsKer: 0, maxRecVsRef: 0, maxRimRecVsKer: 0, worst: [], perSheet: [] };
      for (const s3 of sheets) {
        const r = await page.evaluate((fig, clip, skin) => {
          const P = window.SwoobahXLPlay, rec = window.SwoobahCastS41.__sheets()[fig][clip][skin];
          const fresh = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
            const g = c.getContext('2d', { willReadFrequently: true });
            g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return g; };
          const read = (cv, w, h) => cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
          const diff = (a, b) => { let px = 0, mx = 0;
            for (let i = 0; i < a.length; i += 4) { let d = 0;
              for (let c = 0; c < 4; c++) { const v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; }
              if (d) { px += 1; if (d > mx) mx = d; } }
            return [px, mx]; };
          const out = { fig, clip, skin, frames: rec.frames, records: 0, cells: 0, rimCells: 0, skipped: 0, skippedRim: 0,
                        ge2: 0, rimGe2: 0, refGe2: 0, maxRecVsKer: 0, maxRecVsRef: 0, maxRimRecVsKer: 0, worst: [] };
          for (const d of rec.disp) {
            if (!d || !d.img) continue;
            out.records += 1;
            const cw = d.cellW, ch = d.cellH;
            for (let i = 0; i < rec.frames; i++) {
              /* Normally only a filled cell is a raster. The nomask PRODUCT mutant increments its
               * own counter and deliberately reports an unfilled cell ready; only then the gate reads
               * that blank product cell instead of skipping it. This is product state, not a harness flag. */
              const productNomask = (window.__s45NomaskReads || 0) > 0;
              if (d.cells && !d.cells[i] && !productNomask) { out.skipped += 1; continue; }
              const gA = fresh(cw, ch); gA.drawImage(d.img, i * cw, 0, cw, ch, 0, 0, cw, ch);
              const A = gA.getImageData(0, 0, cw, ch).data;
              const K = read(window.__s45Kernel(0, rec, i, cw, ch), cw, ch);
              const gR = fresh(cw, ch); gR.drawImage(rec.img, i * rec.cell[0], 0, rec.cell[0], rec.cell[1], 0, 0, cw, ch);
              const R = gR.getImageData(0, 0, cw, ch).data;
              const ak = diff(A, K), ar = diff(A, R);
              out.cells += 1;
              if (ak[1] > out.maxRecVsKer) out.maxRecVsKer = ak[1];
              if (ar[1] > out.maxRecVsRef) out.maxRecVsRef = ar[1];
              if (ak[1] >= 2) out.ge2 += 1;
              if (ar[1] >= 2) out.refGe2 += 1;
              if ((ak[1] >= 2 || ar[1] >= 2) && out.worst.length < 6)
                out.worst.push({ key: d.key, frame: i, recVsKer: ak, recVsRef: ar });
              if (d.rim && d.rimW === cw && d.rimH === ch && rec.rim && !(d.rimCells && !d.rimCells[i])) {
                const gB = fresh(cw, ch); gB.drawImage(d.rim, i * cw, 0, cw, ch, 0, 0, cw, ch);
                const B2 = gB.getImageData(0, 0, cw, ch).data;
                const K2 = read(window.__s45Kernel(1, rec, i, cw, ch), cw, ch);
                const bk = diff(B2, K2);
                out.rimCells += 1;
                if (bk[1] > out.maxRimRecVsKer) out.maxRimRecVsKer = bk[1];
                if (bk[1] >= 2) { out.rimGe2 += 1;
                  if (out.worst.length < 8) out.worst.push({ key: d.key, frame: i, rimRecVsKer: bk }); }
              }
            }
          }
          return out;
        }, s3[0], s3[1], s3[2]);
        cells.perSheet.push(r);
        cells.records += r.records; cells.cells += r.cells; cells.rimCells += r.rimCells;
        cells.skipped += r.skipped || 0; cells.skippedRim += r.skippedRim || 0;
        cells.ge2 += r.ge2; cells.rimGe2 += r.rimGe2; cells.refGe2 += r.refGe2;
        if (r.maxRecVsKer > cells.maxRecVsKer) cells.maxRecVsKer = r.maxRecVsKer;
        if (r.maxRecVsRef > cells.maxRecVsRef) cells.maxRecVsRef = r.maxRecVsRef;
        if (r.maxRimRecVsKer > cells.maxRimRecVsKer) cells.maxRimRecVsKer = r.maxRimRecVsKer;
        for (const w of r.worst) if (cells.worst.length < 40) cells.worst.push({ fig: r.fig, clip: r.clip, skin: r.skin, w });
      }
      console.log('all-cells:', cells.cells, 'body cells +', cells.rimCells, 'rim cells over', cells.records,
        'records / ' + cells.sheets + ' sheets | maxRecVsKer', cells.maxRecVsKer, 'maxRecVsRef', cells.maxRecVsRef,
        'maxRimRecVsKer', cells.maxRimRecVsKer, '| cells >= 2 LSB:', cells.ge2, 'body,', cells.rimGe2, 'rim,', cells.refGe2, 'vs reference',
        '| unfilled cells skipped:', cells.skipped, 'body,', cells.skippedRim, 'rim (round 12: never drawn from)');
      if (!cells.cells) report.failures.push('s41 all-cells: no record cells were walked - the pass is vacuous');
      if (cells.maxRecVsKer > LSB_MAX) report.failures.push('s41 all-cells: record vs kernel max |delta| ' + cells.maxRecVsKer + ' on ' + cells.ge2 + ' of ' + cells.cells + ' cells (must be <= ' + LSB_MAX + ')');
      if (cells.maxRecVsRef > LSB_MAX) report.failures.push('s41 all-cells: record vs ONE clean reference resample max |delta| ' + cells.maxRecVsRef + ' on ' + cells.refGe2 + ' of ' + cells.cells + ' cells (must be <= ' + LSB_MAX + ')');
      if (cells.maxRimRecVsKer > LSB_MAX) report.failures.push('s41 all-cells: RIM record vs rim kernel max |delta| ' + cells.maxRimRecVsKer + ' on ' + cells.rimGe2 + ' of ' + cells.rimCells + ' rim cells (must be <= ' + LSB_MAX + ')');
      if (!cells.rimCells) report.failures.push('s41 all-cells: no RIM record cells were walked - the rim half of the law is vacuous');
      if (cells.records > 2) report.failures.push('s41 all-cells: ' + cells.records + ' records walked under shipped S41_DISP_RECORDS_MAX=2');
    }
    /* ROUND 16: THE PATH THAT SHIPS. Every resident late ImageBitmap is compared 1:1 against the
     * product kernel for its exact (sheet,width,frame,slot). This population is independent from
     * rec.disp and was invisible to the old all-cells arm. */
    let late = null;
    if (cast === 's41') {
      late = await page.evaluate(() => {
        const P=window.SwoobahXLPlay, sh=window.SwoobahCastS41.__sheets();
        const diff=(a,b)=>{let px=0,mx=0;for(let q=0;q<a.length;q+=4){let d=0;for(let c=0;c<4;c++){const v=Math.abs(a[q+c]-b[q+c]);if(v>d)d=v;}if(d){px++;if(d>mx)mx=d;}}return [px,mx];};
        const out={keys:0,cells:0,body:0,rim:0,ge2:0,max:0,worst:[]};
        for(const fig in sh)for(const clip in sh[fig])for(const skin in sh[fig][clip]){
          const rec=sh[fig][clip][skin], map=rec&&rec.dispLate;if(!map)continue;
          for(const key in map){const e=map[key];if(!e||!e.bmp)continue;const parts=key.split('/'),slot=+parts[0],wh=parts[1].split('x'),frame=+parts[2],w=+wh[0],h=+wh[1];
            const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(e.bmp,0,0);
            const A=g.getImageData(0,0,w,h).data;
            const kc=window.__s45Kernel(slot,rec,frame,w,h);
            const K=kc.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data, d=diff(A,K);
            out.keys++;out.cells++;if(slot)out.rim++;else out.body++;if(d[1]>=2)out.ge2++;if(d[1]>out.max)out.max=d[1];
            if(d[1]>=2&&out.worst.length<12)out.worst.push({fig,clip,skin,key,px:d[0],max:d[1]});
          }
        }
        return out;
      });
      console.log('late-cells:',late.cells,'resident bitmaps (body',late.body,'rim',late.rim,') max',late.max,'cells >=2',late.ge2);
      if (!late.cells) report.failures.push('s41 late-cell arm: no resident bitmap walked - the shipped late path is vacuous');
      if (late.max > LSB_MAX) report.failures.push('s41 late-cell arm: bitmap vs kernel max |delta| '+late.max+' on '+late.ge2+' of '+late.cells+' cells');
    }
    const last = keys['cam3750-f89'] || keys[Object.keys(keys).pop()];
    const census = last && last.census;
    const recordKeys = Object.values(keys).filter((k) => k.servedFromRecord > 0).length;
    if (cast === 's41') {
      if (!recordKeys) report.failures.push('s41: no key was served from EITHER the late display cache or a full record — the agreement test is vacuous');
      if (census) {
        if (census.demandFailed !== 0) report.failures.push('s41 census: demandFailed ' + census.demandFailed + ' (must be 0)');
        if (census.demandMsMax > DEMAND_MS_CEIL) report.failures.push('s41 census: demandMsMax ' + census.demandMsMax + ' ms > ' + DEMAND_MS_CEIL);
        if (census.syncBuilds !== 0) report.failures.push('s41 census: syncBuilds ' + census.syncBuilds + ' (must be 0)');
        if (census.inBlit !== false) report.failures.push('s41 census: inBlit is ' + census.inBlit + ' between paints — the blit guard was stranded');
        if (census.inDemandBuild !== false) report.failures.push('s41 census: inDemandBuild is ' + census.inDemandBuild + ' between paints — the syncBuilds exemption is stuck and the counter is blind');
        if (!CONTROL && !(census.demandSync > 0)) report.failures.push('s41 census: demandSync 0 — no demanded build ran, so its bounds were not exercised');
        /* round 11: the counters the new code is made of, so they are gated and not decoration */
        if (census.decodeDead > 0) report.failures.push('s41 census: decodeDead ' + census.decodeDead + ' - a sheet used up every decode retry on a clean run');
        if (!CONTROL && !(census.scratchBlits > 0)) report.failures.push('s41 census: scratchBlits 0 - the DIRECT arm never went through the kernel, so the agreement test is vacuous');
        if (census.building !== 0) report.failures.push('s41 census: building ' + census.building + ' between paints - a build claim was stranded');
        /* S45 round 13: THE RULE THE FILL RESTS ON, on this gate too. A lazy cell fill made with a
         * paint on the stack is what verify-r12's blocker measured (92.1 a second inside castDraw);
         * `_probe-s44` H gates the same counter over its own probe. A tree that does not report it
         * cannot pass a gate on it - which is what makes this RED on the round-12 tree. */
        if (typeof census.fillsInPaint !== 'number') report.failures.push('s41 census: this tree does not count fillsInPaint - the off-paint fill rule cannot be gated on it');
        else if (census.fillsInPaint !== 0) report.failures.push('s41 census: fillsInPaint ' + census.fillsInPaint + ' (must be 0 - a lazy cell fill ran inside a paint)');
        if (typeof census.fillQueued === 'number' && census.fillQueued !== 0) report.failures.push('s41 census: fillQueued ' + census.fillQueued + ' after the warm - the walk may have read a sparse population');
      } else report.failures.push('s41: no census');
    }
    if (errs.length) report.failures.push(cast + ': ' + errs.length + ' page error(s): ' + errs.join(' | '));
    report.casts[cast] = { keys, census, errs, recordKeys, cells, late };
    if (cast === 's41' && CONTROL === 'nomask') {
      const redKeys = Object.values(keys).filter((k) => k.max >= S38_MAX_DELTA_FLOOR).length;
      const redCells = cells ? cells.ge2 + cells.rimGe2 + cells.refGe2 : 0;
      const lateRed = late ? late.ge2 : 0;
      const productNomask = await page.evaluate(() => ({ maskReads:window.__s45NomaskReads||0, heldCells:window.__s45NomaskHeldCells||0, blankBlits:window.__s45NomaskBlankBlits||0 }));
      report.nomaskCoverage = { redKeys, redCells, lateRed, productMaskReads: productNomask.maskReads, productHeldCells: productNomask.heldCells, productBlankBlits: productNomask.blankBlits };
      console.log('nomask-control coverage:', redKeys, 'key(s),', redCells, 'full-record cell(s),',lateRed,'late cell(s) >= floor; PRODUCT mask reads',productNomask.maskReads,'held cells',productNomask.heldCells,'PRODUCT blits of an UNFILLED cell',productNomask.blankBlits);
      if (productNomask.maskReads < 1 || productNomask.heldCells < 1) report.failures.push('nomask control did not execute the PRODUCT s41DispCellReady mask-read mutation on an unfilled cell');
      if (redKeys < 1 || redCells < 1 || lateRed < 1) report.failures.push('nomask control must reach >= 1 key AND > 0 full-record cells AND > 0 late cells');
    }
    await browser.close(); browser = null;
  }
  /* ---- S45 ROUND 12: THE PHONE ARM (verify-r11 finding 6) -------------------------------------
   * `__s41DispOff` cannot move a phone pixel (s41DispBlitW ignores it, `:2021`), so the arms above
   * have zero coverage there. What this measures instead is the claim the shipped comment makes at
   * `:2641`: the body's single screen-context resample is the raster the kernel would have made. */
  if (s41ProductAvailable && CASTS.includes('s41') && (!CONTROL || CONTROL === 'nomask' || CONTROL === 'rimnomask')) {
    browser = await puppeteer.launch({ executablePath: CHROME, headless: false, protocolTimeout: 600000,
      args: ['--window-size=520,1000', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run','--disable-features=CalculateNativeWinOcclusion','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'],
      defaultViewport: null });
    const phoneLaunch={cast:'s41',viewport:'phone',treeMd5:servedMd5,chromeExeBeforeLaunch:chromeCount(),osDisplays:displays()}; report.launches.push(phoneLaunch);
    const page = (await browser.pages())[0];
    const perrs = []; page.on('pageerror', (e) => perrs.push(e.message));
    await installHarnessKernel(page);
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    phoneLaunch.displayRefresh=await page.evaluate(()=>new Promise(resolve=>{const d=[];let l=0;function f(t){if(l)d.push(t-l);l=t;if(d.length<60)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];resolve({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m)});}}requestAnimationFrame(f);}));
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await sleep(800);
    await page.evaluate('(function(){ if (window.pinDrift) window.pinDrift(0); window.requestAnimationFrame = function(){ return 0; }; })()');
    const phone = await page.evaluate(`(function(){
      var P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, cv = document.getElementById('screen');
      var g = cv.getContext('2d');
      if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
      B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
      P.draw(g);
      var sheets = window.SwoobahCastS41.__sheets(), out = { dpr: window.devicePixelRatio, cells: [], records: 0 };
      for (var i = 0; i < 4; i++) {
        var x = P.__s41Drawn ? P.__s41Drawn(i) : null;
        if (!x || !x.rect) continue;
        if (x.disp) out.records += 1;                     // the phone must retain NONE
        var rec = sheets[x.figure] && sheets[x.figure][x.clip] && sheets[x.figure][x.clip][x.skin];
        if (!rec || !rec.img) continue;
        var w = Math.round(x.rect[2]), h = Math.round(x.rect[3]);
        if (!(w > 0 && h > 0)) continue;
        /* the SCREEN-CONTEXT resample, reproduced into a screen-SIZED canvas so the surface is the
         * same class the blit draws onto - the one thing the kernel's lone pad is not */
        var big = document.createElement('canvas'); big.width = cv.width; big.height = cv.height;
        var bg = big.getContext('2d', { willReadFrequently: true });
        bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = 'high';
        bg.drawImage(rec.img, x.frame * rec.cell[0], 0, rec.cell[0], rec.cell[1], 200, 200, w, h);
        var A = bg.getImageData(200, 200, w, h).data;
        var kc = window.__s45Kernel(0, rec, x.frame, w, h);
        var K = kc.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
        var px = 0, mx = 0;
        for (var q = 0; q < A.length; q += 4) { var dd = 0;
          for (var c = 0; c < 4; c++) { var v = Math.abs(A[q + c] - K[q + c]); if (v > dd) dd = v; }
          if (dd) { px += 1; if (dd > mx) mx = dd; } }
        out.cells.push({ fig: x.figure, clip: x.clip, frame: x.frame, w: w, h: h, px: px, max: mx });
      }
      return out;
    })()`);
    const worst = phone.cells.reduce((m, c) => Math.max(m, c.max), 0);
    console.log('phone arm:', phone.cells.length, 'body cells, dpr', phone.dpr, '| max |delta| vs the kernel', worst,
      '| records retained on the phone', phone.records);
    if (!phone.cells.length) report.failures.push('phone arm: no ghost body cell was measured - the arm is vacuous');
    if (worst > PHONE_LSB_MAX) report.failures.push('phone arm: screen-context body resample vs the kernel max |delta| ' + worst + ' (stated bound ' + PHONE_LSB_MAX + ')');
    if (phone.records > 0) report.failures.push('phone arm: ' + phone.records + ' blit(s) were served from a RECORD on the phone - s41DispWants must retain none there');
    if (perrs.length) report.failures.push('phone arm: ' + perrs.length + ' page error(s): ' + perrs.join(' | '));
    report.phone = { dpr: phone.dpr, lsbMax: PHONE_LSB_MAX, worst, records: phone.records, cells: phone.cells, errs: perrs };
    await browser.close(); browser = null;
  }
  /* R2/R6: a separate forced-cacheable phone-width arm. The force and the optional nomask defect
   * are served-product mutations installed by this harness; the shipped phone-body arm above stays
   * byte-identical to the product and keeps R1's screen-context assertion honest. */
  if (s41ProductAvailable && CASTS.includes('s41') && (!CONTROL || CONTROL === 'nomask' || CONTROL === 'rimnomask')) {
    browser = await puppeteer.launch({ executablePath: CHROME, headless: false, protocolTimeout: 600000,
      args: ['--window-size=520,1000', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run','--disable-features=CalculateNativeWinOcclusion','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'],
      defaultViewport: null });
    const page = (await browser.pages())[0];
    const perrs = []; page.on('pageerror', (e) => perrs.push(e.message));
    await installHarnessKernel(page);
    const launch={cast:'s41',viewport:'phone-forced-cacheable-rim',treeMd5:servedMd5,chromeExeBeforeLaunch:chromeCount(),osDisplays:displays()}; report.launches.push(launch);
    launch.mutantMd5 = await installMutant(page, (CONTROL === 'nomask' || CONTROL === 'rimnomask') ? ['forcewant', 'rimnomask'] : ['forcewant']);
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    launch.displayRefresh=await page.evaluate(()=>new Promise(resolve=>{const d=[];let l=0;function f(t){if(l)d.push(t-l);l=t;if(d.length<60)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];resolve({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m)});}}requestAnimationFrame(f);}));
    await page.evaluate('(function(){var P=window.SwoobahXLPlay;P.startRound();P.__pinClock(8000);})()');
    await sleep(800);
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c&&c.building===0&&c.queued===0&&(c.fillQueued||0)===0;})()', { timeout: 120000 });
    for (let q=0;q<120;q++) {
      const n=await page.evaluate(() => {const P=window.SwoobahXLPlay;P.__s41DispWarm&&P.__s41DispWarm(true);const c=P.__castS41().dispCache;return c&&c.residentCells?c.residentCells.rim:0;});
      if(n>0)break; await sleep(100);
    }
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c&&c.building===0&&c.queued===0&&(c.fillQueued||0)===0;})()', { timeout: 120000 });
    await page.evaluate('(function(){if(window.pinDrift)window.pinDrift(0);window.requestAnimationFrame=function(){return 0;};})()');
    const rim = await page.evaluate(() => {
      const P=window.SwoobahXLPlay, sh=window.SwoobahCastS41.__sheets();
      const out={keys:0,cells:0,differing:0,max:0,worst:[]};
      for(const fig in sh)for(const clip in sh[fig])for(const skin in sh[fig][clip]){
        const rec=sh[fig][clip][skin],list=rec&&rec.disp;
        for(let z=0;list&&z<list.length;z++){
          const d=list[z];if(!d||!d.rim||!d.rimCells)continue;out.keys++;
          for(let f=0;f<rec.frames;f++){if(!d.rimCells[f])continue;
            const cv=document.createElement('canvas');cv.width=d.rimW;cv.height=d.rimH;const g=cv.getContext('2d',{willReadFrequently:true});
            g.drawImage(d.rim,f*d.rimW,0,d.rimW,d.rimH,0,0,d.rimW,d.rimH);const A=g.getImageData(0,0,d.rimW,d.rimH).data;
            const K=window.__s45Kernel(1,rec,f,d.rimW,d.rimH).getContext('2d',{willReadFrequently:true}).getImageData(0,0,d.rimW,d.rimH).data;
            let px=0,mx=0;for(let q=0;q<A.length;q+=4){let dd=0;for(let c=0;c<4;c++){const v=Math.abs(A[q+c]-K[q+c]);if(v>dd)dd=v;}if(dd){px++;if(dd>mx)mx=dd;}}
            out.cells++;if(mx)out.differing++;if(mx>out.max)out.max=mx;if(mx&&out.worst.length<8)out.worst.push({fig,clip,skin,frame:f,px,max:mx});
          }
        }
        const late=rec&&rec.dispLate;
        for(const key in late){const e=late[key];if(!e||!e.bmp)continue;const parts=key.split('/');if(+parts[0]!==1)continue;
          const wh=parts[1].split('x'),w=+wh[0],h=+wh[1],f=+parts[2];out.keys++;
          const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(e.bmp,0,0);
          const A=g.getImageData(0,0,w,h).data;const K=window.__s45Kernel(1,rec,f,w,h).getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
          let px=0,mx=0;for(let q=0;q<A.length;q+=4){let dd=0;for(let c=0;c<4;c++){const v=Math.abs(A[q+c]-K[q+c]);if(v>dd)dd=v;}if(dd){px++;if(dd>mx)mx=dd;}}
          out.cells++;if(mx)out.differing++;if(mx>out.max)out.max=mx;if(mx&&out.worst.length<8)out.worst.push({fig,clip,skin,late:key,px,max:mx});
          if(out.cells>=24)return out;
        }
      }
      return out;
    });
    console.log('phone resident rim arm:',rim.keys,'key(s),',rim.cells,'filled cells,',rim.differing,'differing, max',rim.max);
    if(!rim.keys||!rim.cells)report.failures.push('phone rim arm: no resident rim key/cell was compared - the forced-cacheable arm is vacuous');
    const phoneRimLsbFired = rim.max > LSB_MAX;
    if(phoneRimLsbFired)report.failures.push('phone rim arm: resident rim bitmap vs harness reference max |delta| '+rim.max+' (must be <= '+LSB_MAX+')');
    if((CONTROL==='nomask'||CONTROL==='rimnomask')&&!phoneRimLsbFired)report.failures.push('INVALID: phone-rim LSB line did not fire under its own control');
    if((CONTROL==='nomask'||CONTROL==='rimnomask')&&rim.differing<1)report.failures.push('nomask control did not move any resident phone rim cell through the product fill path');
    if(perrs.length)report.failures.push('phone rim arm: '+perrs.length+' page error(s): '+perrs.join(' | '));
    report.phoneRim={rim,lsbLine:{fired:phoneRimLsbFired,bound:LSB_MAX},errs:perrs,mutantMd5:launch.mutantMd5};
    if(CONTROL==='nomask'){
      const lateRed=report.casts.s41&&report.casts.s41.late&&report.casts.s41.late.ge2>0;
      if(!lateRed)report.failures.push('nomask control did not make the late-cell arm RED');
    }
    await browser.close(); browser=null;
  }
  report.verdict = report.failures.length ? 'RED' : (report.absences.length ? 'N-A' : 'GREEN');
  writeFileSync(resolve(OUT, 'dispagree' + (CONTROL ? '-control-' + CONTROL : '') + '.json'), JSON.stringify(report, null, 2));
  console.log('--- _probe-dispagree', report.verdict, CONTROL ? '(control=' + CONTROL + ')' : '', '---');
  for (const f of report.failures) console.log('  FAIL', f);
  if (report.verdict === 'RED') process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (srv) srv.kill();
}
