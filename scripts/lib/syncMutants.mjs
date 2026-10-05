// The mutants of the sync INSTRUMENT (WI-5a). Each one is a single text edit of scripts/lib/syncAnalysis.mjs (ANALYSIS) or of
// src/audio/debug/onsetTaps.ts (WORKLET) that reintroduces one way the judge could pass on its own reflection. A mutant is KILLED when the
// matching self-test (ANALYSIS: selfTest() reports at least one failure; WORKLET: the onsetTaps vitest file fails) notices it.
// scripts/qa-sync-selftest.mjs applies each to a TEMPORARY COPY (analysis) or restores the file byte-for-byte afterwards (worklet), asserts
// that `from` occurs exactly once (a mutant that does not apply is an error, never a silent survivor), and prints the table.
//
// IDs T1a..T6c are the round-2 verifier's (WI-3 r2, qa-boss/AUDIO-RUN-LOG.md row 41), reproduced verbatim so that any re-run of those
// texts still applies. P*, S*, C*, L* are WI-5a's additions for the rules it added.

export const ANALYSIS_MUTANTS = [
  // ---- truth model (WI-3 binding 1) ----
  ['T1a', 'all-unclamped dispatch fallback (source dispatch)',
    "      source = 'missing-truth';\n      if (beat.kind === 'clash') {",
    "      source = 'dispatch'; truthPerf = beat.firedPerf;\n      if (beat.kind === 'clash') {"],
  ['T1b', 'all-unclamped dispatch fallback labelled rvfc',
    "      source = 'missing-truth';\n      if (beat.kind === 'clash') {",
    "      source = 'rvfc'; truthPerf = beat.firedPerf;\n      if (beat.kind === 'clash') {"],
  ['T1c', 'clash-only dispatch fallback (the r1 bug)',
    "          truthPerf = Math.max(...per);\n          source = 'rvfc';\n        }",
    "          truthPerf = Math.max(...per);\n          source = 'rvfc';\n        } else { truthPerf = beat.firedPerf; source = 'dispatch'; }"],
  ['T1d', 'clash-only dispatch fallback labelled rvfc',
    "          truthPerf = Math.max(...per);\n          source = 'rvfc';\n        }",
    "          truthPerf = Math.max(...per);\n          source = 'rvfc';\n        } else { truthPerf = beat.firedPerf; source = 'rvfc'; }"],
  ['T1e', 'clash partial frames accepted (one-sided acceptance)',
    "if (per.every((x) => x !== null)) {\n          truthPerf = Math.max(...per);",
    "if (per.some((x) => x !== null)) {\n          truthPerf = Math.max(...per.filter((x) => x !== null));"],
  ['C1', 'clash truth at the EARLIER of the two frames',
    'truthPerf = Math.max(...per);', 'truthPerf = Math.min(...per);'],
  // ---- judge hygiene ----
  ['T2a', 'judge drops the isRvfc filter',
    "rows.filter((r) => (isRvfc(r.source) || r.path === 'reduced') && stratumOf(r) !== 'other')",
    "rows.filter((r) => stratumOf(r) !== 'other')"],
  ['T2b', 'pooled strata (no per-stratum filter)',
    'const errs = judged.filter((r) => stratumOf(r) === name).map((r) => r.err);',
    'const errs = judged.map((r) => r.err);'],
  ['T2c', 'all rows pooled',
    'const errs = judged.filter((r) => stratumOf(r) === name).map((r) => r.err);',
    'const errs = rows.map((r) => r.err);'],
  ['T3a', 'RVFC_SHARE_MIN = 0', 'export const RVFC_SHARE_MIN = 0.8;', 'export const RVFC_SHARE_MIN = 0;'],
  ['T3b', 'share check literal true', 'share.share >= RVFC_SHARE_MIN, `${', 'true, `${'],
  // ---- measured-pair liveness (WI-3 binding 5) ----
  ['T4a', 'measured liveness counts all rows', 'const r = rows.filter((x) => isRvfc(x.source));', 'const r = rows;'],
  ['T4b', 'measuredPairs floor 0', 'measuredPairs: MIN_MEASURED_PAIRS });', 'measuredPairs: 0 });'],
  ['T4c', 'judge uses LIVENESS_MIN (no pair floor)', 'livenessFailures(live, MEASURED_MIN);', 'livenessFailures(live, LIVENESS_MIN);'],
  ['T4d', 'liveness counts fired-but-unmeasured beats', 'const live = livenessMeasured(rows);', 'const live = livenessMeasured(rows.concat(missingOnset));'],
  ['T4e', 'MIN_MEASURED_PAIRS 60 -> 50', 'export const MIN_MEASURED_PAIRS = 60;', 'export const MIN_MEASURED_PAIRS = 50;'],
  ['T5', 'positional pairing',
    'for (const d of demands) for (const c of mine) if (SLOT_OF_CUE[c.kind] === d.slot) triples.push({ d, c, dist: Math.abs(c.intendedPerf - d.b.truthPerf) });',
    "for (const s of ['contact','ko','clash','parry']) { const ds = demands.filter((d) => d.slot === s); const cs = mine.filter((c) => SLOT_OF_CUE[c.kind] === s).sort((x, y) => x.intendedPerf - y.intendedPerf); ds.forEach((d, k) => { if (cs[k]) triples.push({ d, c: cs[k], dist: k }); }); }"],
  // ---- the visual control ----
  ['T6a', 'band filter re-added in the control',
    'if (best === null || excess > best) best = excess;',
    'if (excess < rec.hitstopMs - PAUSE_BAND.below || excess > rec.hitstopMs + PAUSE_BAND.above) continue;\n        if (best === null || excess > best) best = excess;'],
  ['T6b', 'control coverage gate removed', "if (coverage < 0.9) reasons.push('coverage');", ''],
  ['T6c', 'control tolerance 120',
    "if (over.median !== null && over.median > MODEL_TOL_MS) reasons.push('pause-too-long');",
    "if (over.median !== null && over.median > 120) reasons.push('pause-too-long');"],
  ['T6d', 'control coverage floor 0.9 -> 0.5', "if (coverage < 0.9) reasons.push('coverage');", "if (coverage < 0.5) reasons.push('coverage');"],
  // ---- presence gating (binding 3) ----
  ['P1', 'presence gate only for rVFC beats (the r2 state)',
    "const gone = [...missingCue, ...missingOnset].filter((m) => m.slot === 'contact'",
    "const gone = [...missingCue, ...missingOnset].filter((m) => isRvfc(m.source) && m.slot === 'contact'"],
  ['P2', 'parry / tink slot not gated',
    "m.slot === 'ko' || m.slot === 'parry');", "m.slot === 'ko');"],
  ['P3', 'presence cue may be any distance from the dispatch time',
    'triples[k].dist > PRESENCE_MATCH_MS', 'triples[k].dist > 1e12'],
  ['P4', 'a missing-truth beat makes no demand',
    "if (b0.source !== 'missing-truth') continue; // an unfired beat", "if (true) continue; // an unfired beat"],
  ['P5', 'STRATUM_MIN_N = 0', 'export const STRATUM_MIN_N = 10;', 'export const STRATUM_MIN_N = 0;'],
  ['P6', 'CLASH_SHARE_MIN = 0', 'export const CLASH_SHARE_MIN = 0.8;', 'export const CLASH_SHARE_MIN = 0;'],
  ['P7', 'clash share check literal true', 'cl.rvfc + cl.missing > 0 && clashShare >= CLASH_SHARE_MIN', 'true'],
  ['P8', 'a clash with no frame truth counts as 1 of 1 (share counts only measured beats)',
    "if (b.source === 'rvfc') bucket.rvfc += 1;\n      else if (b.source === 'missing-truth') bucket.missing += 1;",
    "if (b.source === 'rvfc') bucket.rvfc += 1;\n      else if (b.source === 'missing-truth' && b.kind !== 'clash') bucket.missing += 1;"],
  ['P9', 'PRESENCE_MATCH_MS 150 -> 1e9', 'export const PRESENCE_MATCH_MS = 150;', 'export const PRESENCE_MATCH_MS = 1e9;'],
  // ---- re-attack support / strays (binding 2) ----
  ['S1', 'a re-attack attribution is never refused', '      if (supported) continue;', '      continue;'],
  ['S2', 'support check ignores WHICH onset the re-attack follows (any other attributed onset will do)', 'Math.abs(x.onset.ctxS - prev) < 1e-6', 'true'],
  ['S3', 'stray check ignores the onset tags', 'stray.tagged === true && stray.total === 0', 'stray.total === 0'],
  ['S4', 'stray check ignores the stray total', 'stray.tagged === true && stray.total === 0 && stray.reattackOnly === 0', 'stray.tagged === true && stray.reattackOnly === 0'],
  ['S5', 'stray check ignores re-attack-only attributions', 'stray.total === 0 && stray.reattackOnly === 0', 'stray.total === 0'],
  ['S6', 'stray check passes when no summary is supplied', '!!stray && stray.tagged === true', '(!stray || stray.tagged === true)'],
  ['S7', 'strays are not assigned to exchanges', 'if (rec) strayByExchange.set(', 'if (false && rec) strayByExchange.set('],
  // ---- the load rule (WI-4 addition 6) ----
  ['L1', 'CPU_BEFORE_MAX_PCT 85 -> 100', 'export const CPU_BEFORE_MAX_PCT = 85;', 'export const CPU_BEFORE_MAX_PCT = 100;'],
  ['L2', 'an unreadable load is accepted', "return { ok: false, reason: 'cpu load unreadable' };", 'return { ok: true };'],
  ['L3', 'threshold exclusive of the limit (<)', 'peak <= max ?', 'peak < max ?'],
  // ---- FIX ROUND: the fixed presence window, the load rule on max(before, after), i = 2, the clamped ceiling ----
  ['V1', 'presence window widened 150 -> 200 ms (a cue 190 ms away would count)', 'export const PRESENCE_MATCH_MS = 150;', 'export const PRESENCE_MATCH_MS = 200;'],
  ['V1b', 'presence window unbounded (1e9: a cue 900 ms away would count)', 'export const PRESENCE_MATCH_MS = 150;', 'export const PRESENCE_MATCH_MS = 1e9;'],
  ['V1c', 'presence window narrowed 150 -> 100 ms (a cue exactly 150 ms away would be missing)', 'export const PRESENCE_MATCH_MS = 150;', 'export const PRESENCE_MATCH_MS = 100;'],
  ['V7', 'CLAMPED / css / nominal beats lose the presence window (only missing-truth beats are capped)', 'let presenceOnly = !isRvfc(b0.source);', "let presenceOnly = b0.source === 'missing-truth';"],
  ['L4', 'load rule ignores cpuAfter', 'const peak = Math.max(cpuBefore, cpuAfter);', 'const peak = cpuBefore;'],
  ['L5', 'load rule ignores cpuBefore', 'const peak = Math.max(cpuBefore, cpuAfter);', 'const peak = cpuAfter;'],
  ['I1', 'a manifest scan that finds less than the known maximum is accepted', 'if (!(maxContacts >= KNOWN_MAX_CONTACTS))', 'if (false)'],
  ['I2', 'a 3-contact take with no i = 2 row is accepted', 'if (maxContacts >= 3 && i2Rows === 0) return', 'if (false) return'],
  ['I3', 'KNOWN_MAX_CONTACTS 2 -> 1', 'export const KNOWN_MAX_CONTACTS = 2;', 'export const KNOWN_MAX_CONTACTS = 1;'],
  ['C2', 'clamped ceiling check literal true', 'clAll > 0 && cl.clamped / clAll <= CLASH_CLAMPED_MAX', 'true'],
  ['C3', 'CLASH_CLAMPED_MAX 0.25 -> 0.5', 'export const CLASH_CLAMPED_MAX = 0.25;', 'export const CLASH_CLAMPED_MAX = 0.5;'],
  ['S8', 'onsetsTagged accepts ONE tagged onset (some, not every)', 'onsets.length > 0 && onsets.every(', 'onsets.length > 0 && onsets.some('],
];

// Mutants of the AUDIO DRIVER (scripts/qa-audio-sync.mjs), applied to a copy next to it so its relative imports resolve. A driver mutant is killed
// when `--from-raw <fixture> --mode fixed` reads a different status of the judge's "no stray onset ..." check than the clean/untagged/stray fixtures demand.
export const DRIVER_MUTANTS = [
  ['V4b', 'driver: strayAgg.tagged = true (the tag check cannot fail)', 'strayAgg.tagged = runA.length > 0 && strayAgg.sessionsTagged === runA.length;', 'strayAgg.tagged = true;'],
  ['V4c', 'driver: the stray total is never summed', 'strayAgg.total += a.strayOnsets;', ''],
  ['V4e', 'driver: the stray summary is not given to the judge', 'swingRows: swingRowsAll, stray: strayAgg });', 'swingRows: swingRowsAll, stray: null });'],
  ['V4f', 'driver: a session with an untagged onset still counts as tagged', 'if (a.tagged) strayAgg.sessionsTagged += 1;', 'strayAgg.sessionsTagged += 1;'],
];
export const VISUAL_DRIVER_MUTANTS = [
  ['VI2', 'visual driver: the i = 2 decision never aborts', 'if (i2.abort) abort(', 'if (false) abort('],
];

// Mutants of qa-prod-proof.mjs: killed when its own selftest() reports a failure.
export const PRODPROOF_MUTANTS = [
  ['PP1', 'the stub read regex is the dead template-literal form (backspace, any-character)', "new RegExp('\\\\.' + n + '\\\\b', 'g')", 'new RegExp(`\\.${n}\\b`, \'g\')'],
  ['PP2', 'freshness always says fresh', 'return s.mtimeMs > b.mtimeMs', 'return s.mtimeMs < 0'],
  ['PP3', 'stub shape is not checked (only reads)', 'x.stub !== x.all || x.read > 0', 'x.read > 0'],
  ['PP4', 'stub reads are not checked (only shape)', 'x.stub !== x.all || x.read > 0', 'x.stub !== x.all'],
  ['PP5', 'test files are not excluded from the freshness inputs', '&& !/\\.test\\.[tj]sx?$/i.test(f)', ''],
  ['PP6', 'an empty source set is treated as fresh', 'if (!s) return { fresh: false,', 'if (!s) return { fresh: true,'],
];

// The worklet. `from` texts are those of src/audio/debug/onsetTaps.ts after WI-5a.
export const WORKLET_MUTANTS = [
  ['R1', 're-attack removed', 'const reattack = reCond && !riseOnset && !this.reBlocked && this.sinceOnset >= this.refNeed;', 'const reattack = false;'],
  ['R2a', 'reattackDb 3', '  reattackDb: 10,\n});', '  reattackDb: 3,\n});'],
  // EQUIVALENT: reCond (pk >= on && pk >= thr) and reRelease (pk < on || pk < 0.7 thr) are mutually exclusive, so the latch has already set
  // reBlocked on the first sample of any hit that starts inside the refractory; an earlier fire line adds no onset. Differential run (WI-5a):
  // original and mutant gave identical messages on 400 of 400 random multi-burst signals, 103 of which contained a re-attack.
  ['R2b', 're-attack window from 20 ms (fire line; latch intact)', '!this.reBlocked && this.sinceOnset >= this.refNeed;', '!this.reBlocked && this.sinceOnset >= Math.round(0.02 * sampleRate);', 'equivalent'],
  ['R2c', 're-attack window from 20 ms (fire + latch)',
    'else if (reCond && this.sinceOnset < this.refNeed) this.reBlocked = true;\n      const reattack = reCond && !riseOnset && !this.reBlocked && this.sinceOnset >= this.refNeed;',
    'else if (reCond && this.sinceOnset < Math.round(0.02 * sampleRate)) this.reBlocked = true;\n      const reattack = reCond && !riseOnset && !this.reBlocked && this.sinceOnset >= Math.round(0.02 * sampleRate);'],
  ['R2d', 'reattackDb 0', '  reattackDb: 10,\n});', '  reattackDb: 0,\n});'],
  ['R2e', 'latch removed', 'else if (reCond && this.sinceOnset < this.refNeed) this.reBlocked = true;', ''],
  ['R2f', 'tail window 4000 ms', '  tailMs: 400,', '  tailMs: 4000,'],
  ['R3a', 'reference NOT smoothed (the r2 false onset)', '  refTauMs: 15,', '  refTauMs: 0,'],
  ['R3b', 'reference window back to 25 ms', '  recentMs: 40,', '  recentMs: 25,'],
  ['R3c', 'reference window 1 ms (the old R2g)', '  recentMs: 40,', '  recentMs: 1,'],
  ['R3d', 'both back to the r2 reference (raw, 25 ms)', '  recentMs: 40,\n  refTauMs: 15,', '  recentMs: 25,\n  refTauMs: 0,'],
  ['R3e', 'smoothing 15 -> 5 ms', '  refTauMs: 15,', '  refTauMs: 5,'],
  ['R3f', 'the bins ignore the smoothed level (raw peak-hold again)', 'if (this.sm < this.binMin) this.binMin = this.sm;', 'if (this.pk < this.binMin) this.binMin = this.pk;'],
  ['R4a', 'onsets never tagged as re-attacks', 're: !riseOnset, prev: prevFrame', 're: false, prev: prevFrame'],
  ['R4b', 'the previous onset is not reported', 're: !riseOnset, prev: prevFrame', 're: !riseOnset, prev: null'],
  ['R4c', 'every onset tagged as a re-attack', 're: !riseOnset, prev: prevFrame', 're: true, prev: prevFrame'],
];
