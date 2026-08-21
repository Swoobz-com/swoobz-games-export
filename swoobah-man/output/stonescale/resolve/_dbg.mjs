import { synth } from './rvctrl.mjs';
import { measureStrip, resample, stat } from './rvcount.mjs';
import { PARAMS } from './rvseg.mjs';
import { panel, sheet } from './rvdraw.mjs';
import { writePng, crop, median } from './rvlib.mjs';
const H = Number(process.argv[2]||0.22);
const cases = [['REFLIKE',58,14.2],['OURSLIKE',90,30],['MIXED',90,30]];
const ps=[],cs=[];
for (const [style,bandW,s] of cases){
  const A = synth({len:300,bandW,s,style,seed:1234});
  const img = resample(A.img, PARAMS.BANDPX/bandW);
  const M = measureStrip(img,{minPool:400,centre:img.h/2,over:{H}});
  const nW=M.rows.map(r=>r.nW);
  console.log(style,bandW,'s',s,'truth',A.truthMed,'W',median(nW),'rows',M.rows.length,'bandpx',median(M.rows.map(r=>r.width)));
  ps.push(panel(img,M,{z:3,every:24,label:`${style} band${bandW} s${s} truth${A.truthMed}`}));
  cs.push(`${style} bandW=${bandW} s=${s}  TRUTH ${A.truthMed}  measured ${median(nW)}`);
}
writePng('_DBG-CTRL.png', sheet(ps,cs));
console.log('wrote _DBG-CTRL.png');
