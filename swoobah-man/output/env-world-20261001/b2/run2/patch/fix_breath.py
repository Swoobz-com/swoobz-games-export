# B2 run 2 fix F2 (gate 1, zone 2 present): the old lava breath path keeps v6's cell set (every lava cell minus the cells of the FIRST zone, index 0) and every LATER
# zone removes its own cells with an even-odd clip. Before: a later zone's cells were dropped from the one path, which changed the rasteriser's rounding at quad seams
# far outside that zone (CPU raster: 31 px, 1 level, desktop, at every pin). With no later zone the clip is not set and the draw is byte-for-byte v6's.
import sys
p = sys.argv[1]; s = open(p, encoding='utf8', newline='').read()
def rep(a, b):
    global s
    assert s.count(a) == 1, ('anchor', a[:80]); s = s.replace(a, b)
rep("""  var oldQuads = null, lanternSprites = null, lanternFor = '';""",
    """  var oldQuads = null, oldCut = null, lanternSprites = null, lanternFor = '';""")
rep("""    if (!oldQuads) {
      oldQuads = [];""",
    """    if (!oldQuads) {
      oldQuads = []; oldCut = [];""")
rep("""        if (inZoneMask(px, py)) continue;           /* zone 1's pools breathe through the env's own flow and warmth, not a pulse */
        oldQuads.push([c, r]);""",
    """        var zi = zoneMaskIndex(px, py);           /* zone 1's pools breathe through the env's own flow and warmth, not a pulse */
        if (zi === 0) continue;                   /* the first zone's cells leave the path: the path is v6's */
        oldQuads.push([c, r]); if (zi > 0) oldCut.push([c, r]);      /* B2 run 2 (gate 1): a later zone's cell stays in the path and is cut by the clip below, so the path (and its
                                                                       * rasterisation outside that zone) is the same with or without the later zone */""")
rep("""    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,110,40,' + a.toFixed(3) + ')'; ctx.beginPath();""",
    """    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,110,40,' + a.toFixed(3) + ')';
    if (oldCut.length) {           /* even-odd: the canvas rect minus the later zones' cells */
      ctx.beginPath(); ctx.rect(-1, -1, ctx.canvas.width + 2, ctx.canvas.height + 2);
      for (var j = 0; j < oldCut.length; j++) { var w = oldCut[j], w0 = lu(w[0], w[1]), w1 = lu(w[0] + 1, w[1]), w2 = lu(w[0] + 1, w[1] + 1), w3 = lu(w[0], w[1] + 1); ctx.moveTo(w0[0], w0[1]); ctx.lineTo(w1[0], w1[1]); ctx.lineTo(w2[0], w2[1]); ctx.lineTo(w3[0], w3[1]); ctx.closePath(); }
      ctx.clip('evenodd');
    }
    ctx.beginPath();""")
rep("""  function inZoneMask(px, py) {
    for (var zi = 0; zi < S.zones.length; zi++) {
      var Z = S.zones[zi]; if (!Z.ready) continue;
      for (var id in Z.pools) {
        var m = Z.pools[id].mk, x = Math.round(px - m.ox), y = Math.round(py - m.oy);
        if (x >= 0 && y >= 0 && x < m.w && y < m.h && m.a[y * m.w + x] >= 128) return true;
      }
    }
    return false;
  }""", """  function zoneMaskIndex(px, py) {      /* the index (in S.zones) of the first ready zone whose lava mask holds the plate point, -1 for none (was inZoneMask) */
    for (var zi = 0; zi < S.zones.length; zi++) {
      var Z = S.zones[zi]; if (!Z.ready) continue;
      for (var id in Z.pools) {
        var m = Z.pools[id].mk, x = Math.round(px - m.ox), y = Math.round(py - m.oy);
        if (x >= 0 && y >= 0 && x < m.w && y < m.h && m.a[y * m.w + x] >= 128) return zi;
      }
    }
    return -1;
  }""")
open(sys.argv[2], 'w', encoding='utf8', newline='').write(s)
