/* e1an.mjs <data json> : liveness of the C5 detectors in the e1 data. Per scenario: paints with a measurable lantern factor (default page),
 * min factor in the old round (must be < 1 during the caught hold), min factor in the new round; env page: lt3 sum ratio test. */
import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
for (const [name, s] of Object.entries(D)) {
  const pd = s.rows.flatMap((r) => (r.tk ? r.tk.pd : []));
  if (!pd.length) continue;
  const c0 = pd[0].cm, old = pd.filter((q) => q.cm === c0), nw = pd.filter((q) => q.cm > c0);
  const fm = (a) => { const x = a.filter((q) => q.fmin !== null).map((q) => q.fmin); return x.length ? [x.length, Math.min(...x).toFixed(4)] : [0, null]; };
  // env: sum of 3-arg lighter alphas per STEP (row), old caught-hold rows vs new-round rows
  const rows = s.rows.map((r) => ({ cm: r.tk && r.tk.pd.length ? r.tk.pd[r.tk.pd.length - 1].cm : null, s: r.tk ? r.tk.lt3.reduce((a, b) => a + b, 0) : 0, n: r.tk ? r.tk.lt3.length : 0, n3: r.tk ? r.tk.pd.length : 0 }));
  const oldR = rows.filter((r) => r.cm === c0 && r.n), newR = rows.filter((r) => r.cm > c0 && r.n);
  const perPaint = (r) => r.s / Math.max(1, r.n3);
  const mm = (a) => (a.length ? [Math.min(...a.map(perPaint)).toFixed(4), Math.max(...a.map(perPaint)).toFixed(4)] : null);
  const ratios = []; for (let i = 0; i + 3 < newR.length && i < 8; i++) ratios.push((perPaint(newR[i]) / perPaint(newR[i + 3])).toFixed(3));
  console.log(name, 'default-page factor [paints measurable, min]: old round', JSON.stringify(fm(old)), 'new round', JSON.stringify(fm(nw)), '| lt3 alpha-sum per paint [min,max] old-round steps', JSON.stringify(mm(oldR)), 'new-round steps', JSON.stringify(mm(newR)), '| new-round step i / step i+3 first 8:', ratios.join(' '));
}
