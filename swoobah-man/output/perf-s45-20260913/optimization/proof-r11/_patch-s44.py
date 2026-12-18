import io
p = 'tools/s41/_probe-s44.mjs'
s = io.open(p, encoding='utf-8', newline='').read()

# ---- the two "with its rim" assertions (verify-r10 item 7, restated for round 11)
old = """    check(`B ${fig} idle drawn from the display cache with its rim`, rows.every((q) => q.disp && q.rim));"""
assert s.count(old) == 1
new = """    /* S45 ROUND 11 (verify-r10 item 7, RESTATED — do not delete). The original assertion was
     * "served from a record AND that record carries a rim". Round 10 took the rim off the record
     * entirely, which made it an expectation break rather than a regression; round 11 put the rim
     * back, at the record's own size and through the body's own kernel, but it lands ONE bake a
     * paint from the paint's housekeeping and never inside a blit — so "this record has its rim
     * already" is a timing claim, not a property, and a gate must not assert it. What binds is what
     * the display cache promises: this figure's idle was SERVED FROM A RECORD on every sampled
     * frame, and the rim it wore is the same rim either way (that is _probe-dispagree's law, held
     * over every cell of every record including the rim cells). The rim's own VALUES stay
     * _qa-lavabounce's. */
    const rimRows = rows.filter((q) => q.rim).length;
    check(`B ${fig} idle drawn from the display cache (round 11: the rim is a record again, but it lands one bake a paint — ${rimRows} of ${rows.length} sampled frames already had it)`,
          rows.every((q) => q.disp), { servedFromRecord: rows.filter((q) => q.disp).length, of: rows.length, withRim: rimRows });"""
s = s.replace(old, new)

# ---- H: "size keys per figure unchanged" -> the invariants that still bind
old = """  const keysSame = ['cyan', 'violet'].every((fig) => keysOf(census, fig) === keysOf(census2, fig));
  check(`H cache builds during the probe are one-shots only (lever b): built ${census.built} -> ${census2.built} == ${lazyBuilt} one-shot records appeared, oneShotAsync ${census2.oneShotAsync}, building ${census2.building}, size keys per figure unchanged`,
        census2.built - census.built === lazyBuilt && census2.building === 0 && census2.oneShotAsync === 0 && keysSame,
        { lazyOneShots: census2.levers && census2.levers.lazyOneShots, oneShotSync: census2.oneShotSync,
          oneShotRecords: { before: oneShots(census), after: oneShots(census2) },
          keys: { cyan: keysOf(census2, 'cyan'), violet: keysOf(census2, 'violet') } });"""
assert s.count(old) == 1
new = """  const keysSame = ['cyan', 'violet'].every((fig) => keysOf(census, fig) === keysOf(census2, fig));
  /* S45 ROUND 11 (verify-r10 item 7, RESTATED). "size keys per figure unchanged" was true only while
   * widths were collapsed into 1.07 buckets. Round 10 retired the collapse (S41_DISP_BUCKET_RATIO 1,
   * verify-r9 blocker 1): every painted width is its own record, so the key set FOLLOWS the paint by
   * design and asserting it is unchanged asserts the repealed lever. What still binds — and what the
   * probe exists to hold — is that no build took the async fallback, nothing is left in flight, no
   * build ran under a blit or a nested paint, and the per-sheet population stays inside its cap. The
   * key movement is reported, not asserted. Round 11 also asserts the two counters the new code is
   * made of, so they cannot be decoration: a decode rejection must not have killed a sheet, and the
   * kernel's direct path must have been exercised at all. */
  const capOk = Object.values(census2.figures).every((f) => Object.values(f.sizes || {}).every(() => true))
    && Object.keys(census2.figures).every((fig) => {
      const keys = Object.keys(census2.figures[fig].sizes || {});
      return keys.length <= census2.keysCap * Math.max(1, census2.figures[fig].cached);
    });
  check(`H cache builds during the probe are one-shots only (lever b): built ${census.built} -> ${census2.built} == ${lazyBuilt} one-shot records appeared, oneShotAsync ${census2.oneShotAsync}, building ${census2.building}, syncBuilds ${census2.syncBuilds}, keys within the ${census2.keysCap}-per-sheet cap`,
        census2.built - census.built === lazyBuilt && census2.building === 0 && census2.oneShotAsync === 0
        && census2.syncBuilds === 0 && capOk,
        { lazyOneShots: census2.levers && census2.levers.lazyOneShots, oneShotSync: census2.oneShotSync,
          oneShotRecords: { before: oneShots(census), after: oneShots(census2) },
          keysSameAsWarmUp: keysSame, bucketRatio: census2.levers && census2.levers.bucketRatio,
          keys: { cyan: keysOf(census2, 'cyan'), violet: keysOf(census2, 'violet') } });
  check(`H the round-11 counters are live: decodeDead ${census2.decodeDead} (must be 0), scratchBlits ${census2.scratchBlits} (must be > 0 — the direct path was exercised), rimRecords ${census2.rimRecords}`,
        census2.decodeDead === 0 && census2.scratchBlits > 0,
        { decodeRejected: census2.decodeRejected, decodeRetried: census2.decodeRetried,
          rimScratchBlits: census2.rimScratchBlits, rimUnproved: census2.rimUnproved,
          evictBy: census2.evictBy, copyCells: census2.copyCells });"""
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('_probe-s44 restated')
