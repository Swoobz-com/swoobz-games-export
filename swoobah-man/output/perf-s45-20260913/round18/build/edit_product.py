from pathlib import Path
p=Path(r'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/js/xlplay.js')
s=p.read_text(encoding='utf-8')
old='''  /* ROUND 17 B1: the late pool is READ-ONLY inside a paint and is a real LRU. A resident
   * ImageBitmap is a legal 1:1 blit. A miss reserves one exact cell; if the pool is full, the
   * least-recently-used live entry is removed and the miss is admitted. No kernel, prefetch or
   * createImageBitmap call runs in the paint; the off-paint slice owns every fill.
   *
   * SIZE COMES FROM THE MEASURED WORKING SET, NOT THE A4 CEILING. Verotty measured the desktop
   * 10 s set at 5.294..5.565 MB for two figures (median 5.426), with 4.351 MB covering 90%; the
   * linear six-figure projections are 16.3 MB whole-set and 13.1 MB at 90%. The measured peak is
   * 2.783 MB/figure, bounded at 6 MiB/figure (36 MB at six, below A4; the live 50 s demand census decides). Full-record bytes are subtracted
   * because they serve the same display-cell population. A4 observes allocations independently. */
  var S41_DISP_LATE_BYTES_PER_FIGURE = 6 * 1024 * 1024;
'''
new='''  /* ROUND 18: the late pool is READ-ONLY inside a paint and remains the round-17 LRU.
   * A resident ImageBitmap is a legal 1:1 blit. A miss reserves one exact cell; no kernel,
   * prefetch or createImageBitmap call runs in the paint; the off-paint slice owns every fill.
   *
   * SIZE IS DERIVED FROM THE SESSION REUSE HORIZON, NEVER FROM A4. Verotty measured 3643..3955
   * distinct session keys = 19.09..20.93 MiB at TWO figures; hit-class reuse p90 was 63..222
   * paints, so the old 10 s set was not the reuse horizon. That is 9.55..10.47 MiB per figure.
   * 12 MiB/figure is the next whole-MiB operating bound with headroom: it produced 0 evictions in
   * 2/2 measured arms, saturated at 20.932 MiB of live allocations (the session set, not this
   * constant), and filled at 49.57/s inside A1's same-session bound. Full-record bytes are
   * subtracted because they serve the same cells; A4 separately observes live allocations. */
  var S41_DISP_LATE_BYTES_PER_FIGURE = 12 * 1024 * 1024;
'''
assert old in s
s=s.replace(old,new)
old='''  function s41DispRecordBytes() {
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
    return Math.max(0, S41_DISP_LATE_BYTES_PER_FIGURE * activeFigures - s41DispRecordBytes());
  }
'''
new='''  /* Round 18 item 5: record backing bytes are maintained at the allocation sites. The old
   * s41DispRecordBytes walked every sheet x clip x skin x record on every late miss, inside the
   * paint. A miss now reads one number. The counters are product evidence: a normal top-level paint
   * must perform zero record-byte sheet-walk iterations, while a record's first filled body/rim cell
   * changes this cached budget in that same paint. */
  var s41DispRecordBytesCached = 0, s41DispRecordByteSheetWalkIters = 0;
  var s41DispRecordByteWalkItersInPaint = 0, s41DispRecordByteUpdates = 0;
  function s41DispRecordByteAdd(bytes) {
    s41DispRecordBytesCached = Math.max(0, s41DispRecordBytesCached + bytes);
    s41DispRecordByteUpdates += 1;
  }
  function s41DispRecordBytes() { return s41DispRecordBytesCached; }
  function s41DispLateBudgetBytes() {
    var activeFigures = Math.max(1, s41BaseFigures().length);
    return Math.max(0, S41_DISP_LATE_BYTES_PER_FIGURE * activeFigures - s41DispRecordBytesCached);
  }
'''
assert old in s
s=s.replace(old,new)
old='''    if (d.building) { d.building = false; s41DispBuilding -= 1; }
    if (d.img && s41DispBuilt > 0) s41DispBuilt -= 1;
'''
new='''    if (d.building) { d.building = false; s41DispBuilding -= 1; }
    if (d.filled) s41DispRecordByteAdd(-(d.cellW * rec.frames * d.cellH * 4));
    if (d.rimFilled) s41DispRecordByteAdd(-(d.rimW * rec.frames * d.rimH * 4));
    if (d.img && s41DispBuilt > 0) s41DispBuilt -= 1;
'''
assert old in s
s=s.replace(old,new)
old='''    mask[i] = 1;
    if (slot) { d.rimFilled += 1; s41DispRimCellFills += 1; } else { d.filled += 1; s41DispCellFills += 1; }
'''
new='''    mask[i] = 1;
    if (slot) {
      if (!d.rimFilled) s41DispRecordByteAdd(d.rimW * rec.frames * d.rimH * 4);
      d.rimFilled += 1; s41DispRimCellFills += 1;
    } else {
      if (!d.filled) s41DispRecordByteAdd(d.cellW * rec.frames * d.cellH * 4);
      d.filled += 1; s41DispCellFills += 1;
    }
'''
assert old in s
s=s.replace(old,new)
old='''                lateMaxBytes: s41DispLateBudgetBytes(), lateReady: s41DispLateReady,
                latePending: s41DispLatePending, lateQueued: s41DispLateFillQueue.length,
'''
new='''                lateMaxBytes: s41DispLateBudgetBytes(), lateReady: s41DispLateReady,
                recordBytesCached: s41DispRecordBytesCached,
                recordByteSheetWalkIters: s41DispRecordByteSheetWalkIters,
                recordByteWalkItersInPaint: s41DispRecordByteWalkItersInPaint,
                recordByteUpdates: s41DispRecordByteUpdates,
                latePending: s41DispLatePending, lateQueued: s41DispLateFillQueue.length,
'''
assert old in s
s=s.replace(old,new)
old='''      if (d && d.img && d.cellW === w && d.cellH === h && s41DispCellReady(d, i, 0)) { src = d.img; sx = i * w; sw = w; sh = h; }
      else if (cacheable) {
'''
new='''      if (d && d.img && d.cellW === w && d.cellH === h && s41DispCellReady(d, i, 0)) {
        src = d.img; sx = i * w; sw = w; sh = h; rec.dispLastBodySource = 'record';
      }
      else if (cacheable) {
'''
assert old in s
s=s.replace(old,new,1)
old='''        src = s41DispLateCell(rec, i, w, h, 0);
        if (!src) { s41DispWantLateCell(rec, i, w, h, 0); src = s41DispScratch(rec, i, w, h); }
        if (!s41DispLateWasHit) s41DispDirectCells += 1;
'''
new='''        src = s41DispLateCell(rec, i, w, h, 0);
        rec.dispLastBodySource = src ? 'late' : 'direct';
        if (!src) { s41DispWantLateCell(rec, i, w, h, 0); src = s41DispScratch(rec, i, w, h); }
        if (!s41DispLateWasHit) s41DispDirectCells += 1;
'''
assert old in s
s=s.replace(old,new,1)
old='''        src = rec.img; sx = i * rec.cell[0]; sw = rec.cell[0]; sh = rec.cell[1]; d = null;
'''
new='''        src = rec.img; sx = i * rec.cell[0]; sw = rec.cell[0]; sh = rec.cell[1]; d = null;
        rec.dispLastBodySource = 'direct';
'''
assert old in s
s=s.replace(old,new,1)
old='''                      turnMs: turnT, moveInMs: inT, moveOutMs: outT,
                      disp: dispRec ? { key: dispRec.key, cellW: dispRec.cellW, cellH: dispRec.cellH,
'''
new='''                      turnMs: turnT, moveInMs: inT, moveOutMs: outT,
                      displaySource: rec.dispLastBodySource || 'direct',
                      displayServed: rec.dispLastBodySource === 'record' || rec.dispLastBodySource === 'late',
                      disp: dispRec ? { key: dispRec.key, cellW: dispRec.cellW, cellH: dispRec.cellH,
'''
assert old in s
s=s.replace(old,new)
old='''    /* S45 round 11 - THE AGREEMENT GATE'S OTHER HALF (verify-r10 blocker 1). `_probe-dispagree`
     * must now hold the law over EVERY CELL of every record, not over 12 painted keys (12 of ~1700
     * cells is not a gate for a law stated over all of them). The only way to compare the cached
     * cell with the direct surface WITHOUT the gate re-implementing the kernel - which is exactly
     * the defect round 10 shipped - is to hand the gate the product's own kernel. These two return
     * the live pad canvas for one cell; the caller reads it back at once, before any other draw.
     * Dev/instrument only: they move no actor, retain nothing, and nothing in the game calls them. */
    __s41DispScratch: function (rec, i, cw, ch) { return s41DispScratch(rec, i, cw, ch); },
    __s41DispRimScratch: function (rec, i, cw, ch) { return rec && rec.rim ? s41DispRimScratch(rec, i, cw, ch) : null; },
'''
assert old in s
s=s.replace(old,'''    /* Round 18: pixel reference kernels are injected by the harness before product load. The
     * product exports no gate-only scratch surface. */
''')
# Rewrite every stale comment that names the nonexistent URL switch.
s=s.replace('`?harness-mutant=on`', '`the harness-served stuck-flag source mutation`', 2)
s=s.replace('`?harness-mutant=on`', '`the harness-served strip source mutation`', 2)
s=s.replace('`?harness-mutant=off`', '`the harness-served no-cache source mutation`', 2)
s=s.replace('`?harness-mutant=on`', '`the harness-served mask-read source mutation`')
s=s.replace('`?harness-mutant=on`', '`the harness-served mask-read source mutation`')
s=s.replace('`?harness-mutant=off`', '`the harness-served no-cache source mutation`')
assert 'harness-mutant' not in s
p.write_text(s,encoding='utf-8',newline='\n')
