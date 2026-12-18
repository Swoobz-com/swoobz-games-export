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
 *     DIRECT  — the same paint with the display cache forced off; since round 19 (U8) a SECOND page
 *               load of the same served md5 with `?disp=off`, so every 2x blit comes off the kernel.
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
 * phone viewport `?disp=off` changes 0 px and the cached-vs-direct diff above has ZERO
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
 * S45 ROUND 19 (BRIEF-R19, criterion v6). What changed, each named by its ruling:
 *   U8  `__s41DispOff` is gone from the product. The DIRECT arm is a SECOND page load of the SAME
 *       served md5 with `?disp=off` (the URL switch HEAD already carries), same viewport, same pinned
 *       states; a key whose width or frame differs between the loads is INVALID, never skipped. The
 *       old in-load toggle check now reads the census field `dispCache.off`: true in the direct load,
 *       false in the cached load. Must-fail: --control=directnooff (direct load without ?disp=off).
 *   ITEM 1 (BRIEF-R19 section 3) `nomask` is the mask read at s41DispCellReady answering true and
 *       NOTHING else; the late-fill 1-px shift moved to its own kind `lateshift`. The harness no
 *       longer writes product state (the r18 clearRect / d.cells[i]=0 / d.filled-1 are deleted, and
 *       so is the walk bypass). A new RECORD-KEY arm pins states a RECORD serves and samples them on
 *       paints BEFORE that record's fill drains: rAF and requestIdleCallback are HELD from document
 *       start (harness scheduler control, never product state), so the off-paint slice cannot run
 *       between the record landing and the sampled paints. The nomask gate reads that arm: (a) blank
 *       blits >= 1, (b) >= 1 key RED whose own draw has source 'record' AND a blank-blit delta >= 1
 *       across that same paint, read from the painted screen pixels, (c) > 0 record cells RED read
 *       back from those same product blits. The r18 :644 conjunction is split into TWO arms that
 *       must BOTH fire: nomask (a-c) and lateshift (the late-cell leg, threshold unchanged).
 *   U6  the rim vacuity guard reads rim cells walked in the record walk OR the late-cell arm;
 *       demandSync is a POSITIVE assertion (== 0); its HEAD half is a named N-A (grep 0 on HEAD).
 *       Must-fail: --control=demandwarm (the warm never closes, so a paint runs a demanded build).
 *   U7  absence is per CLAUSE: every skipped clause and every expired bounded wait writes a NAMED row
 *       (N-A on a tree whose waited symbols are asserted absent, INVALID everywhere else).
 *   ITEM 5 the census recount `recordBytesWalked` has a walk-iteration counter and an in-paint twin:
 *       in-paint iterations must be 0 on an arm with late misses; must-fail --control=walkinpaint.
 *       End of arm: recordBytesCached == harness-walked allocated strip bytes.
 *   ITEM 6 the per-draw source must-fail --control=twoghost (served mutation: ghost 2 also cyan).
 *   CHROME FLAGS LAW: every launch carries the four anti-occlusion/background flags.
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
  /* U8: the pair is a second load with ?disp=off; its check reads the census field `off` */
  { path: 'window.SwoobahXLPlay.__castS41().dispCache.off', clause: 'cached-vs-direct-pair', absent: 'na' },
  { path: 'window.SwoobahXLPlay.__s41Drawn', clause: 'per-paint-source', absent: 'na' },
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
if (CONTROL && !['rounding', 'shotsync', 'demandstick', 'strip', 'nomask', 'rimnomask', 'noservice', 'brokenwarm', 'lateshift', 'walkinpaint', 'demandwarm', 'twoghost', 'directnooff'].includes(CONTROL)) throw new Error('unknown --control ' + CONTROL);
/* CHROME FLAGS LAW (BRIEF-R19 section 2): printed per launch; a launch without all four is INVALID. */
const CHROME_FLAGS = ['--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'];
const cpuLoad = () => { try { return Number(execSync('powershell -NoProfile -Command "(Get-CimInstance Win32_Processor|Measure-Object -Property LoadPercentage -Average).Average"', { encoding: 'utf8' }).trim()); } catch (e) { return -1; } };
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
      /* ROUND 19 ITEM 1: the mask read answers true, and NOTHING else. The two counters live in the
       * mutated line itself; since round 19 the product's own QC record reads the raw mask, so the
       * three blit paths are the only callers and every count is a BLIT. */
      apply(
        "    return !!mask[i];",
        "    root.__s45NomaskReads = (root.__s45NomaskReads || 0) + 1;\n    if (!mask[i]) root.__s45NomaskBlankBlits = (root.__s45NomaskBlankBlits || 0) + 1;\n    return true;",
        kind + '-mask-read');
    }
    else if (kind === 'lateshift') {
      /* ROUND 19 ITEM 1: the r18 late-fill 1-px source shift, now its own arm (the late-cell leg). */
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
    else if (kind === 'walkinpaint') apply(
      "    var bytes = cw * ch * 4, budget = s41DispLateBudgetBytes();",
      "    var bytes = cw * ch * 4, budget = (s41DispRecordBytesWalk(), s41DispLateBudgetBytes());",
      kind);
    else if (kind === 'demandwarm') {
      /* U6 must-fail: a paint runs ONE demanded build. The warm never closes (so a paint may queue a
       * one-shot) and the budgeted shot drain is off (so only the next paint's demand can build it). */
      apply("  function s41DispWarmOpen() { return !s41DispWarmComplete(); }", "  function s41DispWarmOpen() { return true; }", kind + '-warm');
      apply("  function s41DispDrainShots() {", "  function s41DispDrainShots() { return; /* demandwarm mutant */", kind + '-drain');
    }
    else if (kind === 'twoghost') apply(
      "  var S41_GHOST_FIGURES = { 0: 'cyan', 1: 'violet' };",
      "  var S41_GHOST_FIGURES = { 0: 'cyan', 1: 'violet', 2: 'cyan' };",
      kind);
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
  const leaf = (path.match(/[A-Za-z_$][A-Za-z0-9_$]*$/) || [''])[0];
  const src = readFileSync(resolve(GAME, 'js', 'xlplay.js'), 'utf8');
  return src.split(leaf).length - 1;
}
async function probeDeclaredSymbols(page) {
  /* round 19: a path may call (`__castS41().dispCache.off`); a throw is 'broken', never absent */
  const rows = await page.evaluate((decls) => decls.map((d) => {
    let type = 'undefined';
    try { type = Function('return typeof ' + d.path)(); } catch (e) { type = 'broken:' + e.message; }
    return { ...d, type, present: type !== 'undefined' && !type.startsWith('broken:') };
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
const utc = () => new Date().toISOString();
report.waitRows = []; report.naRows = [];
/* U7: one named row per skipped clause (clause, symbol, typeof, grep count on the served tree). A
 * symbol the source carries but the page cannot reach is BROKEN (RED), never absent. */
function naRow(cast, clause, symbol, type) {
  const n = { utc: utc(), cast, clause, symbol, typeof: type, grepCount: sourceCount(symbol), status: 'N-A asserted absence' };
  if (n.grepCount > 0) { n.status = 'RED present-in-source'; report.failures.push(`clause ${clause}: ${symbol} typeof ${type} in page but grep ${n.grepCount} in the served source - broken, not absent`); }
  report.naRows.push(n); report.absences.push(n); console.log('N-A', JSON.stringify(n));
  return n;
}
/* U7 / fable item 1: every bounded wait writes a NAMED row on expiry - N-A when every symbol the
 * waited state reads is asserted absent (grep 0 on the served tree), INVALID everywhere else. A
 * bare puppeteer throw is a crash, and a crash is not an absence. */
async function boundedWait(page, expr, ms, cast, clause, symbols) {
  try { await page.waitForFunction(expr, { timeout: ms }); return true; }
  catch (e) {
    const syms = (symbols || []).map((p) => ({ path: p, grep: sourceCount(p) }));
    const absent = syms.length > 0 && syms.every((q) => q.grep === 0);
    const row = { utc: utc(), cast, clause, expr, timeoutMs: ms, symbols: syms, status: absent ? 'N-A asserted absence (bounded wait expired)' : 'INVALID bounded wait expired', error: String(e && e.message || e).split('\n')[0] };
    report.waitRows.push(row); console.log('WAIT-EXPIRED', JSON.stringify(row));
    if (absent) report.absences.push(row); else report.failures.push(`INVALID: bounded wait expired (${cast} clause ${clause}): ${expr}`);
    return false;
  }
}
/* U7: a census clause reads its field; an absent field is a named N-A row, never a RED and never a skip */
function censusClause(cast, census, field, failWhen, msg) {
  if (!census) return;
  if (typeof census[field] === 'undefined') { naRow(cast, 'census.' + field, field, 'undefined'); return; }
  if (failWhen(census[field])) report.failures.push(msg(census[field]));
}
/* HARD LAW: the SERVED /js/xlplay.js md5 is fetched over HTTP and asserted at EVERY launch */
async function launchRow(extra, args) {
  const httpMd5 = md5(Buffer.from(await (await fetch('http://127.0.0.1:' + PORT + '/js/xlplay.js', { cache: 'no-store' })).arrayBuffer()));
  if (httpMd5 !== EXPECTED_MD5) { report.failures.push(`INVALID: served md5 ${httpMd5} != ${EXPECTED_MD5} at launch ${JSON.stringify(extra)}`); throw new Error(`served md5 ${httpMd5} != ${EXPECTED_MD5}`); }
  const row = { utc: utc(), treeMd5: servedMd5G, servedMd5AssertedThisLaunch: httpMd5, chromeExeBeforeLaunch: chromeCount(), cpuLoad: cpuLoad(), osDisplays: displays(), chromeArgs: args,
    chromeFlagsOk: CHROME_FLAGS.every((f) => args.includes(f)), ...extra };
  if (!row.chromeFlagsOk) report.failures.push('INVALID: launch without the Chrome flags law ' + JSON.stringify(extra));
  report.launches.push(row); console.log('LAUNCH', JSON.stringify({ ...row, osDisplays: undefined }));
  return row;
}
const probeHz = (page) => page.evaluate(() => new Promise((resolve) => { const raf = window.__rafReal || window.requestAnimationFrame; const d = []; let l = 0; function f(t) { if (l) d.push(t - l); l = t; if (d.length < 60) raf(f); else { d.sort((a, b) => a - b); const m = d[d.length >> 1]; resolve({ medianDeltaMs: +m.toFixed(2), hz: Math.round(1000 / m) }); } } raf(f); setTimeout(() => resolve({ medianDeltaMs: null, hz: null, note: 'rAF held' }), 3000); }));
const SERVED_KINDS = ['demandstick', 'strip', 'nomask', 'lateshift', 'rimnomask', 'noservice', 'brokenwarm', 'walkinpaint', 'demandwarm', 'twoghost'];
const DESKTOP_ARGS = ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run', ...CHROME_FLAGS];
const PHONE_ARGS = ['--window-size=520,1000', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run', ...CHROME_FLAGS];
let servedMd5G = null;

/* One pinned 12-key capture. mode 'cached': paint once and throw away, fill the population through
 * the product's own warm, wait the queue out, paint (round 13). mode 'direct' (the ?disp=off load):
 * paint once and throw away, paint again - the same number of product paints before the capture,
 * and the rounding must-fail patches drawImage around the DIRECT capture only. */
async function paintKey(page, st, camMs, mode, controlRounding) {
  return page.evaluate(async (st, camMs, mode, controlRounding) => {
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
          rect: x.rect ? x.rect.map((v) => Math.round(v * 1000) / 1000) : null,
          disp: x.disp ? [x.disp.cellW, x.disp.cellH, !!x.disp.rim] : null,
          displaySource: x.displaySource === undefined ? '(absent)' : x.displaySource, displayServed: !!x.displayServed } : null);
      }
      return { b64: btoa(s), drawn, w: cv.width, h: cv.height };
    };
    await paint();
    if (mode === 'cached') {
      for (let t = 0; t < 80; t++) {
        if (P.__s41DispWarm) P.__s41DispWarm(true);
        let c = null;
        try { c = P.__castS41().dispCache; } catch (e) { c = null; }
        if (!c || (c.building === 0 && c.queued === 0 && (c.fillQueued || 0) === 0)) break;
        await new Promise((r) => setTimeout(r, 20));
      }
    }
    let patched = null;
    if (mode === 'direct' && controlRounding) {
      /* MUST-FAIL: one rounding difference, in the DIRECT arm only */
      patched = CanvasRenderingContext2D.prototype.drawImage;
      const orig = patched;
      CanvasRenderingContext2D.prototype.drawImage = function (img, a1, a2, a3, a4, a5, a6, a7, a8) {
        if (arguments.length === 9 && a7 < 100) return orig.call(this, img, a1, a2, a3, a4, Math.floor(a5) + 0.5, Math.floor(a6) + 0.5, a7, a8);
        return orig.apply(this, arguments);
      };
    }
    const shot = await paint();
    if (patched) CanvasRenderingContext2D.prototype.drawImage = patched;
    const c = (function () { try { return P.__castS41().dispCache; } catch (e) { return null; } })();
    return { shot, census: c ? { off: c.off, built: c.built, builtEver: c.builtEver, building: c.building, queued: c.queued,
            oneShotQueued: c.oneShotQueued, syncBuilds: c.syncBuilds, demandSync: c.demandSync,
            demandFailed: c.demandFailed, demandMsMax: c.demandMsMax, demandCapped: c.demandCapped,
            decodeRejected: c.decodeRejected, decodeRetried: c.decodeRetried, decodeDead: c.decodeDead,
            scratchBlits: c.scratchBlits, rimScratchBlits: c.rimScratchBlits, copyCells: c.copyCells,
            rimRecords: c.rimRecords, rimUnproved: c.rimUnproved, rimDeferred: c.rimDeferred,
            evictBy: c.evictBy, keysCap: c.keysCap,
            fillsInPaint: c.fillsInPaint, buildFillsInPaint: c.buildFillsInPaint,
            fillsOffPaint: c.fillsOffPaint, fillQueued: c.fillQueued, fillSlices: c.fillSlices,
            fillSliceMsMax: c.fillSliceMsMax, directCells: c.directCells, cellFills: c.cellFills,
            rimCellFills: c.rimCellFills, noMask: c.noMask,
            inBlit: c.inBlit, inDemandBuild: c.inDemandBuild,
            prewarmKeys: c.prewarmKeys, bucketRatio: c.levers && c.levers.bucketRatio, totalMb: c.totalMb,
            recordBytesCached: c.recordBytesCached, recordBytesWalked: c.recordBytesWalked,
            recordByteSheetWalkIters: c.recordByteSheetWalkIters, recordByteWalkItersInPaint: c.recordByteWalkItersInPaint,
            lateHits: c.lateHits, lateEvicted: c.lateEvicted,
            paintSeq: c.paintSeq } : null };
  }, st, camMs, mode, controlRounding);
}
/* Load one board for `cast` and bring it to the pinned-round state. Returns null (with a NAMED row)
 * when a bounded wait expires. `held` holds rAF and requestIdleCallback from document start. */
async function openBoard(cast, viewportTag, query, kinds, held) {
  const row = await launchRow({ cast, viewport: viewportTag, query, kinds, held: !!held }, DESKTOP_ARGS);
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false, protocolTimeout: 600000,
    args: [...DESKTOP_ARGS] /* copy: puppeteer rewrites --disable-features in place */, defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await installHarnessKernel(page);
  if (held) await page.evaluateOnNewDocument(() => {
    /* harness SCHEDULER control, not product state: the off-paint slice cannot run until released */
    window.__heldIdle = []; window.__idleHold = true; const realIC = window.requestIdleCallback ? window.requestIdleCallback.bind(window) : null;
    window.requestIdleCallback = (cb, o) => { if (window.__idleHold || !realIC) { window.__heldIdle.push(cb); return window.__heldIdle.length; } return realIC(cb, o); };
    window.__releaseIdle = () => { window.__idleHold = false; const q = window.__heldIdle.splice(0); for (const cb of q) { try { cb({ didTimeout: true, timeRemaining: () => 0 }); } catch (e) { /* product owns its errors */ } } return q.length; };
    window.__rafReal = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = () => 0;
  });
  row.mutantMd5 = await installMutant(page, kinds);
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=' + cast + '&drawn=on' + query, { waitUntil: 'load' });
  const ok = await boundedWait(page, 'window.BOARD_XL_READY === true', 60000, cast, 'board-ready', ['BOARD_XL_READY'])
    && await boundedWait(page, 'window.SwoobahBoardXL.pelletsReady()', 60000, cast, 'pellets-ready', ['pelletsReady'])
    && await boundedWait(page, 'window.SwoobahXLPlay.__artReady().all', 120000, cast, 'art-ready', ['__artReady'])
    && (held || await boundedWait(page, 'window.SwoobahXLPlay.__warmReady().ghosts > 0', 60000, cast, 'warm-ready', ['__warmReady']))
    /* U8 (two loads must paint the SAME state): every ghost warm copy (4 colours x 4 facings) is loaded
     * and the warm census is stable, so the lava-bounce copy cannot differ between the cached and the
     * direct load. Measured 12:55:58Z on the s38 cast before this wait: 9 of 12 keys 29-189 LSB apart
     * at the ghost boxes across the two loads. A stricter READINESS wait, not a gate. Not in the held
     * (record-key) loads: there rAF is held from document start, the warm copies load on paints, and
     * that arm reads only ghost 0's s41 box, identically held in both loads. */
    && (held || await boundedWait(page, '(function(){var w=window.SwoobahXLPlay.__warmReady();var k=JSON.stringify(w);if(w.ghosts<16){window.__s45WarmK=null;return false;}var t=performance.now();if(window.__s45WarmK!==k){window.__s45WarmK=k;window.__s45WarmT=t;return false;}return t-window.__s45WarmT>500;})()', 60000, cast, 'warm-complete-stable', ['__warmReady']));
  if (!ok) { row.status = 'INVALID wait expired'; await browser.close(); browser = null; return null; }
  if (held) row.displayRefresh = await probeHz(page);   /* rAF is held for the product; the probe uses the real rAF */
  return { page, errs, row };
}

try {
  srv = null; await up();
  const served=Buffer.from(await (await fetch('http://127.0.0.1:'+PORT+'/js/xlplay.js')).arrayBuffer()); const servedMd5=md5(served); if(servedMd5!==EXPECTED_MD5)throw new Error(`served md5 ${servedMd5} != ${EXPECTED_MD5}`);
  servedMd5G = servedMd5; report.servedMd5 = servedMd5;
  const kindsFor = (k) => SERVED_KINDS.includes(k) ? [k] : [];
  for (const cast of CASTS) {
    /* ---------------- LOAD A: CACHED ---------------- */
    const query = (CONTROL === 'shotsync' || CONTROL === 'demandstick') ? '&shotsync=on' : '';
    let A = await openBoard(cast, 'desktop-cached', query, kindsFor(CONTROL), false);
    if (!A) { report.casts[cast] = { status: 'INVALID wait expired (cached load)' }; continue; }
    let page = A.page;
    const symbolRows = await probeDeclaredSymbols(page); report.symbolRows[cast] = symbolRows;
    for (const row of symbolRows) console.log('SYMBOL', cast, row.clause, row.path, 'typeof='+row.type, 'grep='+row.grepCount);
    const requiredMissing = symbolRows.filter((r) => !r.present && r.absent === 'required');
    for (const row of requiredMissing) report.failures.push(`declared required symbol absent: ${row.path} clause=${row.clause} grep=${row.grepCount}`);
    const symOk = (clause) => { const r = symbolRows.find((q) => q.clause === clause); return !r || r.present; };
    let s41Here = cast === 's41';
    if (cast === 's41') {
      /* U7 PER CLAUSE: an absent symbol N-As its OWN clause; the cast continues. A symbol that the
       * source carries but the page cannot reach is BROKEN (RED). */
      for (const row of symbolRows.filter((r) => !r.present && r.absent === 'na')) naRow(cast, row.clause, row.path, row.type);
      if (!symOk('s41-census')) { s41Here = false; s41ProductAvailable = false; }
      else if (!await boundedWait(page, 'window.SwoobahXLPlay.__castS41().ready', 120000, cast, 's41-ready', ['__castS41'])) { s41Here = false; }
    }
    A.row.displayRefresh = await probeHz(page);
    await sleep(1000);
    await page.evaluate('window.pinDrift(0)');
    await sleep(300);
    if (s41Here) {
      let warmBroken = null;
      if (symOk('record-and-late-warm')) {
        try { await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)'); }
        catch (e) { warmBroken = String(e && e.message || e).split('\n')[0]; }
      }
      if (warmBroken !== null) {
        const row = { cast, clause: 'record-and-late-warm', symbol: 'window.SwoobahXLPlay.__s41DispWarm', status: 'RED present-and-broken', error: warmBroken };
        report.presentBroken = (report.presentBroken || []).concat([row]);
        report.failures.push('declared symbol PRESENT-AND-BROKEN: window.SwoobahXLPlay.__s41DispWarm threw on ' + cast + ': ' + warmBroken);
        console.log('PRESENT-AND-BROKEN', JSON.stringify(row));
        s41ProductAvailable = false;
        report.casts[cast] = { status: 'RED present-and-broken', symbols: symbolRows, errs: A.errs };
        await browser.close(); browser = null; continue;
      }
      /* round 13: and nothing left WANTED - `fillQueued` is the off-paint fill queue */
      await boundedWait(page, '(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0&&(c.fillQueued||0)===0);})()', 120000, cast, 'warm-drain', ['fillQueued']);
    }
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await boundedWait(page, 'window.SwoobahXLPlay.roundRunning()', 15000, cast, 'round-running', ['roundRunning']);
    await sleep(400);
    await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
    await sleep(250);
    const cachedShots = {};
    for (const cam of CAMS) for (const f of PICK) cachedShots['cam' + cam + '-f' + f] = await paintKey(page, trace[f], cam, 'cached', false);

    /* ---- S45 ROUND 11: THE ALL-CELLS PASS (verify-r10 blocker 1) ---------------------------
     * Every FILLED cell of every record in the warm cache. ROUND 19: the harness writes nothing into
     * product state - no cleared cell, no bypassed mask: an unfilled cell is never a raster. */
    let cells = null;
    if (s41Here && symOk('record-and-late-enumeration')) {
      await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
      await boundedWait(page, '(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', 120000, cast, 'walk-drain', ['building']);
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
          const rec = window.SwoobahCastS41.__sheets()[fig][clip][skin];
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
              if (d.cells && !d.cells[i]) { out.skipped += 1; continue; }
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
      if (cells.records > 2) report.failures.push('s41 all-cells: ' + cells.records + ' records walked under shipped S41_DISP_RECORDS_MAX=2');
    }
    /* ROUND 16: THE PATH THAT SHIPS. Every resident late ImageBitmap vs the harness kernel.
     * U7: a tree with no late cache (dispLate grep 0) writes a named N-A row for this clause. */
    let late = null;
    if (s41Here) {
      if (sourceCount('dispLate') === 0) naRow(cast, 'late-cell arm', 'dispLate', 'undefined');
      else {
        late = await page.evaluate(() => {
          const sh=window.SwoobahCastS41.__sheets();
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
      /* U6: the rim vacuity guard reads rim cells walked in the record walk OR in the late-cell arm */
      if (cells) { if (!cells.rimCells && !(late && late.rim > 0)) report.failures.push('s41: no RIM cells were walked in the record walk ('+cells.rimCells+') or the late-cell arm ('+(late?late.rim:'n/a')+') - the rim half of the law is vacuous'); }
    }
    /* ITEM 5 end of arm (MINOR 5): the cached record budget equals the harness-walked ALLOCATED strip bytes */
    let budget = null;
    if (s41Here) {
      budget = await page.evaluate(() => { let c = null; try { c = window.SwoobahXLPlay.__castS41().dispCache; } catch (e) { return null; }
        const sh = window.SwoobahCastS41.__sheets(); let walked = 0, strips = 0;
        for (const fig in sh) for (const clip in sh[fig]) for (const skin in sh[fig][clip]) { const rec = sh[fig][clip][skin];
          for (const d of (rec && rec.disp) || []) { if (!d || d.evicted) continue; if (d.img) { walked += d.cellW * rec.frames * d.cellH * 4; strips++; } if (d.rim) { walked += d.rimW * rec.frames * d.rimH * 4; strips++; } } }
        return { recordBytesCached: c.recordBytesCached, recordBytesWalkedProduct: c.recordBytesWalked, harnessWalkedAllocated: walked, strips,
          walkIters: c.recordByteSheetWalkIters, walkItersInPaint: c.recordByteWalkItersInPaint, directCells: c.directCells, directRimCells: c.directRimCells }; });
      report.recordBudget = budget; console.log('record budget (ITEM 5):', JSON.stringify(budget));
      if (budget) {
        censusClause(cast, budget, 'recordBytesCached', (v) => v !== budget.harnessWalkedAllocated, (v) => `ITEM 5: recordBytesCached ${v} != harness-walked allocated strip bytes ${budget.harnessWalkedAllocated} (${budget.strips} strips)`);
        const lateMisses = (budget.directCells || 0) + (budget.directRimCells || 0);
        if (typeof budget.walkItersInPaint === 'undefined') naRow(cast, 'ITEM 5 walk in paint', 'recordByteWalkItersInPaint', 'undefined');
        else if (lateMisses > 0 && budget.walkItersInPaint !== 0) report.failures.push(`ITEM 5: record-byte sheet-walk iterations inside a paint ${budget.walkItersInPaint} on an arm with ${lateMisses} late misses (must be 0)`);
        else if (!(lateMisses > 0)) report.failures.push('INVALID: ITEM 5 in-paint walk line read on an arm with 0 late misses');
      }
    }
    if (A.errs.length) report.failures.push(cast + ' cached load: ' + A.errs.length + ' page error(s): ' + A.errs.join(' | '));
    const lateshiftLate = late;
    await browser.close(); browser = null;

    /* ---------------- LOAD B: DIRECT (U8) ---------------- */
    const directQuery = (CONTROL === 'directnooff' ? '' : '&disp=off') + query;
    const Bd = await openBoard(cast, 'desktop-direct', directQuery, kindsFor(CONTROL), false);
    const keys = {};
    let directCensus = null;
    if (!Bd) report.failures.push(`INVALID: ${cast} direct load did not come up - the cached-vs-direct pair was not measured`);
    else {
      page = Bd.page;
      if (cast === 's41' && s41Here) await boundedWait(page, 'window.SwoobahXLPlay.__castS41().ready', 120000, cast, 's41-ready-direct', ['__castS41']);
      Bd.row.displayRefresh = await probeHz(page);
      await sleep(1000);
      await page.evaluate('window.pinDrift(0)');
      await sleep(300);
      await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
      await boundedWait(page, 'window.SwoobahXLPlay.roundRunning()', 15000, cast, 'round-running-direct', ['roundRunning']);
      await sleep(400);
      await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
      await sleep(250);
      for (const cam of CAMS) for (const f of PICK) {
        const key = 'cam' + cam + '-f' + f;
        const d = await paintKey(page, trace[f], cam, 'direct', CONTROL === 'rounding');
        directCensus = d.census;
        const c = cachedShots[key];
        const A2 = Buffer.from(c.shot.b64, 'base64'), Bb = Buffer.from(d.shot.b64, 'base64');
        W = c.shot.w; H = c.shot.h;
        /* U8: the two loads must paint the SAME key - same figure, clip, frame and destination rect */
        const same = (a, b) => JSON.stringify((a || []).map((x) => x && [x.fig, x.clip, x.frame, x.rect && x.rect.map((v) => Math.round(v))])) === JSON.stringify((b || []).map((x) => x && [x.fig, x.clip, x.frame, x.rect && x.rect.map((v) => Math.round(v))]));
        const sameKey = same(c.shot.drawn, d.shot.drawn) && c.shot.w === d.shot.w && c.shot.h === d.shot.h;
        const dd = diffBuf(A2, Bb);
        const served = (x) => !!(x && (x.displaySource !== '(absent)' ? x.displayServed : x.disp));
        const servedFromRecord = (c.shot.drawn || []).filter(served).length;
        const directUsedRecord = (d.shot.drawn || []).filter(served).length;
        keys[key] = { px: dd.px, max: dd.max, bbox: dd.bbox, cachedMd5: md5(A2), directMd5: md5(Bb), sameKey,
          servedFromRecord, directUsedRecord, cachedDrawn: c.shot.drawn, directDrawn: d.shot.drawn, census: c.census, directCensusOff: d.census && d.census.off };
        if (!sameKey) report.failures.push(`INVALID: ${cast} ${key}: the cached and direct loads painted a different figure/clip/frame/rect (U8: never skipped)`);
        if (dd.max >= S38_MAX_DELTA_FLOOR) report.failures.push(cast + ' ' + key + ': max |delta| ' + dd.max + ' over ' + dd.px + ' px (floor ' + S38_MAX_DELTA_FLOOR + '), bbox ' + JSON.stringify(dd.bbox));
        else if (dd.max > 0) (report.lsbNotes = report.lsbNotes || []).push(cast + ' ' + key + ': max |delta| ' + dd.max + ' over ' + dd.px + ' px - the read-back class, inside the law, recorded so its rate is visible');
        if (directUsedRecord > 0) report.failures.push(cast + ' ' + key + ': the DIRECT arm still used a record (' + directUsedRecord + ')');
        console.log(cast, key, 'px', dd.px, 'max', dd.max, 'display-cache-served', servedFromRecord, 'direct-cache-served', directUsedRecord, 'sameKey', sameKey);
      }
      if (Bd.errs.length) report.failures.push(cast + ' direct load: ' + Bd.errs.length + ' page error(s): ' + Bd.errs.join(' | '));
      await browser.close(); browser = null;
    }
    /* U8: the old :477 check now reads the census field `off` in BOTH loads */
    if (cast === 's41' && s41Here) {
      const cachedOff = cachedShots['cam0-f0'] && cachedShots['cam0-f0'].census ? cachedShots['cam0-f0'].census.off : undefined;
      const directOff = directCensus ? directCensus.off : undefined;
      report.dispOff = { cachedOff, directOff, directQuery };
      if (typeof cachedOff === 'undefined' && typeof directOff === 'undefined') naRow(cast, 'cached-vs-direct-pair', 'dispCache.off', 'undefined');
      else {
        if (directOff !== true) report.failures.push(cast + ': dispCache.off is ' + directOff + ' in the DIRECT load - the DIRECT arm is not forced (U8: must be true)');
        if (cachedOff !== false) report.failures.push(cast + ': dispCache.off is ' + cachedOff + ' in the CACHED load (must be false)');
      }
    }
    const last = keys['cam3750-f89'] || keys[Object.keys(keys).pop()];
    const census = (cachedShots['cam3750-f89'] || {}).census;
    const recordKeys = Object.values(keys).filter((k) => k.servedFromRecord > 0).length;
    if (cast === 's41' && s41Here) {
      if (symOk('per-paint-source') && !recordKeys) report.failures.push('s41: no key was served from EITHER the late display cache or a full record — the agreement test is vacuous');
      if (census) {
        censusClause(cast, census, 'demandFailed', (v) => v !== 0, (v) => 's41 census: demandFailed ' + v + ' (must be 0)');
        censusClause(cast, census, 'demandMsMax', (v) => v > DEMAND_MS_CEIL, (v) => 's41 census: demandMsMax ' + v + ' ms > ' + DEMAND_MS_CEIL);
        censusClause(cast, census, 'syncBuilds', (v) => v !== 0, (v) => 's41 census: syncBuilds ' + v + ' (must be 0)');
        censusClause(cast, census, 'inBlit', (v) => v !== false, (v) => 's41 census: inBlit is ' + v + ' between paints — the blit guard was stranded');
        censusClause(cast, census, 'inDemandBuild', (v) => v !== false, (v) => 's41 census: inDemandBuild is ' + v + ' between paints — the syncBuilds exemption is stuck and the counter is blind');
        /* U6: demandSync is a POSITIVE assertion under B2 (read-only paint): == 0. HEAD half: named N-A. */
        censusClause(cast, census, 'demandSync', (v) => v !== 0, (v) => 's41 census: demandSync ' + v + ' - a demanded build ran inside a paint (U6: must be 0 under the read-only paint)');
        censusClause(cast, census, 'decodeDead', (v) => v > 0, (v) => 's41 census: decodeDead ' + v + ' - a sheet used up every decode retry on a clean run');
        if (!CONTROL) censusClause(cast, census, 'scratchBlits', (v) => !(v > 0), () => 's41 census: scratchBlits 0 - the DIRECT arm never went through the kernel, so the agreement test is vacuous');
        censusClause(cast, census, 'building', (v) => v !== 0, (v) => 's41 census: building ' + v + ' between paints - a build claim was stranded');
        /* S45 round 13: THE RULE THE FILL RESTS ON (fillsInPaint must be 0); a tree that carries the
         * name but cannot report it is RED; a tree without it (grep 0) is a named N-A (U7). */
        censusClause(cast, census, 'fillsInPaint', (v) => typeof v !== 'number' || v !== 0, (v) => typeof v !== 'number' ? 's41 census: this tree does not count fillsInPaint - the off-paint fill rule cannot be gated on it' : 's41 census: fillsInPaint ' + v + ' (must be 0 - a lazy cell fill ran inside a paint)');
        if (typeof census.fillQueued === 'number' && census.fillQueued !== 0) report.failures.push('s41 census: fillQueued ' + census.fillQueued + ' after the warm - the walk may have read a sparse population');
      } else report.failures.push('s41: no census');
    }
    report.casts[cast] = { keys, census, recordKeys, cells, late, budget, cachedErrs: A.errs, cachedLaunch: A.row };
    if (cast === 's41' && CONTROL === 'lateshift') {
      /* ITEM 1 split, arm 2 of 2: the r18 :644 late-cell leg, threshold unchanged */
      const lateRed = lateshiftLate ? lateshiftLate.ge2 : 0;
      report.lateshiftCoverage = { lateRed, lateCells: lateshiftLate ? lateshiftLate.cells : 0 };
      console.log('lateshift-control coverage:', lateRed, 'late cell(s) >= floor');
      if (lateRed < 1) report.failures.push('lateshift control must reach > 0 late cells (the late-cell leg of the r18 :644 conjunction)');
    }

    /* ---------------- THE RECORD-KEY ARM (ITEM 1, ITEM 6) ---------------- */
    if (cast === 's41' && s41Here) await recordKeyArm(cast);
  }
  /* ---- S45 ROUND 12: THE PHONE ARM (verify-r11 finding 6) -------------------------------------
   * U5: this is NOT R1 (retired). It compares the product body draw with the harness kernel at
   * offset 0 on the same canvas class; it stays a gate (add-only), and since round 19 it runs on
   * HEAD too (U7), with widths printed per key. */
  if (CASTS.includes('s41') && (!CONTROL || CONTROL === 'nomask' || CONTROL === 'lateshift' || CONTROL === 'rimnomask')) {
    const phoneLaunch = await launchRow({ cast: 's41', viewport: 'phone' }, PHONE_ARGS);
    browser = await puppeteer.launch({ executablePath: CHROME, headless: false, protocolTimeout: 600000, args: [...PHONE_ARGS], defaultViewport: null });
    const page = (await browser.pages())[0];
    const perrs = []; page.on('pageerror', (e) => perrs.push(e.message));
    await installHarnessKernel(page);
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
    const ok = await boundedWait(page, 'window.BOARD_XL_READY === true', 60000, 's41', 'phone-body board-ready', ['BOARD_XL_READY'])
      && await boundedWait(page, 'window.SwoobahXLPlay.__artReady().all', 120000, 's41', 'phone-body art-ready', ['__artReady'])
      && await boundedWait(page, 'window.SwoobahXLPlay.__castS41().ready', 120000, 's41', 'phone-body s41-ready', ['__castS41']);
    if (ok) {
      phoneLaunch.displayRefresh = await probeHz(page);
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
          out.cells.push({ fig: x.figure, clip: x.clip, frame: x.frame, w: w, h: h, rectW: x.rect[2], rectH: x.rect[3], px: px, max: mx });
        }
        return out;
      })()`);
      const worst = phone.cells.reduce((m, c) => Math.max(m, c.max), 0);
      console.log('phone arm:', phone.cells.length, 'body cells, dpr', phone.dpr, '| max |delta| vs the kernel', worst,
        '| records retained on the phone', phone.records, '| widths', phone.cells.map((c) => c.fig + '/' + c.clip + '#' + c.frame + ' ' + c.w + 'x' + c.h + ' (rect ' + c.rectW + 'x' + c.rectH + ')').join(', '));
      if (!phone.cells.length) report.failures.push('phone arm: no ghost body cell was measured - the arm is vacuous');
      if (worst > PHONE_LSB_MAX) report.failures.push('phone arm: screen-context body resample vs the kernel max |delta| ' + worst + ' (stated bound ' + PHONE_LSB_MAX + ')');
      if (phone.records > 0) report.failures.push('phone arm: ' + phone.records + ' blit(s) were served from a RECORD on the phone - s41DispWants must retain none there');
      report.phone = { dpr: phone.dpr, lsbMax: PHONE_LSB_MAX, worst, records: phone.records, cells: phone.cells, errs: perrs };
    }
    if (perrs.length) report.failures.push('phone arm: ' + perrs.length + ' page error(s): ' + perrs.join(' | '));
    await browser.close(); browser = null;
  }
  /* R2/R6: a separate forced-cacheable phone-width arm (forcewant, a served product mutation). U7:
   * it runs on HEAD when the forcewant anchor is character-identical there; a tree without resident
   * rim strips or late bitmaps writes a named N-A row. ITEM 1 split: the phone-rim leg is a late /
   * fill shift, so it is gated under lateshift and rimnomask (r18 gated it under nomask). */
  if (CASTS.includes('s41') && (!CONTROL || CONTROL === 'nomask' || CONTROL === 'lateshift' || CONTROL === 'rimnomask')) {
    const launch = await launchRow({ cast: 's41', viewport: 'phone-forced-cacheable-rim' }, PHONE_ARGS);
    browser = await puppeteer.launch({ executablePath: CHROME, headless: false, protocolTimeout: 600000, args: [...PHONE_ARGS], defaultViewport: null });
    const page = (await browser.pages())[0];
    const perrs = []; page.on('pageerror', (e) => perrs.push(e.message));
    await installHarnessKernel(page);
    let rimKinds = ['forcewant'];
    if (CONTROL === 'lateshift' || CONTROL === 'rimnomask') rimKinds = ['forcewant', 'rimnomask'];
    else if (CONTROL === 'nomask') rimKinds = ['forcewant', 'nomask'];
    try { launch.mutantMd5 = await installMutant(page, rimKinds); }
    catch (e) { launch.mutantMd5 = null; naRow('s41', 'phone-forced-cacheable-rim (forcewant anchor)', 's41DispWants', 'anchor absent: ' + String(e.message)); }
    if (launch.mutantMd5) {
      await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
      await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
      const ok = await boundedWait(page, 'window.BOARD_XL_READY === true', 60000, 's41', 'phone-rim board-ready', ['BOARD_XL_READY'])
        && await boundedWait(page, 'window.SwoobahXLPlay.__artReady().all', 120000, 's41', 'phone-rim art-ready', ['__artReady'])
        && await boundedWait(page, 'window.SwoobahXLPlay.__castS41().ready', 120000, 's41', 'phone-rim s41-ready', ['__castS41']);
      if (ok) {
        launch.displayRefresh = await probeHz(page);
        await page.evaluate('(function(){var P=window.SwoobahXLPlay;P.startRound();P.__pinClock(8000);})()');
        await sleep(800);
        await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
        await boundedWait(page, '(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c&&c.building===0&&c.queued===0&&(c.fillQueued||0)===0;})()', 120000, 's41', 'phone-rim warm-drain', ['fillQueued']);
        if (sourceCount('residentCells') > 0) for (let q=0;q<120;q++) {
          const n=await page.evaluate(() => {const P=window.SwoobahXLPlay;P.__s41DispWarm&&P.__s41DispWarm(true);const c=P.__castS41().dispCache;return c&&c.residentCells?c.residentCells.rim:0;});
          if(n>0)break; await sleep(100);
        }
        await page.evaluate('(function(){if(window.pinDrift)window.pinDrift(0);window.requestAnimationFrame=function(){return 0;};})()');
        const rim = await page.evaluate(() => {
          const sh=window.SwoobahCastS41.__sheets();
          const out={keys:0,cells:0,differing:0,max:0,worst:[],widths:[]};
          for(const fig in sh)for(const clip in sh[fig])for(const skin in sh[fig][clip]){
            const rec=sh[fig][clip][skin],list=rec&&rec.disp;
            for(let z=0;list&&z<list.length;z++){
              const d=list[z];if(!d||!d.rim||!d.rimCells)continue;out.keys++;out.widths.push(fig+'/'+clip+'/'+skin+' rec '+d.rimW+'x'+d.rimH);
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
              const wh=parts[1].split('x'),w=+wh[0],h=+wh[1],f=+parts[2];out.keys++;out.widths.push(fig+'/'+clip+'/'+skin+' late '+w+'x'+h+'#'+f);
              const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(e.bmp,0,0);
              const A=g.getImageData(0,0,w,h).data;const K=window.__s45Kernel(1,rec,f,w,h).getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
              let px=0,mx=0;for(let q=0;q<A.length;q+=4){let dd=0;for(let c=0;c<4;c++){const v=Math.abs(A[q+c]-K[q+c]);if(v>dd)dd=v;}if(dd){px++;if(dd>mx)mx=dd;}}
              out.cells++;if(mx)out.differing++;if(mx>out.max)out.max=mx;if(mx&&out.worst.length<8)out.worst.push({fig,clip,skin,late:key,px,max:mx});
              if(out.cells>=24)return out;
            }
          }
          return out;
        });
        console.log('phone resident rim arm:',rim.keys,'key(s),',rim.cells,'filled cells,',rim.differing,'differing, max',rim.max,'| widths',rim.widths.slice(0,24).join(', '));
        const rimAbsent = sourceCount('rimCells') === 0 && sourceCount('dispLate') === 0;
        if ((!rim.keys || !rim.cells) && rimAbsent) naRow('s41', 'phone-rim LSB (resident rim strips / late bitmaps)', 'rimCells', 'undefined');
        else {
          if(!rim.keys||!rim.cells)report.failures.push('phone rim arm: no resident rim key/cell was compared - the forced-cacheable arm is vacuous');
          const phoneRimLsbFired = rim.max > LSB_MAX;
          if(phoneRimLsbFired)report.failures.push('phone rim arm: resident rim bitmap vs harness reference max |delta| '+rim.max+' (must be <= '+LSB_MAX+')');
          if((CONTROL==='lateshift'||CONTROL==='rimnomask')&&!phoneRimLsbFired)report.failures.push('INVALID: phone-rim LSB line did not fire under its own control');
          if((CONTROL==='lateshift'||CONTROL==='rimnomask')&&rim.differing<1)report.failures.push('lateshift control did not move any resident phone rim cell through the product fill path');
          report.phoneRim={rim,lsbLine:{fired:phoneRimLsbFired,bound:LSB_MAX},errs:perrs,mutantMd5:launch.mutantMd5};
        }
        if(CONTROL==='lateshift'){
          const lateRed=report.casts.s41&&report.casts.s41.late&&report.casts.s41.late.ge2>0;
          if(!lateRed)report.failures.push('lateshift control did not make the late-cell arm RED');
        }
      }
    }
    if(perrs.length)report.failures.push('phone rim arm: '+perrs.length+' page error(s): '+perrs.join(' | '));
    await browser.close(); browser=null;
  }
  report.verdict = report.failures.length ? 'RED' : (report.absences.length ? 'GREEN-with-N-A' : 'GREEN');
  writeFileSync(resolve(OUT, 'dispagree' + (CONTROL ? '-control-' + CONTROL : '') + '.json'), JSON.stringify(report, null, 2));
  console.log('--- _probe-dispagree', report.verdict, CONTROL ? '(control=' + CONTROL + ')' : '', '--- named N-A rows', report.naRows.length, 'wait rows', report.waitRows.length);
  for (const n of report.naRows) console.log('  N-A', n.clause, n.symbol, 'typeof=' + n.typeof, 'grep=' + n.grepCount, n.status);
  for (const f of report.failures) console.log('  FAIL', f);
  if (report.verdict === 'RED') process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (srv) srv.kill();
}

/* ITEM 1 / ITEM 6: THE RECORD-KEY ARM. Pinned keys that a RECORD serves, sampled on paints before
 * that record's fill drains. Both loads hold rAF and requestIdleCallback from document start, so the
 * product paints only when this harness paints and its off-paint slice cannot run between the
 * record landing and the synchronous sample loop. The DIRECT load (?disp=off, same served md5, same
 * states) supplies the reference raster for every key (U8). */
async function recordKeyArm(cast) {
  const RK_T0 = 24000, RK_N = 30;
  const sample = async (mode) => {
    const q = mode === 'cached' ? '' : (CONTROL === 'directnooff' ? '' : '&disp=off');
    const L = await openBoard(cast, 'desktop-recordkey-' + mode, q, SERVED_KINDS.includes(CONTROL) ? [CONTROL] : [], true);
    if (!L) return null;
    const ok = await boundedWait(L.page, 'window.SwoobahXLPlay.__castS41().ready', 120000, cast, 'recordkey s41-ready ' + mode, ['__castS41']);
    if (!ok) { await browser.close(); browser = null; return null; }
    const r = await L.page.evaluate(async (RK_T0, RK_N, mode, twoghost) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, cv = document.getElementById('screen'), g = cv.getContext('2d');
      if (window.pinDrift) window.pinDrift(0);
      P.startRound(); P.__pinClock(RK_T0);
      for (let k = 0; k < 150 && !P.roundRunning(); k++) await new Promise((r) => setTimeout(r, 100));
      const p = P.__play(); if (!p.ghosts) P.update(16);
      if (!p.ghosts) return { err: 'no ghosts after startRound' };
      const home = p.ghosts.map((q) => [q.col, q.row]);
      const park = () => p.ghosts.forEach((q, i) => Object.assign(q, { col: home[i][0], row: home[i][1], dir: null, pdir: null, prog: 0, step: 0,
        strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 }));
      const paint = (dt) => { park(); p.tik = null; P.__pinClock(RK_T0 + dt); B.camClock(0);
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); };
      const recs = () => { const sh = window.SwoobahCastS41.__sheets(), out = []; for (const f in sh) for (const c in sh[f]) for (const s in sh[f][c]) { const r = sh[f][c][s]; for (const d of (r && r.disp) || []) if (d && d.img) out.push({ fig: f, clip: c, skin: s, w: d.cellW, h: d.cellH, filled: d.filled, frames: r.frames }); } return out; };
      /* 1. land the record(s) this pinned state asks for: paint, yield, until ghost 0 has a record */
      let landed = false;
      if (mode === 'cached') for (let k = 0; k < 150; k++) { paint(0); const x = P.__s41Drawn(0); if (x && x.disp) { landed = true; break; } await new Promise((r) => setTimeout(r, 30)); }
      else paint(0);
      const before = recs();
      /* 2. the SYNCHRONOUS sample: nothing can fill between these paints (idle and rAF held) */
      const keys = [];
      for (let k = 0; k < RK_N; k++) {
        const dt = Math.round((k + 0.5) * 1000 / 27);
        const b0 = window.__s45NomaskBlankBlits || 0;
        paint(dt);
        const b1 = window.__s45NomaskBlankBlits || 0;
        const x = P.__s41Drawn(0);
        if (!x || !x.rect) { keys.push({ dt, err: 'no drawn record' }); continue; }
        const rx = Math.max(0, Math.floor(x.rect[0]) - 2), ry = Math.max(0, Math.floor(x.rect[1]) - 2);
        const rw = Math.min(cv.width - rx, Math.ceil(x.rect[2]) + 5), rh = Math.min(cv.height - ry, Math.ceil(x.rect[3]) + 5);
        const px = g.getImageData(rx, ry, rw, rh).data;
        let s = ''; for (let i = 0; i < px.length; i += 0x8000) s += String.fromCharCode.apply(null, px.subarray(i, i + 0x8000));
        const key = { dt, fig: x.figure, clip: x.clip, skin: x.skin, frame: x.frame, rect: x.rect.map((v) => Math.round(v * 1000) / 1000), region: [rx, ry, rw, rh], b64: btoa(s),
          displaySource: x.displaySource === undefined ? '(absent)' : x.displaySource, cellReady: x.disp ? x.disp.cellReady : null, disp: x.disp ? [x.disp.cellW, x.disp.cellH] : null, blankDelta: b1 - b0 };
        /* (c) the record cell this very blit took, read back from the PRODUCT strip right now */
        if (key.displaySource === 'record' && x.disp && x.disp.cellReady === false) {
          const rec = window.SwoobahCastS41.__sheets()[x.figure][x.clip][x.skin];
          const d = (rec.disp || []).find((q) => q && q.img && q.cellW === x.disp.cellW && q.cellH === x.disp.cellH);
          if (d) { const w = d.cellW, h = d.cellH, i = ((x.frame % rec.frames) + rec.frames) % rec.frames;
            const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const g2 = c2.getContext('2d', { willReadFrequently: true });
            g2.drawImage(d.img, i * w, 0, w, h, 0, 0, w, h); const A = g2.getImageData(0, 0, w, h).data;
            const K = window.__s45Kernel(0, rec, i, w, h).getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
            let mx = 0, n = 0; for (let q = 0; q < A.length; q += 4) { let dd = 0; for (let c = 0; c < 4; c++) { const v = Math.abs(A[q + c] - K[q + c]); if (v > dd) dd = v; } if (dd) { n++; if (dd > mx) mx = dd; } }
            key.recordCell = { frame: i, w, h, px: n, max: mx }; }
        }
        keys.push(key);
      }
      /* ITEM 6 must-fail (served mutation twoghost: ghost 2 also draws cyan). One paint with ghost 0
       * at its home square and ghost 2 on ghost 1's square: same figure, different width. */
      let two = null;
      if (twoghost) {
        const filledKey = keys.find((q) => q.displaySource === 'record');
        const dt = filledKey ? filledKey.dt : 0;
        park(); p.tik = null; Object.assign(p.ghosts[2], { col: home[1][0], row: home[1][1] });
        P.__pinClock(RK_T0 + dt); B.camClock(0);
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g);
        const x0 = P.__s41Drawn(0), x2 = P.__s41Drawn(2);
        two = { g0: x0 && { fig: x0.figure, clip: x0.clip, frame: x0.frame, w: x0.rect && Math.round(x0.rect[2]), src: x0.displaySource },
                g2: x2 && { fig: x2.figure, clip: x2.clip, frame: x2.frame, w: x2.rect && Math.round(x2.rect[2]), src: x2.displaySource } };
      }
      let census = null; try { const c = P.__castS41().dispCache; census = { off: c.off, fillQueued: c.fillQueued, recordsStarted: c.recordsStarted, warmOpen: c.warmOpen }; } catch (e) { census = null; }
      const released = window.__releaseIdle ? window.__releaseIdle() : 0;
      return { landed, before, keys, two, census, released, blankTotal: window.__s45NomaskBlankBlits || 0, maskReads: window.__s45NomaskReads || 0 };
    }, RK_T0, RK_N, mode, CONTROL === 'twoghost' && mode === 'cached');
    r.errs = L.errs.slice(); r.launch = L.row;
    await browser.close(); browser = null;
    return r;
  };
  const C = await sample('cached');
  const D = await sample('direct');
  const rk = { cached: C && { landed: C.landed, before: C.before, census: C.census, released: C.released, blankTotal: C.blankTotal, maskReads: C.maskReads, two: C.two, errs: C.errs },
               direct: D && { census: D.census, errs: D.errs }, keys: [] };
  report.recordKeyArm = rk;
  if (!C || !D || C.err || D.err) { report.failures.push('INVALID: record-key arm did not run (' + JSON.stringify({ c: C && C.err, d: D && D.err }) + ')'); return; }
  if (C.errs.length) report.failures.push('record-key cached load: ' + C.errs.length + ' page error(s): ' + C.errs.join(' | '));
  if (D.errs.length) report.failures.push('record-key direct load: ' + D.errs.length + ' page error(s): ' + D.errs.join(' | '));
  const perDrawSource = sourceCount('displaySource') > 0;
  let redRecordBlank = 0, recordKeys = 0, nullSource = 0, redKeys = 0, invalidKeys = 0;
  for (let k = 0; k < C.keys.length; k++) {
    const a = C.keys[k], b = D.keys[k];
    const row = { dt: a.dt, fig: a.fig, clip: a.clip, frame: a.frame, w: a.disp ? a.disp[0] : (a.rect && Math.round(a.rect[2])), source: a.displaySource, cellReady: a.cellReady, blankDelta: a.blankDelta, recordCell: a.recordCell || null };
    const same = b && !b.err && !a.err && a.frame === b.frame && a.clip === b.clip && JSON.stringify(a.region) === JSON.stringify(b.region) && JSON.stringify(a.rect.map(Math.round)) === JSON.stringify(b.rect.map(Math.round));
    if (!same) { row.status = 'INVALID (width/frame/rect differs between the loads)'; invalidKeys++; rk.keys.push(row); continue; }
    const A2 = Buffer.from(a.b64, 'base64'), Bb = Buffer.from(b.b64, 'base64');
    let px = 0, mx = 0; for (let i = 0; i < A2.length; i += 4) { let d = 0; for (let c = 0; c < 4; c++) { const v = Math.abs(A2[i + c] - Bb[i + c]); if (v > d) d = v; } if (d) { px++; if (d > mx) mx = d; } }
    row.px = px; row.max = mx; row.directSource = b.displaySource;
    if (perDrawSource && (a.displaySource === null || a.displaySource === '(absent)')) { row.status = 'INVALID (null per-draw source)'; nullSource++; }
    if (a.displaySource === 'record') recordKeys++;
    if (mx >= S38_MAX_DELTA_FLOOR) { redKeys++; if (a.displaySource === 'record' && a.blankDelta >= 1) redRecordBlank++; }
    if (a.recordCell && a.recordCell.max >= 2) row.recordCellRed = true;
    rk.keys.push(row);
  }
  const redRecordCells = rk.keys.filter((q) => q.recordCellRed).length;
  rk.summary = { keys: rk.keys.length, invalidKeys, nullSource, recordKeys, redKeys, redRecordBlank, redRecordCells, blankTotal: C.blankTotal, maskReads: C.maskReads,
    sources: rk.keys.reduce((m, q) => { m[q.source] = (m[q.source] || 0) + 1; return m; }, {}), recordsBefore: C.before, directOff: D.census && D.census.off };
  console.log('record-key arm:', JSON.stringify(rk.summary));
  for (const q of rk.keys) console.log('  RK', q.fig + '/' + q.clip + '#' + q.frame, 'w' + q.w, 'src', q.source, 'cellReady', q.cellReady, 'blankΔ', q.blankDelta, 'max', q.max, 'px', q.px, q.recordCell ? 'recCell max ' + q.recordCell.max : '', q.status || '');
  if (invalidKeys) report.failures.push(`INVALID: record-key arm ${invalidKeys} key(s) differ in width/frame/rect between the loads (U8: never skipped)`);
  if (!perDrawSource) naRow(cast, 'record-key arm per-draw source gates (ITEM 1 b, ITEM 6)', 'displaySource', 'undefined');
  else {
    if (nullSource) report.failures.push(`INVALID: record-key arm ${nullSource} sampled key(s) with a null per-draw source (ITEM 6)`);
    if (recordKeys < 1) report.failures.push('INVALID: record-key arm - no sampled key was served by a RECORD (the arm is vacuous)');
  }
  /* the agreement law over the record keys (every arm): a raster difference fails */
  if (redKeys > 0) report.failures.push(`record-key arm: ${redKeys} key(s) with max |delta| >= ${S38_MAX_DELTA_FLOOR} between the cached and the direct load`);
  if (D.census && D.census.off !== true) report.failures.push('record-key arm: dispCache.off is ' + (D.census && D.census.off) + ' in the DIRECT load (U8: must be true)');
  if (CONTROL === 'nomask') {
    /* ITEM 1 split, arm 1 of 2: THE MASK READ ALONE, THROUGH THE PRODUCT BLIT */
    report.nomaskCoverage = { productMaskReads: C.maskReads, productBlankBlits: C.blankTotal, redKeys, redRecordBlankKeys: redRecordBlank, redRecordCells, recordKeys };
    console.log('nomask-control coverage (record-key arm): PRODUCT mask reads', C.maskReads, '| PRODUCT blank blits', C.blankTotal, '| RED keys', redKeys, '| RED keys with source record AND blank-blit delta >= 1', redRecordBlank, '| RED record cells', redRecordCells);
    if (C.blankTotal < 1) report.failures.push('INVALID: nomask arm with 0 PRODUCT blank blits');
    if (recordKeys < 1) report.failures.push('INVALID: nomask arm with only late/direct keys');
    if (!(C.blankTotal >= 1 && redRecordBlank >= 1 && redRecordCells >= 1)) report.failures.push(`nomask control must reach (a) blank blits >= 1 [${C.blankTotal}] AND (b) >= 1 RED key with source record and a blank-blit delta in that paint [${redRecordBlank}] AND (c) > 0 RED record cells from those blits [${redRecordCells}]`);
    else { report.nomaskCoverage.fired = true; console.log(`nomask control FIRED through the PRODUCT blit: ${C.blankTotal} blank blits, ${redRecordBlank} RED record-served key(s), ${redRecordCells} RED record cell(s)`); }
  }
  if (CONTROL === 'twoghost') {
    const t = C.two;
    report.twoGhost = t; console.log('twoghost (ITEM 6):', JSON.stringify(t));
    if (!t || !t.g0 || !t.g2 || t.g0.fig !== t.g2.fig) report.failures.push('INVALID: twoghost did not draw two ghosts of one figure in one paint: ' + JSON.stringify(t));
    else if (!t.g0.src || !t.g2.src) report.failures.push('INVALID: twoghost per-draw source null: ' + JSON.stringify(t));
    else if (t.g0.src === t.g2.src) report.failures.push('ITEM 6: two ghosts of one figure drawn by ' + (t.g0.w !== t.g2.w ? 'different widths' : 'the same width') + ' report the SAME source ' + t.g0.src + ' - the per-draw source did not distinguish');
    else { t.fired = true; console.log('ITEM 6 must-fail FIRED: two ghosts of figure ' + t.g0.fig + ' in ONE paint report two sources: ghost 0 ' + t.g0.src + ' (w' + t.g0.w + '), ghost 2 ' + t.g2.src + ' (w' + t.g2.w + ')'); }
  }
}
