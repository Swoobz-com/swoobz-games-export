"""S45 round 13, second pass: the record shape, the drop, and the last `H gates rebuilt` sentence."""
import hashlib
import io
import os

GAME = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SRC = os.path.join(GAME, 'js', 'xlplay.js')
with io.open(SRC, 'r', encoding='utf-8', newline='') as fh:
    s = fh.read()
print('start', hashlib.md5(s.encode('utf-8')).hexdigest())

EDITS = []


def edit(name, old, new):
    EDITS.append((name, old, new))


# the record's shape, declared in one place (the fill marks are part of it since round 13)
edit('T record shape', """    var d = { cellW: cw, cellH: ch, img: null, imgG: null, cells: null, filled: 0,
              rim: null, rimG: null, rimCells: null, rimFilled: 0, rimW: 0, rimH: 0,
              rootX: rec.rootBoard[0] * rx, rootY: rec.rootBoard[1] * ry,
              ratioX: rx, ratioY: ry, key: cw + 'x' + ch, used: s41DispNow(), usedPaint: s41DispPaintSeq,
              demanded: false, building: true, evicted: false };
""", """    var d = { cellW: cw, cellH: ch, img: null, imgG: null, cells: null, filled: 0,
              rim: null, rimG: null, rimCells: null, rimFilled: 0, rimW: 0, rimH: 0,
              /* S45 round 13: the off-paint fill's marks, part of the record's declared shape so a
               * blit never adds a property to a hot object - `want` / `rimWant` are the per-cell
               * asks (allocated on the first one) and `fillQ` / `rimFillQ` say whether this
               * (record, slot) is already on the fill queue. */
              want: null, rimWant: null, fillQ: false, rimFillQ: false,
              rootX: rec.rootBoard[0] * rx, rootY: rec.rootBoard[1] * ry,
              ratioX: rx, ratioY: ry, key: cw + 'x' + ch, used: s41DispNow(), usedPaint: s41DispPaintSeq,
              demanded: false, building: true, evicted: false };
""")

# the second stale claim about what _probe-s44 H gates (verify-r12 MAJOR 4 cites :1626 AND :2507)
edit('U rebuilt claim 2', """    /* S45 ROUND 12 · THE CHURN'S OWN COUNTER. A (sheet, width) this page has already built once and
     * is building again is the ONLY thing that distinguishes a cache that is filling from a cache
     * that is thrashing - net population cannot, because eviction moves it both ways (that is how
     * `_probe-s44` H went green through round 11's 38 builds). `tools/s41/_probe-s44.mjs` gates it
     * at 0 over the probe; nothing in the product reads it. */
""", """    /* S45 ROUND 12 · THE CHURN'S OWN COUNTER. A (sheet, width) this page has already built once and
     * is building again is the ONLY thing that distinguishes a cache that is filling from a cache
     * that is thrashing - net population cannot, because eviction moves it both ways (that is how
     * `_probe-s44` H went green through round 11's 38 builds). `tools/s41/_probe-s44.mjs` H REPORTS
     * it and gates it at NOTHING - round 12 wrote "gates it at 0" here and at the levers' note while
     * H asserted a kernel-cost ceiling instead, which is verify-r12 MAJOR 4. A rebuild costs an
     * object and an LRU splice on this tree; what H gates since round 13 is `fillsInPaint`, the rule
     * that a lazy cell fill never happens with a paint on the stack. Nothing in the product reads
     * either counter. */
""")

# a dropped record's marks go with it: the slice already skips an evicted entry, and this is the
# memory half of the same statement
edit('V drop clears marks', """    if (d.building) { d.building = false; s41DispBuilding -= 1; }
    if (d.img && s41DispBuilt > 0) s41DispBuilt -= 1;
    s41DispEvictedRecords += 1;
    return true;
""", """    if (d.building) { d.building = false; s41DispBuilding -= 1; }
    if (d.img && s41DispBuilt > 0) s41DispBuilt -= 1;
    /* S45 round 13: the fill marks go with the record. The slice skips an evicted entry by reading
     * `d.evicted` (which is what keeps a detached strip from being drawn into), and this is the
     * memory half of the same statement - the queue entry itself is dropped on the slice's next
     * turn, and it holds only a reference. */
    d.want = null; d.rimWant = null;
    s41DispEvictedRecords += 1;
    return true;
""")

for name, old, new in EDITS:
    c = s.count(old)
    if c != 1:
        raise SystemExit('EDIT %s matched %d times (want 1)' % (name, c))
    s = s.replace(old, new, 1)
    print('ok', name)

with io.open(SRC, 'w', encoding='utf-8', newline='') as fh:
    fh.write(s)
print('wrote', SRC, hashlib.md5(s.encode('utf-8')).hexdigest())
