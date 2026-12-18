/* t16 verotty: analyse cap/motion-VP.json into cap/analysis-VP.json */
const fs = require('fs'); const path = require('path');
const vp = process.argv[2] || 'desktop'; const C = path.join(__dirname, '..', 'cap');
const rec = JSON.parse(fs.readFileSync(path.join(C, 'motion-' + vp + '.json'), 'utf8'));
const N = rec.view.count, A = {};
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const r4 = (x) => Math.round(x * 1e4) / 1e4;
let paints = 0, nbad = 0; const bad = [];
for (const k of Object.keys(rec.runs)) for (const m of rec.runs[k]) for (const p of (m.sn1AllPaints || [])) {
  paints++; const want = ['r' + m.idx + '/1/source-over/screen', 's' + m.idx + '/1/source-over/screen'];
  const ok = p.length === 2 && p[0] === want[0] && p[1] === want[1];
  if (!ok) { nbad++; if (bad.length < 20) bad.push({ run: k, label: m.label, got: p, want }); }
}
A.sn1Audit = { paintsChecked: paints, nonConforming: nbad, examples: bad };
const R0 = rec.runs.R0_ramp; const sp = [];
for (let i = 1; i < R0.length; i++) sp.push({ t: R0[i].clock, speed: r4((R0[i].mt - R0[i - 1].mt) / 50), expect: r4(smooth(Math.min(1, R0[i].clock / 3500))) });
let maxErr = 0, maxDs = 0, at = 0; for (let i = 0; i < sp.length; i++) { maxErr = Math.max(maxErr, Math.abs(sp[i].speed - sp[i].expect)); if (i) { const d = Math.abs(sp[i].speed - sp[i - 1].speed); if (d > maxDs) { maxDs = d; at = sp[i].t; } } }
const rois = ['SN1', 'steam', 'FB', 'P03', 'P10', 'S15', 'E1', 'bank', 'zone'];
const win = (lo, hi, k) => R0.filter((m) => m.dPrev && m.clock > lo && m.clock <= hi).map((m) => m.dPrev[k].mean);
const st = (a) => ({ n: a.length, max: a.length ? r4(Math.max(...a)) : null, mean: a.length ? r4(a.reduce((s, x) => s + x, 0) / a.length) : null });
A.R0 = { speedVsSmoothstepMaxErr: r4(maxErr), maxSpeedStepBetweenFrames: r4(maxDs), atClock: at, speedAt: sp.filter((s) => [500, 1000, 1750, 2500, 3000, 3450, 3500, 3550, 3600, 4000, 5000].includes(s.t)),
  perRoiMeanChange: Object.fromEntries(rois.map((k) => [k, { ramp_0_3000: st(win(0, 3000, k)), around_3300_3700: st(win(3300, 3700, k)), full_3700_5500: st(win(3700, 5500, k)) }])),
  zoneChangeEachStepAround3500: R0.filter((m) => m.clock >= 3300 && m.clock <= 3800).map((m) => [m.clock, m.dPrev.zone.mean, m.dPrev.zone.max]) };
A.R1 = rec.runs.R1_identity.filter((m) => m.vs_A || m.vs_B).map((m) => { const v = m.vs_A || m.vs_B; return { label: m.label, all: v.all, zone: v.zone, SN1: v.SN1, steam: v.steam }; });
const wrapRun = (R) => { const tr = []; let skip = 0; for (let i = 1; i < R.length; i++) { const a = R[i - 1].idx, b = R[i].idx; const d = (b - a + N) % N; if (d > 1) skip++; if (d === 1) tr.push({ from: a, to: b, mt: r4(R[i].mt), sn1MeanChange: R[i].dPrev.SN1.mean, sn1Max: R[i].dPrev.SN1.max, sn1n2: R[i].dPrev.SN1.n2 }); }
  const non = R.filter((m, i) => i && m.idx === R[i - 1].idx).map((m) => m.dPrev.SN1.mean); return { steps: R.length - 1, idxSkips: skip, transitions: tr, sn1MeanChangeWithinSameIdx: st(non) }; };
A.R2_wrapFull = wrapRun(rec.runs.R2_wrapFull); A.R3_wrapSlow = wrapRun(rec.runs.R3_wrapSlow);
A.R3_wrapSlow.mtPath = rec.runs.R3_wrapSlow.filter((m, i) => i % 5 === 0).map((m) => [m.clock, r4(m.mt), m.idx]);
module.exports = { rec, A, N, r4, st, fs, path, C, vp };
