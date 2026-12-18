"""B2 maker patch 3 (manifest features): box REQUIRED (M1d m-3), flowExclude polygons (code-cut, B07), stone ringBox (S01 ruling), lantern pending warning (INFO 4)."""
p = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/js/envworld.js'
s = open(p, encoding='utf8').read()
R = [
# box required
("""    if (man.box !== undefined) { if (!numArr(man.box, 4) || !(man.box[0] < man.box[2] && man.box[1] < man.box[3])) bad('box'); xy({ x: man.box[0], y: man.box[1] }, 'box'); xy({ x: man.box[2], y: man.box[3] }, 'box'); }""",
"""    if (man.box === undefined) bad('box is required (B2, M1d m-3: [x0, y0, x1, y1] in plate px; every event and bubble must lie in it)');
    if (!numArr(man.box, 4) || !(man.box[0] < man.box[2] && man.box[1] < man.box[3])) bad('box'); xy({ x: man.box[0], y: man.box[1] }, 'box'); xy({ x: man.box[2], y: man.box[3] }, 'box');"""),
# flowExclude: file OR poly
("""      (m.flowExclude || []).forEach(function (ex, i) { var wx = w + '.flowExclude[' + i + ']'; if (!ex || typeof ex.file !== 'string' || !ex.file) bad(wx + '.file'); xy(ex, wx); optR(ex, 'dilate', RANGE_DILATE_PX, wx); });""",
"""      (m.flowExclude || []).forEach(function (ex, i) {
        var wx = w + '.flowExclude[' + i + ']'; if (!ex || typeof ex !== 'object') bad(wx);
        if (ex.poly !== undefined) {      /* B2: a code-cut polygon in plate px (no file), e.g. the B07 slab inside P02 */
          if (ex.file !== undefined) bad(wx + ': poly OR file, not both');
          if (!Array.isArray(ex.poly) || ex.poly.length < 3) bad(wx + '.poly must be a list of >= 3 [x, y]'); capLen(ex.poly, MAX_POLY_PTS, wx + '.poly');
          ex.poly.forEach(function (pt, k) { if (!numArr(pt, 2)) bad(wx + '.poly[' + k + ']'); xy({ x: pt[0], y: pt[1] }, wx + '.poly[' + k + ']'); });
        } else { if (typeof ex.file !== 'string' || !ex.file) bad(wx + '.file'); xy(ex, wx); }
        optR(ex, 'dilate', RANGE_DILATE_PX, wx);
      });"""),
# ringBox on a stone
("""      if (l.ampScale !== undefined) { if (kind !== 'stem') bad(w + '.ampScale on a ' + kind + ' (only a stem reads it)'); inR(l.ampScale, RANGE_AMP_SCALE, w + '.ampScale'); }""",
"""      if (l.ampScale !== undefined) { if (kind !== 'stem') bad(w + '.ampScale on a ' + kind + ' (only a stem reads it)'); inR(l.ampScale, RANGE_AMP_SCALE, w + '.ampScale'); }
      if (l.ringBox !== undefined) {      /* B2 (S01 ruling): the contact ring's box in the sprite's own px, instead of opaqueBox(alpha > 60); checked against the decoded size in assembleZone */
        if (kind !== 'stone' || l.sheet !== undefined) bad(w + '.ringBox: only a moving (unbaked) stone has a ring box');
        if (!numArr(l.ringBox, 4) || !(l.ringBox[0] >= 0 && l.ringBox[1] >= 0 && l.ringBox[0] < l.ringBox[2] && l.ringBox[1] < l.ringBox[3] && l.ringBox[2] <= RANGE_SPRITE_PX[1] && l.ringBox[3] <= RANGE_SPRITE_PX[1])) bad(w + '.ringBox must be [x0, y0, x1, y1] with x0 < x1, y0 < y1');
      }"""),
# jobs: poly entries load nothing
("""        (m.flowExclude || []).forEach(function (ex, xi) { jobs.push({ key: 'flowex:' + m.id + ':' + xi, url: Z.base + ex.file, meta: m, ex: ex, kind: 'flowexclude' }); });""",
"""        (m.flowExclude || []).forEach(function (ex, xi) { if (ex.poly === undefined) jobs.push({ key: 'flowex:' + m.id + ':' + xi, url: Z.base + ex.file, meta: m, ex: ex, kind: 'flowexclude' }); });      /* a poly (B2) loads nothing */"""),
# assemble: ring box + poly excludes
("""        L.ob = opaqueBox(j.img);
        L.passEff = L.pass;""",
"""        L.ob = opaqueBox(j.img);
        if (m.ringBox !== undefined) { if (!(m.ringBox[2] <= L.w && m.ringBox[3] <= L.h)) bad('layer ' + L.id + '.ringBox ' + JSON.stringify(m.ringBox) + ' does not fit its ' + L.w + ' x ' + L.h + ' sprite'); L.rb = m.ringBox.slice(); }
        else L.rb = L.ob;      /* the ring hangs off this box: the manifest's ringBox, else the opaque box (zone 1) */
        L.passEff = L.pass;"""),
("""    jobs.forEach(function (j) { if (j.kind === 'flowexclude') (Z.flowExclude[j.meta.id] = Z.flowExclude[j.meta.id] || []).push({ img: j.img, x: j.ex.x, y: j.ex.y, dilate: j.ex.dilate }); });""",
"""    jobs.forEach(function (j) { if (j.kind === 'flowexclude') (Z.flowExclude[j.meta.id] = Z.flowExclude[j.meta.id] || []).push({ img: j.img, x: j.ex.x, y: j.ex.y, dilate: j.ex.dilate }); });
    (man.masks || []).forEach(function (m) { (m.flowExclude || []).forEach(function (ex) { if (ex.poly !== undefined) (Z.flowExclude[m.id] = Z.flowExclude[m.id] || []).push({ poly: ex.poly, dilate: ex.dilate }); }); });      /* B2: code-cut polygons */"""),
# applyExcludeCut: polygons
("""    list.forEach(function (e) {
      var w = e.img.naturalWidth, h = e.img.naturalHeight, t = mkCanvas(w, h), tg = t.getContext('2d', { willReadFrequently: true });""",
"""    list.forEach(function (e) {
      if (e.poly) {      /* B2: a polygon in plate px, filled, and dilated EXACTLY by a round-joined stroke of width 2 x dilate (the lane cut's method) */
        var Rp = e.dilate != null ? +e.dilate : 10;
        g.save(); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineWidth = 2 * Rp; g.beginPath();
        for (var k = 0; k < e.poly.length; k++) { var px = e.poly[k][0] - mk.ox, py = e.poly[k][1] - mk.oy; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
        g.closePath(); g.fill(); if (Rp > 0) g.stroke(); g.restore(); n++;
        return;
      }
      var w = e.img.naturalWidth, h = e.img.naturalHeight, t = mkCanvas(w, h), tg = t.getContext('2d', { willReadFrequently: true });"""),
# zoneBox: the manifest box (required)
("""  function zoneBox(Z, man) {
    if (numArr(man.box, 4)) return man.box.slice();""",
"""  function zoneBox(Z, man) {
    if (numArr(man.box, 4)) return man.box.slice();      /* B2: always (box is required by validateManifest); the union below is kept only for a caller that skips validation */"""),
# ring off the ring box
("""    var s = view.scale, ob = L.ob, bw = ob[2] - ob[0], bh = ob[3] - ob[1];""",
"""    var s = view.scale, ob = L.rb || L.ob, bw = ob[2] - ob[0], bh = ob[3] - ob[1];      /* B2: the ring box (manifest ringBox, else the opaque box) */"""),
# lantern pending warning
("""      if (Math.abs(p0 - LANTERN_MEAN) < 1e-12) { S.lanternGuard = 'pending (the board is reduced)'; return; }""",
"""      if (Math.abs(p0 - LANTERN_MEAN) < 1e-12) {
        S.lanternGuard = 'pending (the board is reduced)';
        /* B2 (INFO 4): pending while the env itself is NOT reduced is suspicious (the board answers its mean anyway); after LANTERN_PENDING_WARN_MS of that, one warning, never again */
        if (reduced) lanternPendSince = -1;
        else if (lanternPendSince < 0) lanternPendSince = nowMs();
        else if (!lanternPendWarned && nowMs() - lanternPendSince > LANTERN_PENDING_WARN_MS) { lanternPendWarned = true; S.notes.push('lantern guard pending > ' + LANTERN_PENDING_WARN_MS + ' ms while unreduced'); console.warn('EnvWorld: LANTERN GUARD: boardxl.js lanternAlpha has answered its mean for ' + LANTERN_PENDING_WARN_MS + ' ms although reduced motion is off; the lantern formula is not checked (the env keeps its own copy)'); }
        return;
      }"""),
("""  var lanternGuardDone = false;""",
"""  var lanternGuardDone = false, lanternPendSince = -1, lanternPendWarned = false;"""),
]
for a, b in R:
    assert s.count(a) == 1, (a[:80], s.count(a))
    s = s.replace(a, b)
open(p, 'w', encoding='utf8', newline='').write(s)
print('patched', len(R))
