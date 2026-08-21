import { synth } from './rvctrl.mjs';
import { measureStrip, resample, poolOf } from './rvcount.mjs';
import { PARAMS } from './rvseg.mjs';
import { median, quant } from './rvlib.mjs';
const A = synth({len:240,bandW:58,s:14.2,style:'REFLIKE',seed:1234});
const img = resample(A.img, PARAMS.BANDPX/58);
const M = measureStrip(img,{minPool:400,centre:img.h/2});
const w=M.w,h=M.h,lab=M.labW,G=M.G;
let K=0; for(let i=0;i<w*h;i++) if(lab[i]+1>K) K=lab[i]+1;
const area=new Int32Array(K), sg=new Float64Array(K), mg=new Float64Array(K).fill(1e9), per=new Int32Array(K);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=y*w+x,k=lab[p]; if(k<0)continue;
  area[k]++; sg[k]+=G[p]; if(G[p]<mg[k])mg[k]=G[p];
  for(const t of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1]) if(t<0||lab[t]!==k){per[k]++;break;}
}
const gAll=[]; for(let i=0;i<w*h;i++) if(lab[i]>=0) gAll.push(G[i]);
console.log('G median',median(gAll).toFixed(3),'p90',quant(gAll,0.9).toFixed(3));
const rows=[];
for(let k=0;k<K;k++) if(area[k]) rows.push({k,area:area[k],meanG:sg[k]/area[k],minG:mg[k],thick:area[k]/Math.max(1,per[k])});
rows.sort((a,b)=>a.thick-b.thick);
console.log('nRegions',rows.length,' (expected ~', Math.round((240*58/(14.2*14.2))) ,'Voronoi cells)');
console.log('thinnest 12:'); rows.slice(0,12).forEach(r=>console.log(`  area ${String(r.area).padStart(5)} thick ${r.thick.toFixed(2)} meanG ${r.meanG.toFixed(3)} minG ${r.minG.toFixed(3)}`));
console.log('thickest 12:'); rows.slice(-12).forEach(r=>console.log(`  area ${String(r.area).padStart(5)} thick ${r.thick.toFixed(2)} meanG ${r.meanG.toFixed(3)} minG ${r.minG.toFixed(3)}`));
const th=rows.map(r=>r.thick); console.log('thick quartiles', quant(th,.25).toFixed(2), median(th).toFixed(2), quant(th,.75).toFixed(2));
