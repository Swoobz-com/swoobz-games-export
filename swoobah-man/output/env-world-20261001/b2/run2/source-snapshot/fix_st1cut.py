# B2 run 2 fix (gate 4 ST1 lane gate): the steam lane cut is a filled quad path, so the anti-aliased quad boundary keeps part of the full-strength steam
# (desktop 5.6 L*, phone 8.1 L* on lane-ink edge px at laneAlpha 0.06; the eroded interior stays <= 1.9 L*). The cut becomes the UNION of the quads and a
# round-joined stroke of STEAM_LANE_PAD_PX group px (fill + stroke drawn opaque into a mask canvas once per steam group, then ONE destination-out draw at
# 1 - laneAlpha, so the overlap is not cut twice). python fix_st1cut.py <in.js> <out.js>
import sys
p = sys.argv[1]; s = open(p, encoding='utf8', newline='').read()
def rep(a, b):
    global s
    assert s.count(a) == 1, ('anchor', a[:90]); s = s.replace(a, b)
rep("""  var GROUP_PAD = 30;""",
    """  var GROUP_PAD = 30;
  var STEAM_LANE_PAD_PX = 1.5;         /* B2 run 2 (ST1 lane gate): the steam lane cut reaches this many GROUP-canvas px (= canvas px, the group canvas is at the drift-free view scale) past each lane
                                        * quad, so the quad's anti-aliased boundary pixels are cut in full too; measured: without it lane-ink edge px kept 5.6 L* (desktop) / 8.1 L* (phone) of steam */""")
rep("""        if (g.laneQuads && g.laneQuads.length) { g.cx.save(); g.cx.globalCompositeOperation = 'destination-out'; g.cx.globalAlpha = 1 - vent.laneAlpha; g.cx.fillStyle = '#000'; g.cx.beginPath(); laneQuadPath(g.cx, g.laneQuads); g.cx.fill(); g.cx.restore(); }""",
    """        if (g.laneQuads && g.laneQuads.length) {
          if (!g.cut) {          /* B2 run 2: the dilated cut, built once per group (its quads are fixed for the cache's life): the quads filled + stroked (round joins) opaque into a mask */
            g.cut = mkCanvas(g.w, g.h); var cx2 = g.cut.getContext('2d'); cx2.fillStyle = '#000'; cx2.strokeStyle = '#000'; cx2.lineJoin = 'round'; cx2.lineWidth = 2 * STEAM_LANE_PAD_PX;
            cx2.beginPath(); laneQuadPath(cx2, g.laneQuads); cx2.fill(); cx2.stroke();
          }
          g.cx.save(); g.cx.globalCompositeOperation = 'destination-out'; g.cx.globalAlpha = 1 - vent.laneAlpha; g.cx.drawImage(g.cut, 0, 0); g.cx.restore();
        }""")
open(sys.argv[2], 'w', encoding='utf8', newline='').write(s)
