/* verify-r9 PRIMARY: pairwise raw-RGBA diff of the rasterab dumps for N tags.
 * usage: node binab.mjs <outJson> <tagA> <tagB> [<tagC> ...]   (reads raster-<tag>/ + raster-<tag>.json) */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const O = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-r9/primary';
const OUTJ = process.argv[2];
const TAGS = process.argv.slice(3);
const md5 = (b) => createHash('md5').update(b).digest('hex');
const meta = {}; for (const t of TAGS) meta[t] = JSON.parse(readFileSync(resolve(O, 'raster-' + t + '.json'), 'utf8'));
const keys = Object.keys(meta[TAGS[0]].frames);
function diff(a, b, w) {
  let n = 0, mx = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, chan = { r: 0, g: 0, b: 0, a: 0 };
  for (let i = 0; i < a.length; i += 4) {
    const dr = Math.abs(a[i] - b[i]), dg = Math.abs(a[i + 1] - b[i + 1]), db = Math.abs(a[i + 2] - b[i + 2]), da = Math.abs(a[i + 3] - b[i + 3]);
    const d = Math.max(dr, dg, db, da);
    if (!d) continue;
    n++; if (d > mx) mx = d;
    if (dr) chan.r++; if (dg) chan.g++; if (db) chan.b++; if (da) chan.a++;
    const p = i >> 2, x = p % w, y = (p / w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return n ? { px: n, maxAbs: mx, bbox: [x0, y0, x1, y1], boxW: x1 - x0 + 1, boxH: y1 - y0 + 1, chan } : { px: 0, maxAbs: 0, bbox: null };
}
const out = { tags: TAGS, xlplay: Object.fromEntries(TAGS.map((t) => [t, meta[t].xlplay])), census: Object.fromEntries(TAGS.map((t) => [t, meta[t].census])), pairs: {}, drawn: {} };
const buf = {};
for (const t of TAGS) { buf[t] = {}; for (const k of keys) buf[t][k] = readFileSync(resolve(O, 'raster-' + t, k + '.bin')); }
for (const k of keys) {
  out.drawn[k] = Object.fromEntries(TAGS.map((t) => [t, JSON.stringify(meta[t].frames[k].drawn)]));
  out.pairs[k] = {};
  for (let i = 0; i < TAGS.length; i++) for (let j = i + 1; j < TAGS.length; j++) {
    const A = TAGS[i], B = TAGS[j];
    out.pairs[k][A + '-vs-' + B] = diff(buf[A][k], buf[B][k], meta[A].frames[k].w);
  }
}
writeFileSync(resolve(O, OUTJ), JSON.stringify(out, null, 1));
for (const k of keys) {
  const parts = Object.entries(out.pairs[k]).map(([p, v]) => p + ': ' + v.px + 'px max' + v.maxAbs + (v.bbox ? ' [' + v.bbox.join(',') + ']' : ''));
  console.log(k.padEnd(12) + ' | ' + parts.join('  |  '));
}
console.log('--- disp signatures (figure,clip,[cellW,cellH,rim]) per key ---');
for (const k of keys) { const s = out.drawn[k]; const same = TAGS.every((t) => s[t] === s[TAGS[0]]); console.log(k.padEnd(12) + (same ? ' SAME ' : ' DIFF ') + TAGS.map((t) => t + '=' + s[t]).join(' || ')); }
