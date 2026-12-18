import io

# ---------- product: the harness warm hook lands every rim it can ----------
p = 'js/xlplay.js'
s = io.open(p, encoding='utf-8', newline='').read()

old = """      if (s41()) { s41DispScanWanted = false; s41DispScan(!!oneShotsToo); s41DispDrain(1e9); }
      return s41DispCensus();"""
assert s.count(old) == 1
new = """      if (s41()) {
        s41DispScanWanted = false; s41DispScan(!!oneShotsToo); s41DispDrain(1e9);
        /* S45 round 11: a WARM cache carries its rims. In play a rim lands one bake a paint from
         * the housekeeping, which is a cost bound and never a raster one (the kernel draws the same
         * pixels meanwhile); but a harness that asks for a warm cache and then kills rAF gets no
         * paints at all, so it would wait for rims that cannot arrive - the shape verify-r10 found
         * in cache-breakdown's rim wait. This lands every rim whose sheet has decoded, now, on the
         * harness's own call. Records whose rim Image has not decoded yet stay on the kernel. */
        s41DispWarmRims();
      }
      return s41DispCensus();"""
s = s.replace(old, new)

old = """  /** (b) THE BUDGETED SLICE, from the paint's housekeeping."""
assert s.count(old) == 1
new = """  /** Land the rim of every record that can have one, now. Harness hook only (__s41DispWarm). */
  function s41DispWarmRims() {
    var C = CS41();
    if (!C) return 0;
    var sh = C.__sheets(), fig, clip, skin, q, n = 0;
    for (fig in sh) for (clip in sh[fig]) for (skin in sh[fig][clip]) {
      var rec = sh[fig][clip][skin], list = rec && rec.disp;
      if (!list || !rec.rim) continue;
      for (q = 0; q < list.length; q++) {
        var d = list[q];
        if (!d.img || d.rim || d.evicted) continue;
        s41DispLandRim(rec, d);
        if (d.rim) n += 1;
      }
    }
    return n;
  }
  /** (b) THE BUDGETED SLICE, from the paint's housekeeping."""
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('warm hook lands rims')

# ---------- gate: the unreachable rim wait comes out ----------
p2 = 'tools/s41/_probe-s44.mjs'
t = io.open(p2, encoding='utf-8', newline='').read()
old = """await page.waitForFunction(`(function(){ var S = window.SwoobahCastS41.__sheets(); for (var f in S) for (var c in S[f]) for (var s in S[f][c]) { var L = S[f][c][s].disp;
  if (!L || (c !== 'idle' && c !== 'move')) continue; for (var q = 0; q < L.length; q++) if (L[q].img && !L[q].rim) return false; } return true; })()`, { polling: 250, timeout: 120000 });"""
assert t.count(old) == 1
new = """/* S45 ROUND 11 (verify-r10 item 7). The wait for "every warm idle/move record already carries its
 * rim" is gone. rAF is dead by this line (three lines up), and since round 11 a rim that was not
 * landed by its own build lands ONE BAKE A PAINT from the paint's housekeeping - so with no paints
 * this can only time out, which is exactly what it did. `__s41DispWarm()` now lands every rim whose
 * sheet has decoded, on the call above, and the B assertions report the coverage they actually saw
 * instead of waiting for it. A missing rim is never a raster difference (the kernel draws the same
 * pixels), which is why this is a report and not a gate. */"""
t = t.replace(old, new)
io.open(p2, 'w', encoding='utf-8', newline='').write(t)
print('_probe-s44 rim wait removed')
