import { load } from './rvlib.mjs';
import { refSubject, oursSubject, dockSubject } from './rvsubj.mjs';
import { measureSubject, writeOverlays } from './rvmeasure.mjs';
const { ref, oursOff, dock } = load();
for (const [name, S] of [['REF', refSubject(ref)], ['OURS', oursSubject(oursOff)], ['DOCK', dockSubject(dock)]]) {
  for (const o of ['H','V']) {
    const R = measureSubject(S, o, 4, name);
    const keep = R.channels.filter(c=>c.nTransect>=0);
    console.log(`${name} ${o}: ${R.nFound}/${R.nAll} admissible, ${keep.length} kept, ${R.rejected.length} rejected for n<20`);
    for (const c of R.channels)
      console.log(`   ${c.tag} len${c.srcLen} srcW ${c.srcMedW.toFixed(1)} cv ${c.cv.toFixed(3)} stone ${c.stoneFrac.toFixed(2)} n${c.nTransect} W ${c.W.med.toFixed(2)} [${c.W.p25},${c.W.p75}] T ${c.T.med.toFixed(2)} ${c.nTransect>=0?'':'  <-- DROPPED n<25'}`);
    if (keep.length) writeOverlays(keep, `_TRY-${name}-${o}.png`, {z:2});
  }
}
