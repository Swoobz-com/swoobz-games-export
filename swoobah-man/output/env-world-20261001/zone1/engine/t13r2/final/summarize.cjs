/* t13r2: pull the quoted numbers out of every final/ output into final/SUMMARY.json (and print it). node summarize.cjs */
const fs = require('fs'); const path = require('path'); const F = (f) => path.join(__dirname, f);
const J = (f) => { try { return JSON.parse(fs.readFileSync(F(f), 'utf8')); } catch (e) { return { MISSING: f, err: String(e).slice(0, 120) }; } };
const out = {};
for (const name of ['loadstart', 'loadstart-noev', 'loadstart-rm']) {
  const j = J(name + '.json'); if (j.MISSING) { out[name] = j; continue; }
  out[name] = {};
  for (const vp of Object.keys(j.viewports)) { const V = j.viewports[vp], S = V.summary, e0 = V.frames[2].state, f12 = V.frames[12].state;
    const pick = (k) => ({ atReady: [S[k].atReady.maxN2, S[k].atReady.maxOfMax, S[k].atReady.maxMean], first10: [S[k].first10.maxN2, S[k].first10.maxOfMax, S[k].first10.maxMean], ramp100: [S[k].ramp100.maxN2, S[k].ramp100.maxOfMax, S[k].ramp100.maxMean], ...(S[k].unreduceRepaint ? { unreduceRepaint: [S[k].unreduceRepaint.maxN2, S[k].unreduceRepaint.maxOfMax, S[k].unreduceRepaint.maxMean], after100: [S[k].after100.maxN2, S[k].after100.maxOfMax, S[k].after100.maxMean] } : {}) });
    out[name][vp] = { E0: e0, E10: f12, preStatic: S.all.preStatic, errs: V.errs, rois: Object.fromEntries(['all', 'zone', 'S15', 'FB', 'FN1', 'P03', 'P10', 'SN1', 'steam', 'lant'].map((k) => [k, pick(k)])) };
    if (name === 'loadstart-rm') { const held = V.frames.slice(3, 113).filter((f) => f.d && f.d.all.max > 0).length; out[name][vp].heldFramesWithAnyChange = held; } } }
const t = J('togglecheck.json'); out.togglecheck = {};
if (!t.MISSING) for (const vp of Object.keys(t.viewports)) { const V = t.viewports[vp]; out.togglecheck[vp] = { lanternFormula: V.lanternFormula, errs: V.errs, moments: {} };
  for (const k of Object.keys(V.moments)) { const m = V.moments[k]; out.togglecheck[vp].moments[k] = { on: [m.toggleOn.full.n2, m.toggleOn.full.max], off: [m.toggleOff.full.n2, m.toggleOff.full.max], heldLastChangeMs: m.held.lastFrameWithChange, heldChangedAfter450: m.held.framesAfter450msChanged, lanternRoiHeldMax: m.held.lanternRoiMaxVsToggleFrame, ampMaxDrop: m.resume.ampMaxDrop, ltMaxStepMs: m.resume.lanternPhaseMaxStepMs, zoneMeanAt: m.resume.zoneMeanAt, firstResumeFrame: m.resume.perFrame[0], ampBefore: m.before.amp }; } }
out.minors = (() => { const m = J('minors.json'); if (m.MISSING) return m; return { m4pass: m.m4.pass, m4: { pinBack3000: m.m4.pinBack3000, restart2400: m.m4.restart2400 }, m6pass: m.m6.pass, m6blocksMax: m.m6.blocksMax, m6diff: m.m6.sameMtDifferentClockDiffers, m6ur: m.m6.underReduceAfterFade, m5: { visible0: m.m5.visible_phase0, visible4300: m.m5.visible_4300, sum0: m.m5.sum_phase0, sum4300: m.m5.sum_4300, state: m.m5.state }, errs: m.errs }; })();
out.ampstep = J('ampstep.json');
const C = J('CHECKS.json'); out.checks = C.MISSING ? C : { keys: Object.keys(C.checks || {}).length, failing: Object.entries(C.checks || {}).filter(([k, v]) => v && v.pass === false).map(([k]) => k), twoLoads: C.checks && C.checks.twoLoadsSamePixels, errors: C.errors || C.pageErrors };
for (const f of ['hash-r2-before-head-desktop.json', 'hash-r2-after-desktop.json', 'hash-r2-before-head-phone.json', 'hash-r2-after-phone.json']) { const h = J(f); out[f] = h.MISSING ? h : { run1: h.run1 && h.run1.pngSha256.slice(0, 16), run2: h.run2 && h.run2.pngSha256.slice(0, 16), repeatable: h.repeatable, resourceCount: h.resourceCount, errors: h.errors }; }
for (const f of ['cobble-check-desktop.json', 'cobble-check-phone.json', 'lane-check-desktop.json', 'lane-check-phone.json', 'gameplay-trace.json']) { const h = J(f); out[f] = h.MISSING ? h : JSON.stringify(h).slice(0, 600); }
for (const f of ['lane2-compositor-desktop.json', 'lane2-compositor-phone.json']) { const h = J(f); if (h.heat) delete h.heat; out[f] = h.MISSING ? h : JSON.stringify(h).slice(0, 500); }
for (const f of ['motion-summary-desktop.json', 'motion-summary-phone.json']) { const h = J(f); out[f] = h.MISSING ? h : { sn1: h.sn1_everyFrame_oneStoneOneRing_opaque || h.sn1, pageErrors: h.pageErrors, keys: Object.keys(h) }; }
fs.writeFileSync(F('SUMMARY.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out).slice(0, 200), '... written SUMMARY.json');
