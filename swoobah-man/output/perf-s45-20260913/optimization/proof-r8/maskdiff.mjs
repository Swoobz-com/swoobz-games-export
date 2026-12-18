/* Re-diff a captured frame pair with the LIGHTS layer masked out.
 * usage: node maskdiff.mjs <dir> <key>     e.g. node maskdiff.mjs smoke-1 s41-cam3750-f88
 * The mask is the lights-only truth render (mask-<cast>-cam<cam>.bin, 1 byte per px).
 * Reports differing px inside / outside a mask dilated by 0..4 px, the bbox of each class,
 * and the actual RGBA of the worst pixels on both sides so the residue can be identified.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const [dir, key] = process.argv.slice(2);
const W = 1568, H = 746;   /* the boardxl screen canvas: 1568x746 = 1169728 px, the size every round-N log reports */
const A = readFileSync(resolve(dir, 'raw-' + key + '-A.bin'));
const B = readFileSync(resolve(dir, 'raw-' + key + '-B.bin'));
const cast = key.split('-')[0], cam = key.split('-')[1];
const mask = readFileSync(resolve(dir, 'mask-' + cast + '-' + cam + '.bin'));
function dilate(m, r) {
  if (!r) return m;
  const o = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m[y * W + x]) continue;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < W && ny >= 0 && ny < H) o[ny * W + nx] = 1;
    }
  }
  return o;
}
const diffs = [];
for (let p = 0; p < W * H; p++) {
  const i = p * 4;
  const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]), Math.abs(A[i + 3] - B[i + 3]));
  if (d) diffs.push([p, d]);
}
console.log('frame ' + key + ' in ' + dir + ': ' + diffs.length + ' differing px, max |delta| ' + Math.max(...diffs.map((d) => d[1])));
const bb = (list) => { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (const [p] of list) { const x = p % W, y = (p / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return list.length ? [x0, y0, x1, y1] : null; };
console.log('  whole-frame bbox ' + JSON.stringify(bb(diffs)));
const out = { key, dir, differing: diffs.length, maskLitPx: mask.reduce((a, b) => a + b, 0), rings: [] };
for (const r of [0, 1, 2, 3, 4, 8]) {
  const m = dilate(mask, r);
  const inside = diffs.filter(([p]) => m[p]), outside = diffs.filter(([p]) => !m[p]);
  console.log('  dilate ' + r + ' px: inside mask ' + inside.length + ' / outside ' + outside.length + '  outsideBbox ' + JSON.stringify(bb(outside)));
  out.rings.push({ dilate: r, inside: inside.length, outside: outside.length, outsideBbox: bb(outside), insideBbox: bb(inside) });
}
diffs.sort((a, b) => b[1] - a[1]);
console.log('  worst 12 pixels (x,y,delta, A rgba, B rgba, mask):');
for (const [p, d] of diffs.slice(0, 12)) {
  const i = p * 4, x = p % W, y = (p / W) | 0;
  console.log('    (' + x + ',' + y + ') d=' + d + ' A=[' + A[i] + ',' + A[i + 1] + ',' + A[i + 2] + ',' + A[i + 3] + '] B=[' + B[i] + ',' + B[i + 1] + ',' + B[i + 2] + ',' + B[i + 3] + '] mask=' + mask[p]);
}
writeFileSync(resolve(dir, 'maskdiff-' + key + '.json'), JSON.stringify(out, null, 1));
