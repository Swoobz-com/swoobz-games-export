"""S45 round 13 patch — js/xlplay.js, from optimization/_xlplay-r12-backup.js (1438f96f...).

Every edit is an exact single-occurrence replacement; the script asserts the count and prints an
md5 at the end. Re-runnable from the backup: python _patch-r13.py [--from-backup]
"""
import hashlib
import io
import sys
import os

GAME = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SRC = os.path.join(GAME, 'js', 'xlplay.js')
BACKUP = os.path.join(os.path.dirname(__file__), '_xlplay-r12-backup.js')

read_from = BACKUP if '--from-backup' in sys.argv else SRC
with io.open(read_from, 'r', encoding='utf-8', newline='') as fh:
    s = fh.read()
start_md5 = hashlib.md5(s.encode('utf-8')).hexdigest()
print('start', read_from, start_md5)

EDITS = []


def edit(name, old, new):
    EDITS.append((name, old, new))


# ---------------------------------------------------------------- A · the nomask control
edit('A control decl', """  var s41DispStripControl = false;
""", """  var s41DispStripControl = false;
  /* DEV ONLY (`?dispnomask=on`) - S45 ROUND 13: THE MUST-FAIL FOR THE CELL MASK ITSELF. Since round
   * 12 a record is a SPARSE strip and the whole of "a cell that is not filled is never drawn from"
   * rests on one mask read per blit (`s41DispCellReady`). verify-r12 item 4e built that mutant by
   * hand - the mask condition deleted - and measured the agreement gate RED at 192-242 LSB over
   * 541-1163 px on 7 of 12 keys, which is what proves the condition is load-bearing; it was the
   * verifier's instrument and not the gate's, and 141 walked-past cells rested on it. It ships as a
   * control now: under it the ready test answers true for any strip that exists, so unfilled (blank)
   * cells are blitted and `_probe-dispagree --control=nomask` MUST go red. Read in exactly one
   * place (s41DispCellReady); nothing in the game sets it. */
  var s41DispNoMaskControl = false;
""")

edit('B control parse', """        if (/[?&]dispstrip=on\\b/.test(q)) s41DispStripControl = true;
""", """        if (/[?&]dispstrip=on\\b/.test(q)) s41DispStripControl = true;
        if (/[?&]dispnomask=on\\b/.test(q)) s41DispNoMaskControl = true;
""")

# ---------------------------------------------------------------- C · stale phone citations
edit('C phone citation', """   *     resample of the source cell, made on the SCREEN context, into the same INTEGER rect the
   *     desktop uses (`:2641`; `s41BlinkOverlay` at `:2686` is the same draw for the lid). The RIM
""", """   *     resample of the source cell, made on the SCREEN context, into the same INTEGER rect the
   *     desktop uses (`s41Blit`'s uncacheable branch; the `else` of `s41BlinkOverlay` is the same
   *     draw for the lid). NAMED, NOT NUMBERED: verify-r12 finding 8 found the round-11 line
   *     numbers `:2641`/`:2686` still sitting in this sentence after the round-12 rewrite had moved
   *     both sites (to `:2940`/`:3067` on that tree), which is the third round a line number cited
   *     from inside this file has been stale. The RIM
""")

# ---------------------------------------------------------------- D · MAJOR 3, docblock 1
edit('D prewarm doc 1', """   *   - THE PAINT NO LONGER PREWARMS. `s41DispScan` speculated S41_DISP_PREWARM_KEYS widths per
   *     sheet into a four-slot cap, which is the amplifier the verifier attributed +62 % of the
   *     churn to (LRU evictions 314 per 55 s against 145). With cells filling on demand a prewarmed
   *     record does no work ahead of time - it only takes a cap slot from a width that is being
   *     painted - so the scan is now the HARNESS's alone (`__s41DispWarm`, which also fills every
   *     cell so the agreement gate's walk is exhaustive rather than sparse).
""", """   *   - THE PAINT STILL PREWARMS, AND A MEASUREMENT IS WHY (verify-r12 MAJOR 3: three shipped
   *     docblocks, this one included, stated the opposite of the code, on the exact mechanism the
   *     churn was under dispute over). `s41DispScan` speculates S41_DISP_PREWARM_KEYS widths per
   *     sheet into a four-slot cap - the amplifier the round-11 verifier attributed +62 % of the
   *     churn to (LRU evictions 314 per 55 s against 145) - and round 12 took it out on the
   *     reasoning that a record whose cells fill on demand does no work ahead of time. What that
   *     missed is that the RECORD is what a blit looks for: without the scan the first seconds of a
   *     round paint through the kernel instead of the cache (7 records at the round's start against
   *     HEAD's 159) and the desktop-4x s41 callback P95 read 21.0 ms against HEAD's 18.6
   *     (`proof-r12/histogram-new-noprewarm/`). So the scan is KEPT and what is gone is its COST: a
   *     prewarm build is an EMPTY strip - no kernel cell, no ink proof, no export and no bytes at
   *     all until a cell of it is filled. The paint asks for it in exactly one place (the
   *     housekeeping at the end of `drawGhosts`, via `s41DispScanWanted`); `__s41DispWarm` runs the
   *     same scan for a harness and also fills every cell, so the agreement gate's walk is
   *     exhaustive rather than sparse.
   *   - AND SINCE ROUND 13 THE FILL IS NOT IN THE PAINT AT ALL. A blit reads the cell mask and
   *     nothing else; an unfilled cell is drawn through the kernel (the same call, the same pixels)
   *     and marked for the off-paint slice. See the round-13 note above `s41DispCellReady`.
""")

# ---------------------------------------------------------------- E · MAJOR 4, the rebuilt claim
edit('E rebuilt claim 1', """   * NONE OF THIS CAN MOVE A PIXEL, and that is the same argument as the cap's: a cell that is not
   * resident is drawn through the kernel at the same pixels, so WHEN a cell is filled is a cost
   * decision end to end. `s41DispRebuilt` counts the one thing that would prove the churn is back -
   * a (sheet, width) built a second time - and `tools/s41/_probe-s44.mjs` H gates it at 0. */
""", """   * NONE OF THIS CAN MOVE A PIXEL, and that is the same argument as the cap's: a cell that is not
   * resident is drawn through the kernel at the same pixels, so WHEN a cell is filled is a cost
   * decision end to end. `s41DispRebuilt` counts the one thing that would SHOW the churn is back -
   * a (sheet, width) built a second time - and it is a DIAGNOSTIC that `tools/s41/_probe-s44.mjs` H
   * reports and gates at nothing (verify-r12 MAJOR 4: this sentence claimed H gated it at 0, while
   * H asserted a kernel-cost ceiling against a counter the same round had re-scoped). What H GATES
   * since round 13 is the rule the fill rests on: `fillsInPaint`, a lazy cell fill made with a
   * paint on the stack, must be 0 over the probe - which is RED on the round-12 tree by
   * construction, because every one of its fills was in a blit. */
""")

# ---------------------------------------------------------------- F · wantFrame docblock
edit('F wantFrame doc', """  /* Which cell a build should fill and prove: THE FRAME THE PAINT IS ABOUT TO DRAW. `s41Blit` and
   * `s41BlinkOverlay` publish it just before they ask `s41Display` for a record, so the one cell a
   * build makes is the one that is wanted, rather than frame 0 and then the wanted one. It is a
   * pure function of the paint (the frame number the walker's own clock produced), never of wall
   * time, and it can only change WHICH cell is filled first - never what any cell contains. */
""", """  /* Which cell a build should fill and prove: THE FRAME THE PAINT IS ABOUT TO DRAW. `s41Blit` and
   * `s41BlinkOverlay` publish it just before they ask `s41Display` for a record, so the one cell a
   * build makes is the one that is wanted, rather than frame 0 and then the wanted one.
   * IT IS A GLOBAL, AND ON THE ASYNC PATH IT IS READ LATER THAN IT WAS WRITTEN, so the round-12
   * claim in this paragraph - "never of wall time" - was false and is withdrawn (verify-r12 finding
   * 6). A loop build runs in `decode().then`, so the cell it proves is whichever frame the LAST
   * blit published before that decode resolved. That is a wall-clock input to WHICH cell is filled
   * first, and to nothing else: what a cell CONTAINS is a function of the sheet, the frame and the
   * width alone, and a cell that is not filled is drawn through the same kernel at the same pixels.
   * The order is therefore a cost decision, exactly as the cap, the budget and the eviction clock
   * are, and `_probe-s44` H's forward / reversed / forward whole-canvas hashes are its gate. */
""")

# ---------------------------------------------------------------- G · MAJOR 3, docblock 2
edit('G prewarm doc 2', """  /* S45 ROUND 12: the scan is the HARNESS's alone (`__s41DispWarm`) - the paint does not prewarm any
   * more, because a record whose cells fill on demand does no work ahead of its first blit and a
   * speculative one only takes a cap slot from a width that is being painted. This is the width
   * neighbourhood that scan still uses. */
""", """  /* S45 ROUND 13 (verify-r12 MAJOR 3): THE PAINT PREWARMS - the round-12 sentence here said it did
   * not, while `drawGhosts`' housekeeping kept calling `s41DispScan()` and every census reported
   * prewarmKeys 3. The measurement that kept it is in the note above the levers and at the
   * housekeeping call itself. A prewarm build is an EMPTY strip, so what the scan costs is a cap
   * slot and an object; this is the width neighbourhood it uses. */
""")

# ---------------------------------------------------------------- H · MINOR 5, the flag contradiction
edit('H wrf contradiction', """   *  THE STRIP IS NOT READ BACK. Round 11 gave it `willReadFrequently`, which pins a canvas to
   *  Chrome's software backing and makes every blit FROM it an upload - the shape of S28's 13k
   *  finding that an Image blit beats a canvas blit, and the reason round 11 needed the PNG export
   *  at all. The proof now reads the kernel PAD (which carries that flag already and is one cell
   *  wide), so the strip stays a plain accelerated surface and the export is gone. */
""", """   *  THE STRIP IS NOT READ BACK BY THE PRODUCT, AND IT KEEPS `willReadFrequently` ANYWAY. Those two
   *  are not in tension, and round 12 shipped this paragraph as if they were: it ended "the strip
   *  stays a plain accelerated surface" thirty lines above the code that flags it (verify-r12 MINOR
   *  5). The ink proof reads the kernel PAD - which carries the flag already and is one cell wide -
   *  so the PNG EXPORT is gone. The FLAG stays because it was measured both ways and dropping it
   *  bought nothing: the verifier's own no-flag tree ran +4.5 ms of our/vsync P95 SLOWER in 3 of 3
   *  interleaved pairs (20.5 against 16.0 median), and it cost the agreement gate's zero - with the
   *  strip on Chrome's accelerated backing the all-cells walk reads max |delta| 1 on 34 of 40
   *  sheets, a premultiplied-alpha round-trip in the READ-BACK and not a raster difference. So THE
   *  GATE'S HEADLINE "max 0" IS FLAG-DEPENDENT and the load-bearing number is not: the 24 on-screen
   *  cached-vs-direct keys read 0 px on both casts either way, and the law is <= 1 LSB. See
   *  s41DispStripG, which states the same thing from the code's side. */
""")

# ---------------------------------------------------------------- J · THE BLOCKER: the fill off the paint
edit('J fill off paint', """  /* S45 ROUND 12, AND IT WAS TRIED AND MEASURED AND REJECTED: COMPLETING A LOOP RECORD OFF THE
   * PAINT. The lazy cells move the resamples out of the build and into the blits that want them,
   * which is less total work but is work inside `castDraw`; HEAD does about 356 kernel cells a
   * second and is still faster, all of them in `s41Resample`'s `decode().then`, which is not inside
   * a paint. So the obvious next step was to finish a LOOP record there, in that same off-paint
   * callback (its cells are exactly the frames it will be asked for, so nothing is speculative).
   * Measured on this tree, idle 85 s, against the lazy tree: kernel cells 320/s against 80, records
   * 18.36 MB against 13.06 - r11's own work profile back - and the desktop-4x P95 gap against HEAD
   * did NOT close (proof-r12/churn-r12c-idle.json, histogram r301-r303). It is not kept. What that
   * refutes is the in-paint-work explanation of the residual: see BUILD-LOG-R12 §5. */
  /** The body cell a blit wants, filled on demand. False = draw it from the kernel this frame. */
  function s41DispCell(rec, d, i) { return s41DispCellFill(rec, d, i, 0, 0); }
  /** The rim cell a blit wants. The rim strip is opened by the body's build (s41DispLandRim); until
   *  then, and whenever the rim Image has not decoded, every blit rim-scratches at the same pixels. */
  function s41DispRimCell(rec, d, i) { return s41DispCellFill(rec, d, i, 1, 0); }
""", """  /* S45 ROUND 13 · THE FILL IS OFF THE PAINT (verify-r12 blocker 1).
   *
   * Round 12 filled a cell INSIDE the blit that asked for it - 92.1 kernel fills a second on an
   * idle board, all of them inside `castDraw` - and the verifier measured what that costs where it
   * costs it. The MEDIAN frame did not move (castDraw median 7.25 against 6.70 ms); the TAIL did:
   * desktop-4x s41 our/vsync P95 +3.3 ms and castDraw P95 +3.8 ms over HEAD in the quietest
   * strictly-interleaved window, 3 of 3 pairs, on a -0.3 ms inert-cast floor, and phone-4x +5.60 ms
   * against a +2.10 floor in 6 of 6 pairs. HEAD does MORE resampling than round 12 did - about 356
   * kernel cells a second against 96 - and is still faster, because every one of HEAD's runs inside
   * `s41Resample`'s `decode().then`, which is not a paint.
   *
   * So round 13 keeps the lazy cell and moves WHERE it is made:
   *   - A BLIT NEVER FILLS. It asks `s41DispCellReady`, which is a mask read: no kernel call, no
   *     copy, no allocation, no read-back. A ready cell is blitted 1:1 exactly as before.
   *   - AN UNREADY CELL IS DRAWN THROUGH THE KERNEL, which is the call the fill would have made
   *     anyway, on the same pad, from the same source rect (`s41DispScratch` /
   *     `s41DispRimScratch`). THE AGREEMENT LAW IS THEREFORE UNTOUCHED - one kernel, one raster,
   *     resident or not - and that is the same sentence the cap, the budget and the eviction clock
   *     rest on. What changes against round 12 is that the strip copy and the fill bookkeeping come
   *     out of the frame.
   *   - THE CELL IS FILLED IN A SLICE THAT IS NOT A PAINT. The blit MARKS the cell it wanted - and
   *     the next S41_DISP_FILL_LOOKAHEAD frames of the same clip, which are the cells the walker
   *     asks for next - and schedules `s41DispFillSlice` through `requestIdleCallback` WITH A
   *     TIMEOUT (a main thread too busy ever to be idle still gets the callback, so a cell cannot
   *     be starved into a permanent in-paint fallback; a page with no idle callback gets a task).
   *     One slice spends at most S41_DISP_FILL_SLICE_MS of wall time and fills at most
   *     S41_DISP_FILL_PER_SLICE cells, then re-schedules: the budget is what keeps it out of a
   *     vsync and the count is what bounds it when the clock is throttled below one cell a slice.
   *   - THE RIM STRIP IS LANDED THERE TOO, and that closes verify-r12 MAJOR 2 by removing the site
   *     rather than guarding it. Round 12 called `s41DispLandRim` from inside `s41Blit` - a kernel
   *     cell, a `getImageData` on a sheet whose rim ink was not yet proved, and no try/finally,
   *     inside `drawGhosts`' own save/restore: the verifier armed it and counted 315 throws into
   *     298 ESCAPED page errors, each abandoning the rest of an actor's paint and leaking one
   *     canvas save(). It also ran with `s41DispInBlit` already false, so `syncBuilds` - the
   *     instrument whose whole job is to catch a record built inside a blit - could not see it.
   *
   * WHAT THIS IS NOT: round 12 tried completing EVERY cell of a loop record in `decode().then` and
   * rejected it, at 27 speculative cells a record (kernel cells back to 320/s, records 18.4 MB) and
   * with no P95 improvement on the machine of the day (`proof-r12/churn-r12c-idle.json`). This
   * fills only the cells a blit actually asked for plus the two-frame lookahead, so the off-paint
   * work is about the same ~96 cells a second the in-paint form did - in a budgeted slice.
   *
   * WHAT HOLDS IT: `fillsInPaint` must be 0 (a lazy fill with a paint on the stack), gated by
   * `tools/s41/_probe-s44.mjs` H and RED on the round-12 tree by construction; `?dispnomask=on` is
   * the must-fail for the mask read itself; and `_probe-dispagree` still holds cached == direct over
   * every filled cell of every record, which is what makes "fill it later" a cost decision. */
  var S41_DISP_FILL_SLICE_MS = 2;       // wall-time budget for ONE off-paint fill slice
  var S41_DISP_FILL_PER_SLICE = 6;      // ... and its hard cell count, for a clock too slow to bound it
  var S41_DISP_FILL_TIMEOUT_MS = 40;    // requestIdleCallback timeout: a busy thread still fills
  var S41_DISP_FILL_LOOKAHEAD = 2;      // frames past the one a blit asked for, in clip order
  var s41DispFillQueue = [];            // pending fill work: [rec, d, slot, rec, d, slot, ...]
  var s41DispFillScheduled = false;     // ... one registration in flight at a time
  var s41DispFillSlices = 0;            // slices that ran
  var s41DispFillsOffPaint = 0;         // cells they filled
  var s41DispFillsInPaint = 0;          // THE RULE: lazy fills with a paint on the stack - must be 0
  var s41DispBuildFillsInPaint = 0;     // ... the sanctioned class: a BUILD's proving cell in the one-shot slice or the demanded build
  var s41DispFillSliceMsMax = 0;        // the longest slice, ms (instrument)
  var s41DispFillWants = 0;             // cells marked by a blit
  var s41DispFillDropped = 0;           // queue entries dropped (the record was evicted, or its rim can never land)
  var s41DispDirectCells = 0;           // blits that took the kernel because their cell was not ready yet
  /** Is cell `i` of `d`'s `slot` strip RESIDENT and drawable? A mask read and nothing else - that is
   *  the whole of round 13's in-paint cost. `?dispnomask=on` is the must-fail (see its declaration):
   *  it answers true for any strip that exists, so blank cells get blitted and the agreement gate
   *  must go red. */
  function s41DispCellReady(d, i, slot) {
    if (!d || d.evicted) return false;
    var mask = slot ? d.rimCells : d.cells;
    if (!mask) return false;
    if (s41DispNoMaskControl) return true;
    return !!mask[i];
  }
  /** Mark cell `i` - and the next frames this clip will ask for - to be filled OFF the paint, and
   *  make sure a slice is coming. Called BY A BLIT, so it is bounded to: one Uint8Array per record
   *  per slot (frames bytes) on first use, at most LOOKAHEAD+1 byte writes, and at most one queue
   *  entry per (record, slot). `slot` 1 also asks the slice to LAND the rim strip, which is the work
   *  round 12 did inside the blit. A cell already filled is not marked. */
  function s41DispWantCells(rec, d, slot, i) {
    if (!d || d.evicted) return;
    var want = slot ? d.rimWant : d.want;
    if (!want) {
      want = new Uint8Array(rec.frames);
      if (slot) d.rimWant = want; else d.want = want;
    }
    var mask = slot ? d.rimCells : d.cells, n = rec.frames, k, j;
    for (k = 0; k <= S41_DISP_FILL_LOOKAHEAD; k++) {
      j = rec.loop ? (((i + k) % n) + n) % n : (i + k);
      if (j < 0 || j >= n) continue;
      if (want[j] || (mask && mask[j])) continue;
      want[j] = 1; s41DispFillWants += 1;
    }
    if (!(slot ? d.rimFillQ : d.fillQ)) {
      if (slot) d.rimFillQ = true; else d.fillQ = true;
      s41DispFillQueue.push(rec, d, slot);
    }
    s41DispFillSchedule();
  }
  /** One slice registration, and never two. `requestIdleCallback` is the primitive that matches the
   *  intent - it runs in the time the frame did not use - and its `timeout` is what makes it safe to
   *  depend on: without it a 4x-throttled main thread could stay busy for ever and no cell would
   *  ever fill, which is not a correctness bug (every blit draws the same pixels through the kernel)
   *  but would leave the in-paint kernel count exactly where round 12 had it. */
  function s41DispFillSchedule() {
    if (s41DispFillScheduled || !s41DispFillQueue.length) return;
    s41DispFillScheduled = true;
    if (typeof root.requestIdleCallback === 'function') {
      root.requestIdleCallback(s41DispFillSlice, { timeout: S41_DISP_FILL_TIMEOUT_MS });
    } else {
      root.setTimeout(s41DispFillSlice, 0);
    }
  }
  /** THE SLICE: fill marked cells until the budget or the count runs out, then re-schedule. FIFO
   *  over the queue, one cell per turn of the loop, and every cell goes through the SAME
   *  `s41DispCellFill` the build and the harness warm use - one kernel call plus a 1:1 integer copy.
   *  `all` (the harness path) ignores both bounds. A record that was evicted under the queue, and a
   *  rim that can never land, are dropped here rather than retried for ever. */
  function s41DispFillSlice(deadline, all) {
    s41DispFillScheduled = false;
    s41DispFillSlices += 1;
    var t0 = root.performance ? root.performance.now() : 0, cells = 0;
    try {
      while (s41DispFillQueue.length) {
        if (!all) {
          if (cells >= S41_DISP_FILL_PER_SLICE) break;
          if (cells > 0 && root.performance && (root.performance.now() - t0) >= S41_DISP_FILL_SLICE_MS) break;
        }
        var rec = s41DispFillQueue[0], d = s41DispFillQueue[1], slot = s41DispFillQueue[2];
        var want = slot ? d.rimWant : d.want;
        if (d.evicted || !want) {
          if (d.evicted) s41DispFillDropped += 1;
          s41DispFillDrop(d, slot);
          continue;
        }
        /* THE RIM STRIP IS OPENED HERE, NOT IN THE BLIT (verify-r12 MAJOR 2). It is wrapped for the
         * reason it was wrapped at the other two sites: a rim is never worth the actor's raster. */
        if (slot && !d.rim) {
          if (!rec.rim || rec.dispRimDead || !rec.dispRimReady) { s41DispFillDropped += 1; s41DispFillDrop(d, slot); continue; }
          try { s41DispLandRim(rec, d); } catch (err) {
            try { console.error('swoobah-xlplay: the ' + s41DispLabel(rec, d) + ' rim bake threw - that record stays on the kernel', err); } catch (e2) { /* nothing left to report with */ }
          }
          cells += 1;
          if (!d.rim) { s41DispFillDropped += 1; s41DispFillDrop(d, slot); continue; }
        }
        var mask = slot ? d.rimCells : d.cells, n = rec.frames, j, did = false;
        for (j = 0; j < n; j++) {
          if (!want[j]) continue;
          want[j] = 0;
          did = true;
          if (mask && mask[j]) break;                 // filled since the ask: nothing to do
          if (s41DispCellFill(rec, d, j, slot, 0)) { cells += 1; s41DispFillsOffPaint += 1; }
          break;
        }
        if (!did) s41DispFillDrop(d, slot);            // nothing left wanted on this (record, slot)
      }
    } finally {
      if (root.performance) { var ms = root.performance.now() - t0; if (ms > s41DispFillSliceMsMax) s41DispFillSliceMsMax = ms; }
      s41DispFillSchedule();
    }
    return cells;
  }
  /** Take the front entry off the fill queue and clear its flag. */
  function s41DispFillDrop(d, slot) {
    s41DispFillQueue.splice(0, 3);
    if (slot) d.rimFillQ = false; else d.fillQ = false;
  }
""")

# ---------------------------------------------------------------- K · fill site accounting
edit('K fill accounting', """    var t0 = root.performance ? root.performance.now() : 0;
    var was = s41DispInCopy, ok = true, k = null;
""", """    /* S45 ROUND 13 · WHERE THIS FILL IS HAPPENING, COUNTED. A LAZY fill (prove 0) belongs to the
     * off-paint slice, so `fillsInPaint` must be 0 - the rule verify-r12's blocker asked for, gated
     * by `tools/s41/_probe-s44.mjs` H. A BUILD's proving cell (prove 1 or 2) can legitimately be in
     * a paint: the one-shot drain slice and the ONE sanctioned demanded build both run there, both
     * with their own budgets, so it is counted apart and bounded by those and not by this rule. */
    if (s41DispPaintDepth > 0) { if (prove) s41DispBuildFillsInPaint += 1; else s41DispFillsInPaint += 1; }
    var t0 = root.performance ? root.performance.now() : 0;
    var was = s41DispInCopy, ok = true, k = null;
""")

# ---------------------------------------------------------------- L · evicted record: no retry ladder
edit('L evicted early out', """      if (!s41DispMake(rec, d, 0)) {
        attempt += 1;
        if (attempt <= LIT_RETRIES) { root.setTimeout(build, LIT_RETRY_MS); return; }
""", """      if (!s41DispMake(rec, d, 0)) {
        /* S45 round 13 (verify-r12 second opinion, note 5): an ALREADY-EVICTED record is not worth
         * LIT_RETRIES of wall clock. The eviction spliced it out of `rec.disp`, so no lookup can
         * ever return it again and the retry ladder only holds `building` up for another
         * LIT_RETRIES x LIT_RETRY_MS - which every `building === 0` wait in the harnesses sits on.
         * Release the claim and go. */
        if (d.evicted) { if (d.building) { d.building = false; s41DispBuilding -= 1; } return; }
        attempt += 1;
        if (attempt <= LIT_RETRIES) { root.setTimeout(build, LIT_RETRY_MS); return; }
""")

# ---------------------------------------------------------------- M · s41Blit body branch
edit('M blit body', """      /* ROUND 12: the record serves this frame only if ITS CELL IS FILLED - and asking fills it,
       * once, from the same kernel call this blit would otherwise have made (s41DispCell). A cell
       * that cannot be filled (no strip yet, an evicted record) takes the kernel, same pixels. */
      if (d && d.img && d.cellW === w && d.cellH === h && s41DispCell(rec, d, i)) { src = d.img; sx = i * w; sw = w; sh = h; }
      else if (s41DispWants(rec, cw)) { src = s41DispScratch(rec, i, w, h); sx = 0; sw = w; sh = h; d = null; }
""", """      /* ROUND 13: the record serves this frame only if its cell is ALREADY FILLED, and finding out
       * is a MASK READ (`s41DispCellReady`) - this blit fills nothing. A cell that is not resident
       * is drawn through the kernel, which is the same call at the same pixels, and is MARKED so the
       * off-paint slice has it filled before the walker comes round to it again. */
      if (d && d.img && d.cellW === w && d.cellH === h && s41DispCellReady(d, i, 0)) { src = d.img; sx = i * w; sw = w; sh = h; }
      else if (s41DispWants(rec, cw)) {
        if (d && d.img && d.cellW === w && d.cellH === h) { s41DispWantCells(rec, d, 0, i); s41DispDirectCells += 1; }
        src = s41DispScratch(rec, i, w, h); sx = 0; sw = w; sh = h; d = null;
      }
""")

# ---------------------------------------------------------------- N · s41Blit rim branch
edit('N blit rim', """        if (d && d.rim && d.rimW === w && d.rimH === h && s41DispRimCell(rec, d, i)) { rim = d.rim; rimSx = i * w; }
""", """        if (d && d.rim && d.rimW === w && d.rimH === h && s41DispCellReady(d, i, 1)) { rim = d.rim; rimSx = i * w; }
""")

edit('N2 blit rim land', """        else {
          /* the record is serving the body but has no rim strip of its own yet (its sheet's rim
           * Image had not decoded when the body was built): open one NOW if the decode has landed
           * since - one proved cell, the same cost as the kernel call this branch is making anyway -
           * and draw this frame from the kernel either way, which is the same pixels. */
          if (d && !d.rim && rec.dispRimReady) s41DispLandRim(rec, d);
          rim = s41DispRimScratch(rec, i, w, h); rimSx = 0;
        }
""", """        else {
          /* S45 ROUND 13 (verify-r12 MAJOR 2) - THE RIM STRIP IS NOT OPENED HERE. Round 12 called
           * `s41DispLandRim` from inside this blit: a kernel cell, a `getImageData` on a sheet whose
           * rim ink was not yet proved, and NO try/finally, inside `drawGhosts`' own save/restore.
           * The verifier armed it and counted 315 throws into 298 escaped page errors, each one
           * abandoning the rest of an actor's paint and leaking a canvas save(); and because
           * `s41DispInBlit` is already false by this point, `syncBuilds` - the instrument that
           * exists to catch a record built inside a blit - was blind to it. The site is REMOVED, not
           * guarded: the blit MARKS the want (which asks the slice to land the strip as well as fill
           * the cell) and draws this frame from the kernel, at the same pixels. */
          if (d && rec.rim && !rec.dispRimDead && (d.rim || rec.dispRimReady)) s41DispWantCells(rec, d, 1, i);
          rim = s41DispRimScratch(rec, i, w, h); rimSx = 0;
        }
""")

# ---------------------------------------------------------------- P · the moving-artifact citation
edit('P histogram citation', """           * two (three band shrinks a sprite a frame become three copies). Measured at phone-4x
           * against the body-pad form in proof-r11/histogram-*. */
""", """           * two (three band shrinks a sprite a frame become three copies). Measured at phone-4x
           * against the body-pad form in `proof-r11/histogram-padform-firstruns.txt` - the frozen
           * file, not the moving `proof-r11/histogram-*` glob this line used to cite (verify-r12
           * finding 8: the same defect verify-r11 finding 7 had already asked to be fixed 30 lines
           * above). */
""")

# ---------------------------------------------------------------- O · blink overlay
edit('O blink', """      if (d && d.img && d.cellW === w && d.cellH === h && s41DispCell(rec, d, i)) { src = d.img; sx = i * w; }
      else { src = s41DispScratch(rec, i, w, h); sx = 0; }
""", """      /* ROUND 13: a mask read, and the lid's own cell marked for the off-paint slice when it is not
       * resident yet - the same rule as the body blit above. */
      if (d && d.img && d.cellW === w && d.cellH === h && s41DispCellReady(d, i, 0)) { src = d.img; sx = i * w; }
      else {
        if (d && d.img && d.cellW === w && d.cellH === h) { s41DispWantCells(rec, d, 0, i); s41DispDirectCells += 1; }
        src = s41DispScratch(rec, i, w, h); sx = 0;
      }
""")

# ---------------------------------------------------------------- Q · census
edit('Q census', """                rebuilt: s41DispRebuilt, fillMsMax: Math.round(s41DispFillMsMax * 100) / 100,
""", """                rebuilt: s41DispRebuilt, fillMsMax: Math.round(s41DispFillMsMax * 100) / 100,
                /* S45 round 13: THE FILL IS OFF THE PAINT. `fillsInPaint` is the rule (a lazy fill
                 * made with a paint on the stack: must be 0, gated by `_probe-s44` H);
                 * `buildFillsInPaint` is the sanctioned class counted apart (a build's proving cell
                 * in the one-shot slice or the demanded build); `fillsOffPaint` / `fillSlices` /
                 * `fillSliceMsMax` are what the slices did; `fillQueued` is the pending entries a
                 * harness must wait on before it walks the population; `directCells` is the blits
                 * that took the kernel because their cell was not ready yet - the cost this design
                 * pays for taking the fill out of the frame, at the same pixels. */
                fillsInPaint: s41DispFillsInPaint, buildFillsInPaint: s41DispBuildFillsInPaint,
                fillsOffPaint: s41DispFillsOffPaint, fillSlices: s41DispFillSlices,
                fillQueued: s41DispFillQueue.length / 3, fillWants: s41DispFillWants,
                fillDropped: s41DispFillDropped, directCells: s41DispDirectCells,
                fillSliceMsMax: Math.round(s41DispFillSliceMsMax * 100) / 100,
                fillSliceBudgetMs: S41_DISP_FILL_SLICE_MS, fillPerSlice: S41_DISP_FILL_PER_SLICE,
                fillLookahead: S41_DISP_FILL_LOOKAHEAD, noMask: s41DispNoMaskControl,
""")

# ---------------------------------------------------------------- R · the warm hook
edit('R warm doc', """      /* S45 (b): the scan builds LOOPS only; a harness that must photograph a one-shot from the
       * cache before its first use passes true and gets the S44 all-sheets scan. S45 round 12: the
       * PAINT no longer runs this scan at all (the churn's second term) - it is the harness's. */
""", """      /* S45 (b): the scan builds LOOPS only; a harness that must photograph a one-shot from the
       * cache before its first use passes true and gets the S44 all-sheets scan. THE PAINT RUNS THE
       * SAME SCAN on a lazy miss (`drawGhosts`' housekeeping) - round 12 wrote here that it no
       * longer ran it at all, while it did, and verify-r12 MAJOR 3 is that contradiction. */
""")

edit('R warm flush', """        s41DispFillAll();
""", """        s41DispFillAll();
        /* S45 ROUND 13: AND A WARM CACHE HAS NOTHING LEFT WANTED. The fill moved off the paint into
         * a budgeted slice, so a harness that warms and then kills rAF could otherwise sit with
         * entries pending for ever. s41DispFillAll has already drawn every cell of every resident
         * record, so this only clears the marks and empties the queue - after it the census's
         * `fillQueued` reads 0, which is what `_probe-dispagree` waits on before it walks. */
        s41DispFillSlice(null, true);
""")

# ---------------------------------------------------------------- S · the drawn QC record
edit('S drawn cellReady', """                      disp: dispRec ? { key: dispRec.key, cellW: dispRec.cellW, cellH: dispRec.cellH,
                                        ratioX: dispRec.ratioX, ratioY: dispRec.ratioY,
                                        rim: !!dispRec.rim } : null,
""", """                      disp: dispRec ? { key: dispRec.key, cellW: dispRec.cellW, cellH: dispRec.cellH,
                                        ratioX: dispRec.ratioX, ratioY: dispRec.ratioY,
                                        rim: !!dispRec.rim,
                                        /* S45 round 13: WAS THE CELL THIS FRAME DREW RESIDENT. Since
                                         * the fill moved off the paint, "a record exists at this
                                         * size" and "the blit drew from it" are two different
                                         * claims, and `_probe-dispagree`'s "served from a record"
                                         * test needs the second one or its cached arm can quietly
                                         * be a second direct arm. */
                                        cellReady: s41DispCellReady(dispRec, ((n % rec.frames) + rec.frames) % rec.frames, 0),
                                        rimCellReady: s41DispCellReady(dispRec, ((n % rec.frames) + rec.frames) % rec.frames, 1) } : null,
""")

for name, old, new in EDITS:
    c = s.count(old)
    if c != 1:
        raise SystemExit('EDIT %s matched %d times (want 1)' % (name, c))
    s = s.replace(old, new, 1)
    print('ok', name)

with io.open(SRC, 'w', encoding='utf-8', newline='') as fh:
    fh.write(s)
print('wrote', SRC, hashlib.md5(s.encode('utf-8')).hexdigest())
