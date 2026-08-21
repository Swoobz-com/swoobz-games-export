import { load, crop, writePng, rect as drawRect, text } from './rvlib.mjs';
import { refSubject, oursSubject } from './rvsubj.mjs';
import { measureSubject } from './rvmeasure.mjs';
const { ref, oursOff } = load();
for (const [name,S,z] of [['REF',refSubject(ref),1],['OURS',oursSubject(oursOff),1]]) {
  const img = crop(S.img,0,0,S.img.w,S.img.h,z);
  const all=[];
  for (const o of ['H','V']) {
    const R = measureSubject(S,o,4,name);
    for (const c of R.channels) {
      // rect is in the (possibly transposed) frame; map back
      const r = c.orient==='V' ? {x0:c.rect.y0,y0:c.rect.x0,x1:c.rect.y1,y1:c.rect.x1} : c.rect;
      all.push({tag:c.tag,r,med:c.W.med,n:c.nTransect,srcW:c.srcMedW});
      drawRect(img,r.x0*z,r.y0*z,r.x1*z-1,r.y1*z-1,[255,230,60]);
      text(img,`${c.tag} ${c.W.med.toFixed(1)}`,r.x0*z+4,r.y0*z+4,[255,230,60],2);
    }
  }
  writePng(`_MAP-${name}.png`, img);
  console.log(name, all.map(a=>`${a.tag} @[${a.r.x0},${a.r.y0}]-[${a.r.x1},${a.r.y1}] srcW${a.srcW} med${a.med}`).join('\n  '));
}
