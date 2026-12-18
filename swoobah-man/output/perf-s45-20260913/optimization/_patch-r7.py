# S45 round 7 - the FIRST PASS of the five fixes from verify-r6/VERDICT.md, applied to js/xlplay.js.
# STALE BY DESIGN: two further edits were made after measuring (the per-touched-paint window cursor
# and the warm batch clamp, see BUILD-LOG-R7.md item 3). The authoritative record of the round is
# diff/task-only-r7.diff, which reverse-applies to the r6 md5 exactly. This file is kept as evidence
# of how the first pass was applied, not as a way to rebuild the artifact.
# Run from the game dir: python output/perf-s45-20260913/optimization/_patch-r7.py
P = 'js/xlplay.js'
s = open(P, 'r', encoding='utf-8', newline='').read()
assert '\r' not in s, 'CRLF in source before patch'
START_MD5 = '637af74f7e7abf5421b352bbc7ba8a30'
import hashlib
assert hashlib.md5(s.encode('utf-8')).hexdigest() == START_MD5, 'not the r6 tree'


def rep(old, new, count=1):
    global s
    assert s.count(old) == count, (s.count(old), old[:90])
    s = s.replace(old, new)


# ---------------- item 5: the dead max-`used` aggregate at :1757 -> a SET of buckets ----------------
rep("        } else if (buckets[key] === undefined || d.used > buckets[key]) buckets[key] = d.used;\n",
    "        } else if (buckets[key] === undefined) buckets[key] = 1;   /* a SET of the one-shot buckets in play. Nothing reads the value - only the `for (key in buckets)` below - and it is the PER-RECORD cutoffs in the drop loop that protect a fresh record, so the old max-`used` aggregate was dead arithmetic (verify-r6 finding 6). One-shot ranking deliberately keeps NO demanded gate: for a one-shot `demanded` only buys the longer retain window at the cutoff line below. */\n")

# ---------------- item 1: demand is a SERVED blit, not a lookup (:1835) ----------------
rep("    if (d) { d.used = s41DispNow(); d.demanded = true; return d.img ? d : null; }\n",
    "    /* (c) DEMAND IS A SERVED BLIT, NOT A LOOKUP (verify-r6 item 13). Marking a record that is\n"
    "     * still building made an UNPAINTABLE loop record this figure's active bucket in\n"
    "     * s41DispEvictStale, which then evicted - and tombstoned - the one-shot family of the bucket\n"
    "     * the paint is really drawing from. Reachable in ordinary play: a bucket change misses,\n"
    "     * s41DispStart creates the record demanded:false, and the next paint finds it unbuilt and\n"
    "     * marks it. Only a record handed back WITH an image has actually been demanded. `used` is\n"
    "     * still refreshed on every lookup, which is what keeps a building record off the LRU chop. */\n"
    "    if (d) { d.used = s41DispNow(); if (d.img) d.demanded = true; return d.img ? d : null; }\n")

# ---------------- item 3: the revisit bound. batch 4 over THREE derived windows ----------------
rep("  var TOUCH_PER_CADENCE = 3, TOUCH_MAX_PER_PAINT = 12;          // adaptive batch below: 238 Hz stays at 3 per due 16 ms slot\n",
    "  var TOUCH_PER_CADENCE = 4, TOUCH_MAX_PER_PAINT = 12;          // 12 sheets at 4 a due slot = THREE windows, so a sheet returns after 3 paints. Was 3 a slot: 4 windows x 16.6 ms = 66.4 ms, over the bound at 60 Hz BEFORE any stall (verify-r6 item 3)\n")

# ---------------- item 2: warm-up = distinct-sheet coverage, on its own deterministic cursor ----------------
rep("  var touchSet = [], touchLabels = [], touchByLabel = {}, touchLastMs = 0, touchMaxMs = 0, touchDraws = 0, touchPaints = 0, touchLastDraws = 0, touchLastBatch = 0, touchCursor = 0, touchLastSlot = null, touchActive = false, touchWarmRemaining = 0, touchLastLabels = [], touchLastClockMs = 0;\n",
    "  var touchSet = [], touchLabels = [], touchByLabel = {}, touchLastMs = 0, touchMaxMs = 0, touchDraws = 0, touchPaints = 0, touchLastDraws = 0, touchLastBatch = 0, touchCursor = 0, touchLastSlot = null, touchActive = false, touchWarmRemaining = 0, touchLastLabels = [], touchLastClockMs = 0;\n"
    "  var TOUCH_WARM_MAX_SWEEPS = 2;                                // a sheet that never becomes drawable must not hold the warm drain open for the whole session: after two passes the rest pays at first use, exactly as it did before this patch\n"
    "  var touchWarmCovered = {}, touchWarmCount = 0, touchWarmNext = 0, touchWarmSweeps = 0, touchLastWindows = 0;\n"
    "  /** WARM-UP IS DISTINCT-SHEET COVERAGE, NOT A DRAW COUNT (verify-r6 item 12). A set keyed by the\n"
    "   *  stable label plus a cursor that advances over the label-sorted roster ACROSS paints, so\n"
    "   *  several paints inside one 16 ms slot can no longer redraw one window three times and declare\n"
    "   *  warm-up finished with 3 of 12 sheets resident. No wall time, no arrival order. */\n"
    "  function touchWarmReset() { touchWarmCovered = {}; touchWarmCount = 0; touchWarmNext = 0; touchWarmSweeps = 0; touchWarmRemaining = touchSet.length; }\n")

rep("    touchWarmRemaining = touchSet.length;   // a replacement image has never been resident on this canvas\n",
    "    touchWarmReset();                       // a replacement image has never been resident on this canvas: the whole roster is re-covered\n")

rep("      touchWarmRemaining = touchSet.length; touchLastSlot = null; touchLastClockMs = clock; touchCursor = 0;\n",
    "      touchWarmReset(); touchLastSlot = null; touchLastClockMs = clock; touchCursor = 0;\n")

rep("    touchLastSlot = slot; touchLastClockMs = clock; touchLastBatch = batch; touchPaints += 1;\n"
    "    var t0 = root.performance ? root.performance.now() : 0, i, n = touchDraws, saved = false, labels = [];\n",
    "    /* (item 3) THE WINDOW COUNT DERIVES FROM THE BATCH ACTUALLY DRAWN. 12 sheets at 4 a slot is\n"
    "     * three DISJOINT windows and a revisit of 3 paints - 49.8 ms at the measured 60.24 Hz, inside\n"
    "     * the 64 ms bound in wall time as well as in the game clock (the two run at 1.001 here). The\n"
    "     * old stride of 3 under a batch of 4 overlapped: indices 0/3/6/9 twice a cycle, the other 8\n"
    "     * once every 4 paints = 66.6 ms. A frame slower than 21.3 ms lifts the batch instead (the\n"
    "     * 50 ms dtMs cap makes one paint touch all 12), so the schedule degrades toward touch-all. */\n"
    "    var windows = Math.max(1, Math.ceil(touchSet.length / batch));\n"
    "    touchLastSlot = slot; touchLastClockMs = clock; touchLastBatch = batch; touchLastWindows = windows; touchPaints += 1;\n"
    "    /* warm-up walks the roster from ITS OWN cursor (slot-independent, so paints that share a slot\n"
    "     * still advance); the steady state takes this slot's window. Neither reads wall time. */\n"
    "    var warming = touchWarmRemaining > 0;\n"
    "    var start = warming ? (touchWarmNext % touchSet.length) : (((slot % windows) + windows) % windows) * batch;\n"
    "    var t0 = root.performance ? root.performance.now() : 0, i = 0, n = touchDraws, saved = false, labels = [];\n")

rep("      var start = (((slot % 4) + 4) % 4) * TOUCH_PER_CADENCE; // four deterministic label-sorted quarters\n", "")

rep("          touchDraws += 1; labels.push(touchLabels[touchCursor]);\n"
    "          if (touchWarmRemaining > 0) touchWarmRemaining -= 1;\n",
    "          touchDraws += 1; labels.push(touchLabels[touchCursor]);\n"
    "          if (warming && touchWarmCovered[touchLabels[touchCursor]] === undefined) { touchWarmCovered[touchLabels[touchCursor]] = 1; touchWarmCount += 1; }\n")

# ---------------- item 4: the restore-failure composite leak, + the warm cursor's advance ----------------
rep("      if (saved) { try { ctx.restore(); } catch (e) { /* a broken probe context cannot strand the game */ } }\n",
    "      /* A swallowed restore used to leave the context in `destination-over` for the rest of the\n"
    "       * session (verify-r6 finding 5: 201486 px, never recovered). Re-assert the two properties\n"
    "       * this function sets that can write pixels, so a broken restore cannot repaint the game. */\n"
    "      if (saved) { try { ctx.restore(); } catch (e) { try { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; } catch (e2) { /* a broken probe context cannot strand the game */ } } }\n"
    "      if (warming) {\n"
    "        var visited = Math.min(Math.max(i, 1), touchSet.length);   // always forward, even if the loop threw, so the sweep bound terminates\n"
    "        touchWarmSweeps += Math.floor((start + visited) / touchSet.length);\n"
    "        touchWarmNext = (start + visited) % touchSet.length;\n"
    "        touchWarmRemaining = Math.max(0, touchSet.length - touchWarmCount);\n"
    "        if (touchWarmRemaining > 0 && touchWarmSweeps >= TOUCH_WARM_MAX_SWEEPS) touchWarmRemaining = 0;\n"
    "      }\n")

# ---------------- diagnostics: the probe can read warm COVERAGE, not just a count ----------------
rep("                         totalDraws: touchDraws, warmRemaining: touchWarmRemaining,\n",
    "                         totalDraws: touchDraws, warmRemaining: touchWarmRemaining, windows: touchLastWindows,\n"
    "                         warmCovered: touchWarmCount, warmSweeps: touchWarmSweeps, warmLabels: Object.keys(touchWarmCovered).sort(),\n")

assert '\r' not in s
open(P, 'w', encoding='utf-8', newline='').write(s)
print('patched', P, hashlib.md5(s.encode('utf-8')).hexdigest())
