import { load, f } from './rvlib.mjs';
import { dotsOf, pitchByDepth } from './rvdots.mjs';
const { ref, oursOn, dock } = load();
const P = oursOn.P;
for (const [name,img,opt] of [['REF',ref,{}],['OURS',oursOn,{maxSize:1200,minSize:40}]]) {
  const d = dotsOf(img,opt); const F = pitchByDepth(d,{rowTol: name==='OURS'?10:6, maxGap: name==='OURS'?260:200});
  console.log(`\n== ${name} == ${d.length} dots, ${F.runs.length} runs; pitch(y) = ${f(F.a,3)} + ${f(F.b,5)}*y`);
  for (const r of F.runs) console.log(`   y ${f(r.y,0).padStart(5)}  n${String(r.n).padStart(3)}  pitch ${f(r.pitch,2).padStart(7)}${name==='OURS'?'   TRUE cellW '+f(cellWAt(r.y),2)+'  err '+f(100*(r.pitch/cellWAt(r.y)-1),2)+'%':''}`);
}
function cellWAt(y){ let best=0; for(let r=0;r<P.ROWS;r++){ if (P.rowsDev[r]<=y && y<P.rowsDev[r+1]) best=P.cellWDev[r]; } return best; }
