/* rvpool.mjs — THE POOL MASK, LOOKED AT BEFORE IT IS TRUSTED.
 *
 * The channel definition in PREREG-RESOLVE ① is "a band bounded on both sides by
 * LAVA". So the pool mask is load-bearing and it is the first thing that can be
 * quietly wrong: OUR board's cobble MORTAR is warm orange and the project's one
 * warm ruler (lib2.mjs:96 isLavaPx) may well classify it as lava. If it does,
 * and the pool is taken as "any warm pixel", every band on our board is chopped
 * at every mortar seam and the count is meaningless.
 *
 * This file MEASURES that instead of assuming it, and writes plates to look at.
 * It votes on nothing.
 */
import { join } from 'node:path';
import { load, warmMask, cc, writePng, crop, HERE, f, refRoiMask, oursRoi } from './rvlib.mjs';

const { ref, dock, oursOff } = load();

function report(name, img) {
  const w = img.w, h = img.h;
  const warm = warmMask(img);
  let n = 0; for (let i = 0; i < warm.length; i++) n += warm[i];
  const { lab, comps } = cc(warm, w, h);
  const sorted = [...comps].sort((a, b) => b.size - a.size);
  console.log(`\n== ${name}  ${w}x${h} ==`);
  console.log(`  warm px ${n} (${f(100 * n / (w * h), 1)}%)   components ${comps.length}`);
  console.log('  10 largest component sizes: ' + sorted.slice(0, 10).map((c) => c.size).join(' '));
  const cum = [];
  let acc = 0; for (const c of sorted) { acc += c.size; cum.push(acc); }
  for (const T of [200, 400, 1000, 4000, 20000]) {
    let np = 0, ap = 0;
    for (const c of comps) if (c.size > T) { np++; ap += c.size; }
    console.log(`   pool = comp > ${String(T).padStart(5)} px :  ${String(np).padStart(4)} comps, ${f(100 * ap / n, 1)}% of warm area`);
  }
  return { warm, lab, comps };
}

const R = report('REF  (map new.jpg)', ref);
const D = report('DOCK (photo_2026-08-12)', dock);
const O = report('OURS (dots-off)', oursOff);

/* paint the pool mask at three thresholds so the choice is visible, not argued */
function plate(img, X, T, name, box, z) {
  const o = { w: img.w, h: img.h, d: new Uint8ClampedArray(img.d) };
  const big = new Uint8Array(X.comps.length);
  for (const c of X.comps) big[c.id] = c.size > T ? 1 : 0;
  for (let i = 0; i < img.w * img.h; i++) {
    if (!X.warm[i]) continue;
    const p = i * 4;
    if (big[X.lab[i]]) { o.d[p] = 0; o.d[p + 1] = 255; o.d[p + 2] = 0; }      // POOL  green
    else { o.d[p] = 0; o.d[p + 1] = 120; o.d[p + 2] = 255; }                   // warm-but-not-pool  blue
  }
  writePng(join(HERE, name), box ? crop(o, box[0], box[1], box[2], box[3], z) : o);
  console.log('  wrote', name);
}
plate(ref, R, 400, 'POOL-REF-T400.png', [200, 400, 1100, 680], 2);
plate(oursOff, O, 400, 'POOL-OURS-T400.png', [(oursOff.w >> 1) - 300, 900, (oursOff.w >> 1) + 300, 1300], 2);
plate(oursOff, O, 20000, 'POOL-OURS-T20000.png', [(oursOff.w >> 1) - 300, 900, (oursOff.w >> 1) + 300, 1300], 2);
plate(dock, D, 400, 'POOL-DOCK-T400.png', [200, 400, 1100, 680], 2);
