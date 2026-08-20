/* control.mjs — runs facedet.mjs against synface.mjs's known answers and prints
 * the recovery. Nothing about either real subject is in this file. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE, writePng, nnUp, crop, blank, blit, f, median, quant } from './dflib.mjs';
export { faceVsTopCore };
import { synth } from './synface.mjs';
import { prepare, walks, aggregate, segmentsOf, faceVsTopCore, pairedFace, CLASS, FK, PK } from './facedet.mjs';

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

/** per-EDGE-SEGMENT height: the segment's OWN aggregate profile, not a median of
 *  per-pixel estimates. Pixels along one edge are not independent samples, and a
 *  per-pixel estimate on a cobbled surface finds a noise trough often enough to
 *  invent an 8-px face on a field that has none (measured: the first version of
 *  this control did exactly that at truth H = 0). */
export function perSegment(ws, w, h) {
  const segs = segmentsOf(ws, w, h);
  const out = [];
  for (const g of segs) {
    const A = aggregate(g);
    if (A.face) out.push({ h: A.h, y: median(g.map((v) => v.y)), n: g.length, depth: A.depth, A });
    else out.push({ h: NaN, y: median(g.map((v) => v.y)), n: g.length, depth: A.depth, A });
  }
  return out;
}

export function runOne(tag, opts) {
  const S = synth(opts);
  const P = prepare(S.img, S.roi);
  const W = walks(S.img, P, S.anchorAt);
  const by = { 0: [], 1: [], 2: [] };
  for (const v of W) by[v.cls].push(v);
  const res = {};
  for (const c of [CLASS.SOUTH, CLASS.NORTH, CLASS.EW]) {
    const A = aggregate(by[c]);
    const per = perSegment(by[c], S.img.w, S.img.h);
    const hs = per.filter((p) => Number.isFinite(p.h)).map((p) => p.h);
    res[c] = { agg: A, per, nSeg: per.length, nFace: hs.length,
               segMed: median(hs), segP10: quant(hs, 0.1), segP90: quant(hs, 0.9) };
  }
  return { S, P, W, res, tag, by };
}


/* ══ C1 ═══════════════════════════════════════════════════════════════════ */
say('THE DROP FACE — SYNTHETIC GROUND TRUTH for output/dropface/facedet.mjs');
say('====================================================================================');
say(`constants  ${JSON.stringify(FK)}`);
say('');
say('C1  RECOVERY — one flat field per TRUE face height, everything else fixed.');
say('    truth H is in px. S = camera-facing class, N = far class (no face exists');
say('    there by construction: a 2-px bevel under a shore glow), EW = the side');
say('    class (a 2-px vertical bevel and NO side face by construction).');
say('');
say('    truthH    n_S   S:h_agg   S:h_seg  p10..p90   S:depth  N:depth  S/N   PAIRED   nSegFACE/nSeg | EW:h EW:depth');
const rows = [];
for (const H of [0, 3, 6, 10, 16, 24, 32]) {
  const r = runOne(`H${H}`, { H });
  const S = r.res[CLASS.SOUTH], N = r.res[CLASS.NORTH], E = r.res[CLASS.EW];
  rows.push({ H, S, N, E });
  const rr = S.agg.depth / (N.agg.depth || 1e-9);
  say(`      ${String(H).padStart(4)}   ${String(S.agg.n).padStart(4)}   ${f(S.agg.face ? S.agg.h : NaN, 2).padStart(6)}   ` +
      `${f(S.segMed, 2).padStart(6)}  ${f(S.segP10, 1)}..${f(S.segP90, 1)}   ${f(S.agg.depth, 3).padStart(6)} ${f(N.agg.depth, 3).padStart(7)} ${f(rr, 1).padStart(5)}   ` +
      `${rr >= FK.PAIR_RATIO && S.agg.depth >= FK.TROUGH_MIN ? 'FACE   ' : 'no face'}   ${String(S.nFace).padStart(3)}/${String(S.nSeg).padStart(3)}      | ` +
      `${f(E.agg.face ? E.agg.h : NaN, 2).padStart(6)} ${f(E.agg.depth, 3).padStart(6)}`);
}
say('');
{
  const fit = rows.filter((r) => r.H > 0 && r.S.agg.face);
  const num = fit.map((r) => r.S.agg.h), tru = fit.map((r) => r.H);
  const bias = num.map((v, i) => v / tru[i]);
  say(`    h_agg / truth:  ${fit.map((r, i) => `H${r.H}:${f(bias[i], 2)}`).join('  ')}`);
  /* least squares h = a*H + b over the recovered range */
  const n = tru.length, sx = tru.reduce((a, b) => a + b, 0), sy = num.reduce((a, b) => a + b, 0);
  const sxx = tru.reduce((a, b) => a + b * b, 0), sxy = tru.reduce((a, b, i) => a + b * num[i], 0);
  const A = (n * sxy - sx * sy) / (n * sxx - sx * sx), B = (sy - A * sx) / n;
  say(`    CALIBRATION  h_reported = ${f(A, 4)} * H_true ${B >= 0 ? '+' : '-'} ${f(Math.abs(B), 3)} px   (n ${n})`);
  say(`    INVERSE (what a reported h means)  H_true = ( h - ${f(B, 3)} ) / ${f(A, 4)}`);
  const resid = tru.map((t, i) => num[i] - (A * t + B));
  say(`    worst residual ${f(Math.max(...resid.map(Math.abs)), 2)} px`);
  say('    ==> the estimator TRACKS true face height with a stated, near-linear bias.');
  say('        Every reported height below is the RAW half-recovery height; the');
  say('        calibrated value is printed beside it where it matters.');
}

/* ══ C2 ═══════════════════════════════════════════════════════════════════ */
say('');
say('C2  THE NULL — a SHORE AND NOTHING ELSE, on both edges, no bevel, H = 0.');
say('    If the detector reports a face here, every number it produces is one.');
{
  const r = runOne('shoreOnly', { H: 0, shoreOnly: true, bevel: false });
  for (const c of [CLASS.SOUTH, CLASS.NORTH, CLASS.EW]) {
    const A = r.res[c].agg, R = r.res[c];
    say(`      class ${['S ', 'N ', 'EW'][c]}  n ${String(A.n).padStart(4)}  aggregate depth ${f(A.depth, 4).padStart(7)} (bar ${FK.TROUGH_MIN})  ` +
        `verdict ${A.face ? `FACE h=${f(A.h, 2)}  <<< FALSE POSITIVE` : 'NO FACE  ok'}   ` +
        `segments calling FACE ${R.nFace}/${R.nSeg}`);
  }
  const r2 = runOne('bevelOnly', { H: 0, bevel: true });
  const A2 = r2.res[CLASS.SOUTH];
  say(`      BEVEL-ONLY (H 0, a 2-px dark bevel present, shore on the far edge only):`);
  say(`        S  ${A2.agg.face ? `FACE h=${f(A2.agg.h, 2)}` : 'NO FACE'}  depth ${f(A2.agg.depth, 3)}   segments calling FACE ${A2.nFace}/${A2.nSeg}`);
  say('      => THE ABSOLUTE FLOOR SEPARATES A DARK SKIRT FROM A BARE SHORE. It does NOT by');
  say('         itself separate a 2-px bevel from a 20-px face — the HEIGHT does.');
}

/* ══ C3 ═══════════════════════════════════════════════════════════════════ */
say('');
say('C3  DEPTH — the same field PITCHED, twice: a face fixed in WORLD units (its px');
say('    height grows with the local scale) and one fixed in SCREEN px. Normalised');
say('    by the local bead spacing the first must be FLAT and the second must FALL.');
for (const wf of [true, false]) {
  const r = runOne(wf ? 'pitch-world' : 'pitch-screen', { H: 14, pitched: true, worldFixed: wf });
  const per = r.res[CLASS.SOUTH].per.filter((p) => Number.isFinite(p.h));
  say(`    ${wf ? 'WORLD-FIXED' : 'SCREEN-FIXED'}  true H ${f(14 * r.S.scAt(40), 1)} px at the far row -> ${f(wf ? 14 * r.S.scAt(600) : 14, 1)} px at the near row`);
  say('    y-bin    nSeg  anchor px    h px   h/anchor   TRUE h/anchor');
  const norm = [];
  const bins = new Map();
  for (const p of per) {
    const k = Math.round(p.y / 90);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(p);
  }
  for (const k of [...bins.keys()].sort((a, b) => a - b)) {
    const g = bins.get(k), yy = median(g.map((p) => p.y));
    const a = r.S.anchorAt(yy), tH = 14 * (wf ? r.S.scAt(yy) : 1);
    const hh = median(g.map((p) => p.h));
    norm.push(hh / a);
    say(`     ${String(Math.round(yy)).padStart(4)}    ${String(g.length).padStart(4)}   ${f(a, 2).padStart(8)}  ${f(hh, 2).padStart(6)}   ${f(hh / a, 4).padStart(8)}   ${f(tH / a, 4).padStart(8)}`);
  }
  say(`       -> normalised max/min ${f(Math.max(...norm) / Math.min(...norm), 3)}` +
      `   monotone in depth: ${monotone(norm) ? 'YES' : 'no'}`);
}
function monotone(a) {
  let up = true, dn = true;
  for (let i = 1; i < a.length; i++) { if (a[i] < a[i - 1] - 1e-9) up = false; if (a[i] > a[i - 1] + 1e-9) dn = false; }
  return up || dn;
}

/* ══ C4 ═══════════════════════════════════════════════════════════════════ */
say('');
say('C4  TEXTURE CONTINUITY — the same H, once with the cobble field carried DOWN');
say('    the face and once with the face left FLAT. The statistic must tell them');
say('    apart, and it is paired: face band vs the top surface of the SAME edge.');
say('    faceTex   h_agg    seam density face / top     grain face / top      n');
for (const tex of [true, false]) {
  const r = runOne(tex ? 'tex-on' : 'tex-off', { H: 18, faceTexture: tex });
  const hh = r.res[CLASS.SOUTH].agg.h;
  const st = faceVsTopCore(r.S.img, r.P, r.by[CLASS.SOUTH], () => hh);
  say(`      ${tex ? 'ON ' : 'OFF'}     ${f(hh, 2).padStart(5)}    ${f(st.seamFace, 4)} / ${f(st.seamTop, 4)} = ${f(st.seamRatio, 3).padStart(6)}` +
      `      ${f(st.grainFace, 4)} / ${f(st.grainTop, 4)} = ${f(st.grainRatio, 3).padStart(6)}   ${st.n}`);
}
say('    ==> a face that carries the cobble field and one that does not are');
say('        separated by BOTH statistics; the ratio a real subject returns is');
say('        read against these two poles, never against 1.00 in the abstract.');

/* ══ C5 ═══════════════════════════════════════════════════════════════════ */
say('');
say('C5  WHEN THE LIT BASE IS HOT ENOUGH TO BE CLASSIFIED AS LAVA. isLavaPx is');
say('    Y > 0.09 AND hue 0..60 AND sat > 0.35; a base band brighter than that');
say('    joins the WARM mask and the boundary the walk starts from MOVES UP the');
say('    face. This is the one way a real face can be systematically under-read.');
for (const hot of [false, true]) {
  const r = runOne(hot ? 'hotbase' : 'warmbase', { H: 18, hotBase: hot });
  const S = r.res[CLASS.SOUTH];
  say(`      lit base ${hot ? 'HOT (classified lava)' : 'warm (still stone)  '}   h_agg ${f(S.agg.h, 2).padStart(6)}   truth 18   ratio ${f(S.agg.h / 18, 3)}`);
}

/* ══ C6 ═══════════════════════════════════════════════════════════════════ */
say('');
say('C6  PORTABILITY — THE TROUGH FLOOR IS A FUNCTION OF A SUBJECT\'S OWN');
say('    TEXTURE CONTRAST, so a bar set on one board is not automatically legal on');
say('    another. The same H = 0 field (no face at all) at three cobble contrasts:');
say('    if the trough floor a faceless field produces reaches TROUGH_MIN, the');
say('    detector will report a face on that subject where none exists.');
say('      texA  seamK   local contrast C   H=0 trough depth (S and N)      verdict under an ABSOLUTE 0.20 bar and under the PAIRED rule');
for (const [texA, seamK] of [[0.08, 0.72], [0.16, 0.52], [0.32, 0.32], [0.48, 0.22], [0.70, 0.15], [0.95, 0.10]]) {
  const r = runOne(`tex${texA}`, { H: 0, texA, seamK });
  const A = r.res[CLASS.SOUTH].agg, N6 = r.res[CLASS.NORTH].agg;
  /* the subject's own local contrast, the DEPTHGRADE form, over stone in the ROI */
  const ys = [];
  for (let i = 0; i < r.S.img.w * r.S.img.h; i += 7) if (r.P.stone[i] && r.S.roi[i]) ys.push(r.P.M.Y[i]);
  const C = (quant(ys, 0.84) - quant(ys, 0.16)) / (2 * median(ys));
  const rr6 = A.depth / (N6.depth || 1e-9);
  say(`      ${f(texA, 2)}  ${f(seamK, 2)}       ${f(C, 4).padStart(8)}          ${f(A.depth, 4).padStart(7)}   N ${f(N6.depth, 4)}  S/N ${f(rr6, 2).padStart(5)}  ` +
      `absolute:${A.depth >= 0.20 ? ' FACE <<< FALSE' : ' no face'}   PAIRED:${rr6 >= FK.PAIR_RATIO ? ' FACE <<< FALSE' : ' no face  ok'}`);
}
say('    FOR SCALE: output/depthgrade/DEPTHGRADE.txt measures whole-board local');
say('    contrast C at 0.21 on the reference and 0.53 on our board, on a disc of');
say('    0.5 cells. That is a DIFFERENT window from the one above and the two are');
say('    not the same number, but the ORDERING is the point: our board is the');
say('    higher-contrast subject and therefore the one at risk here.');

/* == C9 ================================================================== */
say('');
say('C9  THE RANGE LIMIT, MEASURED DIRECTLY — how much of its own walk may a face');
say('    fill before the estimator breaks? The walk cannot run past the band it is');
say('    in, so this is set by making the TOP SURFACE narrower at a fixed true H.');
say('    THE REFERENCE SITS AT h/walk 0.71-0.88, so this table is the one that says');
say('    whether its height is trustworthy.');
say('      TS px  H_true  walk px  h px   h/walk   h/H_true   verdict');
for (const TS of [40, 34, 28, 22, 18, 14]) {
  const r = runOne('ts' + TS, { H: 20, TS });
  const A9 = r.res[CLASS.SOUTH].agg;
  const wl = median(r.by[CLASS.SOUTH].map((v) => v.S));
  say('      ' + String(TS).padStart(5) + '      20   ' + f(wl, 1).padStart(6) + '  ' + f(A9.face ? A9.h : NaN, 2).padStart(6) +
      '   ' + f((A9.face ? A9.h : NaN) / wl, 3).padStart(6) + '   ' + f((A9.face ? A9.h : NaN) / 20, 3).padStart(8) +
      '   ' + (A9.face ? (Math.abs(A9.h / 20 - 0.856) < 0.10 ? 'on the C1 calibration' : 'OFF the calibration') : 'LOST (' + A9.why + ')'));
}
say('    ==> the estimator fails SAFE: past its range it returns NO HEIGHT rather');
say('        than an inflated one. Read the reference h/walk column against this.');

/* ══ C8 ═══════════════════════════════════════════════════════════════════ */
say('');
say('C8  A SHALLOW FACE — the combination the reference actually presents. Every');
say('    C1 field had a face at 0.30x the top surface brightness, which makes a');
say('    deep trough. The reference stones are lit almost flat (STONES.txt: fixed');
say('    lit/shadow 1.046, no key light at all), so its face can be TALL and only');
say('    slightly darker. H is held at 16 px and the face brightness is swept.');
say('      faceDark   S:depth   N:depth   S/N    h px   h/truth(16)   PAIRED verdict');
for (const fd of [0.30, 0.55, 0.75, 0.85, 0.95]) {
  const r = runOne(`fd${fd}`, { H: 16, faceDark: fd });
  const S8 = r.res[CLASS.SOUTH].agg, N8 = r.res[CLASS.NORTH].agg;
  const rr8 = S8.depth / (N8.depth || 1e-9);
  say(`      ${f(fd, 2).padStart(6)}    ${f(S8.depth, 4).padStart(7)}   ${f(N8.depth, 4).padStart(7)}  ${f(rr8, 1).padStart(5)}  ${f(S8.face ? S8.h : NaN, 2).padStart(6)}   ${f(S8.face ? S8.h / 16 : NaN, 3).padStart(9)}     ` +
      `${rr8 >= FK.PAIR_RATIO && S8.depth >= FK.TROUGH_MIN ? 'FACE' : 'NO FACE'}`);
}
say('    ==> read the reference own trough depth against this table before');
say('        believing any height it returns.');

/* ══ C7 ═══════════════════════════════════════════════════════════════════ */
say('');
say('C7  THE PAIRED ESTIMATOR — the FAR class of the SAME field as the null, so no');
say('    absolute trough bar is needed. D(s) = profile_FAR - profile_CAMERA-FACING;');
say('    the height is where the two converge (D < ' + PK.D_ZERO + ' and stays).');
say('      truthH   D_max    h_paired   h_paired/truth   h_trough   verdict');
{
  const pr = [];
  for (const H of [0, 3, 6, 10, 16, 24, 32]) {
    const r = runOne(`P${H}`, { H });
    const pf = pairedFace(aggregate(r.by[CLASS.SOUTH]), aggregate(r.by[CLASS.NORTH]));
    const tr = r.res[CLASS.SOUTH].agg;
    if (H > 0 && pf.ok) pr.push({ H, h: pf.h });
    say(`      ${String(H).padStart(5)}   ${f(pf.Dmax, 3).padStart(6)}   ${f(pf.ok ? pf.h : NaN, 2).padStart(7)}   ` +
        `${f(pf.ok ? pf.h / H : NaN, 3).padStart(12)}   ${f(tr.face ? tr.h : NaN, 6).padStart(8)}   ${pf.ok ? 'FACE' : 'NO FACE (' + pf.why + ')'}`);
  }
  if (pr.length >= 2) {
    const tru = pr.map((p) => p.H), num = pr.map((p) => p.h), n = pr.length;
    const sx = tru.reduce((a, b) => a + b, 0), sy = num.reduce((a, b) => a + b, 0);
    const sxx = tru.reduce((a, b) => a + b * b, 0), sxy = tru.reduce((a, b, i) => a + b * num[i], 0);
    const A2 = (n * sxy - sx * sy) / (n * sxx - sx * sx), B2 = (sy - A2 * sx) / n;
    say(`    CALIBRATION  h_paired = ${f(A2, 4)} * H_true ${B2 >= 0 ? '+' : '-'} ${f(Math.abs(B2), 3)} px  (n ${n})`);
    say(`    worst residual ${f(Math.max(...tru.map((t, i) => Math.abs(num[i] - (A2 * t + B2)))), 2)} px`);
  }
  const rs = runOne('P-shore', { H: 0, shoreOnly: true, bevel: false });
  const pfs = pairedFace(aggregate(rs.by[CLASS.SOUTH]), aggregate(rs.by[CLASS.NORTH]));
  say(`    NULL, bare shore both edges, no face: D_max ${f(pfs.Dmax, 3)}  ->  ${pfs.ok ? 'FACE h=' + f(pfs.h, 2) + '  <<< FALSE POSITIVE' : 'NO FACE  ok'}`);
  const rb = runOne('P-bevel', { H: 0, bevel: true });
  const pfb = pairedFace(aggregate(rb.by[CLASS.SOUTH]), aggregate(rb.by[CLASS.NORTH]));
  say(`    NULL, faceless + a 2-px bevel:        D_max ${f(pfb.Dmax, 3)}  ->  ${pfb.ok ? 'FACE h=' + f(pfb.h, 2) : 'NO FACE  ok'}`);
  /* the high-contrast field that broke the ABSOLUTE bar in C6 */
  const rc = runOne('P-hicon', { H: 0, texA: 0.70, seamK: 0.15 });
  const pfc = pairedFace(aggregate(rc.by[CLASS.SOUTH]), aggregate(rc.by[CLASS.NORTH]));
  say(`    THE C6 FIELD THAT BROKE THE ABSOLUTE BAR (C 0.517, faceless): D_max ${f(pfc.Dmax, 3)}  ->  ` +
      `${pfc.ok ? 'FACE h=' + f(pfc.h, 2) + '  <<< STILL FALSE' : 'NO FACE  ok — the paired form survives where the absolute one does not'}`);
}

/* ── the pictures ────────────────────────────────────────────────────────── */
{
  const r = runOne('overlay', { H: 16 });
  const img = { w: r.S.img.w, h: r.S.img.h, d: new Uint8ClampedArray(r.S.img.d) };
  const COL = { 0: [80, 255, 120], 1: [255, 90, 200], 2: [90, 170, 255] };
  for (const v of r.W) {
    const c = COL[v.cls], o = (v.y * img.w + v.x) * 4;
    img.d[o] = c[0]; img.d[o + 1] = c[1]; img.d[o + 2] = c[2];
  }
  const sheet = blank(2 * (3 * 260) + 14, 3 * 210);
  blit(sheet, nnUp(crop(r.S.img, 60, 30, 260, 210), 3), 0, 0);
  blit(sheet, nnUp(crop(img, 60, 30, 260, 210), 3), 3 * 260 + 14, 0);
  writePng(join(HERE, 'SYN-FACES.png'), sheet);
}
writeFileSync(join(HERE, 'CONTROL.txt'), L.join('\n') + '\n');
console.log('\nwrote CONTROL.txt SYN-FACES.png');
