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
  // ---- WI-5b: chords (co-timed cues share one onset) ----
  ['CH1', 'chord window 1 -> 50 ms (cues 30 ms apart would share one onset)', 'export const CHORD_MS = 1;', 'export const CHORD_MS = 50;'],
  ['CH2', 'chords disabled (every cue needs its own onset again: a KO final can never be heard whole)', 'export const CHORD_MS = 1;', 'export const CHORD_MS = -1;'],
  ['CH3', 'a chord member is matched without its onset being marked used (the onset also counts as a stray)', '    if (best) {\n      used.add(best.k);\n      const credited', '    if (best) {\n      const credited'],
  ['CH4', 'a chord may take a SECOND onset for a later member (one onset per cue again)', 'const group = cand.slice(g, h);', 'const group = cand.slice(g, g + 1); h = g + 1;'],
  // ---- WI-5b fix round: chords proven by the backend start log and counted once; short swings judged ----
  ['CH5', 'a chord member is credited on its sibling\'s onset without a backend start', '        if (credited[m]) matched.push(', '        if (true) matched.push('],
  // ---- WI-5b fix round 3: every chord member needs its own start record (member 0 too), by cue id or consumed by kind ----
  ['CH7', 'member 0 of a chord is credited without a start record (the round-2 exemption)', '    if (!byKind) return false;\n', '    if (!byKind) return group.indexOf(cue) === 0;\n'],
  ['CH8', 'a start record is not consumed: one `contact` start credits every same-kind member', '    byKind.used = true;\n', ''],
  ['CH9', 'the cue id on a start record is ignored (kind alone credits)', "typeof s.cueId !== 'string' && s.kind === cue.kind", 's.kind === cue.kind'],
  // ---- WI-5b fix round 3: liveCues applied exactly once ----
  ['RC6', 'liveCues applied TWICE (filtered in audioRows and again in attributeOnsets: the round-2 defect)', '  const att = attributeOnsets(allCues, onsets, { starts });\n  const cues = att.live;', '  const cues = liveCues(allCues);\n  const att = attributeOnsets(cues, onsets, { starts });'],
  // ---- WI-5b fix round 3: stray swings and vetoes ----
  ['SW5', 'stray swings are never collected', '    if (rec) stray.push({ exchangeId: rec.id, peakPerf: p, peak: sw.peak ?? null });', ''],
  ['SW6', 'the judge ignores the stray-swing count', "  add('no stray SWING: every swing-tap event inside an exchange window is claimed by a swing cue (a split whoosh\\'s second lobe is a stray)', swingStray === 0,", "  add('no stray SWING: every swing-tap event inside an exchange window is claimed by a swing cue (a split whoosh\\'s second lobe is a stray)', swingStray !== null,"],
  ['VT1', 'the veto gate passes whatever a FRAME-RULE beat\'s kept time\'s distance from the truth', '  const off = v.rows.filter((r) => r.cls !== \'swing\' && r.offMs !== null && Math.abs(r.offMs) > VETO_DRIFT_MAX_MS);', '  const off = [];'],
  ['VT12', 'vetoed SWINGS are never judged', ' && off.length === 0 && derivedOk && ', ' && off.length === 0 && '],
  ['VT13', 'the swing stratum is judged on its median only (its p95 tail ignored)', 'derived.median <= FIXED.swingMedian && derived.p95 <= FIXED.swingP95', 'derived.median <= FIXED.swingMedian'],
  ['VT14', 'every veto is judged as a swing (a frame-rule beat escapes the 40 ms max)', 'const cls = /^swing(-p[12])?$/.test(beatId) ? \'swing\' : \'frame\';', 'const cls = \'swing\';'],
  ['VT15', 'the 50 ms max cap on vetoed swings dropped (the round-4 93.9 ms tail passes again)', ' && derived.max <= VETO_SWING_MAX_MS', ''],
  ['VT16', 'exert / start / koCall vetoes judged with the swing stratum instead of the frame rule', 'const cls = /^swing(-p[12])?$/.test(beatId) ? \'swing\' : \'frame\';', 'const cls = /^(swing(-p[12])?|exert|start|koCall)$/.test(beatId) ? \'swing\' : \'frame\';'],
  ['CS1', 'the chord-split check passes whatever the count', "  add('no chord split (scheduler.recommitChord could always put a failed chord back)', chordSplits === 0,", "  add('no chord split (scheduler.recommitChord could always put a failed chord back)', true,"],
  ['VT17', 'failed reverse moves are not judged', '  const reverseOk = (v.revertFailures ?? 0) === 0;', '  const reverseOk = true;'],
  // ---- WI-5b-R6: the hold gate (held beats on their truth; an expired hold is never on time) ----
  ['HD1', 'an EXPIRED hold counts as on time (silent passes)', ' && h.expired === 0 && off.length === 0', ' && off.length === 0'],
  ['HD2', 'held beats are not measured against their truth (the frame rule dropped)', ' && h.expired === 0 && off.length === 0', ' && h.expired === 0'],
  ['HD3', 'an exchange without the hold report is accepted', '  const ok = h.reported > 0 && h.unreported === 0 && h.unparsed.length === 0', '  const ok = h.unparsed.length === 0'],
  ['HD4', 'an unparseable held mark is silently dropped', "      if (!hit) {\n        unparsed.push({ exchangeId: rec.id, label });\n        continue;\n      }\n      const beatId = hit[1];\n      if (!/^contact-\\d+$/.test(beatId) && beatId !== 'clash') continue; // the frame beats", "      if (!hit) continue;\n      const beatId = hit[1];\n      if (!/^contact-\\d+$/.test(beatId) && beatId !== 'clash') continue; // the frame beats"],
  ['HD5', 'judgeFixed passes whatever the hold gate says', "  add(`held exchanges (WI-5b-R6): no hold EXPIRED (silent is never on time), every held frame beat within ${VETO_DRIFT_MAX_MS} ms of its frame, reported on every exchange; and no LEAD (WI-5c ruling 1: no beat silenced or heard ahead of its picture, reported on every exchange)`, hj.ok,", "  add(`held exchanges (WI-5b-R6): no hold EXPIRED (silent is never on time), every held frame beat within ${VETO_DRIFT_MAX_MS} ms of its frame, reported on every exchange; and no LEAD (WI-5c ruling 1: no beat silenced or heard ahead of its picture, reported on every exchange)`, true,"],
  ['HD7', 'held beats with no derivable truth pass silently (no bound)', '  const truthBounded = noTruth.length <= noTruthMax;', '  const truthBounded = true;'],
  // ---- WI-5c ruling 1: the lead report (sound never leads the picture; a silenced beat is never on time) ----
  ['LD1m', 'a lead (a beat silenced or heard ahead of its picture) counts as on time', '  const leadOk = leads.length === 0 && leadUnreported === 0;', '  const leadOk = leadUnreported === 0;'],
  ['LD2m', 'an exchange without the leads count is accepted', '  const leadOk = leads.length === 0 && leadUnreported === 0;', '  const leadOk = leads.length === 0;'],
  ['LD3m', 'an unparseable lead mark is silently dropped', '      const hit = LEAD_MARK_RE.exec(label);\n      if (!hit) {\n        unparsed.push({ exchangeId: rec.id, label });\n        continue;\n      }', '      const hit = LEAD_MARK_RE.exec(label);\n      if (!hit) continue;'],
  ['LD4m', 'a leads count that disagrees with the lead marks is accepted', '      if (n !== leadMarks) unparsed.push(', '      if (false) unparsed.push('],
  ['LD5m', 'a hold report from an instrument without the lead fields passes', ' : Math.max(1, h.reported + h.unreported);', ' : 0;'],
  ['RF9', 'the i >= 1 refinement is not gated on its own (a pooled contact-0 majority hides it)', '  const ok = r.unparsed.length === 0 && i1Ok && (enough', '  const ok = r.unparsed.length === 0 && (enough'],
  ['RF9b', 'the i >= 1 stratum never reaches its n (i1Judged always false)', '  const i1Judged = i1.length >= REFINE_MIN_N;', '  const i1Judged = false;'],
  ['HD6', 'the expired count is read as 0', '      const n = ex.reduce((a, h) => a + Number(h[1]), 0);', '      const n = 0;'],
  ['VT18', 'the guard reason is not parsed (a guard veto becomes an unparseable mark... or silently dropped)', '(?::(refused|failed|guard|sounding))?$/;', '(?::(refused|failed|sounding))?$/;'],
  ['VT2', 'VETO_DRIFT_MAX_MS 40 -> 400', 'export const VETO_DRIFT_MAX_MS = 40;', 'export const VETO_DRIFT_MAX_MS = 400;'],
  ['VT3', 'an instrument that reports no vetoes at all is accepted', '  const ok = v.unreported === 0 && v.reported > 0 && v.unparsed.length', '  const ok = true && v.unparsed.length'],
  // ---- WI-5b-R4 (D): every veto mark parses, every vetoed beat is judged against its own truth, no-truth vetoes are bounded ----
  ['VT5', 'an unparseable veto mark is silently dropped (the round-3 behaviour)', '      if (!hit) {\n        unparsed.push({ exchangeId: rec.id, label });\n        continue;\n      }\n      const beatId = hit[1];\n      const reason', '      if (!hit) continue;\n      const beatId = hit[1];\n      const reason'],
  ['VT6', 'the veto regex drops the clash swings (swing-p1 / swing-p2: the round-3 regex)', 'export const VETO_MARK_RE = /^veto:(start|exert|swing(?:-p[12])?|', 'export const VETO_MARK_RE = /^veto:(start|exert|swing|'],
  ['VT7', 'the judge ignores unparseable veto marks', 'v.reported > 0 && v.unparsed.length === 0 && off.length', 'v.reported > 0 && off.length'],
  ['VT8', 'vetoes with no derivable truth pass silently (no bound)', ' && noTruth.length <= noTruthMax;', ';'],
  ['VT9', 'the kept time of a round-4 mark is ignored (a pre-contact veto has no kept time: never judged)', "const kept = reason !== null && typeof m[2] === 'number' ? m[2] : truth.beat ? truth.beat.firedPerf : null;", 'const kept = truth.beat ? truth.beat.firedPerf : null;'],
  ['VT10', 'a pre-contact swing is judged against the contact itself (WHOOSH_LEAD_MS dropped)', "  if (beatId === 'swing') return { beat: null, truthPerf: c0t === null ? null : Math.max(anchor ?? -Infinity, c0t - WHOOSH_LEAD_MS), source: 'derived' };", "  if (beatId === 'swing') return { beat: null, truthPerf: c0t, source: 'derived' };"],
  // ---- WI-5b-R4 (C): the refinement's direction, judged live ----
  ['RF1', 'the direction gate passes whatever the direction (enough moves)', '(enough ? toward > away && after !== null && before !== null && after <= before :', '(enough ? true :'],
  ['RF2', 'the direction is judged on any number of moves (REFINE_MIN_N ignored)', '  const enough = r.rows.length >= REFINE_MIN_N;', '  const enough = r.rows.length >= 0;'],
  ['RF6', 'a small sample that leans the wrong way is waved through as not judged', '  const ok = r.unparsed.length === 0 && i1Ok && (enough ? toward > away && after !== null && before !== null && after <= before : !leansWrong);', '  const ok = r.unparsed.length === 0 && i1Ok && (enough ? toward > away && after !== null && before !== null && after <= before : true);'],
  ['RF7', 'a not-judged direction is reported as a judged pass (no INFO flag)', '  const judged = enough || !ok;', '  const judged = true;'],
  ['RF8', 'the fixed judge drops the INFO flag of a not-judged direction', '  add(`the refinement moves beats TOWARD their rVFC truth (>= ${REFINE_MIN_N} moves, toward > away, median |error| not worse)`, rj.ok, rj.detail, !rj.judged);', '  add(`the refinement moves beats TOWARD their rVFC truth (>= ${REFINE_MIN_N} moves, toward > away, median |error| not worse)`, rj.ok, rj.detail);'],
  ['RF3', 'the fixed judge does not carry the direction gate', '  const rj = judgeRefines(refines);\n', "  const rj = { ok: true, detail: 'skipped' };\n"],
  ['RF4', 'errBefore taken with the wrong sign of the move', '      const errBefore = errAfter - delta;', '      const errBefore = errAfter + delta;'],
  ['RF5', 'an unparseable move mark is silently dropped', '      if (!hit) {\n        unparsed.push({ exchangeId: rec.id, label });\n        continue;\n      }\n      if (hit[2] !== \'refine\') continue;', '      if (!hit) continue;\n      if (hit[2] !== \'refine\') continue;'],
  ['VT4', 'the judge does not carry the veto gate', "  const vj = judgeVetoes(vetoes);\n", "  const vj = { ok: true, detail: 'skipped' };\n"],
  ['CH6', 'a chord is counted twice in the statistics', '  return rows.filter((r) => !(r.slot === \'contact\' && typeof r.onsetCtxS === \'number\' && koOnsets.has(`${r.exchangeId}|${r.onsetCtxS}`)));\n', '  return rows;\n'],
  ['SS1', 'swing liveness back to ONE short swing', 'sl.short >= FIXED.swingShortMin', 'sl.short >= 1'],
  ['SS2', 'the short-swing row is not judged for error', 'ss.n >= FIXED.swingShortMin && ss.median <= FIXED.swingMedian && ss.p95 <= FIXED.swingP95', 'ss.n >= FIXED.swingShortMin'],
  // ---- WI-5b: a block won by the special has no parry beat ----
  ['BC1', 'a block won by the special still demands a parry', "rec.move === 'block' && rec.clips[0]?.state !== 'special';", "rec.move === 'block';"],
  // ---- WI-5b: re-committed (superseded) cue-log entries ----
  ['RC1', 'a re-commit never supersedes (the stopped source may take the onset)', "    if (r.recommitted !== true || r.ctxStart === null || !(r.disposition === 'schedule' || r.disposition === 'late-play')) continue;", '    continue;'],
  ['RC2', 'a refused re-commit (drop, no source) still supersedes', "    if (r.recommitted !== true || r.ctxStart === null || !(r.disposition === 'schedule' || r.disposition === 'late-play')) continue;", '    if (r.recommitted !== true) continue;'],
  ['RC3', 'no window: a re-commit supersedes the same cue id in ANY earlier exchange', '      if ((r.loggedPerf ?? 0) - (e.loggedPerf ?? 0) > SUPERSEDE_WINDOW_MS) break;\n', ''],
  // ---- WI-5b: clash swings against the side's own blow (A5) ----
  ['SW1', 'clash swings back to the G2 special case (clash truth - 60 for both sides)', "      if (rec.path === 'clipClash') {\n        const side =", "      if (rec.path === 'clipClash') { truth = c0.truthPerf - WHOOSH_LEAD_MS; } else if (false) {\n        const side ="],
  ['SW2', 'clash swings measured at the side\'s own contact even when the clash comes first (min dropped)', 'Math.min(own.framePerf, c0.truthPerf) - WHOOSH_LEAD_MS', 'own.framePerf - WHOOSH_LEAD_MS'],
  // ---- WI-5c-R2 ruling 2 (exchange 4010): the judge uses the conductor's LOGGED clamp flag, never its own recomputation ----
  ['JC1', 'the judge ORs in its own clamp (fired at or past the latest freeze start of the window) on top of the logged flag', "    } else if (beat.clamped) { // the LOGGED decision, nothing recomputed (ruling WI-5c-R2 2)", "    } else if (beat.clamped || beat.firedPerf - rec.beginPerf >= rec.windowMs - rec.hitstopMs - 40) {"],
  ['JC2', 'the judge ignores the logged clamp flag and recomputes it from the firing time against the window edge', "    } else if (beat.clamped) { // the LOGGED decision, nothing recomputed (ruling WI-5c-R2 2)", "    } else if (beat.firedPerf - rec.beginPerf >= rec.windowMs - rec.hitstopMs - 40) {"],
];

// Mutants of the AUDIO DRIVER (scripts/qa-audio-sync.mjs), applied to a copy next to it so its relative imports resolve. A driver mutant is killed
// when `--from-raw <fixture> --mode fixed` reads a different status of the judge's "no stray onset ..." check than the clean/untagged/stray fixtures demand.
export const DRIVER_MUTANTS = [
  ['V4b', 'driver: strayAgg.tagged = true (the tag check cannot fail)', 'strayAgg.tagged = runA.length > 0 && strayAgg.sessionsTagged === runA.length;', 'strayAgg.tagged = true;'],
  ['V4c', 'driver: the stray total is never summed', 'strayAgg.total += a.strayOnsets;', ''],
  ['V4e', 'driver: the stray summary is not given to the judge', 'swingRows: swingRowsAll, stray: strayAgg, vetoes, refines, chordSplits, holds });', 'swingRows: swingRowsAll, stray: null, vetoes, refines, chordSplits, holds });'],
  // WI-5b fix round 3: stray swings reach the judge through the driver's summary
  ['V4g', 'driver: stray swings are never summed into the summary', '  strayAgg.swingTotal += swa.stray.length;\n', ''],
  ['V4f', 'driver: a session with an untagged onset still counts as tagged', 'if (a.tagged) strayAgg.sessionsTagged += 1;', 'strayAgg.sessionsTagged += 1;'],
  // WI-5a residual folded into WI-5b: killed only by the TWO-SESSION fixture (one tagged session, one untagged)
  ['V4b3', 'driver: the run counts as tagged when ANY session is (> 0 instead of === the session count)', 'strayAgg.sessionsTagged === runA.length;', 'strayAgg.sessionsTagged > 0;'],
];
export const VISUAL_DRIVER_MUTANTS = [
  ['VI2', 'visual driver: the i = 2 decision never aborts', 'if (i2.abort) abort(', 'if (false) abort('],
];

// Mutants of qa-friend-audio.mjs's PHASE JUDGE (WI-5b fix round 3, verifier MED: "judge disabled" survived with exit 0): killed when
// its exported selftest() reports a failure. Applied to a copy next to the script (its relative imports resolve; the main flow is guarded).
export const FRIEND_MUTANTS = [
  ['FR1', 'friend phase judge disabled (no phase is ever flagged)', '    if (Math.abs(dur - want) > PHASE_TOL_MS) out.bad.push(', '    if (false) out.bad.push('],
  ['FR2', 'friend phase tolerance 1000 -> 1e9 ms', 'export const PHASE_TOL_MS = 1000;', 'export const PHASE_TOL_MS = 1e9;'],
  ['FR3', 'a resolve phase with no exchange record is silently skipped', "      if (want === null) { out.bad.push(`resolve at ${Math.round(t)}: no exchange record`); continue; }", '      if (want === null) continue;'],
  ['FR4', 'the resolve window is not read from the exchange record (a fixed 2000)', '      want = rec ? rec.windowMs : null;', '      want = 2000;'],
  ['FR5', 'tolerance compared one-sided (only too SHORT phases flagged)', '    if (Math.abs(dur - want) > PHASE_TOL_MS) out.bad.push(', '    if (want - dur > PHASE_TOL_MS) out.bad.push('],
  ['FR6', 'WI-6: the sting judge passes whatever the stings (the loser hearing victory passes)', '  const ok = own(a, ra) && own(b, rb) && a.victory !== b.victory;', '  const ok = true;'],
  ['FR7', 'WI-6: the two clients need not hear opposite stings', '  const ok = own(a, ra) && own(b, rb) && a.victory !== b.victory;', '  const ok = own(a, ra) && own(b, rb);'],
  ['FR8', 'WI-6: a sting is not compared with its own receipt', '  const own = (st, rc) => !!rc && st.victory + st.defeat === 1 && (st.victory === 1) === rc.win;', '  const own = (st, rc) => !!rc && st.victory + st.defeat === 1;'],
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
  // WI-5b fix round: a new swing onset ends the previous swing's peak search
  ['R6', 'the swell split never fires (two close whooshes read as one swing again)', '        if (t.fallen && this.pk >= this.on && this.sm > t.trough * this.split) {\n', '        if (false) {\n'],
  ['R5', 'a new swing onset silently drops the previous swing (its search is never posted)', "          if (this.track) this.port.postMessage({ k: 'swing', onsetFrame: this.track.onsetFrame, peakFrame: this.track.peakFrame, peak: this.track.peak });\n", ''],
];
