/* ssfit.mjs — PREREG STEP 1, second half: turn the per-band dot pitches into a
 * CONTINUOUS px/cell ruler, and test the ONE thing a cited board-wide constant
 * can never survive.
 *
 * THE INVARIANT. The board is a rectangle in board space. So at every depth y,
 *     boardWidth_px(y) / pxPerCell(y)  =  N,  the board's width in CELLS,
 * and N is the SAME NUMBER at the top of the picture and at the bottom. That is
 * a closed test of any proposed ruler with no second image and no ground truth:
 * a ruler that is right returns one N; a ruler that is wrong returns an N that
 * drifts with depth. `PXT = 50` (output/tilemock2/metric.mjs:9) is a CONSTANT,
 * so under it N must vary by exactly the ratio of the board's own top and bottom
 * widths — and that ratio is 1.36. This file prints both columns.
 *
 * boardWidth_px(y) for the reference is the board quad's own width, dflib.mjs:38
 * `quadW` (itself stones.mjs:633), re-cited here.
 * For ours it is COLS * P.cellWDev[row], which is exact by construction, so the
 * same test on our board is a check on the TEST rather than on the board.
 */
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { load, HERE, warmMask, lumPlane, cc, median, quant, f, QUAD } from './sslib.mjs';

const { S, oursOn, ref } = load();
const quadW = (y) => (QUAD.xTopR - QUAD.xTopL) +
  ((QUAD.xBotR - QUAD.xBotL) - (QUAD.xTopR - QUAD.xTopL)) * (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);

/* ── the dot finder and pitch fit, identical to ssruler.mjs ─────────────── */
function findDots(img) {
  const warm = warmMask(img), Y = lumPlane(img);
  const { comps } = cc(warm, img.w, img.h), cand = [];
  for (const c of comps) {
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
    if (c.size < 12 || c.size > 4000) continue;
    if (Math.max(bw, bh) / Math.min(bw, bh) > 2.0 || c.size / (bw * bh) < 0.55) continue;
    let s = 0, n = 0;
    for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) { s += Y[y * img.w + x]; n++; }
    cand.push({ ...c, dia: Math.sqrt(c.size * 4 / Math.PI), meanY: s / n });
  }
  const ld = cand.map((c) => Math.log(c.dia)), lo = Math.min(...ld), hi = Math.max(...ld) + 1e-9, NB = 24;
  const bins = new Array(NB).fill(0);
  for (const v of ld) bins[Math.min(NB - 1, Math.floor((v - lo) / (hi - lo) * NB))]++;
  let bi = 0; for (let i = 1; i < NB; i++) if (bins[i] > bins[bi]) bi = i;
  const centre = Math.exp(lo + (bi + 0.5) / NB * (hi - lo));
  return cand.filter((c) => c.dia > centre / 1.9 && c.dia < centre * 1.9);
}
function fitPitch(vals) {
  const v = vals.slice().sort((a, b) => a - b), g = [];
  for (let i = 1; i < v.length; i++) g.push(v[i] - v[i - 1]);
  if (!g.length) return null;
  let p = quant(g, 0.25);
  for (let it = 0; it < 4; it++) {
    let sg = 0, sk = 0, used = 0;
    for (const gg of g) { const k = Math.round(gg / p); if (k < 1 || k > 5) continue;
      if (Math.abs(gg - k * p) > 0.30 * p) continue; sg += gg; sk += k; used++; }
    if (!sk) return null; p = sg / sk;
    if (it === 3) return { pitch: p, used, n: v.length };
  }
  return null;
}
function runs(dots, axis, maxGap) {
  const A = axis === 'h' ? (d) => d.cx : (d) => d.cy, B = axis === 'h' ? (d) => d.cy : (d) => d.cx;
  const n = dots.length, par = new Int32Array(n).map((_, i) => i);
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const da = Math.abs(A(dots[i]) - A(dots[j])), db = Math.abs(B(dots[i]) - B(dots[j]));
    if (da > maxGap || da < 1e-6) continue;
    if (db > 0.22 * da && db > 0.35 * dots[i].dia) continue;
    const a = find(i), b = find(j); if (a !== b) par[b] = a;
  }
  const g = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); if (!g.has(r)) g.set(r, []); g.get(r).push(dots[i]); }
  return [...g.values()].filter((r) => r.length >= 5).map((r) => ({ dots: r, mid: median(r.map(B)) }));
}

const lines = []; const say = (s = '') => { lines.push(s); console.log(s); };
const out = {};

/* ── REFERENCE ─────────────────────────────────────────────────────────── */
{
  const dots = findDots(ref);
  const nn = dots.map((d) => { let b = 1e9; for (const e of dots) if (e !== d) { const dd = Math.hypot(d.cx - e.cx, d.cy - e.cy); if (dd < b) b = dd; } return b; });
  const H = runs(dots, 'h', 2.6 * median(nn));
  say('REFERENCE — every horizontal dot run, its own pitch, and the board width it implies');
  say('   run  n   y      pitch px    quadW px    N = quadW/pitch    N under PXT=50');
  const Ns = [], rows = [];
  for (const r of H.sort((a, b) => a.mid - b.mid)) {
    const p = fitPitch(r.dots.map((d) => d.cx)); if (!p) continue;
    const y = r.mid, qw = quadW(y), N = qw / p.pitch;
    Ns.push(N); rows.push({ y, pitch: p.pitch, n: p.n, quadW: qw, N, N50: qw / 50 });
    say(`   ${String(rows.length).padStart(3)}  ${String(p.n).padStart(2)}  ${f(y, 0).padStart(4)}   ${f(p.pitch, 3).padStart(8)}   ${f(qw, 1).padStart(8)}      ${f(N, 2).padStart(6)}            ${f(qw / 50, 2).padStart(6)}`);
  }
  const N = median(Ns);
  const spread = [quant(Ns, 0.1), quant(Ns, 0.9)];
  say('');
  say(`   MEASURED N (board width in cells)  median ${f(N, 2)}   p10..p90 ${f(spread[0], 2)}..${f(spread[1], 2)}   over ${Ns.length} runs`);
  const N50 = rows.map((r) => r.N50);
  say(`   N under the CITED PXT = 50         ${f(Math.min(...N50), 2)} .. ${f(Math.max(...N50), 2)}  — it MUST be one number and it is not:`);
  say(`                                      top-to-bottom drift ${f(Math.max(...N50) / Math.min(...N50), 3)}x, which is the quad's own width ratio.`);
  say(`   MEASURED ruler's drift over the same runs ${f(Math.max(...Ns) / Math.min(...Ns), 3)}x`);
  say('');
  say('   THE RULER, as a function of image y:   pxPerCell(y) = quadW(y) / N');
  for (const y of [120, 200, 300, 400, 500, 600, 630])
    say(`      y ${String(y).padStart(4)}   quadW ${f(quadW(y), 1).padStart(7)}   pxPerCell ${f(quadW(y) / N, 2).padStart(6)}   (CITED PXT would say 50.00, ratio ${f(50 / (quadW(y) / N), 2)}x)`);
  out.ref = { N, spread, runs: rows, pxc: (y) => null };
}

/* ── OURS — the same test where the answer is knowable ──────────────────── */
{
  const P = oursOn.P;
  const dots = findDots(oursOn);
  const nn = dots.map((d) => { let b = 1e9; for (const e of dots) if (e !== d) { const dd = Math.hypot(d.cx - e.cx, d.cy - e.cy); if (dd < b) b = dd; } return b; });
  const H = runs(dots, 'h', 2.6 * median(nn));
  const rowOf = (y) => { for (let r = 0; r < P.ROWS; r++) if (y >= P.rowsDev[r] && y < P.rowsDev[r + 1]) return r; return -1; };
  say('');
  say('OURS — the same fit, scored against the projection\'s own cellWDev (grab.mjs hands it back)');
  say('   run  n   y      pitch px   TRUE cellW    err');
  const errs = [];
  for (const r of H.sort((a, b) => a.mid - b.mid)) {
    const p = fitPitch(r.dots.map((d) => d.cx)); if (!p) continue;
    const rr = rowOf(r.mid); if (rr < 0) continue;
    const t = P.cellWDev[rr], e = p.pitch / t - 1; errs.push(e);
    say(`   ${String(errs.length).padStart(3)}  ${String(p.n).padStart(2)}  ${f(r.mid, 0).padStart(4)}   ${f(p.pitch, 3).padStart(8)}   ${f(t, 3).padStart(8)}   ${(e >= 0 ? '+' : '') + f(e * 100, 2)}%`);
  }
  const ae = errs.map(Math.abs);
  say('');
  say(`   RULER (a) SCORED ON A KNOWN SUBJECT: ${errs.length} runs, |err| median ${f(median(ae) * 100, 2)}%, max ${f(Math.max(...ae) * 100, 2)}%`);
  out.ours = { errs, medAbs: median(ae), maxAbs: Math.max(...ae) };
}

writeFileSync(join(HERE, 'RULER-FIT.txt'), lines.join('\n') + '\n');
writeFileSync(join(HERE, 'RULER-FIT.json'), JSON.stringify({ refN: out.ref.N, refSpread: out.ref.spread, refRuns: out.ref.runs, oursErr: out.ours }, null, 1));
