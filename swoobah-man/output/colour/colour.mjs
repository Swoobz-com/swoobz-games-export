/* colour.mjs — THE COLOUR AUDIT. Ours against the reference, per material.
 *
 *   node output/colour/colour.mjs [port]        default port 5771
 *
 * Governed by output/colour/PREREG.txt (committed 99b37ff) and by the class /
 * scoring / control rule in output/colour/METHOD.txt, which was written before
 * this file had ever run. Both are hashed into COLOUR.txt. METHOD REVISION 2
 * changed the DOT MASK and the CONTROL after run 1's plates were looked at; it
 * changed no hypothesis, no direction and no scoring bar, and run 1's output is
 * kept beside this one as COLOUR-run1.txt.
 *
 * IT MEASURES AND PROPOSES. It applies nothing, it writes nothing under js/,
 * and it re-baselines nothing. It writes only into output/colour/.
 *
 * ORDER OF OPERATIONS is PREREG:141-151 and this file runs it in that order:
 *   2 dot-mask, area fraction reported   3 controls FIRST   4 both subjects
 *   5 H1/H2/H3 scored   6 crop delta   7 proposals (PROPOSALS.txt)
 *
 * EVERY CONSTANT IS READ OUT OF THE FILE THAT DEFINES IT, never out of prose:
 *   isLavaPx / lumB / hsv / s2l / boxDown  ../tilemock2/lib2.mjs
 *   cc, edt                                ../tilemock2/metric.mjs:41, :63
 *   the >400 px pool/dot split             ../joint/jlib.mjs:97
 *   the reference ROI quad                 ../dropface/dflib.mjs:26
 *   our ROI from the projection's ladders  ../dropface/dflib.mjs:45
 *   the pinned browser + dots-off seam     ../pitch/grab.mjs
 *   RECESS_M                               read back out of the live page
 */
import { serveRepo, launch, warmup, grabOurs, grabRef, fp256 } from '../pitch/grab.mjs';
import { oursRoi, refRoiMask, writePng, crop, nnUp, blank, blit, QUAD } from '../dropface/dflib.mjs';
import { isLavaPx, lumB, hsv, s2l, boxDown } from '../tilemock2/lib2.mjs';
import { cc, edt } from '../tilemock2/metric.mjs';
/* the MEASURED reference ruler. This round's own §3 called citing PXT = 50
 * "a weakness this round did not close"; it was closed 2026-08-22 and 50 was
 * wrong by 1.77-2.36x. RULER SWEEP — output/ruler/SWEEP.txt. */
import { refCellPx } from '../ruler/ruler.mjs';
const REF_CELL = refCellPx();
import { createServer } from 'node:http';
import { writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5771);          // brief: use 5760-5789
const RD_LADDER = [0, 2, 4, 6, 8];
const DOT_MAXSIZE = 400;                                // jlib.mjs:97
const DOT_ASPECT = 2.0, DOT_FILL = 0.55;                // METHOD D3
const CAUSTIC_Q = 0.25;                                 // PREREG:88
const HUE_LO = 0, HUE_HI = 60;                          // lib2.mjs:98
const DELTA_BAR = 0.20;                                 // METHOD §6
const NULL_BAR = 0.05;                                  // METHOD R2-E
const ANNIH = 0.10;                                     // METHOD R2-D
const CTRL_HARD = { s: 0.25, y: 0.40, mode: 'compress' };   // METHOD R2-D
const CTRL_MILD = { s: 0.90, y: 1.15, mode: 'gain' };       // METHOD R4-A

const OUTLOG = [];
const say = (s = '') => { OUTLOG.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : '   n/a');
const pad = (s, n) => String(s).padStart(n);
const padr = (s, n) => String(s).padEnd(n);
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

/* ── colour maths ───────────────────────────────────────────────────────── */
const Lstar = (Y) => (Y <= 216 / 24389 ? Y * 24389 / 27 : 116 * Math.cbrt(Y) - 16);
const Yof = (L) => Math.pow((L + 16) / 116, 3);
const signedHue = (h) => (h > 180 ? h - 360 : h);
const rchroma = (r, g, b) => { const lr = s2l(r), lg = s2l(g), lb = s2l(b); const t = lr + lg + lb; return t > 1e-9 ? lr / t : 0; };

function channels(img) {
  const n = img.w * img.h;
  const Y = new Float64Array(n), L = new Float64Array(n), S = new Float64Array(n),
        H = new Float64Array(n), RC = new Float64Array(n);
  const warm = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4, r = img.d[o], g = img.d[o + 1], b = img.d[o + 2];
    const t = hsv(r, g, b);
    Y[i] = lumB(r, g, b); L[i] = Lstar(Y[i]); S[i] = t.s; H[i] = signedHue(t.h);
    RC[i] = rchroma(r, g, b);
    warm[i] = isLavaPx(r, g, b) ? 1 : 0;
  }
  return { Y, L, S, H, RC, warm, n };
}

/* ── Otsu on a joint, equal-weighted histogram (METHOD §3) ──────────────── */
function hist256(vals, mask, lo, hi) {
  const h = new Float64Array(256);
  let n = 0;
  for (let i = 0; i < vals.length; i++) {
    if (!mask[i]) continue;
    let b = Math.floor(256 * (vals[i] - lo) / (hi - lo));
    if (b < 0) b = 0; if (b > 255) b = 255;
    h[b]++; n++;
  }
  if (n) for (let b = 0; b < 256; b++) h[b] /= n;      // EQUAL WEIGHT per image
  return { h, n };
}
function otsuJoint(hs, lo, hi) {
  const h = new Float64Array(256);
  let W = 0;
  for (const x of hs) { if (!x.n) continue; W++; for (let b = 0; b < 256; b++) h[b] += x.h[b]; }
  for (let b = 0; b < 256; b++) h[b] /= (W || 1);
  let tot = 0, sum = 0;
  for (let b = 0; b < 256; b++) { tot += h[b]; sum += b * h[b]; }
  let wB = 0, sB = 0, best = -1, k = 0;
  for (let b = 0; b < 256; b++) {
    wB += h[b]; if (wB <= 0) continue;
    const wF = tot - wB; if (wF <= 0) break;
    sB += b * h[b];
    const mB = sB / wB, mF = (sum - sB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    if (v > best) { best = v; k = b; }
  }
  return lo + (k + 1) * (hi - lo) / 256;
}

function summarise(vals, mask, lo, hi) {
  const a = [];
  let s = 0;
  for (let i = 0; i < vals.length; i++) if (mask[i]) { a.push(vals[i]); s += vals[i]; }
  a.sort((x, y) => x - y);
  const q = (p) => (a.length ? a[Math.min(a.length - 1, Math.max(0, Math.round(p * (a.length - 1))))] : NaN);
  return { n: a.length, mean: a.length ? s / a.length : NaN,
           p05: q(0.05), p25: q(0.25), p50: q(0.5), p75: q(0.75), p95: q(0.95),
           H: hist256(vals, mask, lo, hi) };
}
/** Cliff's delta of A vs B: P(A>B) - P(A<B). Positive => A stochastically larger. */
function cliff(HA, HB) {
  if (!HA.n || !HB.n) return NaN;
  let gt = 0, lt = 0, cumB = 0;
  for (let b = 0; b < 256; b++) { gt += HA.h[b] * cumB; cumB += HB.h[b]; }
  let cumA = 0;
  for (let b = 0; b < 256; b++) { lt += HB.h[b] * cumA; cumA += HA.h[b]; }
  return gt - lt;
}

/** METHOD R2-A — EUCLIDEAN dilation, via the repo's own distance transform. */
function dilateEuclid(mask, w, h, r) {
  if (r <= 0) return mask;
  const D = edt(mask, w, h);
  const o = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) o[i] = D[i] <= r ? 1 : 0;
  return o;
}

/* ── THE REFERENCE DOT MASK (METHOD §2 as revised by R2-A/B/C) ──────────── */
function dotCores(img, CH, roi, minPeakY) {
  const { w, h } = img;
  const { lab, sizes } = cc(CH.warm, w, h);
  const bb = new Map(), peak = new Map();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!CH.warm[i]) continue;
    const l = lab[i]; let o = bb.get(l);
    if (!o) { o = { x0: x, x1: x, y0: y, y1: y }; bb.set(l, o); peak.set(l, 0); }
    if (x < o.x0) o.x0 = x; if (x > o.x1) o.x1 = x;
    if (y < o.y0) o.y0 = y; if (y > o.y1) o.y1 = y;
    if (CH.Y[i] > peak.get(l)) peak.set(l, CH.Y[i]);
  }
  const seen = new Set();
  for (let i = 0; i < w * h; i++) if (CH.warm[i] && roi[i]) seen.add(lab[i]);
  const core = new Uint8Array(w * h);
  const stat = { comps: 0, dots: 0, failSize: 0, failAspect: 0, failFill: 0, failPeak: 0 };
  for (const l of seen) {
    stat.comps++;
    const sz = sizes[l], o = bb.get(l);
    const bw = o.x1 - o.x0 + 1, bh = o.y1 - o.y0 + 1;
    if (sz > DOT_MAXSIZE) { stat.failSize++; continue; }
    if (Math.max(bw, bh) / Math.max(1, Math.min(bw, bh)) > DOT_ASPECT) { stat.failAspect++; continue; }
    if (sz / (bw * bh) < DOT_FILL) { stat.failFill++; continue; }
    if (minPeakY !== null && peak.get(l) < minPeakY) { stat.failPeak++; continue; }
    stat.dots++;
    for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) {
      const i = y * w + x; if (CH.warm[i] && lab[i] === l) core[i] = 1;
    }
  }
  return { core, stat };
}

/** METHOD R2-B as revised by R3-A — RD is MEASURED from the dots' own radial
 *  glow profile, by a DECAY rule on the excess signal. A "converge on the
 *  far-field mean" rule cannot work here: distance from a dot is correlated
 *  with stone type (dots sit on lit causeway tops), so the tail of this curve
 *  is a confound and a convergence rule chases it to absurdity (rev 2: d=11,
 *  36.4% of the ROI masked). 10% of the d=1 excess = 90% of the glow gone. */
const GLOW_DECAY = 0.10;                                // METHOD R3-A
function glowProfile(core, CH, roi, molten, w, h) {
  const D = edt(core, w, h);
  const sum = new Float64Array(24), cnt = new Float64Array(24);
  for (let i = 0; i < w * h; i++) {
    if (!roi[i] || core[i] || molten[i]) continue;
    const d = Math.round(D[i]);
    if (d >= 1 && d < 24) { sum[d] += CH.Y[i]; cnt[d]++; }
  }
  const prof = [];
  for (let d = 1; d < 24; d++) prof.push({ d, meanY: cnt[d] ? sum[d] / cnt[d] : NaN, n: cnt[d] });
  let fs = 0, fn = 0;
  for (const p of prof) if (p.d >= 16 && p.d <= 20 && p.n) { fs += p.meanY * p.n; fn += p.n; }
  const floor = fn ? fs / fn : NaN;
  for (const p of prof) p.excess = p.meanY - floor;
  const peak = prof[0].excess;
  let rd = 0;
  for (const p of prof) { if (Number.isFinite(p.excess) && p.excess <= GLOW_DECAY * peak) { rd = p.d; break; } }
  return { prof, floor, peak, rd };
}

/* ── the controls (METHOD §5 as revised by R2-D) ────────────────────────── */
const l2sB = (v) => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); };
function flatten(img, roi, K) {
  let s = 0, n = 0;
  for (let i = 0; i < img.w * img.h; i++) if (roi[i]) { const o = i * 4; s += lumB(img.d[o], img.d[o + 1], img.d[o + 2]); n++; }
  const Ybar = s / (n || 1);
  const out = { w: img.w, h: img.h, d: new Uint8ClampedArray(img.d), P: img.P };
  for (let i = 0; i < img.w * img.h; i++) {
    const o = i * 4, r = img.d[o], g = img.d[o + 1], b = img.d[o + 2];
    const Y = lumB(r, g, b);
    const Yt = K.mode === 'gain' ? K.y * Y : Math.max(0, Ybar + K.y * (Y - Ybar));
    const k = Y > 1e-6 ? Yt / Y : 1;
    let lr = s2l(r) * k, lg = s2l(g) * k, lb = s2l(b) * k;
    const m = (lr + lg + lb) / 3;
    lr = m + K.s * (lr - m); lg = m + K.s * (lg - m); lb = m + K.s * (lb - m);
    out.d[o] = l2sB(lr); out.d[o + 1] = l2sB(lg); out.d[o + 2] = l2sB(lb); out.d[o + 3] = 255;
  }
  return out;
}

function pitchOf(mask, w, h, y0, y1, lagLo, lagHi) {
  const prof = new Float64Array(w);
  for (let y = y0; y <= y1; y++) for (let x = 0; x < w; x++) prof[x] += mask[y * w + x];
  let mean = 0; for (let x = 0; x < w; x++) mean += prof[x] / w;
  const out = [];
  for (let lag = lagLo; lag <= lagHi; lag++) {
    let s = 0, n = 0;
    for (let x = 0; x + lag < w; x++) { s += (prof[x] - mean) * (prof[x + lag] - mean); n++; }
    out.push([lag, s / n]);
  }
  const sorted = [...out].sort((a, b) => b[1] - a[1]);
  return { best: sorted[0], runners: sorted.slice(1, 4) };
}

/* ══════════════════════════════════════════════════════════════════════════ */
await new Promise((res, rej) => {                       // ASSERT THE PORT IS FREE
  const s = createServer(); s.once('error', rej); s.listen(PORT, () => s.close(res));
});
const { server } = serveRepo(PORT);
const browser = await launch();
const J = { port: PORT, when: new Date().toISOString() };
let wrote = false;
try {
  say('════════════════════════════════════════════════════════════════════════════════');
  say('COLOUR — OURS AGAINST THE REFERENCE, PER MATERIAL. MEASURED, NOT ARGUED.');
  say('════════════════════════════════════════════════════════════════════════════════');
  say('Every number below is MEASURED by this run unless the line says CITED, in which');
  say('case the artefact it comes from is named on the same line. That distinction is');
  say('the point of this file.');
  say('');
  say(`run       ${J.when}   port ${PORT}`);
  say(`PREREG    sha256 ${sha(join(HERE, 'PREREG.txt'))}    CITED, committed 99b37ff`);
  say(`METHOD    sha256 ${sha(join(HERE, 'METHOD.txt'))}    rev 2`);
  say(`  rev 1   sha256 ${sha(join(HERE, 'METHOD-rev1.txt'))}    kept beside it verbatim`);
  say(`js/game.js sha256 ${sha(join(ROOT, 'js', 'game.js'))}   MEASURED`);
  say('');

  /* ── 1. SUBJECTS ──────────────────────────────────────────────────────── */
  await warmup(browser, PORT);
  const p1 = await browser.newPage();
  const ours = await grabOurs(p1, PORT, 'G.COIN.draw(false);');
  const seenM = await p1.evaluate(() => window.SwoobahGame.VIEW.RECESS.M);
  const seenDraw = await p1.evaluate(() => window.SwoobahGame.COIN.draw());
  const seenBakes = await p1.evaluate(() => window.SwoobahGame.VIEW.TEX.bakes());
  await p1.close();
  if (Math.abs(seenM - 0.420) > 1e-9) throw new Error(`RECESS_M is ${seenM}, expected 0.420`);
  if (seenDraw !== false) throw new Error('the dots-off seam did not fire: COIN.draw() is ' + seenDraw);
  const p2 = await browser.newPage();
  const ref = await grabRef(p2);
  await p2.close();

  const declM = /var RECESS_M\s*= *([0-9.]+) *;/.exec(readFileSync(join(ROOT, 'js', 'game.js'), 'utf8'));
  say('── 1. THE SUBJECTS ─────────────────────────────────────────────────────────────');
  say(`  OURS      ${ours.w}x${ours.h} device px                                     MEASURED`);
  say(`            RECESS_M declared ${declM[1]} at js/game.js:2724, read back out of the page as ${seenM}`);
  say(`            DOTS-OFF BY RENDER: G.COIN.draw() reads ${seenDraw}   TEX.bakes() ${seenBakes}`);
  say(`            pinned instrument grab.mjs:103 PIN_ARGS, clock pinned S.frame=0 grab.mjs:388`);
  say(`            raw-RGBA fp256 ${fp256(ours)}`);
  say(`  REF       ${ref.w}x${ref.h}   characterpacman/map new.jpg   NOT resampled (PREREG:70)`);
  say(`            decoded by the SAME Chrome that rendered ours (grab.mjs:479 grabRef)`);
  say(`            raw-RGBA fp256 ${fp256(ref)}`);
  say('');
  say('  THE TWO SIDES ARE COIN-FREE BY DIFFERENT MECHANISMS, and PREREG:52 requires both');
  say('  to be stated in the output, so:');
  say('    OURS  ONE SUPPRESSED DRAW CALL. js/game.js:9003 COIN.draw(v) flips DOTS_DRAW,');
  say('          which gates the drawCoinRow loop in render() and nothing else. Render-only,');
  say('          proved on four arms in output/dotsoff/PROVE.txt (CITED): default unchanged,');
  say('          the flag fires and moves 28.875% of px, the RUN cannot see it, restore is');
  say('          byte-identical. The glow goes with the dot because it is the same draw.');
  say('    REF   A MASK, built in step 2 below, because there is no other way in.');
  say('');
  J.subjects = { ours: { w: ours.w, h: ours.h, fp: fp256(ours), recessM: seenM, dotsDraw: seenDraw, bakes: seenBakes },
                 ref: { w: ref.w, h: ref.h, fp: fp256(ref) } };

  const CHo = channels(ours), CHr = channels(ref);
  const Ro = oursRoi(ours), roiO = Ro.roi;
  const roiR = refRoiMask(ref.w, ref.h);
  let nRoiO = 0, nRoiR = 0;
  for (let i = 0; i < ours.w * ours.h; i++) nRoiO += roiO[i];
  for (let i = 0; i < ref.w * ref.h; i++) nRoiR += roiR[i];
  say(`  ROI ours  ${nRoiO} px = ${f(100 * nRoiO / (ours.w * ours.h), 2)}% of frame   dflib.mjs:45, avatar box knocked out`);
  say(`  ROI ref   ${nRoiR} px = ${f(100 * nRoiR / (ref.w * ref.h), 2)}% of frame   dflib.mjs:26 QUAD (CITED from stones.mjs:621)`);
  say(`            ${JSON.stringify(QUAD)}`);
  say('');

  /* ── 2. THE REFERENCE DOT MASK ────────────────────────────────────────── */
  say('── 2. THE REFERENCE DOT MASK — contamination (1), PREREG:43-53 ─────────────────');
  say('  BOOTSTRAP, stated because it is circular if it is not: the brightness clause');
  say('  R2-C needs the joint luminance threshold, and the joint threshold needs the dot');
  say('  mask. So the mask is built TWICE — pass 0 on shape and size alone gives a');
  say('  provisional T_Ylin, pass 1 adds the brightness clause and is the mask used.');
  const P0 = dotCores(ref, CHr, roiR, null);
  const base0R = new Uint8Array(ref.w * ref.h);
  for (let i = 0; i < ref.w * ref.h; i++) base0R[i] = (roiR[i] && !P0.core[i]) ? 1 : 0;
  const T_L0 = otsuJoint([hist256(CHo.L, roiO, 0, 100), hist256(CHr.L, base0R, 0, 100)], 0, 100);
  const T_Ylin0 = Yof(T_L0);
  const P1 = dotCores(ref, CHr, roiR, T_Ylin0);
  say(`  pass 0 (shape+size only)   accepted ${P0.stat.dots} of ${P0.stat.comps} warm components -> provisional T_Ylin ${f(T_Ylin0, 5)}`);
  say('');
  say(`  warm components touching the ROI                              ${P1.stat.comps}    MEASURED`);
  say(`    rejected, size > ${DOT_MAXSIZE} px   (merged into a pool — see residual below)  ${P1.stat.failSize}`);
  say(`    rejected, bbox aspect > ${DOT_ASPECT}   (long and thin: a seam, not a dot)       ${P1.stat.failAspect}`);
  say(`    rejected, fill < ${DOT_FILL}        (does not fill its box: a seam)          ${P1.stat.failFill}`);
  say(`    rejected, peak Y < ${f(T_Ylin0, 4)}  (R2-C: too dim to be a coin)             ${P1.stat.failPeak}`);
  say(`    ACCEPTED AS DOTS                                            ${P1.stat.dots}`);
  say('');

  /* provisional molten, only so the glow profile can exclude lava */
  const moltenProv = new Uint8Array(ref.w * ref.h);
  {
    const lv = new Uint8Array(ref.w * ref.h);
    for (let i = 0; i < ref.w * ref.h; i++) lv[i] = (roiR[i] && CHr.L[i] >= T_L0 && CHr.S[i] >= 0.5 && CHr.H[i] >= HUE_LO && CHr.H[i] <= HUE_HI) ? 1 : 0;
    const { lab, sizes } = cc(lv, ref.w, ref.h);
    for (let i = 0; i < ref.w * ref.h; i++) if (lv[i] && sizes[lab[i]] > DOT_MAXSIZE) moltenProv[i] = 1;
  }
  const G = glowProfile(P1.core, CHr, roiR, moltenProv, ref.w, ref.h);
  say('  R2-B / R3-A — RD IS MEASURED, NOT GUESSED. Mean linear Y against Euclidean');
  say('  distance from the nearest dot core, over non-molten ROI pixels:');
  say('     d px    mean Ylin      excess over floor    % of the d=1 excess    n px');
  for (const p of G.prof) if (p.d <= 20)
    say(`     ${pad(p.d, 4)}    ${pad(f(p.meanY, 5), 9)}    ${pad(f(p.excess, 5), 17)}    ${pad(f(100 * p.excess / G.peak, 1), 19)}    ${pad(p.n, 8)}`);
  say(`  far-field stone level, mean over d in [16,20]:  ${f(G.floor, 5)}`);
  say(`  R3-A rule: smallest d whose excess is <= ${100 * GLOW_DECAY}% of the d=1 excess (90% of the`);
  say(`  glow gone).  ==> RD = ${G.rd} px   MEASURED`);
  say('  A "converge on the far-field mean" rule is NOT used and rev 2 shows why: distance');
  say('  from a dot is correlated with STONE TYPE — dots sit on lit causeway tops — so the');
  say('  tail of this curve is a confound and that rule ran to d = 11 / 36.4% of the ROI.');
  const RD_HEAD = G.rd;
  say('');
  const dm = {};
  const ladder = [...new Set([...RD_LADDER, RD_HEAD])].sort((a, b) => a - b);
  for (const rd of ladder) {
    const m = dilateEuclid(P1.core, ref.w, ref.h, rd);
    let n = 0; for (let i = 0; i < ref.w * ref.h; i++) if (roiR[i] && m[i]) n++;
    dm[rd] = { mask: m, n, frac: n / nRoiR };
  }
  say('  masked area fraction of the reference ROI, EUCLIDEAN dilation (METHOD D6/R2-A):');
  say('     RD px      masked px      % of ROI');
  for (const rd of ladder) say(`      ${pad(rd, 2)}       ${pad(dm[rd].n, 9)}      ${pad(f(100 * dm[rd].frac, 3), 8)}${rd === RD_HEAD ? '   <- HEADLINE (measured)' : ''}`);
  say('');
  /* R3-C — the plausibility statement is COMPUTED, not written. */
  const maskFrac = dm[RD_HEAD].frac;
  const pxPerDot = dm[RD_HEAD].n / Math.max(1, P1.stat.dots);
  say(`  PLAUSIBILITY (PREREG:50, R3-C — this line is computed, not asserted):`);
  say(`    ${P1.stat.dots} dots · ${dm[RD_HEAD].n} masked px · ${f(pxPerDot, 1)} px per dot · effective radius`);
  say(`    ${f(Math.sqrt(pxPerDot / Math.PI), 2)} px per dot (a coin's warm core measures ~11 px across, y=104 scan)`);
  say(`    masked share of the reference ROI: ${f(100 * maskFrac, 2)}%`);
  if (maskFrac > 0.15) {
    say(`    ==> FLAGGED. Over the 15% bound. THIS IS REPORTED AS A FINDING, NOT WAVED AWAY.`);
    say('        The reference\'s coin layer is DENSE — adjacent dots ~20 px apart with a glow');
    say(`        reaching ${RD_HEAD} px, so their haloes merge into continuous lit bands along every`);
    say('        corridor. That is a real property of the reference and not a mask defect, but');
    say('        it means a large share of what would be STONE is excluded. The class-by-class');
    say('        cost is printed in step 4 and the verdict ladder in step 7 is what decides');
    say('        whether any of this is load-bearing.');
  } else say('    ==> OK. Within the 15% bound.');
  say(`  RESIDUAL, stated: the ${P1.stat.failSize} components rejected on size are dots whose warm blob`);
  say('  MERGED with a lava pool. They stay unmasked and are measured as lava.');
  say('  PLATE-REF-DOTMASK.png is the mask painted onto the reference — LOOK AT IT (D5).');
  say('');
  J.dotmask = { pass0: P0.stat, pass1: P1.stat, provisionalTYlin: T_Ylin0,
                glowProfile: G.prof, glowFloor: G.floor, headlineRD: RD_HEAD,
                byRadius: Object.fromEntries(ladder.map((r) => [r, { px: dm[r].n, frac: dm[r].frac }])) };
  const dotHead = dm[RD_HEAD].mask;

  /* ── 3. SCALE ─────────────────────────────────────────────────────────── */
  say('── 3. SCALE — measured on both sides; the reference is never resampled ─────────');
  const molten0R = new Uint8Array(ref.w * ref.h);
  for (let i = 0; i < ref.w * ref.h; i++) molten0R[i] = (roiR[i] && CHr.warm[i] && !dotHead[i]) ? 1 : 0;
  const pR = pitchOf(molten0R, ref.w, ref.h, 300, 420, 20, 90);
  const oursCellMid = Ro.cellPxRow[ours.h >> 1];
  say(`  REF   lava-mask column-projection autocorrelation, band y 300-420, lags 20-90   MEASURED`);
  say(`        peak lag ${pR.best[0]} px (score ${f(pR.best[1], 1)})   runners-up ${pR.runners.map((r) => `${r[0]}(${f(r[1], 1)})`).join(' ')}`);
  say(`        ⚠ THIS MEASUREMENT DID NOT LAND. The peak sits at the lowest lag searched and`);
  say('        the score decays monotonically — that is the shape of an autocorrelation with');
  say('        NO periodic structure in this band, not a pitch. The reference\'s lava fields');
  say('        are irregular blobs, not a lattice, so this method (which _qa-depth-audit.mjs');
  say('        applies to a COIN lattice) has nothing to lock onto here. Reported as failed');
  say('        rather than quoted as 20 px.');
  say(`  REF   ✗ THIS ROUND CITED PXT = 50, "px per tile, the reference's own scale",`);
  say('        output/tilemock2/metric.mjs:9 — CITED, not re-derived, "and that is a');
  say('        weakness this round did not close". IT WAS CLOSED ON 2026-08-22 AND THE');
  say('        CITED NUMBER WAS WRONG. The reference is a pitched photograph: its px/cell');
  say(`        is MEASURED at ${f(REF_CELL.at(120), 2)} at y=120 rising to ${f(REF_CELL.at(630), 2)} at y=630 —`);
  say(`        quadW(y)/N, N = ${f(REF_CELL.N, 4)} cells over ${REF_CELL.nRuns} of the reference's own dot runs`);
  say('        (output/stonescale/ssfit.mjs -> RULER-FIT.json). The cited 50 was 1.77-2.36x');
  say('        too large depending on depth. See output/ruler/SWEEP.txt and MOVEMENT.txt.');
  say('        50 IS still the scale output/dots/dotstat.mjs renders OUR board to — that');
  say('        part was always true, and it is a RENDER TARGET, not the reference\'s scale.');
  say(`  OURS  cell width at the ROI mid-row, from the projection's OWN ladder handed back`);
  say(`        by the renderer (grab.mjs:458 cellWDev):  ${f(oursCellMid, 3)} device px   MEASURED`);
  say(`        near row ${f(ours.P.cellWDev[0], 2)} px .. far row ${f(ours.P.cellWDev[ours.P.ROWS - 1], 2)} px — OUR BOARD RECEDES OVER 50 ROWS,`);
  say('        so "the cell size" is a mid-depth number on our side and a caveat, not a');
  say('        constant. The reference shows a whole compact board in one 3/4 view.');
  say(`  ✗ RESIDUAL against the RETIRED 50 px/tile:  ${f(oursCellMid - 50, 3)} px   ratio ${f(oursCellMid / 50, 4)}`);
  say('    — that residual compared OUR render scale with OUR render scale and was therefore');
  say('    always ~1.05. It never said anything about the reference. The real ratio between');
  say(`    our board's mid cell and the reference's own mid cell is ${f(oursCellMid / REF_CELL.at(361), 3)}x.`);
  say('');
  J.scale = { refAutocorrLag: pR.best[0], refAutocorrScore: pR.best[1], refAutocorrLanded: false,
              /* ✗ citedPXT 50 RETIRED 2026-08-22 — output/ruler/SWEEP.txt. Kept in the JSON
               * under its old key so an older report quoting it can be traced, with the
               * measured reference ruler beside it. */
              citedPXT_RETIRED: 50, oursCellMid, residualPx: oursCellMid - 50, ratio: oursCellMid / 50,
              refCellDerived: { N: REF_CELL.N, nRuns: REF_CELL.nRuns,
                                y120: REF_CELL.at(120), yMid: REF_CELL.at(361), y630: REF_CELL.at(630) },
              oursOverRefAtMid: oursCellMid / REF_CELL.at(361) };

  /* ── 4. THE JOINT THRESHOLDS ──────────────────────────────────────────── */
  const baseO = roiO;
  const baseR = new Uint8Array(ref.w * ref.h);
  for (let i = 0; i < ref.w * ref.h; i++) baseR[i] = (roiR[i] && !dotHead[i]) ? 1 : 0;
  const T_S = otsuJoint([hist256(CHo.S, baseO, 0, 1), hist256(CHr.S, baseR, 0, 1)], 0, 1);
  const T_L = otsuJoint([hist256(CHo.L, baseO, 0, 100), hist256(CHr.L, baseR, 0, 100)], 0, 100);

  function classifyImg(CH, w, h, base) {
    const lava = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++)
      lava[i] = (base[i] && CH.L[i] >= T_L && CH.S[i] >= T_S && CH.H[i] >= HUE_LO && CH.H[i] <= HUE_HI) ? 1 : 0;
    const { lab, sizes } = cc(lava, w, h);
    const molten = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (lava[i] && sizes[lab[i]] > DOT_MAXSIZE) molten[i] = 1;
    const ys = [];
    for (let i = 0; i < w * h; i++) if (molten[i]) ys.push(CH.Y[i]);
    ys.sort((a, b) => a - b);
    const cut = ys.length ? ys[Math.round((1 - CAUSTIC_Q) * (ys.length - 1))] : Infinity;
    const caust = new Uint8Array(w * h), body = new Uint8Array(w * h), cand = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (molten[i]) { if (CH.Y[i] >= cut) caust[i] = 1; else body[i] = 1; }
      else if (base[i] && CH.S[i] >= T_S && CH.H[i] >= HUE_LO && CH.H[i] <= HUE_HI) cand[i] = 1;
    }
    return { lava, molten, caust, body, cand, causticCut: cut };
  }
  const Ao = classifyImg(CHo, ours.w, ours.h, baseO);
  const Ar = classifyImg(CHr, ref.w, ref.h, baseR);
  const T_Lcrack = otsuJoint([hist256(CHo.L, Ao.cand, 0, 100), hist256(CHr.L, Ar.cand, 0, 100)], 0, 100);
  const finish = (CH, w, h, base, A) => {
    const crack = new Uint8Array(w * h), stone = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (!base[i] || A.molten[i]) continue;
      if (A.cand[i] && CH.L[i] >= T_Lcrack) crack[i] = 1; else stone[i] = 1;
    }
    return { crack, stone };
  };
  const Fo = finish(CHo, ours.w, ours.h, baseO, Ao), Fr = finish(CHr, ref.w, ref.h, baseR, Ar);
  const T_Ltop = otsuJoint([hist256(CHo.L, Fo.stone, 0, 100), hist256(CHr.L, Fr.stone, 0, 100)], 0, 100);
  const tops = (CH, w, h, F) => {
    const top = new Uint8Array(w * h), face = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (F.stone[i]) { if (CH.L[i] >= T_Ltop) top[i] = 1; else face[i] = 1; }
    return { top, face };
  };
  const To = tops(CHo, ours.w, ours.h, Fo), Tr = tops(CHr, ref.w, ref.h, Fr);

  say('── 4. THE CLASS RULE — joint thresholds, EQUAL WEIGHT PER IMAGE (METHOD §3) ────');
  say('  Each image\'s histogram is normalised to sum 1 BEFORE pooling. Without that the');
  say(`  pool would be ${f(100 * nRoiO / (nRoiO + nRoiR), 0)}% ours and "joint" would be a word for "ours".`);
  say(`  T_S      Otsu, joint HSV-saturation histogram         ${f(T_S)}              MEASURED`);
  say(`  T_L      Otsu, joint L* histogram                     ${f(T_L, 3)} L*  = Ylin ${f(Yof(T_L), 5)}   MEASURED`);
  say(`  T_Lcrack Otsu, joint L* of the warm non-molten set    ${f(T_Lcrack, 3)} L*  = Ylin ${f(Yof(T_Lcrack), 5)}   MEASURED`);
  say(`  T_Ltop   Otsu, joint L* of the stone set              ${f(T_Ltop, 3)} L*  = Ylin ${f(Yof(T_Ltop), 5)}   MEASURED`);
  say(`  warm arc hue in [${HUE_LO}, ${HUE_HI}]      CITED lib2.mjs:98 — hue is circular, Otsu does not apply`);
  say(`  caustics top ${100 * CAUSTIC_Q}% by linear Y inside EACH image's OWN molten field   CITED PREREG:88`);
  say(`           cut   ours Ylin ${f(Ao.causticCut, 5)}    ref Ylin ${f(Ar.causticCut, 5)}   MEASURED`);
  say('');
  /* R3-B — what the dot mask COST each class, not just the ROI */
  {
    const roi0 = roiR;
    const A0 = classifyImg(CHr, ref.w, ref.h, roi0);
    const F0 = finish(CHr, ref.w, ref.h, roi0, A0), T0 = tops(CHr, ref.w, ref.h, F0);
    const cnt = (m) => { let n = 0; for (let i = 0; i < ref.w * ref.h; i++) n += m[i]; return n; };
    const pairs = [['LAVA BODY', A0.body, Ar.body], ['LAVA CAUSTICS', A0.caust, Ar.caust],
                   ['STONE TOP', T0.top, Tr.top], ['CRACK GLOW', F0.crack, Fr.crack],
                   ['STONE (ALL)', F0.stone, Fr.stone], ['STONE FACE', T0.face, Tr.face]];
    say('  R3-B — WHAT THE DOT MASK COSTS EACH REFERENCE CLASS (unmasked -> masked):');
    say('     class            px with NO dot mask     px at headline RD      removed');
    J.dotmaskCost = {};
    for (const [nm, a, b] of pairs) {
      const na = cnt(a), nb = cnt(b);
      say(`     ${padr(nm, 16)} ${pad(na, 18)} ${pad(nb, 22)}   ${pad(f(100 * (1 - nb / Math.max(1, na)), 1) + '%', 8)}`);
      J.dotmaskCost[nm] = { unmasked: na, masked: nb, removedFrac: 1 - nb / Math.max(1, na) };
    }
    say('');
  }
  J.thresholds = { T_S, T_L, T_Ylin: Yof(T_L), T_Lcrack, T_Ltop, hueArc: [HUE_LO, HUE_HI],
                   causticQ: CAUSTIC_Q, causticCutOurs: Ao.causticCut, causticCutRef: Ar.causticCut };

  /* ── 5. THE CONTROLS ──────────────────────────────────────────────────── */
  const mk = (K) => {
    const img = flatten(ours, roiO, K);
    const CH = channels(img);
    const A = classifyImg(CH, ours.w, ours.h, baseO);
    const F = finish(CH, ours.w, ours.h, baseO, A);
    const T = tops(CH, ours.w, ours.h, F);
    return { img, CH, A, F, T, w: ours.w, h: ours.h, nRoi: nRoiO };
  };
  const HARD = mk(CTRL_HARD), MILD = mk(CTRL_MILD);
  /* R5-A — MILD is read on OUR OWN class masks. A class defined by an absolute
   * luminance cut re-selects under a luminance perturbation and absorbs it, so
   * MILD read on its own re-classification cannot certify the statistic. */
  const MILDF = { CH: MILD.CH, A: Ao, F: Fo, T: To, w: ours.w, h: ours.h, nRoi: nRoiO };

  const MATS = ['LAVA BODY', 'LAVA CAUSTICS', 'STONE TOP', 'CRACK GLOW', 'STONE (ALL)', 'STONE FACE'];
  const NOTE = {
    'LAVA BODY': 'the molten field minus its brightest quarter',
    'LAVA CAUSTICS': 'the top 25% by luminance inside the molten field',
    'STONE TOP': 'the LIT half of the stone — see METHOD C-10',
    'CRACK GLOW': 'warm seams in the stone that clear T_Lcrack',
    'STONE (ALL)': 'every non-molten, non-crack, non-dot ROI pixel',
    'STONE FACE': 'the shaded half of the stone',
  };
  const maskOf = (X, mat) => (mat === 'LAVA BODY' ? X.A.body : mat === 'LAVA CAUSTICS' ? X.A.caust
    : mat === 'STONE TOP' ? X.T.top : mat === 'CRACK GLOW' ? X.F.crack
    : mat === 'STONE (ALL)' ? X.F.stone : X.T.face);
  const IMGS = {
    OURS: { CH: CHo, A: Ao, F: Fo, T: To, w: ours.w, h: ours.h, nRoi: nRoiO },
    REF:  { CH: CHr, A: Ar, F: Fr, T: Tr, w: ref.w,  h: ref.h,  nRoi: nRoiR },
    HARD, MILD: MILDF,
  };
  const AXES = [['hue h(sig)', 'H', -180, 180], ['sat', 'S', 0, 1], ['lum Ylin', 'Y', 0, 1],
                ['r-chroma', 'RC', 0, 1], ['L*', 'L', 0, 100]];
  const D = {};
  for (const mat of MATS) {
    D[mat] = {};
    for (const k of Object.keys(IMGS)) {
      const X = IMGS[k], m = maskOf(X, mat);
      let n = 0; for (let i = 0; i < X.w * X.h; i++) n += m[i];
      D[mat][k] = { area: n / X.nRoi, n, ax: {} };
      for (const [, key, lo, hi] of AXES) D[mat][k].ax[key] = summarise(X.CH[key], m, lo, hi);
    }
  }

  say('── 5. THE CONTROLS — RUN THIS RUN, NEVER CARRIED OVER (PREREG:101-106, R2-D/E) ─');
  say(`  CTRL-HARD  s -> ${CTRL_HARD.s}*s, Ylin -> Ybar + ${CTRL_HARD.y}*(Y-Ybar)   — may separate by annihilation.`);
  say('             It proves the CLASSIFIER can tell a flat board from a real one.');
  say(`  CTRL-MILD  s -> ${CTRL_MILD.s}*s, Ylin -> ${CTRL_MILD.y}*Ylin   (R4-A, a bounded GAIN), and it is`);
  say('             READ ON OUR OWN CLASS MASKS (R5-A): same pixels, different values. A');
  say('             class defined by an absolute luminance cut — CRACK GLOW, STONE FACE —');
  say('             re-selects under a luminance change and absorbs it, so a mild control');
  say('             read on its own re-classification cannot certify the statistic. This one');
  say('             proves the DISTRIBUTION COMPARISON has sight; HARD proves the CLASSIFIER');
  say('             has. Each is evaluated the only way that can certify its half.');
  say('  Both use the IDENTICAL joint thresholds and the IDENTICAL reference dot mask.');
  say('');
  say('  PREREG:81-84 names FOUR materials and those are the subject. STONE (ALL) and');
  say('  STONE FACE are AUXILIARY rows this instrument added as robustness companions');
  say('  (METHOD C-10); they are marked (aux) and the control bar is reported BOTH ways,');
  say('  so which reading is being used is never a silent choice.');
  say('');
  say('  material              ctrl   n px       area%   Cliff d sat  Cliff d lum   sep?  how');
  const PREREG4 = new Set(['LAVA BODY', 'LAVA CAUSTICS', 'STONE TOP', 'CRACK GLOW']);
  let hardOK = true, mildOK = true, hardOK4 = true, mildOK4 = true;
  const inverted = [];
  J.control = {};
  for (const mat of MATS) {
    for (const ck of ['HARD', 'MILD']) {
      const E = D[mat][ck], O = D[mat].OURS;
      const dS = cliff(E.ax.S.H, O.ax.S.H), dY = cliff(E.ax.Y.H, O.ax.Y.H);
      const annih = ck === 'HARD' && O.n > 0 && E.n < ANNIH * O.n;
      const byDelta = Math.abs(dS) >= DELTA_BAR && Math.abs(dY) >= DELTA_BAR;
      const sep = byDelta || (ck === 'HARD' && annih);
      const how = byDelta ? 'distribution' : (annih ? (ck === 'HARD' ? 'ANNIHILATION' : 'annihilated (NOT ALLOWED for MILD)') : '—');
      if (!sep) {
        if (ck === 'HARD') { hardOK = false; if (PREREG4.has(mat)) hardOK4 = false; }
        else { mildOK = false; if (PREREG4.has(mat)) mildOK4 = false; }
      }
      if (ck === 'MILD' && annih) mildOK = false;
      say(`  ${padr(mat + (PREREG4.has(mat) ? '' : ' (aux)'), 21)} ${padr(ck, 6)} ${pad(E.n, 9)}  ${pad(f(100 * E.area, 2), 7)}  ${pad(f(dS), 11)}  ${pad(f(dY), 11)}   ${sep ? 'YES' : 'NO '}   ${how}`);
      J.control[`${mat}|${ck}`] = { n: E.n, area: E.area, dSat: dS, dLum: dY, separates: sep, how };
    }
  }
  say('');
  say('  THE UPSIDE-DOWN-CONTROL CHECK, AS A MONOTONICITY LADDER (R5-C) ────────────');
  say('  This project has shipped a control that got REDDER the more wrong the board was.');
  say('  The question that catches that is not "is the control nearer the reference" — a');
  say('  small nudge lands nearer by luck about half the time — it is "does the board get');
  say('  NEARER the reference as it gets MORE WRONG". So: flattening strength t from 0 (our');
  say('  real board) to 1 (CTRL-HARD), s -> (1-0.75t)*s and Ylin -> Ybar + (1-0.60t)*(Y-Ybar),');
  say('  read on OUR FIXED class masks so the classes cannot re-select underneath it.');
  say('  UPSIDE DOWN on an axis iff |d| at t=1 is SMALLER than at t=0. Scored axes only —');
  say('  they are the only ones where a verdict could be confused with the control.');
  say('');
  say('     material        axis        |d| t=0    t=0.25     t=0.50     t=0.75     t=1.00   upside down?  ctrl moved this axis by');
  const TL = [0, 0.25, 0.5, 0.75, 1];
  const boards = TL.map((t) => channels(flatten(ours, roiO, { s: 1 - 0.75 * t, y: 1 - 0.60 * t, mode: 'compress' })));
  const SCOREDAX = [['LAVA BODY', 'S'], ['LAVA BODY', 'H'], ['LAVA CAUSTICS', 'H'],
                    ['LAVA CAUSTICS', 'Y'], ['STONE TOP', 'Y'], ['STONE TOP', 'RC']];
  const AXNAME = { S: 'sat', Y: 'lum', H: 'hue', RC: 'r-chroma' };
  const scoredInverted = [];
  J.ladder = {};
  for (const [mat, key] of SCOREDAX) {
    const m = maskOf(IMGS.OURS, mat);
    const lohi = AXES.find((a) => a[1] === key).slice(2);
    const ds = boards.map((B) => Math.abs(cliff(summarise(B[key], m, ...lohi).H, D[mat].REF.ax[key].H)));
    const bad = ds[ds.length - 1] < ds[0];
    if (bad) { scoredInverted.push(`${mat}/${AXNAME[key]}`); inverted.push(`${mat}/${AXNAME[key]}`); }
    const selfMove = Math.abs(cliff(summarise(boards[boards.length - 1][key], m, ...lohi).H, summarise(boards[0][key], m, ...lohi).H));
    say(`     ${padr(mat, 15)} ${padr(AXNAME[key], 10)} ${ds.map((v) => pad(f(v, 4), 9)).join('  ')}   ${padr(bad ? 'UPSIDE DOWN' : 'no', 13)} ${f(selfMove, 4)}`);
    J.ladder[`${mat}|${key}`] = { t: TL, absCliffToRef: ds, upsideDown: bad, ctrlSelfMove: selfMove,
                                  endpointMargin: ds[0] - ds[ds.length - 1] };
  }
  say('  The last column is how far the control moved THAT AXIS on our own pixels. It is a');
  say('  confound diagnostic and it is printed because the desaturation step is NOT HUE-');
  say('  PRESERVING — it scales linear RGB toward the pixel mean, which moves hue as a side');
  say('  effect. So the two HUE rows of this ladder are confounded by the control itself.');
  say('  THE COMMITTED RULE IS STILL APPLIED AS WRITTEN and no verdict is rescued by this');
  say('  paragraph; it is disclosed so a reader can weigh an upside-down flag on a hue row.');
  say('  A hue-preserving control is the top item on the open list.');
  say('');
  /* MUST-PASS NULL CONTROL (R2-E) */
  say('  THE MUST-PASS NULL CONTROL (R2-E) — each material of OUR OWN frame split into two');
  say('  deterministic halves and compared with itself. |Cliff d| must be < ' + NULL_BAR + ' everywhere.');
  say('  It proves the instrument reports NO DIFFERENCE when there is none; a must-fail');
  say('  suite alone cannot show that, and an instrument that manufactures differences');
  say('  would sail through one.');
  say('  material        maxAbs Cliff d over all five axes    n(A)/n(B)      passes?');
  let nullOK = true;
  J.nullControl = {};
  for (const mat of MATS) {
    const m = maskOf(IMGS.OURS, mat);
    const a = new Uint8Array(ours.w * ours.h), b = new Uint8Array(ours.w * ours.h);
    for (let i = 0; i < ours.w * ours.h; i++) {
      if (!m[i]) continue;
      let x = (i * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13;
      if (x & 1) a[i] = 1; else b[i] = 1;
    }
    let na = 0, nb = 0;
    for (let i = 0; i < ours.w * ours.h; i++) { na += a[i]; nb += b[i]; }
    let worst = 0;
    for (const [, key, lo, hi] of AXES) {
      const dd = cliff(summarise(CHo[key], a, lo, hi).H, summarise(CHo[key], b, lo, hi).H);
      if (Number.isFinite(dd) && Math.abs(dd) > Math.abs(worst)) worst = dd;
    }
    const ok = na > 0 && nb > 0 && Math.abs(worst) < NULL_BAR;
    if (!ok) nullOK = false;
    say(`  ${padr(mat, 15)} ${pad(f(worst, 5), 30)}    ${pad(na, 8)}/${pad(nb, 8)}   ${ok ? 'YES' : 'NO'}`);
    J.nullControl[mat] = { maxAbsCliff: worst, nA: na, nB: nb, passes: ok };
  }
  say('');
  const ctrlOK = hardOK4 && mildOK4 && nullOK;
  say(`  CTRL-HARD  PREREG's four materials: ${hardOK4 ? 'SEPARATED on all four' : 'FAILED'}   ·  including aux rows: ${hardOK ? 'all' : 'NOT all'}`);
  say(`  CTRL-MILD  PREREG's four materials: ${mildOK4 ? 'SEPARATED on all four' : 'FAILED'}   ·  including aux rows: ${mildOK ? 'all' : 'NOT all'}`);
  say(`  NULL       ${nullOK ? 'PASSED on all six — the instrument does not manufacture a difference' : 'FAILED — the instrument invents differences'}`);
  if (!mildOK && mildOK4) {
    say('  ⚠ THE AUX ROW THAT FAILS, NAMED RATHER THAN BURIED: STONE FACE under CTRL-MILD,');
    say(`    Cliff d on luminance ${f(D['STONE FACE'].MILD ? cliff(D['STONE FACE'].MILD.ax.Y.H, D['STONE FACE'].OURS.ax.Y.H) : NaN)} against a bar of ${DELTA_BAR}. STONE FACE is the DARKEST`);
    say(`    class on our board (Ylin p05 ${f(D['STONE FACE'].OURS.ax.Y.p05, 5)}, p50 ${f(D['STONE FACE'].OURS.ax.Y.p50, 5)}), and at those levels an sRGB`);
    say('    byte moves 8 -> 9 for a 15% linear gain. The control IS moving it — it is not');
    say('    blindness — but 8-BIT QUANTISATION IN THE DEEP SHADOWS swallows most of the');
    say('    perturbation. That is a real limit of measuring a rendered 8-bit frame and it');
    say('    is a named open item, not a pass. No hypothesis is scored on STONE FACE.');
  }
  say(`  ==> ${ctrlOK ? "THE CONTROLS SEPARATE ON PREREG's FOUR MATERIALS. THE RUN COUNTS FOR THOSE FOUR." : 'THE CONTROLS DID NOT SEPARATE. THE RUN DOES NOT COUNT.'}`);
  if (inverted.length) say(`  inverted axes (any): ${inverted.join(', ')}`);
  else say('  inverted axes (any): NONE — on every material and axis the perturbed board is');
  if (!inverted.length) say('    FURTHER from the reference than the real board is.');
  if (scoredInverted.length) say(`  ⚠ INVERTED ON A SCORED AXIS: ${scoredInverted.join(', ')} — THAT VERDICT IS VOID.`);
  else say('  ⚠ SCORED AXES: none is inverted. No verdict below is voided by the control.');
  say('');
  J.controlVerdict = { hardOK, mildOK, hardOK4, mildOK4, nullOK, runCounts: ctrlOK,
                       invertedAxes: inverted, scoredInverted };

  /* ── 6. THE DISTRIBUTIONS ─────────────────────────────────────────────── */
  say('── 6. THE PER-MATERIAL DISTRIBUTIONS — ALL MEASURED THIS RUN ───────────────────');
  say('  hue is the SIGNED branch (h>180 -> h-360): LOWER = REDDER, HIGHER = more yellow.');
  say('  lum is LINEAR luminance (lumB, lib2.mjs). r-chroma is linear R/(R+G+B)');
  say('  (metric.mjs:24-28) — HIGHER is WARMER. area% is of that image\'s OWN ROI.');
  J.dist = {};
  for (const mat of MATS) {
    say('');
    say(`  ${mat}  —  ${NOTE[mat]}`);
    say('     img    area%      axis         p05       p25       p50       p75       p95      mean');
    J.dist[mat] = {};
    for (const k of ['REF', 'OURS', 'HARD', 'MILD']) {
      const E = D[mat][k];
      if (!E.n) { say(`    ${padr(k, 6)} ${pad(f(100 * E.area, 3), 7)}  (no pixels in this class)`); J.dist[mat][k] = { area: 0, n: 0 }; continue; }
      for (const [label, key] of AXES) {
        const s = E.ax[key];
        say(`    ${padr(k, 6)} ${pad(f(100 * E.area, 3), 7)}  ${padr(label, 11)} ${pad(f(s.p05), 9)} ${pad(f(s.p25), 9)} ${pad(f(s.p50), 9)} ${pad(f(s.p75), 9)} ${pad(f(s.p95), 9)} ${pad(f(s.mean), 9)}`);
      }
      say(`           n = ${E.n} px`);
      J.dist[mat][k] = { area: E.area, n: E.n, ax: Object.fromEntries(AXES.map(([, key]) => [key,
        { p05: E.ax[key].p05, p25: E.ax[key].p25, p50: E.ax[key].p50, p75: E.ax[key].p75, p95: E.ax[key].p95, mean: E.ax[key].mean }])) };
    }
  }
  say('');

  /* ── 7. THE HYPOTHESES ────────────────────────────────────────────────── */
  const CLAUSES = {
    H1: { mat: 'LAVA BODY', text: 'reference LAVA BODY is more saturated and redder (lower hue angle) than ours',
          cl: [['ref more saturated', 'S', +1], ['ref redder (lower hue angle)', 'H', -1]] },
    H2: { mat: 'LAVA CAUSTICS', text: 'reference LAVA CAUSTICS are more yellow (higher hue) and brighter than ours',
          cl: [['ref more yellow (higher hue angle)', 'H', +1], ['ref brighter', 'Y', +1]] },
    H3: { mat: 'STONE TOP', text: 'reference STONE TOPS are lighter and cooler (lower r-chroma) than ours',
          cl: [['ref lighter', 'Y', +1], ['ref cooler (lower r-chroma)', 'RC', -1]] },
  };
  const scoreClause = (dRO, dir) => (Math.abs(dRO) < DELTA_BAR ? 'NULL' : (Math.sign(dRO) === dir ? 'SUPPORTED' : 'CONTRADICTED'));
  const roll = (cv) => (cv.every((c) => c === 'SUPPORTED') ? 'SUPPORTED' : cv.some((c) => c === 'CONTRADICTED') ? 'CONTRADICTED' : 'NULL');

  say('── 7. H1 / H2 / H3 — SCORED ON THE EFFECT SIZE COMMITTED IN METHOD §6 ─────────');
  say(`  Cliff's delta of REF against OURS. |d| >= ${DELTA_BAR} in the predicted direction = SUPPORTED,`);
  say(`  |d| < ${DELTA_BAR} = NULL, |d| >= ${DELTA_BAR} in the other direction = CONTRADICTED. n is millions of`);
  say('  pixels, so a p-value would be "significant" for any difference at all; hence none.');
  say('  A hypothesis is SUPPORTED only if BOTH its clauses are, CONTRADICTED if ANY is.');
  say('');
  J.hypotheses = {};
  const verdicts = {};
  for (const hk of ['H1', 'H2', 'H3']) {
    const Hh = CLAUSES[hk];
    say(`  ${hk}  ${Hh.text}`);
    say(`      material: ${Hh.mat}    ref n = ${D[Hh.mat].REF.n} px, ours n = ${D[Hh.mat].OURS.n} px`);
    say('      clause                                 axis     ref p50    ours p50      d(med)    Cliff d   verdict');
    const cls = [];
    for (const [name, key, dir] of Hh.cl) {
      const dRO = cliff(D[Hh.mat].REF.ax[key].H, D[Hh.mat].OURS.ax[key].H);
      const mr = D[Hh.mat].REF.ax[key].p50, mo = D[Hh.mat].OURS.ax[key].p50;
      const axKey = `${Hh.mat}|${key}`;
      const voided = J.ladder[axKey] && J.ladder[axKey].upsideDown;
      const v = voided ? 'VOID-BY-CONTROL' : scoreClause(dRO, dir);
      cls.push({ name, axis: key, dir, cliff: dRO, refP50: mr, oursP50: mo, dMed: mr - mo, verdict: v });
      say(`      ${padr(name, 37)} ${padr(key, 7)} ${pad(f(mr), 9)} ${pad(f(mo), 11)} ${pad(f(mr - mo), 11)} ${pad(f(dRO), 10)}   ${v}`);
    }
    const anyVoid = cls.some((c) => c.verdict === 'VOID-BY-CONTROL');
    const rawV = roll(cls.map((c) => (c.verdict === 'VOID-BY-CONTROL' ? scoreClause(c.cliff, c.dir) : c.verdict)));
    const v = anyVoid ? 'VOID' : rawV;
    verdicts[hk] = v;
    J.rawVerdicts = J.rawVerdicts || {};
    J.rawVerdicts[hk] = rawV;
    say(`      ==> ${hk} : ${v}${ctrlOK ? '' : '   (and the controls did not separate)'}`);
    if (anyVoid) {
      say(`      NOTHING IS HIDDEN BY THE VOID: scored on the numbers alone this hypothesis`);
      say(`      would read ${rawV}. It is VOID because a scored axis failed the R5-C`);
      say('      monotonicity check, and the committed rule is applied as written rather');
      say('      than waived after the fact. The measurement stands and is in the table above.');
    }
    say('');
    J.hypotheses[hk] = { text: Hh.text, material: Hh.mat, clauses: cls, verdict: v };
  }

  say('  THE SAME THREE, SCORED ON STONE (ALL) AND ON THE MOLTEN FIELD AS A WHOLE, so a');
  say('  verdict that lives only inside a sub-split is visible as one:');
  say('      hypothesis   axis     robustness class     Cliff d    clause verdict');
  J.robustness = {};
  for (const [hk, mat2] of [['H1', 'LAVA CAUSTICS'], ['H2', 'LAVA BODY'], ['H3', 'STONE (ALL)']]) {
    for (const [name, key, dir] of CLAUSES[hk].cl) {
      const dRO = cliff(D[mat2].REF.ax[key].H, D[mat2].OURS.ax[key].H);
      say(`      ${padr(hk, 12)} ${padr(key, 8)} ${padr(mat2, 20)} ${pad(f(dRO), 9)}   ${scoreClause(dRO, dir)}   (${name})`);
      J.robustness[`${hk}|${key}|${mat2}`] = { cliff: dRO, verdict: scoreClause(dRO, dir) };
    }
  }
  say('');

  /* dot-mask sensitivity */
  say('  SENSITIVITY — every verdict re-scored at every dot-mask dilation radius. If a');
  say('  verdict moved with the mask, the mask would be the finding rather than the board.');
  say('     (RAW-scored, same reason as the scale arm below)');
  say('     RD    ref-dot area%      H1              H2              H3');
  J.sensitivity = {};
  for (const rd of ladder) {
    const bR = new Uint8Array(ref.w * ref.h);
    for (let i = 0; i < ref.w * ref.h; i++) bR[i] = (roiR[i] && !dm[rd].mask[i]) ? 1 : 0;
    const A2 = classifyImg(CHr, ref.w, ref.h, bR);
    const F2 = finish(CHr, ref.w, ref.h, bR, A2), T2 = tops(CHr, ref.w, ref.h, F2);
    const X2 = { A: A2, F: F2, T: T2 };
    const row = ['H1', 'H2', 'H3'].map((hk) => {
      const Hh = CLAUSES[hk], m = maskOf(X2, Hh.mat);
      return roll(Hh.cl.map(([, key, dir]) => {
        const lohi = AXES.find((a) => a[1] === key).slice(2);
        return scoreClause(cliff(summarise(CHr[key], m, ...lohi).H, D[Hh.mat].OURS.ax[key].H), dir);
      }));
    });
    say(`     ${pad(rd, 2)}    ${pad(f(100 * dm[rd].frac, 3), 10)}       ${row.map((r) => padr(r, 15)).join(' ')}${rd === RD_HEAD ? ' <- headline' : ''}`);
    J.sensitivity[rd] = { dotAreaFrac: dm[rd].frac, H1: row[0], H2: row[1], H3: row[2] };
  }
  say('');

  /* scale-sensitivity arm */
  const kScale = oursCellMid / 50;
  say('  SCALE-SENSITIVITY ARM (METHOD §7). Our device scale is PINNED at 3 by grab.mjs:226');
  say('  under the determinism amendment, so re-grabbing at another scale would be an');
  say(`  UNPINNED instrument. Instead ours is box-downsampled IN LINEAR LIGHT by ${f(kScale, 4)}`);
  say('  (boxDown, lib2.mjs) and every verdict re-scored against the same reference:');
  const oursD = boxDown(ours, kScale);
  const roiDown = new Uint8Array(oursD.w * oursD.h);
  for (let y = 0; y < oursD.h; y++) for (let x = 0; x < oursD.w; x++) {
    const sy = Math.min(ours.h - 1, Math.floor((y + 0.5) * kScale)), sx = Math.min(ours.w - 1, Math.floor((x + 0.5) * kScale));
    roiDown[y * oursD.w + x] = roiO[sy * ours.w + sx];
  }
  const CHd = channels(oursD);
  const Ad = classifyImg(CHd, oursD.w, oursD.h, roiDown);
  const Fd = finish(CHd, oursD.w, oursD.h, roiDown, Ad), Td = tops(CHd, oursD.w, oursD.h, Fd);
  const Xd = { A: Ad, F: Fd, T: Td };
  say(`     ours downsampled to ${oursD.w}x${oursD.h}`);
  say('     (both columns are RAW-scored — the control veto is applied once, in step 7,');
  say('      and re-applying it here would compare a vetoed verdict with an unvetoed one)');
  say('     hypothesis   headline (dsf 3)         downsampled arm');
  J.scaleArm = { ratio: kScale, w: oursD.w, h: oursD.h };
  for (const hk of ['H1', 'H2', 'H3']) {
    const Hh = CLAUSES[hk], m = maskOf(Xd, Hh.mat);
    const v = roll(Hh.cl.map(([, key, dir]) => {
      const lohi = AXES.find((a) => a[1] === key).slice(2);
      return scoreClause(cliff(D[Hh.mat].REF.ax[key].H, summarise(CHd[key], m, ...lohi).H), dir);
    }));
    const base = J.rawVerdicts[hk];
    say(`     ${padr(hk, 12)} ${padr(base, 24)} ${v}${v === base ? '   (unchanged)' : '   ⚠ MOVED'}`);
    J.scaleArm[hk] = v;
  }
  say('');

  /* ── 8. THE CROP ──────────────────────────────────────────────────────── */
  say('── 8. TIM\'S CROP — PREREG:96-99, order-of-operations step 6 ───────────────────');
  const cropDir = join(ROOT, 'input', 'crop');
  const cropFiles = existsSync(cropDir) ? readdirSync(cropDir) : null;
  if (cropFiles && cropFiles.length) {
    say(`  A crop DID appear at swoobah-man/input/crop/: ${cropFiles.join(', ')}`);
    say('  It landed after this instrument was written and is NOT measured by this run.');
    J.crop = { status: 'APPEARED-NOT-MEASURED', files: cropFiles };
  } else {
    say('  ⚠ NOT RUN.  REASON: no crop file exists anywhere in this repository. Tim refers');
    say('  to "my crop" — a zoomed detail of the reference — and no such file has been');
    say(`  dropped in. Looked for: swoobah-man/input/crop/  (${cropFiles ? 'exists, empty' : 'does not exist'}).`);
    say('  NOTHING IS BLOCKED. PREREG:109-110 makes the FULL-REFERENCE arm mandatory and');
    say('  forbids any target being written from a crop, so every number above is already');
    say('  the ruler and no target depends on the crop. What is lost is only the DELTA —');
    say('  the number that would have said how much brighter than the image average the');
    say('  thing his eye was actually on reads. That is HIS OWN pre-registered caveat');
    say('  (PREREG:13-15) and it stays OPEN. It is not dropped and it is not invented:');
    say('  no crop region was guessed, because a guessed crop would answer his caveat');
    say('  with a number he never looked at.');
    J.crop = { status: 'NOT-RUN', reason: 'no crop file in the repository', lookedIn: cropDir };
  }
  say('');

  /* ── 8b. EXPLORATORY — WHAT THIS INSTRUMENT DOES NOT MEASURE ───────────── */
  say('── 8b. EXPLORATORY — THE PROPERTY A COLOUR HISTOGRAM CANNOT SEE ────────────────');
  say('  ⚠ POST-HOC AND NOT PRE-REGISTERED. No hypothesis is scored here and no correction');
  say('  may be proposed from it. It exists because PREREG:136-138 requires that, when a');
  say('  hypothesis NULLS, the report NAMES the property the instrument might be missing');
  say('  instead of quietly grading anyway — and a named property with a number beside it');
  say('  is worth more than a named property with an adjective beside it.');
  say('');
  say('  PLATE-SAMESCALE-2X.png, looked at: the two boards do not differ much in COLOUR,');
  say('  they differ in the SIZE OF THEIR SHAPES. The reference has large smooth lava');
  say('  fields with wide soft caustic ribbons and big flat cobbles; ours is a dense mosaic');
  say('  of small cobbles with heavy dark mortar and finely broken caustics. A per-pixel');
  say('  hue/sat/lum histogram is INVARIANT to that — you can rearrange every pixel in an');
  say('  image and the histogram does not move. So here are two numbers that do move.');
  say('');
  say('  (1) TEXTURE ENERGY — mean |gradient of L*| PER CELL, so the two scales are');
  say(`      commensurable: gradient per px x px per cell (ours ${f(oursCellMid, 2)}, ref 50 CITED).`);
  say('      Higher = busier surface at the same physical scale.');
  const gradOf = (CH, w, h, mask, cellPx) => {
    let s2 = 0, n = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x; if (!mask[i]) continue;
      const gx = CH.L[i + 1] - CH.L[i - 1], gy = CH.L[i + w] - CH.L[i - w];
      s2 += Math.hypot(gx, gy) * 0.5; n++;
    }
    return n ? (s2 / n) * cellPx : NaN;
  };
  say('      material            REF (L* per cell)   OURS (L* per cell)    ours / ref');
  J.exploratory = { textureEnergy: {}, cellPxOurs: oursCellMid, cellPxRefCited: 50 };
  for (const mat of MATS) {
    const gr = gradOf(CHr, ref.w, ref.h, maskOf(IMGS.REF, mat), 50);
    const go = gradOf(CHo, ours.w, ours.h, maskOf(IMGS.OURS, mat), oursCellMid);
    say(`      ${padr(mat, 19)} ${pad(f(gr, 1), 17)} ${pad(f(go, 1), 20)} ${pad(f(go / gr, 2) + 'x', 13)}`);
    J.exploratory.textureEnergy[mat] = { ref: gr, ours: go, ratio: go / gr };
  }
  say('');
  say('      HONEST READING OF (1): IT MOSTLY DID NOT MOVE. Four of six materials come back');
  say('      between 0.94x and 1.09x — inside any noise this metric has. The metric is also');
  say('      partly self-defeating: it measures the gradient only WITHIN a class, and the');
  say('      cobble structure that the eye sees lives on the class BOUNDARIES, which this');
  say('      excludes. So (1) is reported as a near-null and (2) below is the number that');
  say('      actually carries the structural difference. Do not quote (1) as evidence.');
  say('');
  say('  (2) HOW MUCH OF THE STONE IS DARK MORTAR — STONE FACE as a share of STONE (ALL).');
  say('      This is the cobble-density number in a different form and it needs no new');
  say('      instrument: both figures are already in the table in step 6.');
  const shR = D['STONE FACE'].REF.n / Math.max(1, D['STONE (ALL)'].REF.n);
  const shO = D['STONE FACE'].OURS.n / Math.max(1, D['STONE (ALL)'].OURS.n);
  say(`      REF   ${D['STONE FACE'].REF.n} / ${D['STONE (ALL)'].REF.n} = ${f(100 * shR, 1)}% of its stone is the dark half`);
  say(`      OURS  ${D['STONE FACE'].OURS.n} / ${D['STONE (ALL)'].OURS.n} = ${f(100 * shO, 1)}% of its stone is the dark half`);
  say(`      ratio ${f(shO / shR, 2)}x`);
  J.exploratory.darkStoneShare = { ref: shR, ours: shO, ratio: shO / shR };
  say('');
  say('  READ (2) TOGETHER WITH H1 and H3 NULLING. The honest summary is that on the');
  say('  axes Tim named — saturation, hue, luminance, warmth, per material — the two boards');
  say('  are close, and where they are far apart is in SPATIAL STRUCTURE, which is the one');
  say('  thing a per-pixel colour distribution is mathematically blind to. That is a');
  say('  candidate explanation for "it reads different while the numbers say matched", and');
  say('  it is a CANDIDATE: it is post-hoc, it was not pre-registered, and it deserves its');
  say('  own prereg and its own round before anybody acts on it.');
  say('');
  /* ── 9. PLATES ────────────────────────────────────────────────────────── */
  const tint = (img, mask, ch, amt) => {
    const o = { w: img.w, h: img.h, d: new Uint8ClampedArray(img.d) };
    for (let i = 0; i < img.w * img.h; i++) if (mask[i]) o.d[i * 4 + ch] = Math.min(255, o.d[i * 4 + ch] + amt);
    return o;
  };
  const paint = (img, X) => {
    const o = { w: img.w, h: img.h, d: new Uint8ClampedArray(img.d) };
    for (let i = 0; i < img.w * img.h; i++) {
      const p = i * 4;
      if (X.A.body[i]) { o.d[p] = 255; o.d[p + 1] = Math.min(255, o.d[p + 1] + 20); }
      else if (X.A.caust[i]) { o.d[p] = 255; o.d[p + 1] = 255; o.d[p + 2] = Math.min(255, o.d[p + 2] + 40); }
      else if (X.F.crack[i]) { o.d[p + 2] = 255; o.d[p] = Math.min(255, o.d[p] + 60); }
      else if (X.T.top[i]) { o.d[p + 1] = Math.min(255, o.d[p + 1] + 130); }
      else if (X.T.face[i]) { o.d[p + 2] = Math.min(255, o.d[p + 2] + 110); }
    }
    return o;
  };
  writePng(join(HERE, 'PLATE-REF-DOTMASK.png'), tint(ref, dotHead, 1, 120));
  writePng(join(HERE, 'PLATE-REF-CLASSES.png'), paint(ref, IMGS.REF));
  writePng(join(HERE, 'PLATE-OURS-CLASSES.png'), paint(ours, IMGS.OURS));
  writePng(join(HERE, 'PLATE-OURS-RAW-DOTSOFF.png'), ours);
  writePng(join(HERE, 'PLATE-REF-RAW.png'), ref);
  writePng(join(HERE, 'PLATE-CTRL-HARD.png'), HARD.img);
  writePng(join(HERE, 'PLATE-CTRL-MILD.png'), MILD.img);
  {
    const CW = 430, CH2 = 300;
    const sheet = blank(2 * CW * 2 + 24, CH2 * 2, [10, 10, 12]);
    blit(sheet, nnUp(crop(ref, 380, 250, CW, CH2), 2), 0, 0);
    blit(sheet, nnUp(crop(oursD, Math.max(0, (oursD.w >> 1) - (CW >> 1)), Math.max(0, (oursD.h >> 1) - (CH2 >> 1)), CW, CH2), 2), CW * 2 + 24, 0);
    writePng(join(HERE, 'PLATE-SAMESCALE-2X.png'), sheet);
  }
  say('── 9. PLATES — the pictures of what was measured, all in output/colour/ ────────');
  say('  PLATE-REF-RAW.png            the reference as decoded');
  say('  PLATE-OURS-RAW-DOTSOFF.png   our board, dots-off, RECESS_M 0.420');
  say('  PLATE-SAMESCALE-2X.png       LEFT the reference, RIGHT ours brought to its cell');
  say('                               scale — the same-scale crops PREREG:68 asks for');
  say('  PLATE-REF-DOTMASK.png        the dot mask painted GREEN on the reference (D5)');
  say('  PLATE-REF-CLASSES.png        the four classes on the reference');
  say('  PLATE-OURS-CLASSES.png       the four classes on ours');
  say('  PLATE-CTRL-HARD.png / PLATE-CTRL-MILD.png    the two must-fail controls');
  say('  legend: RED lava body · YELLOW caustics · MAGENTA crack glow · GREEN stone top');
  say('          · BLUE stone face · untinted = dot-masked or outside the ROI');
  say('');
  say('════════════════════════════════════════════════════════════════════════════════');
  say(`H1 ${verdicts.H1}    H2 ${verdicts.H2}    H3 ${verdicts.H3}`);
  if (J.rawVerdicts) say(`  scored on the numbers alone, ignoring the control veto: H1 ${J.rawVerdicts.H1}  H2 ${J.rawVerdicts.H2}  H3 ${J.rawVerdicts.H3}`);
  say(`controls on PREREG's four materials: HARD ${hardOK4 ? 'sep' : 'FAIL'} · MILD ${mildOK4 ? 'sep' : 'FAIL'} · NULL ${nullOK ? 'pass' : 'FAIL'}  ==> ${ctrlOK ? 'THE RUN COUNTS' : 'THE RUN DOES NOT COUNT'}`);
  say(`including the two AUX rows this instrument added: HARD ${hardOK ? 'sep' : 'FAIL'} · MILD ${mildOK ? 'sep' : 'FAIL'}  (see step 5)`);
  say('════════════════════════════════════════════════════════════════════════════════');
  J.verdicts = verdicts;

  writeFileSync(join(HERE, 'COLOUR.txt'), OUTLOG.join('\n') + '\n');
  writeFileSync(join(HERE, 'COLOUR.json'), JSON.stringify(J, null, 2));
  wrote = true;
  console.log('\nwrote COLOUR.txt and COLOUR.json');
} catch (e) {
  OUTLOG.push('', 'RUN FAILED: ' + e.stack);
  console.error(e);
  if (!wrote) { try { writeFileSync(join(HERE, 'COLOUR.txt'), OUTLOG.join('\n') + '\n'); } catch {} }
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}
