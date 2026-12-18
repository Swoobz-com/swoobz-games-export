# S45 builder round 8 — the exact edits to js/xlplay.js, as literal replacements.
# Idempotent-checked: every OLD block must appear exactly once or the script refuses to write.
# Run from the game dir:  python output/perf-s45-20260913/optimization/_patch-r8.py
import hashlib, io, os, sys

GAME = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
SRC = os.path.join(GAME, 'js', 'xlplay.js')
EXPECT_IN = '27c284fe46fa193085ea5be633762eab'

with io.open(SRC, 'r', encoding='utf-8', newline='') as f:
    text = f.read()
if '\r' in text:
    sys.exit('CRLF in the input file')
if hashlib.md5(text.encode('utf-8')).hexdigest() != EXPECT_IN:
    sys.exit('input md5 is not the round-7 state')

EDITS = []


def edit(name, old, new):
    EDITS.append((name, old, new))


# ── item 1a · the paint-ordinal clock the eviction decision runs on ──────────────────────────
edit('1a constants', """  var S41_DISP_EVICT_SWEEP_MS = 250;    // prune superseded one-shot families within one quarter-second; never per blit
""", """  var S41_DISP_EVICT_SWEEP_MS = 250;    // prune superseded one-shot families within one quarter-second; never per blit
  /* S45 round 8 · THE EVICTION CLOCK IS THE PAINT ORDINAL, NOT THE WALL CLOCK (verify-r7 blocker 1).
   * The three windows above are the design intent in milliseconds; the sweep counts PAINTS, at the
   * nominal 60 Hz, because a rendered frame may not be a function of real elapsed time. Keyed on
   * performance.now() the same game state painted two different rasters on two loads of the same
   * trace: the cyan ghost's `turn` display copy at width 38 was swept on 3 of 36 loads right before
   * it was painted, the paint fell from the cached blit to the direct one, 657 px at max |d| 93. A
   * paint ordinal is part of the deterministic replay, so the retained population is the same on
   * every load - and unlike a longer retain window it changes the PROPERTY, not the rate. */
  var S41_DISP_NOMINAL_HZ = 60;
  var S41_DISP_RETAIN_PAINTS = Math.round(S41_DISP_RETAIN_MS * S41_DISP_NOMINAL_HZ / 1000);                // 15 paints
  var S41_DISP_DEMAND_RETAIN_PAINTS = Math.round(S41_DISP_DEMAND_RETAIN_MS * S41_DISP_NOMINAL_HZ / 1000);  // 60 paints
  var S41_DISP_EVICT_SWEEP_PAINTS = Math.round(S41_DISP_EVICT_SWEEP_MS * S41_DISP_NOMINAL_HZ / 1000);      // 15 paints
""")

edit('1b state', """  var s41DispEvictNextMs = 0, s41DispEvictedBuckets = {}, s41DispEvictedRecords = 0, s41DispCancelledShots = 0, s41DispCancelledQueued = 0;
""", """  var s41DispPaintSeq = 0;              // THE EVICTION CLOCK: top-level paints since load (draw(), depth 1)
  var s41DispEvictNextPaint = 0, s41DispEvictedBuckets = {}, s41DispEvictedRecords = 0, s41DispCancelledShots = 0, s41DispCancelledQueued = 0;
""")

# ── item 1b · s41DispNow keeps ONE job: the instrument stamp. No decision reads it. ──────────
edit('1c s41DispNow role', """  function s41DispNow() { return root.performance ? root.performance.now() : play.clockMs; }
""", """  /** Wall time for the record's `used` stamp ONLY - the INSTRUMENT field that
   *  tools/s45/cache-breakdown.mjs reads to separate a record that was BUILT from one that was
   *  TOUCHED. Nothing in this file reads `used`: every eviction and every LRU decision runs on
   *  `usedPaint` (the paint ordinal), so no drop can depend on real elapsed time. */
  function s41DispNow() { return root.performance ? root.performance.now() : play.clockMs; }
""")

# ── item 1 · THE SWEEP ───────────────────────────────────────────────────────────────────────
edit('1d sweep', """   * S41_DISP_KEYS remains the unchanged per-sheet hard cap. */
  function s41DispEvictStale() {
    var now = s41DispNow();
    if (now < s41DispEvictNextMs) return 0;
    s41DispEvictNextMs = now + S41_DISP_EVICT_SWEEP_MS;
    var C = CS41();
    if (!C || s41DispOff) return 0;
    var sh = C.__sheets(), buckets = {}, active = {}, fig, clip, skin, q, d, key;
    for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
      var rec = sh[fig][clip][skin], list = rec.disp || [];
      for (q = 0; q < list.length; q++) {
        d = list[q]; key = s41DispBucketKey(fig, d.cellW);
        if (rec.loop) {
          if (d.demanded && (!active[fig] || d.used > active[fig].used)) active[fig] = { rw: d.cellW, used: d.used };
        } else if (buckets[key] === undefined) buckets[key] = 1;   /* a SET of the one-shot buckets in play. Nothing reads the value - only the `for (key in buckets)` below - and it is the PER-RECORD cutoffs in the drop loop that protect a fresh record, so the old max-`used` aggregate was dead arithmetic (verify-r6 finding 6). One-shot ranking deliberately keeps NO demanded gate: for a one-shot `demanded` only buys the longer retain window at the cutoff line below. */
      }
    }
    var dropped = 0, cutoff = now - S41_DISP_RETAIN_MS, demandCutoff = now - S41_DISP_DEMAND_RETAIN_MS;
    for (key in buckets) {
      var slash = key.lastIndexOf('/'), oldFig = key.slice(0, slash), rw = +key.slice(slash + 1);
      if (active[oldFig] && active[oldFig].rw === rw) continue;
      s41DispEvictedBuckets[key] = now;
""", """   * S41_DISP_KEYS remains the unchanged per-sheet hard cap.
   *
   * S45 round 8 - TWO changes, both about WHICH record the next paint can find, neither about how
   * long a record lives (verify-r7 blocker 1; a longer S41_DISP_RETAIN_MS would have moved the rate
   * and left the property broken):
   *   1. THE PROTECTION SET IS KEYED BY THE RECORD'S OWN cellW, ONE-SHOTS INCLUDED. Before, only a
   *      LOOP record could make a width active, so a one-shot served at a width its figure's loop is
   *      not being drawn at was unprotected - the cyan ghost's `turn` copy at width 38 while its
   *      `move` loop painted 36, which is ordinary play: the ghosts walk squares of different
   *      cellPx, so loop and reaction sit in different 1.07 buckets from one frame to the next.
   *   2. THE FAMILY IS THE UNIT AND THE CLOCK IS THE PAINT ORDINAL. A bucket survives whole or goes
   *      whole - no half-resident family, no per-record race - and the three tests below read
   *      s41DispPaintSeq, never performance.now(). Three ways a bucket is not eligible at all: it is
   *      the family the geometry is queueing one-shots into right now; it SERVED a blit inside the
   *      demand window; any record of it was looked up or created inside the retain window. What is
   *      left is a bucket no paint can ask for. */
  function s41DispEvictStale() {
    var seq = s41DispPaintSeq;
    if (seq < s41DispEvictNextPaint) return 0;
    s41DispEvictNextPaint = seq + S41_DISP_EVICT_SWEEP_PAINTS;
    var C = CS41();
    if (!C || s41DispOff) return 0;
    var sh = C.__sheets(), buckets = {}, served = {}, touched = {}, fig, clip, skin, q, d, key;
    for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
      var rec = sh[fig][clip][skin], list = rec.disp || [];
      for (q = 0; q < list.length; q++) {
        d = list[q]; key = s41DispBucketKey(fig, d.cellW);
        /* `served` = the last paint a real blit was HANDED a record of this (figure, width), loop or
         * one-shot. `d.img` is required, so a record marked demanded while still unbuilt can neither
         * protect nor condemn a family (verify-r7 major 2 - the class dies here, at the reader, not
         * only at the three writers). `touched` = the last paint ANY record of the bucket was looked
         * up or created, which is what keeps a fresh copy alive before its first blit. */
        if (d.demanded && d.img && (served[key] === undefined || d.usedPaint > served[key])) served[key] = d.usedPaint;
        if (touched[key] === undefined || d.usedPaint > touched[key]) touched[key] = d.usedPaint;
        if (!rec.loop && buckets[key] === undefined) buckets[key] = 1;   /* a SET of the one-shot buckets in play. Nothing reads the value - only the `for (key in buckets)` below - and the three bucket tests are what protect a fresh family, so the old max-`used` aggregate was dead arithmetic (verify-r6 finding 6). */
      }
    }
    var dropped = 0, cutoff = seq - S41_DISP_RETAIN_PAINTS, demandCutoff = seq - S41_DISP_DEMAND_RETAIN_PAINTS;
    for (key in buckets) {
      var slash = key.lastIndexOf('/'), oldFig = key.slice(0, slash), rw = +key.slice(slash + 1);
      if (s41DispShotBucket[oldFig] === rw) continue;                            // the live one-shot family
      if (served[key] !== undefined && served[key] > demandCutoff) continue;     // it served a blit, recently
      if (touched[key] !== undefined && touched[key] > cutoff) continue;         // or was asked for / built
      s41DispEvictedBuckets[key] = seq;
""")

edit('1e drop loop', """        for (q = oldList.length - 1; q >= 0; q--) {
          d = oldList[q];
          if (d.cellW !== rw || d.building) continue;
          if (d.demanded ? d.used >= demandCutoff : d.used >= cutoff) continue;
          if (s41DispDrop(oldRec, d)) dropped += 1;
        }
""", """        for (q = oldList.length - 1; q >= 0; q--) {
          d = oldList[q];
          if (d.cellW !== rw || d.building) continue;
          /* no per-record cutoff: the bucket's three tests above already ruled, and a family that
           * goes half-resident is the same defect one record at a time */
          if (s41DispDrop(oldRec, d)) dropped += 1;
        }
""")

# ── the two stamp writers, and the per-sheet LRU cap ────────────────────────────────────────
edit('1f lookup stamp', """    if (d) { d.used = s41DispNow(); if (d.img) d.demanded = true; return d.img ? d : null; }
""", """    if (d) { d.used = s41DispNow(); d.usedPaint = s41DispPaintSeq; if (d.img) d.demanded = true; return d.img ? d : null; }
""")

edit('1g creation stamp', """              ratioX: rx, ratioY: ry, key: cw + 'x' + ch, used: s41DispNow(), demanded: false, building: true, evicted: false };
    if (list.length >= S41_DISP_KEYS) {
      var oldest = 0;
      for (var q = 1; q < list.length; q++) if (list[q].used < list[oldest].used) oldest = q;
""", """              ratioX: rx, ratioY: ry, key: cw + 'x' + ch, used: s41DispNow(), usedPaint: s41DispPaintSeq,
              demanded: false, building: true, evicted: false };
    if (list.length >= S41_DISP_KEYS) {
      /* the hard cap's victim is the least recently PAINTED record, by paint ordinal - the one
       * remaining drop decision in this file, and it reads no wall clock either */
      var oldest = 0;
      for (var q = 1; q < list.length; q++) if (list[q].usedPaint < list[oldest].usedPaint) oldest = q;
""")

# ── the clock itself: one increment, at the top-level paint ─────────────────────────────────
edit('1h paint counter', """  function draw(ctx) {
    s41DispPaintDepth += 1;
    if (s41DispPaintDepth === 1) {
      s41DispShotDeadline = 0; s41DispShotAttempted = false; s41DispShotPaintMs = 0;
    }
""", """  function draw(ctx) {
    s41DispPaintDepth += 1;
    if (s41DispPaintDepth === 1) {
      s41DispShotDeadline = 0; s41DispShotAttempted = false; s41DispShotPaintMs = 0;
      s41DispPaintSeq += 1;              // the display cache's whole clock: one tick per top-level paint
    }
""")

# ── the census reports the clock, so the retained population can be read against it ─────────
edit('1i census', """                maxRatio: S41_DISP_MAX_RATIO, retainMs: S41_DISP_RETAIN_MS, demandRetainMs: S41_DISP_DEMAND_RETAIN_MS,
""", """                maxRatio: S41_DISP_MAX_RATIO, retainMs: S41_DISP_RETAIN_MS, demandRetainMs: S41_DISP_DEMAND_RETAIN_MS,
                /* S45 round 8: the eviction clock, in paints, and the same three windows in the
                 * unit the sweep actually compares (nominal 60 Hz) */
                paintSeq: s41DispPaintSeq, sweepPaints: S41_DISP_EVICT_SWEEP_PAINTS,
                retainPaints: S41_DISP_RETAIN_PAINTS, demandRetainPaints: S41_DISP_DEMAND_RETAIN_PAINTS,
""")

# ── item 4 · the touch-warm comment, and item 3's label in the source ───────────────────────
edit('4 warm comment', """   *  warm-up finished with 3 of 12 sheets resident. No wall time, no arrival order. */
""", """   *  warm-up finished with 3 of 12 sheets resident. No wall time, no arrival ORDER; membership at a
   *  pinned clock still follows image arrival (touchWarmReset :3960 clears the covered set and sends
   *  the cursor back to index 0 on every image replacement). */
""")

edit('3 revisit label', """  var TOUCH_CADENCE_MS = 16, TOUCH_REVISIT_MS = 64;             // GAME-clock schedule: deterministic when a harness pins/replays the clock
""", """  /** TOUCH_REVISIT_MS IS A BATCH-SIZING TARGET, NOT A MEASURED EVICTION BOUND (verify-r7 item 15).
   *  It is the coverage period the batch arithmetic below is sized from - `ceil(sheets/batch)`
   *  windows of touched paints - and nothing more. The decode-LRU horizon it is nominally protecting
   *  against was MEASURED for the first time in round 7 and could not be reached at all inside 15 s
   *  at 4x, on a touched sheet or a never-touched control (verify-r7/primary/lru-new.json: every
   *  draw 0-0.2 ms at t = 2/5/8/10/12/15 s), so this constant is >200x conservative and no wall-clock
   *  cliff at 64 ms exists. The structural bound is the checkable one; there is no hard wall-clock
   *  bound, because the touch only runs when the page paints. See optimization/REVISIT-BOUND.md. */
  var TOUCH_CADENCE_MS = 16, TOUCH_REVISIT_MS = 64;             // GAME-clock schedule: deterministic when a harness pins/replays the clock
""")

for name, old, new in EDITS:
    n = text.count(old)
    if n != 1:
        sys.exit('edit %s matched %d times, expected 1' % (name, n))
    text = text.replace(old, new, 1)

if '\r' in text:
    sys.exit('CRLF produced')
with io.open(SRC, 'w', encoding='utf-8', newline='') as f:
    f.write(text)
print('%d edits applied' % len(EDITS))
print('md5', hashlib.md5(text.encode('utf-8')).hexdigest())
