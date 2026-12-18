/* Judges the 22 raw measurements in CHECKS.json (checks.cjs only records) with explicit criteria -> CHECKS-verdict.json.  node judgechecks.cjs [CHECKS.json] [out] */
const fs = require('fs'), path = require('path');
const src = process.argv[2] || path.join(__dirname, '..', 'CHECKS.json'), out = process.argv[3] || path.join(__dirname, '..', 'CHECKS-verdict.json');
const c = JSON.parse(fs.readFileSync(src, 'utf8')).checks;
const J = {
  httpNon200: () => c.httpNon200.length === 1 && /favicon/.test(c.httpNon200[0]),
  jsErrorsAndRealConsoleErrors: () => Array.isArray(c.jsErrorsAndRealConsoleErrors) && c.jsErrorsAndRealConsoleErrors.length === 0,
  onlyNon200IsFavicon: () => c.onlyNon200IsFavicon === true,
  census: () => c.census.ready === true && c.census.temporary === false && c.census.surfaces > 0 && c.census.totalMiB > 0 && c.census.totalMiB < 12,
  censusSeparateFromS41: () => c.censusSeparateFromS41.envSurfaceIdsHaveNoS41Entries && c.censusSeparateFromS41.envCensusIsItsOwnObject && c.censusSeparateFromS41.s41Present,
  zeroRafWhenPinnedIdle: () => c.zeroRafWhenPinnedIdle.rafCalls === 0,
  envClockRunsWhenUnpinned: () => c.envClockRunsWhenUnpinned.rafCallsIn900ms > 30 && c.envClockRunsWhenUnpinned.envClockAdvancedMs > 800,
  pinnedRevisit: () => c.pinnedRevisit.sameTimeSamePixels && c.pinnedRevisit.differentTimesDifferentPixels,
  eKeyToggle: () => c.eKeyToggle.modeBefore === 'new' && c.eKeyToggle.modeAfterE === 'old' && c.eKeyToggle.modeAfterEE === 'new' && c.eKeyToggle.oldPixelsDifferFromNew && c.eKeyToggle.newPixelsRestored,
  envSetApi: () => c.envSetApi.old === 'old' && c.envSetApi.new === 'new',
  flowMotionVisibleAndControl: () => c.flowMotionVisibleAndControl.flowOn_t7000_vs_t9500_differ && !c.flowMotionVisibleAndControl.flowOff_t7000_vs_t9500_differ && c.flowMotionVisibleAndControl.controlFailsAsExpected,
  stonesMoveAndControl: () => c.stonesMoveAndControl.stonesOn_t1000_vs_t5200_differ && c.stonesMoveAndControl.stonesOff_identical_control,
  evictOnLayoutChange: () => c.evictOnLayoutChange.evictionsAfter > c.evictOnLayoutChange.evictionsBefore && c.evictOnLayoutChange.surfacesAfter === c.evictOnLayoutChange.surfacesBefore && c.evictOnLayoutChange.afterRestoreKey === c.evictOnLayoutChange.keyBefore && c.evictOnLayoutChange.afterRestoreSurfaces === c.evictOnLayoutChange.surfacesBefore,
  eruptionVariety: () => c.eruptionVariety.adjacentEqualPairs.length === 0 && c.eruptionVariety.signatures === 7 && c.eruptionVariety.consecutiveEventsWithSameCount === 0 && c.eruptionVariety.events >= 50 && c.eruptionVariety.minStartGapMs > 5000,
  stoneRuling: () => c.stoneRuling.cobbleIdsPresentAsPoses.length === 0 && c.stoneRuling.sn1.baked === true && c.stoneRuling.sn1.dy === 0 && c.stoneRuling.s15MaxAbsDy < 5 && c.stoneRuling.s15MaxAbsRotDeg < 12,
  noStaleFrameAfterResize: () => c.noStaleFrameAfterResize.pass && c.noStaleFrameAfterResize.controlFailsAsExpected,
  setOptSeenAtSamePin: () => c.setOptSeenAtSamePin.pass,
  unReduceDoesNotPop: () => c.unReduceDoesNotPop.noPop && c.unReduceDoesNotPop.motionBack,
  malformedSheetFailsClosed: () => Array.isArray(c.malformedSheetFailsClosed.cases) && c.malformedSheetFailsClosed.cases.length >= 2 && c.malformedSheetFailsClosed.cases.every((x) => x.ready === false && x.mode === 'old' && x.nothingHalfRegistered && x.consoleErrors.length > 0),
  twoLoadsSamePixels: () => c.twoLoadsSamePixels.same,
  reducedMotion: () => { const r = c.reducedMotion; return r.reducedFlag && r.eventDrawnAtBurstTimeInRM === null && r.frozenAcrossTimes && r.baseWarmthKept_haloOnDiffersFromHaloOff && !r.rafKeepsRunningForEnv && r.envClockAdvancedMsAfterUnpinUnderRM === 0 && r.msgs.length === 0 && r.normalPageDiffersFromRM; },
  defaultUrl: () => c.defaultUrl.msgs.length === 0 && c.defaultUrl.eKeyInert === 'old' && /^undefined\//.test(c.defaultUrl.envGlobals),
};
const res = {}; let n = 0, p = 0;
Object.keys(J).forEach((k) => { let ok = false, err = null; try { ok = !!J[k](); } catch (e) { err = e.message; } res[k] = ok; if (err) res[k + '_error'] = err; n++; if (ok) p++; });
const keys = Object.keys(c); const missing = Object.keys(J).filter((k) => !(k in c));
const o = { source: path.basename(src), checks: n, passed: p, missingFromSource: missing, extraInSource: keys.filter((k) => !(k in J)), results: res, PASS: p === n && n === 22 && missing.length === 0 };
fs.writeFileSync(out, JSON.stringify(o, null, 1)); console.log(JSON.stringify({ passed: p, of: n, failed: Object.keys(res).filter((k) => res[k] === false), PASS: o.PASS }));
