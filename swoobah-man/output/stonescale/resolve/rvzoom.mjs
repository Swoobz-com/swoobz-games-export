/* rvzoom.mjs — THE CLOSE LOOK, and it is the picture PREREG-RESOLVE ② is really
 * asking for: "at a magnification where a human can actually see a pebble". One reference channel and one of ours, side by
 * side at the same magnification, both already normalised to a 144-px band, so
 * a human can see a pebble. This is the picture Tim and Cowork judge. */
import { load, writePng, blank, blit, text, crop, f } from './rvlib.mjs';
import { refSubject, oursSubject } from './rvsubj.mjs';
import { measureSubject } from './rvmeasure.mjs';
import { panel } from './rvdraw.mjs';
const { ref, oursOff } = load();
const R = measureSubject(refSubject(ref),'H',4,'REF');
const O = measureSubject(oursSubject(oursOff),'V',4,'OURS');
const pick=(chs,tag)=>chs.find(c=>c.tag===tag)||chs[0];
const a=pick(R.channels,'REF-H1'), b=pick(O.channels,'OURS-V1');
const ARM = process.argv[2] === 'T' ? 'T' : 'W';
const Z=5, LEN=200;   // strip px shown
function cut(c){
  const p = panel(c.strip,c.M,{z:Z,every:20,arm:ARM});
  // take a LEN-wide slice starting where the band is well covered
  const x0 = Math.round((c.M.rows[Math.floor(c.M.rows.length*0.25)].x)*Z);
  return crop(p, Math.max(0,Math.min(p.w-LEN*Z, x0)), 0, Math.max(0,Math.min(p.w-LEN*Z,x0))+LEN*Z, p.h, 1);
}
const A=cut(a), Bp=cut(b);
const G=18, CAP=28;
const img = blank(Math.max(A.w,Bp.w)+2*G, A.h+Bp.h+3*G+2*CAP, [10,10,12]);
let y=G;
text(img,`REFERENCE  ${a.tag}  band ${f(a.srcMedW,0)}px -> 144px  ${ARM==='T'?'MERGE-ARM':'WATERSHED'} MEDIAN ${f(ARM==='T'?a.T.med:a.W.med,2)} ACROSS`,G,y,[255,210,90],3); y+=CAP;
blit(img,A,G,y); y+=A.h+G;
text(img,`OURS  ${b.tag}  band ${f(b.srcMedW,0)}px -> 144px  ${ARM==='T'?'MERGE-ARM':'WATERSHED'} MEDIAN ${f(ARM==='T'?b.T.med:b.W.med,2)} ACROSS`,G,y,[120,255,150],3); y+=CAP;
blit(img,Bp,G,y);
const OUTF = ARM==='T' ? 'EYECHECK-MERGEARM.png' : 'EYECHECK-REF-vs-OURS.png';
writePng(OUTF,img);
console.log('wrote',OUTF,img.w+'x'+img.h);
