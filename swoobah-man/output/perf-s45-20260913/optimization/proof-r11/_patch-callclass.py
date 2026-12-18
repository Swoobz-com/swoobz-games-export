import io
p = 'output/perf-s45-20260913/optimization/proof-r11/callclass-r11.mjs'
s = io.open(p, encoding='utf-8', newline='').read()

old = """    const cls = { total: r.calls.length, oneToOne: 0, shrink: 0, grow: 0, fracDest: 0, spriteSized: 0, rimClass: 0 };"""
assert s.count(old) == 1
s = s.replace(old, """    /* R11: classify by the RECTS, not by the source IMAGE's width. verify-r10's `rimClass`
     * heuristic (srcW >= 100 && dest < 100) counts a 1:1 blit out of a 40-cell STRIP as a rim-class
     * shrink, which is exactly what a record rim is - so it cannot see the change it is measuring.
     * `resample` is the number that matters: a call whose source rect is not the size of its
     * destination rect, or whose destination is not on whole pixels. */
    const cls = { total: r.calls.length, oneToOne: 0, shrink: 0, grow: 0, fracDest: 0, spriteSized: 0, rimClass: 0,
                  resample: 0, fracSrc: 0, touch: 0, sprite1to1: 0, spriteResample: 0 };""")

old = """      if (c.dw < 100 && c.dh < 100) { cls.spriteSized += 1; if (c.sw >= 100) cls.rimClass += 1; }"""
assert s.count(old) == 1
s = s.replace(old, """      if (c.dw < 100 && c.dh < 100) { cls.spriteSized += 1; if (c.sw >= 100) cls.rimClass += 1; }
      const isTouch = c.dx === 0 && c.dy === 0 && c.dw === 64 && c.dh === 64;
      if (isTouch) cls.touch += 1;
      const intDest = c.dx === Math.round(c.dx) && c.dy === Math.round(c.dy) && c.dw === Math.round(c.dw) && c.dh === Math.round(c.dh);
      const res = !same || !intDest;
      if (res) cls.resample += 1;
      if (c.sx !== Math.round(c.sx) || c.sy !== Math.round(c.sy) || c.sw !== Math.round(c.sw) || c.sh !== Math.round(c.sh)) cls.fracSrc += 1;
      if (!isTouch && c.dw < 100 && c.dh < 100) { if (res) cls.spriteResample += 1; else cls.sprite1to1 += 1; }""")

old = """      const same = c.sw === c.dw && c.sh === c.dh;"""
assert s.count(old) == 1
s = s.replace(old, """      const same = c.sw === c.dw && c.sh === c.dh;   // R11: rect-vs-rect, the only definition that binds""")

old = """    console.log(TAG, 'f' + f, JSON.stringify({ ...cls, scratchPerPaint:"""
assert s.count(old) == 1
s = s.replace(old, """    console.log(TAG, 'f' + f, JSON.stringify({ total: cls.total, resample: cls.resample, oneToOne: cls.oneToOne,
      sprite1to1: cls.sprite1to1, spriteResample: cls.spriteResample, touch: cls.touch, fracDest: cls.fracDest,
      fracSrc: cls.fracSrc, rimClassHeuristic: cls.rimClass, scratchPerPaint2:""")

io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('callclass classifier patched')
