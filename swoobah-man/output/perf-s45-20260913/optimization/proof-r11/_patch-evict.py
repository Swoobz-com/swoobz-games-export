import io
p = 'tools/s45/_evict-cancel-r10.mjs'
s = io.open(p, encoding='utf-8', newline='').read()

old = """const subjectFns = [
  between('  function s41DispDrop(rec, d) {', '  /** Evict the lazy one-shot population'),
  between('  function s41DispDrawCopy(rec, d) {', '  /** THE PROOF: a keyed sheet has ink'),
  between('  function s41DispCopyLanded(rec, d, v, repaint) {', '  function s41Resample(rec, d) {'),
  between('  function s41Resample(rec, d) {', '  /** THE ONE S41 BLIT.'),
  between('  function exportSprite(canvas, label, assign) {', '  /* sRGB <-> CIE Lab'),
].join('\\n');"""
assert s.count(old) == 1
new = """/* S45 ROUND 11 — the subject set follows the code. Round 11 split the copy in two (the one kernel
 * plus the strip that assembles it, verify-r10 blocker 1) and gave the record its rim back
 * (s41DispWantRimDecode / s41DispLandRim, MAJOR 3), so the races this gate exercises now run through
 * four more functions. They are pulled in verbatim, by anchor, exactly as the other five are —
 * anything the gate does not pull in, it cannot hold. `s41DispDrop` also gained its `cause`
 * argument (finding 10). */
const subjectFns = [
  between('  function s41DispDrop(rec, d, cause) {', '  /** Evict the lazy one-shot population'),
  between('  var s41DispPads = ', '  /** The per-blit geometry'),
  between('  function s41DispStrip(rec, d, img, slot) {', '  /** THE PROOF: a keyed sheet has ink'),
  between('  function s41DispWantRimDecode(rec) {', '  /** The copy `v` is in;'),
  between('  function s41DispCopyLanded(rec, d, v, repaint) {', '  function s41Resample(rec, d) {'),
  between('  function s41Resample(rec, d) {', '  /** THE ONE S41 BLIT.'),
  between('  function exportSprite(canvas, label, assign) {', '  /* sRGB <-> CIE Lab'),
].join('\\n');"""
s = s.replace(old, new)

old = """    var s41DispBuilt = 0, s41DispBuiltEver = 0, s41DispEvictedRecords = 0;"""
assert s.count(old) == 1
new = """    var s41DispBuilt = 0, s41DispBuiltEver = 0, s41DispEvictedRecords = 0;
    /* round 11: the counters the new subject functions write into */
    var s41DispEvictBy = { lru: 0, stale: 0, decode: 0, other: 0 };
    var s41DispScratchBlits = 0, s41DispRimScratchBlits = 0, s41DispCopyCells = 0, s41DispRimCopyCells = 0;
    var s41DispInCopy = false, s41DispStripControl = false;
    var s41DispRimRecords = 0, s41DispRimUnproved = 0, s41DispRimDeferred = 0, s41DispRimDecodeRejected = 0;"""
s = s.replace(old, new)

old = """      stats: function () { return { building: s41DispBuilding, built: s41DispBuilt, evictedRecords: s41DispEvictedRecords }; }"""
assert s.count(old) == 1
s = s.replace(old, """      stats: function () { return { building: s41DispBuilding, built: s41DispBuilt, evictedRecords: s41DispEvictedRecords }; },
      evictBy: function () { return JSON.parse(JSON.stringify(s41DispEvictBy)); }""")

old = """assert.deepEqual(result.double, { building: 0, built: 0, evictedRecords: 1 }, 'double drop released ownership twice');"""
assert s.count(old) == 1
s = s.replace(old, """assert.deepEqual(result.double, { building: 0, built: 0, evictedRecords: 1 }, 'double drop released ownership twice');
/* round 11 (verify-r10 finding 10): the cause breakdown must account for exactly the drops that
 * happened — one, on the first call; the second call is refused and must not be counted again. */
assert.deepEqual(result.evictBy, { lru: 0, stale: 0, decode: 0, other: 3 }, 'evictions-by-cause did not account for the three drops this gate makes');""")

old = """  return { double: afterDouble, decode: afterDecode, export: afterExport };"""
assert s.count(old) == 1
s = s.replace(old, """  return { double: afterDouble, decode: afterDecode, export: afterExport, evictBy: api.evictBy() };""")

io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('evict-cancel-r10 anchors updated')
