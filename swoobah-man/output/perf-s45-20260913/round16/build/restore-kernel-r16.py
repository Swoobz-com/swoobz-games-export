from pathlib import Path
p=Path(r"C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\js\xlplay.js")
s=p.read_text(encoding="utf-8")
anchor="""  var s41DispLateByFigure = {}, s41DispLateWasHit = false, s41DispLateSeq = 0;
  var s41DispLateList = [], s41DispLateEvicted = 0, s41DispLateFillQueue = [], s41DispLateFillsOffPaint = 0;
"""
insert=anchor+"""  function s41DispKernel(slot, img, sx, sw, sh, cw, ch) {
    var pad = s41DispPads[slot];
    var c = pad.c;
    if (!c) { c = pad.c = root.document.createElement('canvas'); c.width = 0; }
    if (c.width !== cw || c.height !== ch) {
      c.width = cw; c.height = ch;
      pad.g = null;
    }
    var g2 = pad.g;
    if (!g2) { g2 = pad.g = c.getContext('2d', { willReadFrequently: true }); }
    else g2.clearRect(0, 0, cw, ch);
    g2.imageSmoothingEnabled = true;
    g2.imageSmoothingQuality = 'high';
    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);
    if (s41DispInCopy === 2) { /* the lazy fill counts itself */ }
    else if (s41DispInCopy) { if (slot) s41DispRimCopyCells += 1; else s41DispCopyCells += 1; }
    else if (slot) s41DispRimScratchBlits += 1; else s41DispScratchBlits += 1;
    return c;
  }
  /** The body cell: direct fallback and cached cells share this one kernel. */
  function s41DispScratch(rec, i, cw, ch) {
    return s41DispKernel(0, rec.img, i * rec.cell[0], rec.cell[0], rec.cell[1], cw, ch);
  }
  /** The rim cell uses the same kernel on the sheet's own S43 bake. */
  function s41DispRimScratch(rec, i, cw, ch) {
    return s41DispKernel(1, rec.rim, i * rec.cell[0], rec.cell[0], rec.cell[1], cw, ch);
  }
"""
if s.count(anchor)!=1: raise SystemExit(f'kernel anchor count {s.count(anchor)}')
if 'function s41DispKernel(' in s: raise SystemExit('kernel already present')
s=s.replace(anchor,insert)
p.write_text(s,encoding='utf-8',newline='\n')
print('restored kernel functions')
