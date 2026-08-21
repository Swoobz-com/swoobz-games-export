import { runControl } from './rvctrl.mjs';
const cfgs=[{BANDPX:192,RG:7,H:0.16,LAVA_SHARE:0.80},{BANDPX:192,RG:6,H:0.16,LAVA_SHARE:0.80},{BANDPX:240,RG:8,H:0.16,LAVA_SHARE:0.80}];
for (const c of cfgs){
  const R=runControl(()=>{},c); const V=R.V;
  const sc=R.cells.filter(x=>x.truth>=1.8);
  const absW=Math.max(...sc.map(x=>Math.abs(x.W.med-x.truth)));
  console.log(`${JSON.stringify(c)}  mono ${V.C1_monotone?'Y':'n'}  worstRelW ${(V.C2_worstErrW*100).toFixed(1)}%  worstABS ${absW.toFixed(2)} stones  scaleGap ${(V.C3_worstScaleGap*100).toFixed(1)}%  null ${V.C4_nullMax.toFixed(2)}  sep ${V.C5_pass?'Y':'n'}`);
}
