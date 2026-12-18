from pathlib import Path

p = Path(r"C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\xlplay.js")
s = p.read_text(encoding="utf-8")


def rep(old: str, new: str, label: str) -> None:
    global s
    n = s.count(old)
    if n != 1:
        raise SystemExit(f"{label}: expected 1 occurrence, found {n}")
    s = s.replace(old, new)


rep(
    """  function s41DispLateCell(rec, i, cw, ch, slot) {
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
""",
    """  function s41DispLateCell(rec, i, cw, ch, slot) {
    s41DispLateWasHit = false;
    if (!rec || s41DispNoReadyPrewarmControl || s41DispOff || typeof root.createImageBitmap !== 'function') return null;
    var key = slot + '/' + cw + 'x' + ch + '/' + i;
    var map = rec.dispLate, e = map && map[key];
    if (e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }
    return null;
  }
  /** Miss bookkeeping is separate from the late-cell READ. This may allocate a tiny map/entry and
   * queue one exact cell, but it never calls the kernel or prefetches; the paint still falls back
   * to s41DispScratch/s41DispRimScratch and the off-paint slice owns every fill. */
  function s41DispWantLateCell(rec, i, cw, ch, slot) {
    if (!rec || s41DispNoReadyPrewarmControl || s41DispOff || typeof root.createImageBitmap !== 'function') return;
    var key = slot + '/' + cw + 'x' + ch + '/' + i;
    var map = rec.dispLate || (rec.dispLate = {});
    if (!map[key]) s41DispLateReserve(rec, i, cw, ch, slot, map, key);
  }
""",
    "split late read and queue",
)

rep(
    """        src = s41DispLateCell(rec, i, w, h, 0) || s41DispScratch(rec, i, w, h);
        if (!s41DispLateWasHit) s41DispDirectCells += 1;
""",
    """        src = s41DispLateCell(rec, i, w, h, 0);
        if (!src) { s41DispWantLateCell(rec, i, w, h, 0); src = s41DispScratch(rec, i, w, h); }
        if (!s41DispLateWasHit) s41DispDirectCells += 1;
""",
    "body late call",
)

rep(
    """          rim = s41DispLateCell(rec, i, w, h, 1) || s41DispRimScratch(rec, i, w, h);
          if (!s41DispLateWasHit) s41DispDirectRimCells += 1;
""",
    """          rim = s41DispLateCell(rec, i, w, h, 1);
          if (!rim) { s41DispWantLateCell(rec, i, w, h, 1); rim = s41DispRimScratch(rec, i, w, h); }
          if (!s41DispLateWasHit) s41DispDirectRimCells += 1;
""",
    "rim late call",
)

rep(
    """        src = s41DispLateCell(rec, i, w, h, 0) || s41DispScratch(rec, i, w, h);
        if (!s41DispLateWasHit) s41DispDirectCells += 1;
""",
    """        src = s41DispLateCell(rec, i, w, h, 0);
        if (!src) { s41DispWantLateCell(rec, i, w, h, 0); src = s41DispScratch(rec, i, w, h); }
        if (!s41DispLateWasHit) s41DispDirectCells += 1;
""",
    "blink late call",
)

p.write_text(s, encoding="utf-8", newline="\n")
print("split late read path", p)
