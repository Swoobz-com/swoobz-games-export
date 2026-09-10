/* S45 round 2 — compare two byte-identity dumps (RGBA .bin from tools/s41/_probe-s41.mjs dump).
 *
 *   node tools/s45/_cmp-bin.mjs output/live-s41/px-HEAD.bin output/live-s41/px-candA.bin
 *
 * Dimensions come from the sibling .json ({w,h}); falls back to 1600x900 when it is missing.
 * Prints: md5 of both, differing pixel count (any channel), max |delta| per channel, the bounding
 * box of the differences, and a coarse 8x8-cell heat map of where they are — so a pixel-changing
 * candidate can be described with numbers instead of an adjective.
 */
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [A, B] = process.argv.slice(2, 4);
if (!A || !B) { console.log('usage: node tools/s45/_cmp-bin.mjs <a.bin> <b.bin>'); process.exit(2); }
const dims = (p) => { const j = p.replace(/\.bin$/, '.json'); if (existsSync(j)) { const o = JSON.parse(readFileSync(j, 'utf8')); return [o.w, o.h]; } return [1600, 900]; };
const a = readFileSync(A), b = readFileSync(B);
const md5 = (x) => createHash('md5').update(x).digest('hex');
console.log(`A ${A} ${a.length} bytes md5 ${md5(a)}`);
console.log(`B ${B} ${b.length} bytes md5 ${md5(b)}`);
if (a.length !== b.length) { console.log('LENGTH DIFFERS — not comparable pixel by pixel'); process.exit(1); }
const [W, H] = dims(A);
if (W * H * 4 !== a.length) console.log(`warning: ${W}x${H}x4 != ${a.length}; using stride ${W}`);
let diff = 0; const maxD = [0, 0, 0, 0]; let x0 = W, y0 = H, x1 = -1, y1 = -1;
const heat = Array.from({ length: 8 }, () => new Array(8).fill(0));
let sumAbs = 0;
for (let i = 0; i < a.length; i += 4) {
  let d = false;
  for (let c = 0; c < 4; c++) { const dd = Math.abs(a[i + c] - b[i + c]); if (dd) { d = true; sumAbs += dd; if (dd > maxD[c]) maxD[c] = dd; } }
  if (!d) continue;
  diff++;
  const p = i >> 2, x = p % W, y = (p / W) | 0;
  if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  heat[Math.min(7, (y * 8 / H) | 0)][Math.min(7, (x * 8 / W) | 0)]++;
}
if (!diff) { console.log('IDENTICAL: 0 differing pixels'); process.exit(0); }
console.log(`DIFFER: ${diff} of ${W * H} pixels (${(100 * diff / (W * H)).toFixed(4)} %), max |delta| R ${maxD[0]} G ${maxD[1]} B ${maxD[2]} A ${maxD[3]}, mean |delta| over differing channels ${(sumAbs / diff / 4).toFixed(2)}`);
console.log(`bbox x ${x0}..${x1} y ${y0}..${y1} (${x1 - x0 + 1}x${y1 - y0 + 1})`);
console.log('heat map (8x8 cells, differing pixels per cell, rows top->bottom):');
for (const row of heat) console.log('  ' + row.map((v) => String(v).padStart(6)).join(''));
process.exit(1);
