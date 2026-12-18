import io
p = 'js/xlplay.js'
s = io.open(p, encoding='utf-8', newline='').read()

# 1 — the constant block: TRIES now means "rejections before the PROVE takes over"
old = """  var S41_DISP_DECODE_TRIES = 3;        // rejections a sheet may collect before it stays on the scratch"""
assert s.count(old) == 1
s = s.replace(old, """  var S41_DISP_DECODE_TRIES = 3;        // rejections a sheet may collect before the ink proof takes over from decode()
  var s41DispDecodeOptional = 0;        // ... sheets now built without waiting for decode(), on the proof alone""")

# 2 — the rejection handler: after the retries, hand the question to the ink proof
old = """      if (rec.dispDecodeFails >= S41_DISP_DECODE_TRIES) { rec.dispDecodeDead = true; s41DispDecodeDead += 1; }
      else s41DispDecodeRetried += 1;
      s41DispDrop(rec, d, 'decode');"""
assert s.count(old) == 1
s = s.replace(old, """      if (rec.dispDecodeFails >= S41_DISP_DECODE_TRIES) {
        /* ROUND 11, the second half of the retry. decode() REJECTING DOES NOT MEAN THE IMAGE IS
         * UNDRAWABLE - it rejects under memory pressure too, and the loop path (s41Resample) has
         * always built on rejection and let the INK PROOF rule. After this sheet has burned its
         * retries the one-shot path does the same: the next queue arms the build immediately and
         * s41DispProved decides. If the ink never proves either, THEN the sheet is dead and stays
         * on the kernel for ever - and it is never cached blank, which is the S34 hazard this
         * whole proof exists for. */
        if (!rec.dispDecodeOptional) { rec.dispDecodeOptional = true; s41DispDecodeOptional += 1; }
      }
      s41DispDecodeRetried += 1;
      s41DispDrop(rec, d, 'decode');""")

# 3 — the queue: an optional-decode record is ready at once, the proof is its gate
old = """    var arm = function () { d.ready = true; };"""
assert s.count(old) == 1
s = s.replace(old, """    d.decodeOptional = !!rec.dispDecodeOptional;
    var arm = function () { d.ready = true; };""")

old = """    if (typeof rec.img.decode === 'function') { rec.img.decode().then(arm, rejected); } else { arm(); }"""
assert s.count(old) == 1
s = s.replace(old, """    if (d.decodeOptional) { arm(); }        // r11: decode() has rejected TRIES times; the ink proof is the gate now
    else if (typeof rec.img.decode === 'function') { rec.img.decode().then(arm, rejected); } else { arm(); }""")

# 4 — the build: an optional-decode record that never proves is DROPPED, never cached blank
old = """    var c = s41DispDrawCopy(rec, d);
    if (!s41DispProved(c)) {
      d.attempt += 1;
      if (d.attempt <= LIT_RETRIES) return false;
      console.error('swoobah-xlplay: the ' + s41DispLabel(rec, d) + ' copy never decoded - drawing it unproved');
    }"""
assert s.count(old) == 1
s = s.replace(old, """    var c = s41DispDrawCopy(rec, d);
    if (!s41DispProved(c)) {
      d.attempt += 1;
      if (d.attempt <= LIT_RETRIES) return false;
      if (d.decodeOptional) {
        /* r11: its decode() rejected S41_DISP_DECODE_TRIES times AND its ink never proved, so the
         * Image really is unusable. Drop it, mark the sheet, and never queue it again: every blit
         * draws it through the kernel at the same pixels. A blank record would be served for ever. */
        rec.dispDecodeDead = true; s41DispDecodeDead += 1;
        s41DispDrop(rec, d, 'decode');
        return true;                    // the claim is consumed; nothing to retry
      }
      console.error('swoobah-xlplay: the ' + s41DispLabel(rec, d) + ' copy never decoded - drawing it unproved');
    }""")

# 5 — census
old = """                decodeRetried: s41DispDecodeRetried, decodeDead: s41DispDecodeDead,"""
assert s.count(old) == 1
s = s.replace(old, """                decodeRetried: s41DispDecodeRetried, decodeDead: s41DispDecodeDead,
                decodeOptional: s41DispDecodeOptional,""")

io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('decode retry converges')
