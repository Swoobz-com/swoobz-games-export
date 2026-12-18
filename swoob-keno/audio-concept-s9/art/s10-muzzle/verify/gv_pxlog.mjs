// gateotty: the shared counter in track mode on chosen pixels of a stored layer (muzzle|final|body) -> transition log + L(t) near shots.
//   node art/s10-muzzle/verify/gv_pxlog.mjs <variant> <case> <layer> <nPixels> [ge]   (picks nPixels failing px, ge = count threshold, default 7)
import { readFileSync } from 'node:fs';
import { FlashCounter, lum } from '../../../_wcag-flash.mjs';
const [V, C, LY, NP = '3', GE = '7'] = process.argv.slice(2);
const A = `C:/Users/Erstr/swoobz-archive/keno-s10-muzzle-verify/${V}`, r = JSON.parse(readFileSync(`art/s10-muzzle/verify/numbers/${V}__${C}.json`, 'utf8'));
const W = r.roiViewport.w, H = r.roiViewport.h, n = r.series.length, N = W * H;
const fr = readFileSync(`${A}/${C}.${LY}.frames.bin`), g = readFileSync(`${A}/${C}.${LY}.gmax.bin`);
const cand = []; for (let i = 0; i < N; i++) if (g[i] >= +GE) cand.push(i);
const pick = []; for (let k = 0; k < +NP; k++) pick.push(cand[Math.floor((k + 0.5) * cand.length / +NP)]);
const c = new FlashCounter(Int32Array.from(pick), { track: true, K: 64 });
for (let f = 0; f < n; f++) c.push(fr.subarray(f * N * 3, (f + 1) * N * 3), 3, r.series[f].t);
c.finish();
const fa = r.calls.filter(x => x.shot != null).map(x => x.fireAt);
console.log(`${V} ${C} ${LY}: ${cand.length} px >= ${GE}; fireAt ${fa.join(',')}`);
pick.forEach((p, k) => { console.log(` px (${p % W},${Math.floor(p / W)}) gmax ${g[p]}`);
  console.log('  L(t) shots 1-2:', r.series.map((s, f) => [s.t, f]).filter(([t]) => t >= fa[1] - 20 && t < fa[3]).map(([t, f]) => `${(t - fa[1]).toFixed(0)}:${lum(fr[f * N * 3 + 3 * p], fr[f * N * 3 + 3 * p + 1], fr[f * N * 3 + 3 * p + 2]).toFixed(3)}`).join(' '));
  console.log('  gen transitions [cross,end] rel. shot0:', c.trans[k].filter(x => x.kind === 'L' && x.gen).map(x => `${(x.cross - fa[0]).toFixed(0)}-${(x.t - fa[0]).toFixed(0)}(${x.from.toFixed(2)}>${x.to.toFixed(2)})`).join(' ')); });
