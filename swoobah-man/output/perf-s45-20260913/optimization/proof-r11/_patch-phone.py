import io
p = 'js/xlplay.js'
s = io.open(p, encoding='utf-8', newline='').read()

old = """      if (d && d.img && d.cellW === w && d.cellH === h) { src = d.img; sx = i * w; }
      else { src = s41DispScratch(rec, i, w, h); sx = 0; d = null; }
      sw = w; sh = h;"""
assert s.count(old) == 1
s = s.replace(old, """      if (d && d.img && d.cellW === w && d.cellH === h) { src = d.img; sx = i * w; sw = w; sh = h; }
      else if (s41DispWants(rec, cw)) { src = s41DispScratch(rec, i, w, h); sx = 0; sw = w; sh = h; d = null; }
      else {
        /* S45 ROUND 11 - THE UNCACHEABLE WIDTH (the phone; verify-r10 MAJOR 4). No record can ever
         * exist at this width, so there is no second path to agree WITH, and the pad would buy
         * nothing while costing a whole extra cell-sized fill per blit: measured at phone-4x, the
         * pad form runs P95 16.7 ms against HEAD's 11.7 (proof-r11/histogram-*). So the blit here IS
         * the single resample - source cell straight into the destination - and what round 11 fixes
         * on this platform is the half that was free: the destination is the same INTEGER rect the
         * desktop uses (dx/dy rounded, w/h integer), where round 10 and HEAD drew at a fractional
         * `cb*k` rect. One resample, whole pixels, no cache dependence. */
        src = rec.img; sx = i * rec.cell[0]; sw = rec.cell[0]; sh = rec.cell[1]; d = null;
      }""")

old = """        if (d && d.rim && d.rimW === w && d.rimH === h) { rim = d.rim; rimSx = i * w; }
        else {"""
assert s.count(old) == 1
s = s.replace(old, """        if (d && d.rim && d.rimW === w && d.rimH === h) { rim = d.rim; rimSx = i * w; }
        else if (!s41DispWants(rec, cw)) {
          /* uncacheable (phone): the rim still goes through the kernel ONCE and the bands are still
           * 1:1 integer blits of it - that is the S44 bake law, and it is the cheaper half of the
           * two (three band shrinks a sprite a frame become three copies). Measured at phone-4x
           * against the body-pad form in proof-r11/histogram-*. */
          rim = s41DispRimScratch(rec, i, w, h); rimSx = 0;
        }
        else {""")

io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('phone V2 applied')
