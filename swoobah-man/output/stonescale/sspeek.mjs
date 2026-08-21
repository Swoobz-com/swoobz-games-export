/* sspeek.mjs — LOOK BEFORE MEASURING. Writes zoomed crops of a vertical
 * causeway from each subject plus the warm/lava mask over the same rect, so the
 * seam detector is designed against what the pixels actually do rather than
 * against an assumption about whether a seam is dark or bright.
 * Exploratory. Nothing here votes.
 */
import { join } from 'node:path';
import { load, HERE, crop, writePng, warmMask, cc } from './sslib.mjs';

const { S, oursOff, oursOn, ref } = load();
console.log('ours', oursOff.w, 'x', oursOff.h, ' ref', ref.w, 'x', ref.h);

/* REF: a slice down the middle of the board, near band */
writePng(join(HERE, 'PEEK-REF-A.png'), crop(ref, 540, 400, 760, 620, 4));
/* REF: the far band, top-left quadrant */
writePng(join(HERE, 'PEEK-REF-B.png'), crop(ref, 300, 100, 520, 260, 4));

/* OURS dots-off: mid rows */
writePng(join(HERE, 'PEEK-OURS-A.png'), crop(oursOff, 380, 900, 600, 1120, 4));
writePng(join(HERE, 'PEEK-OURS-B.png'), crop(oursOff, 380, 300, 600, 460, 4));
writePng(join(HERE, 'PEEK-OURS-ON.png'), crop(oursOn, 380, 900, 600, 1120, 4));

/* the warm mask, as a picture, over the whole of each */
for (const [name, img] of [['REF', ref], ['OURS', oursOff], ['OURSON', oursOn]]) {
  const m = warmMask(img);
  const out = { w: img.w, h: img.h, d: new Uint8ClampedArray(img.w * img.h * 4) };
  for (let i = 0; i < img.w * img.h; i++) {
    const o = i * 4, v = m[i] ? 255 : 0;
    out.d[o] = v; out.d[o + 1] = v; out.d[o + 2] = v; out.d[o + 3] = 255;
  }
  writePng(join(HERE, `PEEK-WARM-${name}.png`), out);
  const { comps } = cc(m, img.w, img.h);
  const small = comps.filter((c) => c.size <= 5000);
  const sizes = small.map((c) => c.size).sort((a, b) => a - b);
  console.log(name, 'warm comps', comps.length, ' <=5000px:', small.length,
    ' size p10/p50/p90', sizes[(sizes.length * 0.1) | 0], sizes[(sizes.length * 0.5) | 0], sizes[(sizes.length * 0.9) | 0],
    ' biggest', Math.max(...comps.map((c) => c.size)));
}
