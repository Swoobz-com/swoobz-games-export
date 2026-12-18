import io
p = 'js/xlplay.js'
s = io.open(p, encoding='utf-8', newline='').read()

old = """    d.rim = c; d.rimW = d.cellW; d.rimH = d.cellH;
    s41DispRimRecords += 1;
    exportSprite(c, s41DispLabel(rec, d) + ' rim', function (v) {
      if (d.evicted) return false;
      if (d.rim === c) d.rim = v;
      return true;
    });
  }"""
assert s.count(old) == 1
new = """    d.rim = c; d.rimW = d.cellW; d.rimH = d.cellH;
    s41DispRimRecords += 1;
  }"""
s = s.replace(old, new)

old = """   *  A rim record is never REQUIRED: a missing, undecoded or unproved rim leaves `d.rim` null and
   *  every blit of that record rim-scratches at the same pixels (the law), which is a cost, not a
   *  hole. That is why this never retries and never blocks the body. */"""
assert s.count(old) == 1
new = """   *  A rim record is never REQUIRED: a missing, undecoded or unproved rim leaves `d.rim` null and
   *  every blit of that record rim-scratches at the same pixels (the law), which is a cost, not a
   *  hole. That is why this never retries and never blocks the body.
   *
   *  IT IS NOT HANDED THROUGH exportSprite, AND THAT IS A MEASURED DECISION (round 11). The body is,
   *  because S28's 13k found a whole-sheet canvas blit costs about twice an Image blit. The rim is
   *  three band-sized 1:1 blits of a surface that is never written again after this call, so the
   *  Image buys little - and it costs a data-URL image LOAD per bake, which is the half that broke
   *  a committed gate: with exact-width records the population churns (`builtEver` climbs about 7 a
   *  second on an idle board, r10's design, measured in proof-r11/netidle-*.log), one export per
   *  build already keeps the page busy, and a second one took it over the line where
   *  `_qa-lavabounce --cast=s41` waits for `networkidle0` - it timed out three times out of three on
   *  the new tree and passed on HEAD. A canvas at 1:1 and a PNG at 1:1 are the same pixels (the
   *  kernel probe's term B0: 0 px, max 0), so the law is untouched by the choice. */"""
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('rim stays a canvas')
