import { load } from './rvlib.mjs';
import { refSubject } from './rvsubj.mjs';
import { findChannels, transpose, transposeMask, MINASPECT, MINLENPX, WCV, STONEMIN } from './rvchan.mjs';
const { ref } = load();
const S = refSubject(ref);
for (const o of ['H','V']) {
  let img=S.img,pool=S.pool,roi=S.roi,stone=S.stone,w=img.w,h=img.h;
  if(o==='V'){img=transpose(img);const nw=img.w,nh=img.h;pool=transposeMask(pool,nw,nh);roi=transposeMask(roi,nw,nh);stone=transposeMask(stone,nw,nh);w=nw;h=nh;}
  const F=findChannels(pool,roi,w,h,stone);
  const c=[...F.all].sort((a,b)=>b.len-a.len).slice(0,14);
  console.log(`\n== REF ${o} : ${F.all.length} candidates, ${F.ok.length} admissible ==`);
  console.log('   len  medW   cv    stone   why');
  for(const x of c){
    const why=[];
    if(x.len < Math.max(MINLENPX, MINASPECT*x.medW)) why.push(`len<${Math.max(MINLENPX,(MINASPECT*x.medW)).toFixed(0)}`);
    if(x.cv>WCV) why.push('cv');
    if(x.stoneFrac<STONEMIN) why.push('stone');
    console.log(`  ${String(x.len).padStart(4)} ${x.medW.toFixed(0).padStart(5)} ${x.cv.toFixed(3)} ${x.stoneFrac.toFixed(2)}   ${why.length?why.join(','):'ADMITTED'}`);
  }
}
