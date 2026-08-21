import { runControl } from './rvctrl.mjs';
const grid=[];
for (const BANDPX of [144]) for (const RG of [3,4,5]) for (const H of [0.16,0.22]) for (const LAVA_SHARE of [0.55,0.80]) {
  const R = runControl(()=>{}, { BANDPX, RG, H, LAVA_SHARE });
  const V=R.V;
  console.log(`BANDPX=${BANDPX} RG=${RG} H=${H} LS=${LAVA_SHARE}  mono ${V.C1_monotone?'Y':'n'}  worstW ${(V.C2_worstErrW*100).toFixed(1)}%  scaleGap ${(V.C3_worstScaleGap*100).toFixed(1)}%  null ${V.C4_nullMax.toFixed(2)}  sep ${V.C5_pass?'Y':'n'}`);
}
