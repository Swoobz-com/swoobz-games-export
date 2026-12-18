/* e4an.mjs <data json> : C6 analysis of probe e4 data. Channels per row: st, t, imp[0] punch, imp[1] dim, imp[2] flare, ld lanternDim, v view, cue (12 counters), la (lighter-alpha hash), lt3, fmin/fmax. */
import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).R;
const CH = { st: (r) => r.st, t: (r) => r.t, punch: (r) => r.imp[0], dim: (r) => r.imp[1], flare: (r) => r.imp[2], ld: (r) => r.ld, view: (r) => r.v.join(), cue: (r) => r.cue,
  lighter: (r) => r.la, lt3: (r) => (r.tk ? r.tk.lt3.join() : ''), fac: (r) => (r.tk ? r.tk.pd.map((q) => q.fmin + '/' + q.fmax + '/' + q.nl).join() : ''), ph: (r) => r.ph };
const firstDiff = (A, B, fn) => { const n = Math.min(A.length, B.length); for (let i = 0; i < n; i++) if (fn(A[i]) !== fn(B[i])) return i; return A.length === B.length ? -1 : n; };
const fmt = (o) => Object.entries(o).map(([k, v]) => k + ':' + v).join(' ');
for (const key of Object.keys(D).filter((k) => k.endsWith('-fake0'))) {
  const base = key.slice(0, -6), g = (l) => D[base + '-' + l].rows;
  const F0 = g('fake0'), F1 = g('fake1'), R0 = g('real0'), R1 = g('real1'), FM = g('fakeMut');
  const per = (A, B) => { const o = {}; for (const c of Object.keys(CH)) o[c] = firstDiff(A, B, CH[c]); return o; };
  const fr = per(F0, R0), cf = per(F0, F1), cr = per(R0, R1), mf = per(F0, FM);
  const reveal = Math.min(...[fr.st, fr.t].filter((x) => x >= 0));
  const early = Object.entries(fr).filter(([c, i]) => i >= 0 && i < reveal && c !== 'ph').map(([c, i]) => c + '@' + i);
  const ctl = Object.entries({ ...cf }).concat(Object.entries(cr)).filter(([, i]) => i >= 0).length;
  const mfirst = Math.min(...Object.entries(mf).filter(([c, i]) => i >= 0 && ['t', 'dim', 'ld', 'lt3', 'lighter'].includes(c)).map(([, i]) => i));
  const pxc = (A, B) => { let n = 0; for (let i = 0; i < A.length; i++) if (A[i].px !== B[i].px) n++; return n; };
  const pxfr = firstDiff(F0, R0, (r) => r.px);
  console.log(base, 'rows', F0.length, '| reveal row (first st/t diff fake vs real)', reveal, '| channels differing BEFORE reveal:', early.length ? early.join(' ') : 'none',
    '| first diff per channel fake0 vs real0:', fmt(fr), '| CONTROL fake0/fake1 first diffs:', fmt(cf), '| real0/real1:', fmt(cr), '| control channel diffs total', ctl,
    '| MUST-FAIL fake0 vs fakeMut(+1ms at row ~11) earliest data diff row', mfirst, fmt(mf),
    '| PIXELS rows differing fake0/fake1', pxc(F0, F1), 'real0/real1', pxc(R0, R1), 'fake0 vs real0 first px diff row', pxfr, 'errs', Object.keys(D).filter((k) => k.startsWith(base)).reduce((a, k) => a + D[k].errs.length, 0));
}
