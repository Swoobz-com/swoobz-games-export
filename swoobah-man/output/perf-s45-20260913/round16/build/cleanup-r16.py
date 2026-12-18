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
    """  function s41DispWarmComplete() {
    return s41DispRecordsStarted >= S41_DISP_RECORDS_MAX
      && s41DispBuilding === 0
      && (!s41DispQueue || s41DispQueue.length === 0)
      && (!s41DispFillQueue || s41DispFillQueue.length === 0)
      && !s41DispFillScheduled;
  }
""",
    """  function s41DispRetainedSetComplete() {
    var C = CS41(), complete = 0;
    if (!C || s41DispRecordsStarted < S41_DISP_RECORDS_MAX) return false;
    var sh = C.__sheets(), fig, clip, skin, q;
    for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
      var rec = sh[fig][clip][skin], list = rec && rec.disp;
      for (q = 0; list && q < list.length; q++) {
        var d = list[q];
        if (!d || d.evicted || !d.img) continue;
        complete += 1;
        if ((d.filled || 0) < rec.frames) return false;
        if (rec.rim && !rec.dispRimDead && ((d.rimFilled || 0) < rec.frames)) return false;
      }
    }
    return complete >= S41_DISP_RECORDS_MAX;
  }
  function s41DispWarmComplete() {
    return s41DispRetainedSetComplete()
      && s41DispBuilding === 0
      && (!s41DispQueue || s41DispQueue.length === 0)
      && (!s41DispFillQueue || s41DispFillQueue.length === 0)
      && !s41DispFillScheduled;
  }
""",
    "retained-set completeness",
)

rep(
    """  function s41DispFillCancelWarmQueue() {
    while (s41DispFillQueue.length) {
      var d = s41DispFillQueue[1], slot = s41DispFillQueue[2];
      s41DispFillQueue.splice(0, 3);
      if (d) {
        if (slot) { d.rimFillQ = false; d.rimWant = null; }
        else { d.fillQ = false; d.want = null; }
      }
      s41DispFillDropped += 1;
    }
  }
""",
    "",
    "dead warm queue cancel",
)

replacements = {
    "the miss schedules a SCAN of every walkable square's\n   * drift-free size for every cached sheet; the sizes found are QUEUED and started\n   * S41_DISP_PER_PAINT per paint, so a layout change costs a few frames of spread work and no\n   * hitch, and after the queue drains no square the board can show falls back again.\n   * `__s41DispWarm()` runs the whole scan at once for a harness that wants a warm cache - and since\n   * round 10 that is a SPEED request, not a correctness one: a fallback frame is the same picture.\n   * WHEN IT IS REBUILT: never, for a size already built; S41_DISP_KEYS caps the records per sheet\n   * (paint-ordinal LRU beyond it) and S41_DISP_PREWARM_KEYS caps what the scan speculates on.":
    "the miss starts a record only while the shipped two-record set is incomplete; after that it\n   * queues only its exact late cell for the off-paint slice. `__s41DispWarm()` may scan widths for\n   * a harness, but the same shipped one-width-per-sheet / two-record-global caps still decide what\n   * exists. WHEN IT IS REBUILT: never, for a size already built.",
    "and what bounds the population instead is the prewarm neighbourhood (S41_DISP_PREWARM_KEYS)\n   *     plus the per-sheet LRU cap (S41_DISP_KEYS), both of which decide only HOW FAST a paint is,":
    "and what bounds the population instead is the shipped one-width-per-sheet cap\n   *     (S41_DISP_KEYS) plus the two-record global cap, both of which decide only HOW FAST a paint is,",
    "   - THE PAINT STILL PREWARMS, AND A MEASUREMENT IS WHY (verify-r12 MAJOR 3: three shipped\n   *     docblocks, this one included, stated the opposite of the code, on the exact mechanism the\n   *     churn was under dispute over). `s41DispScan` speculates S41_DISP_PREWARM_KEYS widths per\n   *     sheet into a four-slot cap - the amplifier the round-11 verifier attributed +62 % of the\n   *     churn to (LRU evictions 314 per 55 s against 145) - and round 12 took it out on the\n   *     reasoning that a record whose cells fill on demand does no work ahead of time. What that\n   *     missed is that the RECORD is what a blit looks for: without the scan the first seconds of a\n   *     round paint through the kernel instead of the cache (7 records at the round's start against\n   *     HEAD's 159) and the desktop-4x s41 callback P95 read 21.0 ms against HEAD's 18.6\n   *     (`proof-r12/histogram-new-noprewarm/`). So the scan is KEPT and what is gone is its COST: a\n   *     prewarm build is an EMPTY strip - no kernel cell, no ink proof, no export and no bytes at\n   *     all until a cell of it is filled. The paint asks for it in exactly one place (the\n   *     housekeeping at the end of `drawGhosts`, via `s41DispScanWanted`); `__s41DispWarm` runs the\n   *     same scan for a harness and also fills every cell, so the agreement gate's walk is\n   *     exhaustive rather than sparse.":
    "   - ROUND 16 REMOVES THE PRODUCT BOARD SCAN. Actual demand creates at most the shipped two full\n   *     records; subsequent exact cells queue to the bounded off-paint late pool. `__s41DispWarm`\n   *     retains a harness-only scan, but it cannot bypass either shipped cap and fills only that\n   *     shipped population for exhaustive agreement checks.",
    "   * bounds, and NEITHER can change a raster (the law above): the board scan prewarms only the\n   * PREWARM_KEYS widths nearest the width its figure is actually being painted at, and the per-sheet\n   * LRU cap holds KEYS records by paint ordinal. A width outside both is drawn from the scratch and\n   * built on its next ask. */":
    "   * bounds, and NEITHER can change a raster (the law above): one retained width per sheet and\n   * two retained records globally. A width outside them is drawn from the scratch and its exact\n   * late cell is queued off-paint. */",
    "   *  for every cached sheet of every ready figure the integer (cw, ch) that size gives - deduped\n   *  per sheet in a tiny local list. Runs after a shipped lazy miss and from the explicit harness\n   *  warm; allocates queue entries and nothing else.\n   *\n   *  S45 ROUND 10 - IT PREWARMS A NEIGHBOURHOOD, NOT THE WHOLE PLATE. With the bucket collapse\n   *  retired (every width is its own record) the plate's 16 integer widths a figure would be 2.3x\n   *  the population the 60 MB budget was measured against, so a sheet queues only the\n   *  S41_DISP_PREWARM_KEYS widths NEAREST the width it is actually being painted at - the ones a\n   *  walking figure reaches next. A width outside the neighbourhood is not a hole: the paint draws\n   *  it from the scratch at the same pixels (the law) and asks for the record, which is built\n   *  before the next paint. So this bound is a cost decision end to end, never a raster one. */":
    "   *  for every cached sheet of every ready figure the integer (cw, ch) that size gives - deduped\n   *  per sheet in a tiny local list. ROUND 16: this scan is harness-only. It queues at most the\n   *  shipped per-sheet cap, and s41DispStart still enforces the shipped two-record global cap. */",
    "   *   - THE CELL IS FILLED IN A SLICE THAT IS NOT A PAINT. The blit MARKS the cell it wanted - and\n   *     the next S41_DISP_FILL_LOOKAHEAD frames of the same clip, which are the cells the walker\n   *     asks for next - and schedules `s41DispFillSlice` through `requestIdleCallback` WITH A\n   *     TIMEOUT (a main thread too busy ever to be idle still gets the callback, so a cell cannot\n   *     be starved into a permanent in-paint fallback; a page with no idle callback gets a task).\n   *     One slice spends at most S41_DISP_FILL_SLICE_MS of wall time and fills at most\n   *     S41_DISP_FILL_PER_SLICE cells, then re-schedules: the budget is what keeps it out of a\n   *     vsync and the count is what bounds it when the clock is throttled below one cell a slice.":
    "   *   - THE CELL IS FILLED IN A SLICE THAT IS NOT A PAINT. The blit marks only the exact cell it\n   *     wanted and schedules `s41DispFillSlice` through requestIdleCallback with a 40 ms fallback.\n   *     One slice spends at most S41_DISP_FILL_SLICE_MS wall time, then re-schedules; there is no\n   *     second arbitrary turn-count or prediction-window constant.",
    "  /** Mark cell `i` - and the next frames this clip will ask for - to be filled OFF the paint, and\n   *  make sure a slice is coming. Called BY A BLIT, so it is bounded to: one Uint8Array per record\n   *  per slot (frames bytes) on first use, at most LOOKAHEAD+1 byte writes, and at most one queue\n   *  entry per (record, slot). `slot` 1 also asks the slice to LAND the rim strip, which is the work":
    "  /** Mark exact cell `i` to be filled OFF the paint and make sure a slice is coming. Called BY\n   *  A BLIT, so it is bounded to one Uint8Array per record/slot, one byte write, and at most one\n   *  queue entry per (record, slot). `slot` 1 also asks the slice to LAND the rim strip, the work",
}
for old, new in replacements.items():
    rep(old, new, "stale comment")

p.write_text(s, encoding="utf-8", newline="\n")
print("cleaned", p)
