"""S45 round 12, patch B: a record build is an EMPTY strip (the ink proof is per SHEET), and the
board scan comes back now that a prewarm build costs nothing. Run from the game dir."""
import io

p = 'js/xlplay.js'
s = io.open(p, encoding='utf-8').read()


def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (a[:90], s.count(a))
    s = s.replace(a, b)


# 1. the ink proof is a property of the SHEET, not of the size
rep("""      if (!s41DispStripControl) {
        k = s41DispKernel(slot, img, i * rec.cell[0], rec.cell[0], rec.cell[1], d.cellW, d.cellH);
        if (prove === 1) { s41DispCellProofs += 1; ok = s41DispProvedCell(k, 0, d.cellW, d.cellH); }
      }""",
    """      if (!s41DispStripControl) {
        k = s41DispKernel(slot, img, i * rec.cell[0], rec.cell[0], rec.cell[1], d.cellW, d.cellH);
        if (prove === 1) { s41DispCellProofs += 1; ok = s41DispProvedCell(k, 0, d.cellW, d.cellH); if (ok) s41DispInkProved(rec, slot); }
      }""")

rep("""          if (prove === 1) { s41DispCellProofs += 1; ok = s41DispProvedCell(slot ? d.rim : d.img, i * d.cellW, d.cellW, d.cellH); }""",
    """          if (prove === 1) { s41DispCellProofs += 1; ok = s41DispProvedCell(slot ? d.rim : d.img, i * d.cellW, d.cellW, d.cellH); if (ok) s41DispInkProved(rec, slot); }""")

# 2. the two helpers
rep("""  /** The body cell a blit wants, filled on demand. False = draw it from the kernel this frame. */""",
    """  /** S45 ROUND 12 - THE INK PROOF IS A PROPERTY OF THE IMAGE, NOT OF THE SIZE, so it is made ONCE
   *  PER SHEET. What S34's lilac square proved is that `drawImage` of a not-yet-decoded Image draws
   *  a blank; once THIS Image has been seen to draw ink, no later resample of it at another width
   *  can be that blank, and a second read-back would only re-measure the same fact. So the first
   *  record of a sheet proves its cell and every record after it opens its strip with no read-back
   *  at all - which is what takes the ink proof off the churn entirely (r11: 12.90 full-strip
   *  read-backs a second on an idle board, 0.43 Mpx/s). The rim's ink is proved apart from the
   *  body's: they are two Images. */
  function s41DispInkProved(rec, slot) { if (slot) rec.dispRimInkProved = true; else rec.dispInkProved = true; }
  /** Open `d`'s strip so the blits can fill it. A sheet whose ink is already proved needs no cell
   *  at all here: the strip is an EMPTY canvas until a blit asks for a cell, which is what makes a
   *  record creation free in both work and bytes (a canvas allocates its backing store on the first
   *  draw, not when its size is set). Returns false only while the ink is unproved AND the proving
   *  cell could not be drawn - which is the S34 case the whole ladder above exists for. */
  function s41DispMake(rec, d, slot) {
    if (slot ? d.rim : d.img) return true;
    if (slot ? rec.dispRimInkProved : rec.dispInkProved) { s41DispOpen(rec, d, slot); return true; }
    return s41DispCellFill(rec, d, s41DispWantCell(rec), slot, 1);
  }
  /** The body cell a blit wants, filled on demand. False = draw it from the kernel this frame. */""")

# 3. the builds go through s41DispMake
rep("""    if (!s41DispCellFill(rec, d, s41DispWantCell(rec), 0, 1)) {
      d.attempt += 1;""",
    """    if (!s41DispMake(rec, d, 0)) {
      d.attempt += 1;""")
rep("""      if (!s41DispCellFill(rec, d, s41DispWantCell(rec), 0, 1)) {
        attempt += 1;""",
    """      if (!s41DispMake(rec, d, 0)) {
        attempt += 1;""")
rep("""    if (!s41DispCellFill(rec, d, s41DispWantCell(rec), 1, 1)) { s41DispRimUnproved += 1; return; }""",
    """    if (!s41DispMake(rec, d, 1)) { s41DispRimUnproved += 1; return; }""")

# 4. the census bills a strip from its first drawn cell
rep("""          f.bytes += d.cellW * rec.frames * d.cellH * 4;
          /* r12: what the strip's bytes are actually CARRYING - a canvas allocates whole, so this
           * is occupancy, not a smaller bill (see the note beside `cellFills`). */
          f.cellsFilled += d.filled || 0; f.cellsTotal += rec.frames;
          /* the rim at ITS OWN size (half the copy's under lever (a)) */
          if (d.rim) { var rb = d.rimW * rec.frames * d.rimH * 4; f.bytes += rb; f.rimBytes += rb;
                       f.rimCellsFilled += d.rimFilled || 0; f.cellsTotal += rec.frames; }""",
    """          /* r12: a strip is billed WHOLE from its first drawn cell (a canvas allocates its backing
           * store on the first draw, not when its size is set) and not at all before that - an OPEN
           * but undrawn record is an object and an empty canvas. `cellsFilled` / `cellsTotal`
           * report the occupancy that bill is carrying. */
          if (d.filled) f.bytes += d.cellW * rec.frames * d.cellH * 4;
          f.cellsFilled += d.filled || 0; f.cellsTotal += rec.frames;
          /* the rim at ITS OWN size (half the copy's under lever (a)) */
          if (d.rimFilled) { var rb = d.rimW * rec.frames * d.rimH * 4; f.bytes += rb; f.rimBytes += rb; }
          if (d.rim) { f.rimCellsFilled += d.rimFilled || 0; f.cellsTotal += rec.frames; }""")

# 5. the paint prewarms again
rep("""    /* r12: the miss no longer asks for a board scan - the record it is about to create is the only
     * one this paint has any evidence for, and its cells fill as they are asked for. */
    s41DispStart(rec, rw, rh, false);""",
    """    s41DispScanWanted = true;
    s41DispStart(rec, rw, rh, false);""")

rep("""    /* S44 - THE DISPLAY CACHE'S HOUSEKEEPING, s41 only. Nothing on the s38 path reaches this branch.
     * S45 ROUND 12: the board SCAN is no longer one of the things it does (verify-r11 blocker 1,
     * attribution term 2). It prewarmed S41_DISP_PREWARM_KEYS widths a sheet into a four-slot cap
     * while the plate spans sixteen, so the cap thrashed - and with cells filling on demand a
     * prewarmed record does no work ahead of its first blit anyway, it only takes a slot from a
     * width that IS being painted. `s41DispScan` / `s41DispDrain` are the harness's now
     * (`__s41DispWarm`); the drain below stays because the harness's queue is the only thing that
     * can be in it and an abandoned entry must not outlive the paint that made it. */
    if (s41()) {
      s41DispEvictStale();
      if (s41DispQueue.length) s41DispDrain(S41_DISP_PER_PAINT);
      if (s41DispShotQueue.length) s41DispDrainShots();   // (b) both ghost passes share this paint's deadline
    }""",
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
      if (s41DispShotQueue.length) s41DispDrainShots();   // (b) both ghost passes share this paint's deadline
    }""")

rep("""  /* r12: the board scan is the harness's (`__s41DispWarm`); the paint does not prewarm. */
""", """  var s41DispScanWanted = false;        // a lazy miss happened: scan the board's sizes next paint
""")

rep("""        s41DispScan(!!oneShotsToo); s41DispDrain(1e9);""",
    """        s41DispScanWanted = false; s41DispScan(!!oneShotsToo); s41DispDrain(1e9);""")

io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('patch B ok')
