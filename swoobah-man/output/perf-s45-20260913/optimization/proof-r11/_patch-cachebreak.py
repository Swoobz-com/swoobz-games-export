import io
p = 'tools/s45/cache-breakdown.mjs'
s = io.open(p, encoding='utf-8', newline='').read()

old = """    await page.waitForFunction(`(function(){ var S = window.SwoobahCastS41.__sheets(), W = window.SwoobahCastS41.WARM_CLIPS;
      for (var f in S) for (var c in S[f]) for (var s in S[f][c]) { var L = S[f][c][s].disp || [];
        for (var q = 0; q < L.length; q++) if (L[q].img && W.indexOf(c) >= 0 && !L[q].rim) return false; } return true; })()`,
      { polling: 50, timeout: 60000 });
    res.warmS = (Date.now() - tw) / 1000;"""
assert s.count(old) == 1
new = """    /* S45 ROUND 11 (verify-r10 finding 6): the wait for "every warm-clip record also carries a rim"
     * is GONE. It was written when the rim was baked inside the record build and completed with it.
     * Since round 10 the rim is not a build product at all, and since round 11 it lands separately -
     * one deferred bake a paint, and never for a record whose sheet rim had not decoded - so the
     * condition is not reachable from a standing start and the wait can only time out. `warmS` is
     * therefore the copies' own wall time; the rim population is reported by the census
     * (`rimRecords`) instead of waited on. */
    res.warmS = (Date.now() - tw) / 1000;"""
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('cache-breakdown rim wait removed')
