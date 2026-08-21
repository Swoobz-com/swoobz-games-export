/* _sweep.mjs — SYNTHETIC-ONLY parameter sweep. Chose H before any real subject
 * was segmented. Kept on disk so "the instrument was tuned" is a fact a reader
 * can re-run, not a claim. Votes on nothing. */
import { runControl } from './rvctrl.mjs';
const HS = process.argv[2] ? process.argv[2].split(',').map(Number) : [0.08,0.12,0.16,0.22,0.30,0.40];
for (const H of HS) {
  const lines = [];
  const R = runControl((s) => lines.push(s), { H });
  const V = R.V;
  console.log(`H=${H.toFixed(3)}  mono ${V.C1_monotone?'Y':'n'}  worstW ${(V.C2_worstErrW*100).toFixed(1)}%  worstT ${(V.C2_worstErrT*100).toFixed(1)}%  scaleGap ${(V.C3_worstScaleGap*100).toFixed(1)}%  null ${V.C4_nullMax.toFixed(2)}  sep ${V.C5_pass?'Y':'n'}  => ${V.PASS?'PASS':'fail'}`);
}
