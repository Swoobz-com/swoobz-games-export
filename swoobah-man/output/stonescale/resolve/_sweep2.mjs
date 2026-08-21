import { runControl } from './rvctrl.mjs';
for (const BANDPX of [96,144,192]) for (const H of [0.16,0.22]) {
  const R = runControl(()=>{}, { BANDPX, H });
  const V=R.V;
  console.log(`BANDPX=${BANDPX} H=${H}  mono ${V.C1_monotone?'Y':'n'}  worstW ${(V.C2_worstErrW*100).toFixed(1)}%  scaleGap ${(V.C3_worstScaleGap*100).toFixed(1)}%  null ${V.C4_nullMax.toFixed(2)}  sep ${V.C5_pass?'Y':'n'}`);
}
