"""S45 round 13: the two gates. tools/s41/_probe-s44.mjs H (in-paint fills) and
tools/s45/_probe-dispagree.mjs (the nomask control, the dead census reads, the cellReady test,
and the cells filled before the CACHED arm is captured)."""
import hashlib
import io
import os

GAME = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
S44 = os.path.join(GAME, 'tools', 's41', '_probe-s44.mjs')
DIS = os.path.join(GAME, 'tools', 's45', '_probe-dispagree.mjs')

EDITS = {S44: [], DIS: []}


def edit(path, name, old, new):
    EDITS[path].append((name, old, new))


# =============================================================== _probe-s44.mjs — H
edit(S44, 'H doc + counters', """  const H_CELLS_PER_RECORD = 8;
  const recordsMade = (census2.builtEver - census.builtEver) + ((census2.rimRecords || 0) - (census.rimRecords || 0));
""", """  /* S45 ROUND 13 (verify-r12 MAJOR 4) - THE CEILING IS NOT THE BOUND; THE PLACE IS. The ceiling
   * above is kept, because it is what goes RED on a tree that rebuilds a ~27-cell strip for every
   * width hop (the round-11 tree: 942 kernel cells against 416, verified). What the verifier showed
   * is that it cannot bound the round-12 tree's own churn: round 12 re-scoped the kernel's census so
   * a blit-time fill is charged to `cellFills` and `s41DispKernel` skips it, so the ceiling is
   * compared against a counter the same diff emptied - a GREEN run carried builtEver +38, `rebuilt`
   * 0 -> 11 and cellFills +85, all unbounded. Round 13 gates the thing the fix IS: NO LAZY CELL FILL
   * HAPPENS WITH A PAINT ON THE STACK. `fillsInPaint` must be 0 over the probe, and a tree that does
   * not COUNT it cannot pass a gate on it - which is how this check goes RED on the round-12 tree
   * (all of its fills were in-paint and it has no field for them; the detail prints its `cellFills`
   * delta as the proxy). `rebuilt` and `builtEver` are REPORTED and bounded by nothing, and the two
   * source sentences that claimed this probe gated `rebuilt` at 0 are gone. */
  const fillsInPaintCounted = typeof census.fillsInPaint === 'number' && typeof census2.fillsInPaint === 'number';
  const fillsInPaint = fillsInPaintCounted ? census2.fillsInPaint - census.fillsInPaint : null;
  const buildFillsInPaint = (census2.buildFillsInPaint || 0) - (census.buildFillsInPaint || 0);
  const fillsOffPaint = (census2.fillsOffPaint || 0) - (census.fillsOffPaint || 0);
  const cellFillsDelta = ((census2.cellFills || 0) - (census.cellFills || 0))
                       + ((census2.rimCellFills || 0) - (census.rimCellFills || 0));
  const H_CELLS_PER_RECORD = 8;
  const recordsMade = (census2.builtEver - census.builtEver) + ((census2.rimRecords || 0) - (census.rimRecords || 0));
""")

edit(S44, 'H check', """  check(`H cache builds during the probe are one-shots only (lever b), and the ${builtEverDelta} builds that ran cost ${kernelByBuilds} kernel cells against a ceiling of ${kernelCeil} (${recordsMade} records x ${H_CELLS_PER_RECORD}): ${lazyBuilt} one-shot records appeared and oneShotSync moved ${shotSyncDelta}, built ${census.built} -> ${census2.built} (net, eviction included), oneShotAsync ${census2.oneShotAsync}, building ${census2.building}, syncBuilds ${census2.syncBuilds}, keys within the ${census2.keysCap}-per-sheet cap`,
        shotSyncDelta >= lazyBuilt && census2.building === 0 && census2.oneShotAsync === 0
        && census2.syncBuilds === 0 && capOk && kernelByBuilds <= kernelCeil,
""", """  check(`H NO LAZY CELL FILL RAN INSIDE A PAINT: fillsInPaint ${fillsInPaintCounted ? fillsInPaint : 'NOT COUNTED BY THIS TREE (a tree that cannot report it cannot pass a gate on it)'} (must be 0; ${cellFillsDelta} cells were filled over the probe, ${fillsOffPaint} of them in an off-paint slice, and ${buildFillsInPaint} proving cells of BUILDS ran in a paint, which is the sanctioned class). Cache builds during the probe are one-shots only (lever b), and the ${builtEverDelta} builds that ran cost ${kernelByBuilds} kernel cells against a ceiling of ${kernelCeil} (${recordsMade} records x ${H_CELLS_PER_RECORD}) - a ceiling that excludes blit fills by construction, so it bounds the round-11 shape and not the churn: ${lazyBuilt} one-shot records appeared and oneShotSync moved ${shotSyncDelta}, built ${census.built} -> ${census2.built} (net, eviction included), rebuilt ${census.rebuilt} -> ${census2.rebuilt} (REPORTED, gated at nothing), oneShotAsync ${census2.oneShotAsync}, building ${census2.building}, syncBuilds ${census2.syncBuilds}, keys within the ${census2.keysCap}-per-sheet cap`,
        fillsInPaintCounted && fillsInPaint === 0
        && shotSyncDelta >= lazyBuilt && census2.building === 0 && census2.oneShotAsync === 0
        && census2.syncBuilds === 0 && capOk && kernelByBuilds <= kernelCeil,
""")

edit(S44, 'H detail', """          buildCost: { recordsMade, kernelByBuilds, kernelCeil, cellsPerRecordCeil: H_CELLS_PER_RECORD,
""", """          fillPlace: { fillsInPaintCounted, fillsInPaint, buildFillsInPaint, fillsOffPaint,
            cellFillsDelta, fillSlices: (census2.fillSlices || 0) - (census.fillSlices || 0),
            fillQueued: census2.fillQueued, fillSliceMsMax: census2.fillSliceMsMax,
            directCells: (census2.directCells || 0) - (census.directCells || 0),
            sliceBudgetMs: census2.fillSliceBudgetMs, perSlice: census2.fillPerSlice, lookahead: census2.fillLookahead },
          buildCost: { recordsMade, kernelByBuilds, kernelCeil, cellsPerRecordCeil: H_CELLS_PER_RECORD,
""")

# =============================================================== _probe-dispagree.mjs
edit(DIS, 'D1 header doc', """ *   --control=demandstick `?demandstick=on` — the demanded build hands its exemption flag back to
""", """ *   --control=nomask      `?dispnomask=on` — S45 ROUND 13. The one mask read the whole sparse-strip
 *                         law rests on (`s41DispCellReady`) answers true for any strip that exists,
 *                         so UNFILLED (blank) cells get blitted. verify-r12 built this mutant by
 *                         hand (item 4e) because the gate did not ship it while 141 walked-past
 *                         cells rested on the condition, and measured max |delta| 192-242 over
 *                         541-1163 px on 7 of 12 keys. The agreement assertion must go red.
 *   --control=demandstick `?demandstick=on` — the demanded build hands its exemption flag back to
""")

edit(DIS, 'D2 round13 doc', """ * S45 ROUND 12 - THE PHONE ARM (verify-r11 finding 6).""", """ * S45 ROUND 13 - THE FILL IS OFF THE PAINT, SO THE CACHED ARM HAS TO BE MADE CACHED. A blit no
 * longer fills the cell it wants (verify-r12 blocker 1: 92 kernel fills a second inside castDraw);
 * it reads the mask, draws an unresident cell through the kernel at the same pixels, and marks it
 * for a budgeted off-paint slice. Two consequences for this gate, and it takes both:
 *   1. A KEY IS PAINTED ONCE AND THROWN AWAY before the pair is captured, then the resident
 *      population is FILLED through the product's own path (`__s41DispWarm(true)`) and the fill
 *      queue is waited out (`fillQueued === 0`). Without that the CACHED arm of a pinned state whose
 *      records were just created would quietly take the kernel too, and the pair would be
 *      direct-vs-direct: 0 px, and vacuous.
 *   2. "SERVED FROM A RECORD" NOW MEANS THE CELL WAS RESIDENT, not that a record exists at that
 *      size - two different claims since the fill moved off the paint. The paint's own QC record
 *      reports `disp.cellReady` and this gate reads it.
 * It also asserts the rule the fix rests on, on the census: `fillsInPaint === 0` (a lazy fill made
 * with a paint on the stack). `tools/s41/_probe-s44.mjs` H gates the same counter over a probe.
 *
 * S45 ROUND 12 - THE PHONE ARM (verify-r11 finding 6).""")

edit(DIS, 'D3 control list', """if (CONTROL && !['rounding', 'shotsync', 'demandstick', 'strip'].includes(CONTROL)) throw new Error('unknown --control ' + CONTROL);""",
     """if (CONTROL && !['rounding', 'shotsync', 'demandstick', 'strip', 'nomask'].includes(CONTROL)) throw new Error('unknown --control ' + CONTROL);""")

edit(DIS, 'D4 control query', """    const query = CONTROL === 'shotsync' ? '&shotsync=on'
      : CONTROL === 'demandstick' ? '&demandstick=on'
      : CONTROL === 'strip' ? '&dispstrip=on' : '';
""", """    const query = CONTROL === 'shotsync' ? '&shotsync=on'
      : CONTROL === 'demandstick' ? '&demandstick=on'
      : CONTROL === 'strip' ? '&dispstrip=on'
      : CONTROL === 'nomask' ? '&dispnomask=on' : '';
""")

edit(DIS, 'D5 warm wait', """      await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
      await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 120000 });
    }
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
""", """      await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
      /* round 13: and nothing left WANTED - `fillQueued` is the off-paint fill queue */
      await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0&&(c.fillQueued||0)===0);})()', { timeout: 120000 });
    }
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
""")

edit(DIS, 'D6 pre-warm the key', """        const cached = await paint();
        /* THE DIRECT ARM — same load, same pinned state, cache forced off */
""", """        /* S45 ROUND 13: this state's records are created by a paint, and their cells are filled OFF
         * the paint - so paint once and throw it away, then fill the population through the
         * product's own fill and wait the queue out. Only then is the CACHED arm actually cached.
         * On a tree with no `fillQueued` field the loop reduces to round 12's wait. */
        await paint();
        for (let t = 0; t < 80; t++) {
          if (P.__s41DispWarm) P.__s41DispWarm(true);
          let c = null;
          try { c = P.__castS41().dispCache; } catch (e) { c = null; }
          if (!c || (c.building === 0 && c.queued === 0 && (c.fillQueued || 0) === 0)) break;
          await new Promise((r) => setTimeout(r, 20));
        }
        const cached = await paint();
        /* THE DIRECT ARM — same load, same pinned state, cache forced off */
""")

edit(DIS, 'D7 census read', """            scratchBlits: c.scratchBlits, rimScratchBlits: c.rimScratchBlits, copyCells: c.copyCells,
            rimRecords: c.rimRecords, rimUnproved: c.rimUnproved, rimDeferred: c.rimDeferred,
            rimQueued: c.rimQueued, rimBakeMsMax: c.rimBakeMsMax, evictBy: c.evictBy, keysCap: c.keysCap,
            building: c.building,
            inBlit: c.inBlit, inDemandBuild: c.inDemandBuild,
""", """            scratchBlits: c.scratchBlits, rimScratchBlits: c.rimScratchBlits, copyCells: c.copyCells,
            rimRecords: c.rimRecords, rimUnproved: c.rimUnproved, rimDeferred: c.rimDeferred,
            evictBy: c.evictBy, keysCap: c.keysCap,
            /* S45 round 13: the off-paint fill. `fillsInPaint` is the rule (must be 0);
             * `rimQueued` / `rimBakeMsMax` were read here until round 13 and round 12 had already
             * deleted them from the census, so every run recorded two undefineds (verify-r12 MINOR
             * 6), and `building` was set twice in this same literal. */
            fillsInPaint: c.fillsInPaint, buildFillsInPaint: c.buildFillsInPaint,
            fillsOffPaint: c.fillsOffPaint, fillQueued: c.fillQueued, fillSlices: c.fillSlices,
            fillSliceMsMax: c.fillSliceMsMax, directCells: c.directCells, cellFills: c.cellFills,
            rimCellFills: c.rimCellFills, noMask: c.noMask,
            inBlit: c.inBlit, inDemandBuild: c.inDemandBuild,
""")

edit(DIS, 'D8 servedFromRecord', """      const servedFromRecord = (r.cached.drawn || []).filter((x) => x && x.disp).length;
      const directUsedRecord = (r.direct.drawn || []).filter((x) => x && x.disp).length;
""", """      /* round 13: SERVED means the cell was resident, not that a record exists at this size (the
       * fill is off the paint now, so those are two claims). A tree that does not report
       * `cellReady` falls back to the round-12 test. */
      const served = (x) => !!(x && x.disp && (x.disp.cellReady === undefined || x.disp.cellReady));
      const servedFromRecord = (r.cached.drawn || []).filter(served).length;
      const directUsedRecord = (r.direct.drawn || []).filter(served).length;
""")

for path, edits in EDITS.items():
    with io.open(path, 'r', encoding='utf-8', newline='') as fh:
        s = fh.read()
    print('start', os.path.basename(path), hashlib.md5(s.encode('utf-8')).hexdigest())
    for name, old, new in edits:
        c = s.count(old)
        if c != 1:
            raise SystemExit('EDIT %s matched %d times (want 1)' % (name, c))
        s = s.replace(old, new, 1)
        print('  ok', name)
    with io.open(path, 'w', encoding='utf-8', newline='') as fh:
        fh.write(s)
    print('wrote', os.path.basename(path), hashlib.md5(s.encode('utf-8')).hexdigest())
