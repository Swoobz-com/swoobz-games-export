/* t16 verotty: analyser part 2 (reduced-motion moments); run: node vanalyze2.cjs VP */
const { rec, A, N, r4, st, fs, path, C, vp } = require('./vanalyze.cjs');
A.R4 = {};
for (const k of Object.keys(rec.runs).filter((k) => k.startsWith('R4_'))) {
  const R = rec.runs[k]; const iOn = R.findIndex((m) => m.label === 'RM_ON'), iOff = R.findIndex((m) => m.label === 'RM_OFF'); const F0 = R[iOn - 1], on = R[iOn], off = R[iOff];
  const fade = R.slice(iOn + 1, iOn + 17), held = R.slice(iOn + 17, iOff), res = R.slice(iOff + 1);
  let lastChange = 0; fade.forEach((m, j) => { if (m.dPrev.all.n2 > 0) lastChange = (j + 1) * 50; });
  const contRois = ['SN1', 'steam', 'FB'];
  const o = {
    atToggle: { clock: on.clock, mtBefore: r4(F0.mt), mtAfter: r4(on.mt), twBefore: F0.tw, twAfter: on.tw, evBefore: F0.ev, ellBefore: F0.ellLast, vsF0_all: on.vs_F0.all, idx: on.idx },
    fade: { mtConst: fade.every((m) => m.mt === on.mt), tw: fade.map((m) => r4(m.tw)), lastFrameWithAnyChange_msAfterToggle: lastChange, contRoiChangedPx: contRois.map((c) => [c, fade.reduce((s, m) => s + m.dPrev[c].n2, 0)]), heldVsF0_all: fade[fade.length - 1].vs_F0.all, heldVsF0_zone: fade[fade.length - 1].vs_F0.zone },
    held: { frames: held.length, framesWithAnyChange: held.filter((m) => m.dPrev.all.max > 0).length, mtConst: held.every((m) => m.mt === on.mt), clockStopped: held.every((m) => m.clock === held[0].clock) },
    unreduce: { vsHELD_all: off.vs_HELD.all, mt: r4(off.mt), firstSteps: [], speedAt: [], idxSkips: 0 },
  };
  for (let j = 0; j < 6; j++) o.unreduce.firstSteps.push({ c: res[j].clock, mtStep: r4(res[j].mt - (j ? res[j - 1].mt : off.mt)), zone: res[j].dPrev.zone.mean, sn1: res[j].dPrev.SN1.mean });
  for (const j of [10, 20, 40, 70, 79]) if (j < res.length) o.unreduce.speedAt.push([j * 50 + 50, r4((res[j].mt - res[j - 1].mt) / 50)]);
  for (let j = 1; j < res.length; j++) if (((res[j].idx - res[j - 1].idx + N) % N) > 1) o.unreduce.idxSkips++;
  o.unreduce.zoneMeanChange = { first1s: st(res.slice(0, 20).map((m) => m.dPrev.zone.mean)), last1s: st(res.slice(-20).map((m) => m.dPrev.zone.mean)) };
  let mj = 0; for (let j = 1; j < res.length; j++) mj = Math.max(mj, Math.abs(res[j].dPrev.zone.mean - res[j - 1].dPrev.zone.mean)); o.unreduce.maxAdjacentZoneMeanJump = r4(mj);
  A.R4[k] = o;
}
const twSeq = (R) => R.map((m) => [m.label, m.clock, r4(m.mt), r4(m.tw), m.ev ? m.ev.i : null, m.dPrev ? m.dPrev.E1.mean : null]);
const maxDtw = (R) => { let x = 0; for (let j = 1; j < R.length; j++) x = Math.max(x, Math.abs(R[j].tw - R[j - 1].tw)); return r4(x); };
const R5 = rec.runs.R5_reReduceInsideFade, R6 = rec.runs.R6_unReduceInsideFade, R7 = rec.runs.R7_fullFadeThenNext;
A.R5 = { seq: twSeq(R5).slice(18, 50), maxAdjacentTwStep: maxDtw(R5), heldFramesWithChange: R5.filter((m) => /^held/.test(m.label) && m.dPrev.all.max > 0).length, off2VsHeld: R5.find((m) => m.label === 'OFF2').vs_HELD.all };
let e6 = 0; for (let j = 1; j < R6.length; j++) e6 = Math.max(e6, R6[j].dPrev.E1.mean);
A.R6 = { seq: twSeq(R6).slice(0, 22), maxAdjacentTwStep: maxDtw(R6), maxE1MeanChange: r4(e6) };
const iOff7 = R7.findIndex((m) => m.label === 'OFF'), nx = rec.eventStarts[2].start;
A.R7 = { evNonNullAfterOffBeforeNext: R7.slice(iOff7).filter((m) => m.ev && m.clock < nx).length, nextEventStart: nx, evSeenAfterNextStart: R7.slice(iOff7).filter((m) => m.ev && m.clock >= nx).map((m) => m.ev.i).slice(0, 3), framesAfterNext: R7.slice(iOff7).filter((m) => m.clock >= nx).length, twAtEnd: R7[R7.length - 1].tw, E1ChangeAtOff: R7[iOff7].dPrev.E1, twDuringFade: R7.slice(iOff7 - 20, iOff7).map((m) => r4(m.tw)) };
const e = rec.runs.scanBubble.map((m) => m.ellLast); A.bubbleScan = rec.bubbleScan; A.ellRange = [Math.min(...e), Math.max(...e)];
A.errs = rec.errs; A.reqFails = rec.reqFails; A.view = rec.view;
fs.writeFileSync(path.join(C, 'analysis-' + vp + '.json'), JSON.stringify(A, null, 1));
console.log('written analysis-' + vp + '.json');
