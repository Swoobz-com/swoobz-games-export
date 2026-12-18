from pathlib import Path

p = Path(r"C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\xlplay.js")
s = p.read_text(encoding="utf-8")


def rep(old: str, new: str, label: str) -> None:
    global s
    count = s.count(old)
    if count != 1:
        raise SystemExit(f"{label}: expected 1 occurrence, found {count}")
    s = s.replace(old, new)


rep(
    """  var S41_DISP_KEYS = 1;                // one initial full record per figure; the rest uses exact cells
  var S41_DISP_RECORDS_MAX = 2, s41DispRecordsStarted = 0;
  var s41DispHarnessWarm = false;
  function s41DispKeyCap() { return s41DispHarnessWarm ? S41_DISP_PREWARM_KEYS : S41_DISP_KEYS; }
  /* S45 ROUND 13 (verify-r12 MAJOR 3): THE PAINT PREWARMS - the round-12 sentence here said it did
   * not, while `drawGhosts`' housekeeping kept calling `s41DispScan()` and every census reported
   * prewarmKeys 3. The measurement that kept it is in the note above the levers and at the
   * housekeeping call itself. A prewarm build is an EMPTY strip, so what the scan costs is a cap
   * slot and an object; this is the width neighbourhood it uses. */
  var S41_DISP_PREWARM_KEYS = 3;        // widths the board scan queues per sheet, nearest the painted width
""",
    """  var S41_DISP_KEYS = 1;                // shipped per-sheet retained width count
  var S41_DISP_RECORDS_MAX = 2, s41DispRecordsStarted = 0; // two visible s41 actors: one full record each
  function s41DispKeyCap() { return S41_DISP_KEYS; }
""",
    "caps and harness flag",
)

rep(
    """  /* ROUND 15: cache construction has a deterministic prediction window and then stops. Twenty
   * nominal seconds = 1200 paints; on this box it closes before the last-ten-second A1 window. The
   * shipped arm performs no off-paint drawImage in this window—the work is 1:1 bitmap snapshots—so
   * A1 remains structural. The paint ordinal keeps replay order fixed. */
  var S41_DISP_WARM_PAINTS = 20 * S41_DISP_NOMINAL_HZ;
  function s41DispWarmStart() { /* paint ordinal already owns the deterministic clock */ }
  function s41DispWarmOpen() { return s41DispPaintSeq < S41_DISP_WARM_PAINTS; }
""",
    """  /* ROUND 16: construction closes on the retained-set invariant, never on a measurement-shaped
   * timer. The shipped design retains exactly two full records globally (one width on each visible
   * s41 actor). Warm-up is complete only after both records have started, every async build has
   * settled, and their off-paint cell queue is empty. Halving the paint rate therefore changes
   * WHEN closure is reached, not WHETHER A1 reaches zero. Late exact-cell fills are a separate
   * bounded LRU and remain eligible after this full-record set closes. */
  function s41DispWarmStart() { /* retained-set state below owns closure */ }
  function s41DispWarmComplete() {
    return s41DispRecordsStarted >= S41_DISP_RECORDS_MAX
      && s41DispBuilding === 0
      && (!s41DispQueue || s41DispQueue.length === 0)
      && (!s41DispFillQueue || s41DispFillQueue.length === 0)
      && !s41DispFillScheduled;
  }
  function s41DispWarmOpen() { return !s41DispWarmComplete(); }
""",
    "warm invariant",
)

rep(
    "  var s41DispScanWanted = false;        // a lazy miss happened: scan the board's sizes next paint\n",
    "",
    "dead scan flag declaration",
)

rep(
    "                decodeRejected: s41DispDecodeRejected, prewarmKeys: S41_DISP_PREWARM_KEYS,\n",
    "                decodeRejected: s41DispDecodeRejected,\n",
    "census prewarm key",
)

rep(
    """                fillSliceMsMax: Math.round(s41DispFillSliceMsMax * 100) / 100,
                fillSliceBudgetMs: S41_DISP_FILL_SLICE_MS, fillPerSlice: S41_DISP_FILL_PER_SLICE,
                fillLookahead: S41_DISP_FILL_LOOKAHEAD, warmPaints: S41_DISP_WARM_PAINTS,
                warmOpen: s41DispWarmOpen(), noMask: s41DispNoMaskControl,
""",
    """                fillSliceMsMax: Math.round(s41DispFillSliceMsMax * 100) / 100,
                fillSliceBudgetMs: S41_DISP_FILL_SLICE_MS, fillTimeoutMs: S41_DISP_FILL_TIMEOUT_MS,
                warmOpen: s41DispWarmOpen(), warmComplete: s41DispWarmComplete(),
                recordsStarted: s41DispRecordsStarted, recordsMax: S41_DISP_RECORDS_MAX,
                noMask: s41DispNoMaskControl,
""",
    "census fill constants",
)

rep(
    """                lateBytes: s41DispLateBytes, lateMb: Math.round(s41DispLateBytes / 1048576 * 100) / 100,
                lateMaxBytes: S41_DISP_LATE_BYTES_MAX, lateReady: s41DispLateReady,
                latePending: s41DispLatePending, lateHits: s41DispLateHits, lateEvicted: s41DispLateEvicted,
""",
    """                lateBytes: s41DispLateBytes, lateMb: Math.round(s41DispLateBytes / 1048576 * 100) / 100,
                lateMaxBytes: s41DispLateBudgetBytes(), lateReady: s41DispLateReady,
                latePending: s41DispLatePending, lateQueued: s41DispLateFillQueue.length,
                lateHits: s41DispLateHits, lateEvicted: s41DispLateEvicted,
                lateFillsOffPaint: s41DispLateFillsOffPaint,
""",
    "census late fields",
)

rep(
    """    var list = rec.disp || (rec.disp = []);
    if (!s41DispNoReadyPrewarmControl && !s41DispHarnessWarm && s41DispRecordsStarted >= S41_DISP_RECORDS_MAX) return null;
""",
    """    var list = rec.disp || (rec.disp = []);
    if (!s41DispNoReadyPrewarmControl && s41DispRecordsStarted >= S41_DISP_RECORDS_MAX) return null;
""",
    "start records max",
)

rep(
    "    if (!s41DispNoReadyPrewarmControl && !s41DispHarnessWarm) s41DispRecordsStarted += 1;\n",
    "    if (!s41DispNoReadyPrewarmControl) s41DispRecordsStarted += 1;\n",
    "records started",
)

rep(
    "    var cap = s41DispNoReadyPrewarmControl ? 0 : s41DispKeyCap(rec);\n",
    """    /* `?dispready=off` is the explicitly labelled NO-CACHE mechanism comparator: cap 0 means
     * neither full records nor late cells exist, so every cacheable cell takes the direct kernel. */
    var cap = s41DispNoReadyPrewarmControl ? 0 : s41DispKeyCap(rec);
""",
    "comparator label",
)

rep(
    "        var keep = Math.min(seen.length, S41_DISP_PREWARM_KEYS);\n",
    """        /* Harness-only scan: shipped caps still decide the population. Queue no more widths per
         * sheet than the shipped per-sheet cap can retain. */
        var keep = Math.min(seen.length, s41DispKeyCap(rec));
""",
    "scan keep",
)

rep(
    """    /* S44 - THE DISPLAY CACHE'S HOUSEKEEPING, s41 only: a lazy miss above asked for the board
     * scan; it runs here, once, and its queue is started a few builds per paint. Nothing on the
     * s38 path reaches this branch.
     * S45 ROUND 12 - THE PREWARM IS KEPT, AND MEASUREMENT IS WHY. Round 12 first took it out, on
     * the reasoning that a record whose cells fill on demand does no work ahead of its first blit.
     * What that missed is that the record ITSELF is what a blit looks for: without the scan the
     * first seconds of a round paint through the kernel instead of the cache, and the desktop-4x
     * s41 callback P95 read 21.0 ms against HEAD's 18.6 on this machine - the whole gap inside
     * castDraw, with 7 records at the round's start against HEAD's 159 (proof-r12/histogram-*,
     * the `-noprewarm` runs). What round 12 takes out of the scan is its COST, not the scan: a
     * prewarm build is now an EMPTY strip - no kernel cells, no ink proof, no PNG export, and no
     * bytes at all until a blit fills a cell of it. */
    if (s41()) {
      s41DispEvictStale();
      if (s41DispScanWanted) { s41DispScanWanted = false; s41DispScan(); }
      if (s41DispQueue.length) s41DispDrain(S41_DISP_PER_PAINT);
""",
    """    /* S44 display-cache housekeeping. The old board scan is now harness-only: no product path
     * assigns a scan request, and late-cell misses queue only their exact cell into the off-paint
     * slice. The shipped two-record set is created by actual demand. */
    if (s41()) {
      s41DispEvictStale();
      if (s41DispQueue.length) s41DispDrain(S41_DISP_PER_PAINT);
""",
    "housekeeping scan",
)

rep(
    """      if (s41()) {
        s41DispHarnessWarm = true;
        s41DispScanWanted = false; s41DispScan(!!oneShotsToo); s41DispDrain(1e9);
""",
    """      if (s41()) {
        /* Harness warm runs the scan through the SHIPPED caps: at most two records globally and
         * one width per sheet. Extra widths or a forced miss belong in evaluateOnNewDocument. */
        s41DispScan(!!oneShotsToo); s41DispDrain(1e9);
""",
    "warm hook flag",
)

start = s.index("  /* ROUND 15: late widths cannot start full strips after warm-up")
end = s.index("  /** The per-blit geometry", start)
new_late = """  /* ROUND 16: the late pool is READ-ONLY inside a paint. A resident ImageBitmap is a legal
   * 1:1 blit. A miss reserves a bounded entry and queues its exact cell; no kernel, prefetch or
   * createImageBitmap call runs here. The existing off-paint slice performs the fill later, while
   * this paint takes the same direct/scratch fallback counted by A2.
   *
   * The byte cap is derived from Tim's 60 MB design budget for six figures, applied to the number
   * of s41 figures this game can display and reduced by the retained full-record bytes actually
   * allocated. This replaces the unexplained 19.5 MB literal and makes the six-figure projection
   * a runtime invariant rather than a number chosen to clear its gate. */
  var S41_DISP_CACHE_BUDGET_BYTES = 60 * 1024 * 1024;
  var S41_DISP_CACHE_BUDGET_FIGURES = 6;
  var s41DispLateBytes = 0, s41DispLateReady = 0, s41DispLatePending = 0, s41DispLateHits = 0;
  var s41DispLateByFigure = {}, s41DispLateWasHit = false, s41DispLateSeq = 0;
  var s41DispLateList = [], s41DispLateEvicted = 0, s41DispLateFillQueue = [], s41DispLateFillsOffPaint = 0;
  function s41DispRecordBytes() {
    var C = CS41(), total = 0;
    if (!C) return 0;
    var sh = C.__sheets(), fig, clip, skin, q;
    for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
      var rec = sh[fig][clip][skin], list = rec && rec.disp;
      for (q = 0; list && q < list.length; q++) {
        var d = list[q];
        if (!d || !d.img) continue;
        if (d.filled) total += d.cellW * rec.frames * d.cellH * 4;
        if (d.rimFilled) total += d.rimW * rec.frames * d.rimH * 4;
      }
    }
    return total;
  }
  function s41DispLateBudgetBytes() {
    var activeFigures = Math.max(1, s41BaseFigures().length);
    return Math.max(0, Math.floor(S41_DISP_CACHE_BUDGET_BYTES * activeFigures /
      S41_DISP_CACHE_BUDGET_FIGURES) - s41DispRecordBytes());
  }
  function s41DispLateRemove(e, closeBitmap) {
    if (!e) return;
    var at = s41DispLateList.indexOf(e); if (at >= 0) s41DispLateList.splice(at, 1);
    var qi = s41DispLateFillQueue.indexOf(e); if (qi >= 0) s41DispLateFillQueue.splice(qi, 1);
    if (e.map && e.map[e.key] === e) delete e.map[e.key];
    if (closeBitmap && e.bmp && e.bmp.close) e.bmp.close();
    s41DispLateBytes = Math.max(0, s41DispLateBytes - e.bytes);
    if (e.bmp) s41DispLateReady = Math.max(0, s41DispLateReady - 1);
    else s41DispLatePending = Math.max(0, s41DispLatePending - 1);
    s41DispLateByFigure[e.figure] = Math.max(0, (s41DispLateByFigure[e.figure] || 0) - e.bytes);
  }
  function s41DispLateReserve(rec, i, cw, ch, slot, map, key) {
    var bytes = cw * ch * 4, budget = s41DispLateBudgetBytes();
    while (s41DispLateBytes + bytes > budget && s41DispLateList.length) {
      var victim = -1;
      for (var q = 0; q < s41DispLateList.length; q++) {
        if (!s41DispLateList[q].bmp) continue;
        if (victim < 0 || s41DispLateList[q].used < s41DispLateList[victim].used) victim = q;
      }
      if (victim < 0) break;
      s41DispLateRemove(s41DispLateList[victim], true); s41DispLateEvicted += 1;
    }
    if (s41DispLateBytes + bytes > budget) return null;
    var e = map[key] = { bmp: null, bytes: bytes, used: ++s41DispLateSeq, map: map, key: key,
      figure: rec.figure, rec: rec, frame: i, cellW: cw, cellH: ch, slot: slot };
    s41DispLateList.push(e); s41DispLateFillQueue.push(e);
    s41DispLateBytes += bytes; s41DispLatePending += 1;
    s41DispLateByFigure[rec.figure] = (s41DispLateByFigure[rec.figure] || 0) + bytes;
    s41DispFillSchedule();
    return e;
  }
  function s41DispLateCell(rec, i, cw, ch, slot) {
    s41DispLateWasHit = false;
    if (!rec || s41DispNoReadyPrewarmControl || s41DispOff || typeof root.createImageBitmap !== 'function') return null;
    var key = slot + '/' + cw + 'x' + ch + '/' + i;
    var map = rec.dispLate || (rec.dispLate = {}), e = map[key];
    if (e) {
      if (e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }
      return null;
    }
    s41DispLateReserve(rec, i, cw, ch, slot, map, key);
    return null;
  }
  function s41DispLateFillOne() {
    var e = s41DispLateFillQueue.shift();
    if (!e || !e.map || e.map[e.key] !== e || e.bmp) return 0;
    var rec = e.rec, cw = e.cellW, ch = e.cellH;
    var pad = e.slot ? s41DispRimScratch(rec, e.frame, cw, ch) : s41DispScratch(rec, e.frame, cw, ch);
    s41DispLateFillsOffPaint += 1;
    root.createImageBitmap(pad, 0, 0, cw, ch).then(function (bmp) {
      if (!e.map || e.map[e.key] !== e) { if (bmp.close) bmp.close(); return; }
      e.bmp = bmp; e.rec = null; s41DispLatePending -= 1; s41DispLateReady += 1;
      if (needsPaint) needsPaint();
    }, function () { s41DispLateRemove(e, false); });
    return 1;
  }
"""
s = s[:start] + new_late + s[end:]

rep(
    """  var S41_DISP_FILL_SLICE_MS = 12;      // demand-only all-width warm: one indivisible 4x cell reached 24.0 ms; gate remains <= 2x budget
  var S41_DISP_FILL_PER_SLICE = 12;     // elapsed-time is primary; this hard fallback also bounds a non-advancing clock
  var S41_DISP_FILL_TIMEOUT_MS = 1;     // pair 1 at 8 ms left 318/3432 cells cold; prompt bounded callbacks drain the finite retained set before warm closes
  var S41_DISP_FILL_LOOKAHEAD = 5;      // measured-best warm prediction: current + five cells; pool stays hard-capped at 20 MB
""",
    """  var S41_DISP_FILL_SLICE_MS = 2;       // fixed 4 ms gate = 2 x this design budget; one indivisible cell may overrun once
  var S41_DISP_FILL_TIMEOUT_MS = 40;     // idle work first; bounded fallback only after 40 ms without an idle period
""",
    "fill constants",
)

rep(
    """    var mask = slot ? d.rimCells : d.cells, n = rec.frames, k, j;
    for (k = 0; k <= S41_DISP_FILL_LOOKAHEAD; k++) {
      j = rec.loop ? (((i + k) % n) + n) % n : (i + k);
      if (j < 0 || j >= n) continue;
      if (want[j] || (mask && mask[j])) continue;
      want[j] = 1; s41DispFillWants += 1;
    }
""",
    """    var mask = slot ? d.rimCells : d.cells;
    if (i >= 0 && i < rec.frames && !want[i] && !(mask && mask[i])) {
      want[i] = 1; s41DispFillWants += 1;
    }
""",
    "remove record lookahead",
)

start = s.index("  function s41DispFillSchedule() {")
end = s.index("  /** Take the front entry off the fill queue", start)
new_slice = """  function s41DispFillSchedule() {
    if (s41DispFillScheduled || (!s41DispFillQueue.length && !s41DispLateFillQueue.length)) return;
    s41DispFillScheduled = true;
    if (typeof root.requestIdleCallback === 'function') {
      root.requestIdleCallback(s41DispFillSlice, { timeout: S41_DISP_FILL_TIMEOUT_MS });
    } else {
      root.setTimeout(s41DispFillSlice, 0);
    }
  }
  /** THE OFF-PAINT SLICE. Both full-record wants and late exact-cell misses enter here. The 2 ms
   * wall budget is the sole bound; deleting the second arbitrary turn count prevents one constant
   * from silently redefining another. One indivisible operation is allowed before the next clock
   * check, which is why the fixed gate remains 2 x budget = 4 ms. `all` is harness-only. */
  function s41DispFillSlice(deadline, all) {
    s41DispFillScheduled = false;
    s41DispFillSlices += 1;
    var t0 = root.performance ? root.performance.now() : 0, cells = 0;
    try {
      while (s41DispFillQueue.length || s41DispLateFillQueue.length) {
        if (!all && root.performance && (root.performance.now() - t0) >= S41_DISP_FILL_SLICE_MS) break;
        if (!s41DispFillQueue.length) { cells += s41DispLateFillOne(); continue; }
        var rec = s41DispFillQueue[0], d = s41DispFillQueue[1], slot = s41DispFillQueue[2];
        var want = slot ? d.rimWant : d.want;
        if (d.evicted || !want) {
          if (d.evicted) s41DispFillDropped += 1;
          s41DispFillDrop(d, slot);
          continue;
        }
        if (slot && !d.rim) {
          if (!rec.rim || rec.dispRimDead || !rec.dispRimReady) { s41DispFillDropped += 1; s41DispFillDrop(d, slot); continue; }
          try { s41DispLandRim(rec, d); } catch (err) {
            try { console.error('swoobah-xlplay: the ' + s41DispLabel(rec, d) + ' rim bake threw - that record stays on the kernel', err); } catch (e2) { /* nothing left to report with */ }
          }
          cells += 1;
          if (!d.rim) { s41DispFillDropped += 1; s41DispFillDrop(d, slot); continue; }
          continue;
        }
        var mask = slot ? d.rimCells : d.cells, n = rec.frames, j, did = false;
        for (j = 0; j < n; j++) {
          if (!want[j]) continue;
          want[j] = 0; did = true;
          if (mask && mask[j]) break;
          if (s41DispCellFill(rec, d, j, slot, 0)) { cells += 1; s41DispFillsOffPaint += 1; }
          break;
        }
        if (!did) s41DispFillDrop(d, slot);
      }
    } finally {
      if (root.performance) { var ms = root.performance.now() - t0; if (ms > s41DispFillSliceMsMax) s41DispFillSliceMsMax = ms; }
      s41DispFillSchedule();
    }
    return cells;
  }
"""
s = s[:start] + new_slice + s[end:]

p.write_text(s, encoding="utf-8", newline="\n")
print("patched", p)
