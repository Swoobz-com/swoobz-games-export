/* _bench.mjs — DEBUG BENCH, not part of the round's evidence. Isolates the
 * detectors on signals whose answer is trivially known, to find WHY the
 * synthetic control failed rather than guessing. Deleted-or-kept, it votes on
 * nothing.
 */
import { detectA, detectB, K, med, qnt } from './ssdet.mjs';

/* 1. a pure square wave of known period — can A count at all? */
console.log('--- square wave, 80 samples over 1.2512 cells, K.SAMP', K.SAMP);
for (const per of [0.06, 0.12, 0.22, 0.40, 0.72, 1.30]) {
  const W = 1.2512, N = Math.round(W / K.SAMP), prof = [];
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) * K.SAMP;
    prof.push((Math.floor(t / per) % 2) ? 0.02 : 0.03);
  }
  const r = detectA(prof, W);
  console.log(`  period ${per.toFixed(2)}  truth/cell ${(1 / per).toFixed(3)}  A ${r.perCell.toFixed(3)}  nAlt ${r.nAlt}  err ${((r.perCell / (1 / per) - 1) * 100).toFixed(1)}%`);
}

/* 2. same, but a NARROW bright seam on a flat body (the REFLIKE shape) */
console.log('--- narrow bright seam, seam width = frac of period');
for (const per of [0.12, 0.22, 0.40, 0.72, 1.30]) {
  for (const sw of [0.035, 0.22 * per]) {
    const W = 1.2512, N = Math.round(W / K.SAMP), prof = [];
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) * K.SAMP, ph = (t / per) % 1;
      const d = Math.min(ph, 1 - ph) * per;
      prof.push(d < sw / 2 ? 0.40 : 0.02);
    }
    const r = detectA(prof, W);
    console.log(`  period ${per.toFixed(2)} seamw ${sw.toFixed(3)}  truth ${(1 / per).toFixed(3)}  A ${r.perCell.toFixed(3)}  nAlt ${r.nAlt}  err ${((r.perCell / (1 / per) - 1) * 100).toFixed(1)}%`);
  }
}
