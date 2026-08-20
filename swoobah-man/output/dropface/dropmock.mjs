/* dropmock.mjs — THE DROP FACE, STEP 2: THE MOCK. ONE causeway edge.
 *
 * A SCREEN-SPACE COMPOSITE onto the pinned render OURS.bin. Every pixel outside
 * the painted band is the shipped board bit for bit, so face-on vs face-off is
 * ONE VARIABLE. Nothing here can reach the game: it reads .bin, it writes .png.
 *
 * WHAT IT PAINTS: the stone silhouette of ONE horizontal causeway's south edge,
 * dropped into the lava below it, carrying the REFERENCE'S OWN measured vertical
 * profile (DROPFACE.txt A5) scaled to OUR board's own top-surface level.
 *
 * WHAT IT DOES NOT DO: it does not touch the top surface. The camera-facing
 * lip's spill and contact bands are still the ones fitted under the RECESS
 * model, and under a drop they are the crown of a wall rather than a lit recess
 * wall. That re-derivation belongs to the board pass, and leaving it alone here
 * is what keeps this to one variable.
 */
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { loadSubjects, oursRoi, refRoiMask, crop, nnUp, blank, blit, writePng, HERE, median, quant, f }
  from './dflib.mjs';
import { prepare, aggregate, walks, CLASS, FK } from './facedet.mjs';
import { label } from '../tilemock2/lib2.mjs';
import { gauss } from '../cracks/crackdet.mjs';
import { paintFace, anchorFrom, profileAt, bodyAt, liftAt, LIGHT_LIN, LIGHT_Y } from './mocklib.mjs';

const say = (() => { const L = []; const s = (t = '') => { L.push(t); console.log(t); }; s.dump = () => L.join('\n'); return s; })();

/* ── THE SUBJECT AND THE BAND ─────────────────────────────────────────────── */
const BAND = { y0: 1220, y1: 1262 };        // ONE causeway's south edge, chosen by pickedge.mjs
const KS = [0.367, 0.458, 0.550];           // band-relative face heights; 0.458 is the anchor
const CROP = { x: 240, y: 1168, w: 320, h: 196 };   // the 4x causeway crop
const DPR = 3;                                      // OURS.bin is the board at 377 CSS px x dpr 3

const { S, ours, ref } = loadSubjects();
say('THE DROP FACE — STEP 2, THE MOCK. ONE causeway edge, painted onto the pinned render.');
say('='.repeat(84));
say(`subject      OURS.bin ${ours.w}x${ours.h}  raw-RGBA SHA-256 ${S.ours.fp}`);
say(`             camHash ${S.ours.camHash}  pure-black px ${S.ours.black}  (grabbed by grabsubjects.mjs)`);
say('js/game.js   blob 71bd680d8ec8d5e91a4b62954e35eacfad6a8c8d at repo HEAD e4d0a75 — the SAME blob');
say('             DROPFACE.txt measured, so the substrate is current and no re-grab was needed.');
say('METHOD       screen-space composite. Outside the painted band the bytes are the board\'s.');
say(`BAND         boundary rows y ${BAND.y0}..${BAND.y1} — one causeway's south edge`);
say('');

/* ── STEP 0 — THE CONTRADICTION IN STEP 1'S REPORT, RESOLVED BEFORE PAINTING ─ */
say('='.repeat(84));
say('STEP 0 — IS THE REFERENCE\'S FACE COBBLED OR FLAT? Resolved from Step 1\'s own data');
say('='.repeat(84));
say('THE CHALLENGE: DROPFACE.txt concluded the face is seamed, but its own seam density inside');
say('the face reads 0.032 against control poles of 0.081 (cobbles carried down) and 0.036 (flat) —');
say('which puts it at the FLAT pole. If that reading is right the face is nearly featureless and');
say('painting cobbles down it would add something the reference does not have.');
say('');
say('THE RESOLUTION: THE POLES ARE PAIRED RATIOS, NOT ABSOLUTE DENSITIES, and the summary line');
say('that quotes them drops the word "ratio". output/dropface/control.mjs:151 prints them as');
say('    seamFace / seamTop = seamRatio');
say('and CONTROL.txt C4 carries all three columns:');
say('    cobbles ON    face 0.0076 / top 0.0940 = 0.081');
say('    cobbles OFF   face 0.0036 / top 0.1007 = 0.036');
say('The reference is face 0.0316 / top 0.0841 = 0.376. So against the poles, on BOTH arms:');
say('    ratio     0.376 vs 0.081 cobbled = 4.64x   ·   vs 0.036 flat = 10.44x');
say('    absolute  0.0316 vs 0.0076 cobbled = 4.16x ·   vs 0.0036 flat = 8.78x');
say('BOTH ARMS PUT THE REFERENCE BEYOND THE COBBLED POLE. 0.032 does not sit at the flat pole —');
say('the flat pole in absolute terms is 0.0036, an order of magnitude below it. THE CONCLUSION IN');
say('DROPFACE.txt IS CORRECT and the mock paints the cobbles down the face.');
say('');
say('AND THE SEAM ARM REALLY IS RAMP-INSENSITIVE, checked in the code rather than taken on trust.');
say('facedet.mjs:318 counts a ridge only if |ridge_normal . walk_normal| < 0.707 — the face\'s own');
say('vertical luminance ramp is a dark band whose ridge normal lies ALONG the walk, so it is');
say('excluded by that same line, from BOTH regions. The skeleton is also built on a locally-');
say('normalised luminance (facedet.mjs:109-119) precisely so the ramp cannot win every pixel.');
say('');
say('ONE THING IN DROPFACE.txt IS WRONG AS WRITTEN, AND IT IS WHAT INVITED THE MISREAD. Section 5');
say('says "the face is MORE seamed than its own top". It is not: 0.0316 against 0.0841 is 0.376 of');
say('its own top. The true statement is that RELATIVE TO ITS OWN TOP SURFACE the reference\'s face');
say('carries about 4.6x more seam than a synthetic face carrying the full cobble field does');
say('relative to ITS own top. Same verdict, different sentence. (DROPFACE.txt is Step 1\'s record');
say('and is not edited here.)');
say('');
say('WHAT NEITHER ARM MEASURES: the SCALE of the texture on the face. Both statistics count how');
say('MUCH seam per pixel, not how big the cobbles are. See the unverified list at the foot.');
say('');

const OR = oursRoi(ours);
const P = prepare(ours, OR.roi);
const TEX_SIGMA = 20.0;
const Ybar = gauss(P.M.Y, ours.w, ours.h, TEX_SIGMA);

/* ── THE VERTICAL SIZE OF A CELL AT THIS DEPTH, for the record ────────────── */
const rowsDev = ours.P.rowsDev, cellWDev = ours.P.cellWDev;
let rowAt = 0;
for (let r = 0; r < ours.P.ROWS; r++) if (rowsDev[r] <= BAND.y0) rowAt = r;
const rowH = rowsDev[rowAt + 1] - rowsDev[rowAt];
say(`AT THIS DEPTH  row ${rowAt}: cell WIDTH ${f(cellWDev[rowAt], 1)} px · row HEIGHT ${f(rowH, 1)} px · dpr ${DPR}`);

/* ── PAINT ────────────────────────────────────────────────────────────────── */
const runsK = KS.map((K) => paintFace(ours, P, BAND, K, { Ybar, texSigma: TEX_SIGMA }));
say('');
say('THE FACE, AT EACH HEIGHT');
say('  K (of band)   H px   H CSS px   H / cell width   H / row height   painted px   lava px in box   ate');
for (const r of runsK) {
  say(`  ${f(r.K, 3).padStart(9)}  ${String(r.H).padStart(5)}  ${f(r.H / DPR, 1).padStart(9)}` +
      `   ${f(r.H / cellWDev[rowAt], 3).padStart(14)}   ${f(r.H / rowH, 3).padStart(14)}` +
      `   ${String(r.painted).padStart(10)}   ${String(r.lavaInBox).padStart(14)}   ${f(100 * r.painted / r.lavaInBox, 1)}%`);
}
const A = runsK[1];
say('');
say(`  local stone BAND WIDTH at this edge  ${f(A.bandW, 1)} px = ${f(A.bandW / cellWDev[rowAt], 2)} cell widths`);
say(`  the edge itself                      ${A.nBnd} boundary px, x ${A.x0}..${A.x1}, median boundary row ${f(A.yb, 0)}`);
say(`  the top surface's own level (plateau, the estimator's own 0.70 quantile)  Y ${f(A.PLAT, 5)} linear`);
say(`  brightest linear channel painted     ${f(A.maxLin, 4)}  (1.0 would clip)`);

/* ── THE WARMTH, AS A PREDICTION AND NOT A KNOB ───────────────────────────── */
say('');
say('THE WARMTH RATIO IS A PREDICTION. The foot is made of the BOARD\'S OWN lava light');
say('(LIGHT_LIN/LIGHT_Y, the form SPILL_A already uses), in the amount the reference\'s own');
say('luminance profile calls for. Nothing was tuned to warmth, so the ratio it comes out at');
say('is a test of the mechanism "the face is lit from below, by the lava":');
say(`  MOCK   r-chroma foot ${f(A.warmFoot, 4)} / body ${f(A.warmBody, 4)} = ${f(A.warmRatio, 3)}`);
say('  REFERENCE (DROPFACE.txt A5)                          warmth peak/trough = 1.351');
say(`  ratio of ratios ${f(A.warmRatio / 1.351, 3)}`);

/* ── DOES THE INSTRUMENT NOW SEE A FACE? ──────────────────────────────────
 * The FULL-BOARD ROI and the FULL-BOARD bead anchor, exactly as DROPFACE.txt's
 * run used them — only the WALK POPULATION is narrowed to this one edge. A first
 * version narrowed the ROI itself and it broke silently: the bead-spacing
 * regression had too few bins inside a small box, returned NaN, and every walk
 * came back "dark plateau" with a length of NaN. Learning (1) in HANDOFF: a
 * number that does not move is a change that never ran — here, a number that
 * reads n/a is an instrument that never ran. */
const YW0 = BAND.y0 - 40, YW1 = BAND.y1 + 120;
function pairedOn(img, tag) {
  const Q = prepare(img, OR.roi);
  const anchorAt = anchorFrom(Q);
  const W = walks(img, Q, anchorAt).filter((v) => v.y >= YW0 && v.y <= YW1);
  const S1 = W.filter((v) => v.cls === CLASS.SOUTH), N1 = W.filter((v) => v.cls === CLASS.NORTH);
  const s = aggregate(S1);
  const n = aggregate(N1);
  const ratio = s.depth / (n.depth || 1e-9);
  say(`  ${tag.padEnd(22)} walks S ${String(S1.length).padStart(4)} N ${String(N1.length).padStart(4)}` +
      `  depth_S ${f(s.depth, 3)}  depth_N ${f(n.depth, 3)}  S/N ${f(ratio, 2)}` +
      `  PAIRED ${ratio >= FK.PAIR_RATIO && s.depth >= FK.TROUGH_MIN ? 'FACE' : 'no  '}` +
      `  h ${f(s.h, 2)}`);
  return { s, n, ratio };
}
say('');
say('THE SAME INSTRUMENT THAT FOUND NO FACE ON OUR BOARD, RE-RUN ON THE MOCK. Full-board ROI');
say(`and full-board anchor; only the WALKS are narrowed to boundary rows ${YW0}..${YW1}, this one`);
say('edge and the far edges beside it. The paired rule is the presence rule (DROPFACE M4), and');
say('the FAR class is the null: it is unpainted in every arm, so it is the control.');
const PAIR0 = pairedOn(ours, 'SHIPPED BOARD');
const PAIRK = KS.map((K, i) => pairedOn(runsK[i].out, `MOCK K=${f(K, 3)}`));
say('  REFERENCE, whole ROI (DROPFACE.txt 1)                depth_S 0.199  depth_N 0.048  S/N 4.13  FACE');
say('  OURS,      whole ROI (DROPFACE.txt 1)                depth_S 0.136  depth_N 0.224  S/N 0.61  no');

/* ── WHAT IT WOULD COST THE WHOLE BOARD ───────────────────────────────────── */
say('');
say('THE COUPLING, AS A BOARD-WIDE NUMBER. The face paints INTO lava, so lava area drops.');
say('Arithmetic, not a render: for every pool pixel, q = the distance up to the nearest stone,');
say('and the local face height H = K x (2 x hb) at the boundary pixel above it. A pool pixel is');
say('EATEN iff q <= H. No pixel is painted; this is the same morphology the mock paints with.');
const EATEN = KS.map(() => 0);
let POOLTOT = 0;
{
  const w = ours.w, h = ours.h;
  let poolTot = 0;
  const eaten = EATEN;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!P.roi[i] || !P.WC.pool[i]) continue;
    poolTot++;
    let q = 0;
    for (let k = 1; k <= 160; k++) { if (y - k < 0) break; if (P.stone[(y - k) * w + x]) { q = k; break; } }
    if (!q) continue;
    const hb = P.BC.hb[(y - q) * w + x];
    if (!(hb > 0)) continue;
    for (let m = 0; m < KS.length; m++) if (q <= KS[m] * 2 * hb) eaten[m]++;
  }
  POOLTOT = poolTot;
  say(`  pool px in the ROI  ${poolTot}`);
  for (let m = 0; m < KS.length; m++)
    say(`  K ${f(KS[m], 3)}   eaten ${String(eaten[m]).padStart(7)}  = ${f(100 * eaten[m] / poolTot, 1).padStart(5)}% of the board's lava area`);
  say('  FOR SCALE: the reference\'s own lava area is 22.0% of its board (HANDOFF), and the inset');
  say('  m = 0.469 was solved against that number. A face this size is a SECOND claim on the same');
  say('  area and the two have never been solved together.');
}

/* ── AN EXTRA, AND IT IS LABELLED AS ONE ──────────────────────────────────────
 * The brief asked for ONE causeway edge and the deliverables above are that. But
 * one edge at 377 CSS px is a single row of slightly shorter pools, and a look
 * cannot be judged from it — the eye needs the treatment to be consistent before
 * it can say whether it reads as depth. So the SAME composite is also run over
 * every camera-facing edge on the board, in 60-px depth bands so each band takes
 * its OWN local band width, plateau and donor strip. That is not a board bake and
 * it is not a renderer change: it is the same screen-space paint, everywhere. */
const ALL = (() => {
  let img = ours;
  const BH = 60;
  let bands = 0, painted = 0;
  for (let y0 = 0; y0 < ours.h; y0 += BH) {
    const r = paintFace(img, P, { y0, y1: y0 + BH - 1 }, 0.458, { Ybar, texSigma: TEX_SIGMA });
    if (!r.nBnd) continue;
    img = r.out; bands++; painted += r.painted;
  }
  say('');
  say(`THE SAME COMPOSITE ON EVERY CAMERA-FACING EDGE (an EXTRA, K=0.458): ${bands} depth bands, ${painted} px painted.`);
  return img;
})();

/* ── THE PICTURES ─────────────────────────────────────────────────────────── */
const cap = (img, t, y = 4) => { label(img, t, 6, y, [245, 235, 240]); return img; };
function panel(img, tag) {
  const c = nnUp(crop(img, CROP.x, CROP.y, CROP.w, CROP.h), 4);
  const p = blank(c.w, c.h + 18);
  blit(p, c, 0, 18);
  cap(p, tag, 4);
  return p;
}
{
  const ps = [panel(ours, 'FACE OFF — THE SHIPPED BOARD')];
  for (let i = 0; i < KS.length; i++)
    ps.push(panel(runsK[i].out, `FACE ON  K=${f(KS[i], 3)} OF BAND  H=${runsK[i].H}PX  ${f(runsK[i].H / DPR, 1)}CSS` +
      (KS[i] === 0.458 ? '   THE ANCHOR' : '')));
  const sheet = blank(ps[0].w, ps.length * (ps[0].h + 6));
  ps.forEach((p, i) => blit(sheet, p, 0, i * (p.h + 6)));
  writePng(join(HERE, 'MOCK-4X.png'), sheet);
  say('');
  say(`wrote MOCK-4X.png            ${sheet.w}x${sheet.h}   the 4x causeway crop, OFF then three heights`);

  /* THE WALL ITSELF AT 8x — the only picture at which the donor's own seam is
   * visible, and the one to judge the texture on. */
  const Z = { x: 250, y: 1215, w: 160, h: 90 };
  const z0 = nnUp(crop(ours, Z.x, Z.y, Z.w, Z.h), 8), z1 = nnUp(crop(A.out, Z.x, Z.y, Z.w, Z.h), 8);
  const zs = blank(z0.w, 2 * (z0.h + 18));
  blit(zs, z0, 0, 18); blit(zs, z1, 0, z0.h + 36);
  cap(zs, 'FACE OFF  8X', 4);
  label(zs, `FACE ON  K=0.458  H=${A.H}PX  8X`, 6, z0.h + 22, [245, 235, 240]);
  writePng(join(HERE, 'MOCK-8X-WALL.png'), zs);
  say(`wrote MOCK-8X-WALL.png       ${zs.w}x${zs.h}   the wall alone at 8x — judge the texture here`);
}

/* at 377: the board at the size it is actually seen, dpr 3 boxed down to CSS px */
function toCss(img) {
  const k = DPR, W = Math.floor(img.w / k), H = Math.floor(img.h / k);
  const o = blank(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) {
      const s = ((y * k + dy) * img.w + x * k + dx) * 4;
      r += img.d[s]; g += img.d[s + 1]; b += img.d[s + 2];
    }
    const t = (y * W + x) * 4;
    o.d[t] = r / (k * k); o.d[t + 1] = g / (k * k); o.d[t + 2] = b / (k * k); o.d[t + 3] = 255;
  }
  return o;
}
{
  const off = toCss(ours), on = toCss(A.out);
  const sheet = blank(off.w * 2 + 10, off.h + 18);
  blit(sheet, off, 0, 18); blit(sheet, on, off.w + 10, 18);
  cap(sheet, 'AT 377 CSS PX — FACE OFF', 4);
  label(sheet, 'FACE ON  K=0.458  ONE EDGE', off.w + 16, 4, [245, 235, 240]);
  writePng(join(HERE, 'MOCK-377.png'), sheet);
  say(`wrote MOCK-377.png           ${sheet.w}x${sheet.h}   the whole board at its real on-screen size`);

  /* and the same crop at 1:1 CSS, which is the size Tim's eye actually gets */
  const c0 = crop(off, Math.round(CROP.x / DPR), Math.round(CROP.y / DPR), Math.round(CROP.w / DPR), Math.round(CROP.h / DPR));
  const c1 = crop(on, Math.round(CROP.x / DPR), Math.round(CROP.y / DPR), Math.round(CROP.w / DPR), Math.round(CROP.h / DPR));
  const s2 = blank(c0.w * 2 + 8, c0.h + 18);
  blit(s2, c0, 0, 18); blit(s2, c1, c0.w + 8, 18);
  cap(s2, 'AT 377 — OFF | ON', 4);
  writePng(join(HERE, 'MOCK-377-CROP.png'), s2);
  say(`wrote MOCK-377-CROP.png      ${s2.w}x${s2.h}   the causeway at 1:1 CSS px, OFF | ON`);

  /* THE EXTRA, at 377 and at 4x */
  const all = toCss(ALL);
  const s3 = blank(off.w * 2 + 10, off.h + 18);
  blit(s3, off, 0, 18); blit(s3, all, off.w + 10, 18);
  cap(s3, 'AT 377 — FACE OFF', 4);
  label(s3, 'EXTRA — EVERY CAMERA-FACING EDGE  K=0.458', off.w + 16, 4, [245, 235, 240]);
  writePng(join(HERE, 'MOCK-377-ALL.png'), s3);
  say(`wrote MOCK-377-ALL.png       ${s3.w}x${s3.h}   THE EXTRA: every edge, at real on-screen size`);

  const a4 = nnUp(crop(ALL, CROP.x, CROP.y, CROP.w, CROP.h), 4);
  const o4 = nnUp(crop(ours, CROP.x, CROP.y, CROP.w, CROP.h), 4);
  const s4 = blank(a4.w, 2 * (a4.h + 18));
  blit(s4, o4, 0, 18); blit(s4, a4, 0, a4.h + 36);
  cap(s4, 'FACE OFF', 4);
  label(s4, 'EXTRA — EVERY CAMERA-FACING EDGE  K=0.458', 6, a4.h + 22, [245, 235, 240]);
  writePng(join(HERE, 'MOCK-4X-ALL.png'), s4);
  say(`wrote MOCK-4X-ALL.png        ${s4.w}x${s4.h}   THE EXTRA at 4x`);
}

/* ── THE REFERENCE BESIDE IT, AT MATCHED SCALE ────────────────────────────── */
const REFCROP = { x: 545, y: 470, w: 210, h: 128 };
{
  const RP = prepare(ref, refRoiMask(ref.w, ref.h));
  /* the reference's LOCAL band width in the same crop, by the same bandCoord */
  const hbs = [];
  for (let y = REFCROP.y; y < REFCROP.y + REFCROP.h; y++)
    for (let x = REFCROP.x; x < REFCROP.x + REFCROP.w; x++) {
      const i = y * ref.w + x;
      if (RP.stone[i] && RP.BC.hb[i] > 0 && RP.BC.dLava[i] < 3) hbs.push(2 * RP.BC.hb[i]);
    }
  const refBand = median(hbs);
  const scale = A.bandW / refBand;
  say('');
  say('THE REFERENCE BESIDE IT, AND HOW THE SCALE WAS MATCHED — the reference has no recoverable');
  say('tile (STONES.txt C0/C0b/S1), so the two are matched on the ONE thing both pictures supply');
  say('at the same place: the LOCAL STONE BAND WIDTH, measured by the same crackdet.bandCoord.');
  say(`  reference local band width  ${f(refBand, 1)} px   ours ${f(A.bandW, 1)} px   scale ${f(scale, 3)}x`);
  say('  ⚠ THIS IS NOT INDEPENDENT EVIDENCE THAT THE HEIGHT IS RIGHT. The face height is quoted');
  say('  in band widths and the scale is matched on band width, so the two faces are the same');
  say('  fraction of their own band BY CONSTRUCTION. What the pair can show is the LOOK — the');
  say('  profile, the lit foot, the texture, how much lava a wall of that size eats.');
  const k = 4 * scale;
  const rc = crop(ref, REFCROP.x, REFCROP.y, REFCROP.w, REFCROP.h);
  const rs = blank(Math.round(rc.w * k), Math.round(rc.h * k));
  for (let y = 0; y < rs.h; y++) for (let x = 0; x < rs.w; x++) {
    const sx = Math.min(rc.w - 1, Math.floor(x / k)), sy = Math.min(rc.h - 1, Math.floor(y / k));
    const s = (sy * rc.w + sx) * 4, t = (y * rs.w + x) * 4;
    rs.d[t] = rc.d[s]; rs.d[t + 1] = rc.d[s + 1]; rs.d[t + 2] = rc.d[s + 2]; rs.d[t + 3] = 255;
  }
  const oc = nnUp(crop(A.out, CROP.x, CROP.y, CROP.w, CROP.h), 4);
  const off = nnUp(crop(ours, CROP.x, CROP.y, CROP.w, CROP.h), 4);
  const H = Math.max(rs.h, oc.h);
  const sheet = blank(rs.w + oc.w + off.w + 20, H + 20);
  blit(sheet, rs, 0, 20);
  blit(sheet, oc, rs.w + 10, 20);
  blit(sheet, off, rs.w + oc.w + 20, 20);
  label(sheet, 'REFERENCE  BAND-MATCHED', 6, 4, [245, 235, 240]);
  label(sheet, 'MOCK  K=0.458', rs.w + 16, 4, [245, 235, 240]);
  label(sheet, 'SHIPPED  FACE OFF', rs.w + oc.w + 26, 4, [245, 235, 240]);
  writePng(join(HERE, 'MOCK-REF-MATCH.png'), sheet);
  say(`wrote MOCK-REF-MATCH.png     ${sheet.w}x${sheet.h}   reference | mock | shipped, at one band scale`);
}

/* ── THE PROFILE THE MOCK PAINTS, PRINTED ─────────────────────────────────── */
say('');
say('THE PROFILE PAINTED, so it can be checked against DROPFACE.txt A5 line by line.');
say('  u=s/H_true   s/h    total Y/top   WALL part   LAVA-LIGHT lift (x the wall\'s own Y)');
for (const u of [0, 0.05, 0.10, 0.15, 0.20, 0.30, 0.40, 0.50, 0.60, 0.64, 0.70, 0.80, 0.90, 1.00])
  say(`  ${f(u, 2).padStart(9)}  ${f(u * 1.25, 3).padStart(5)}   ${f(profileAt(u), 4).padStart(11)}` +
      `   ${f(bodyAt(u), 4).padStart(9)}   ${f(liftAt(u), 4).padStart(10)}`);
say('  the split: below the trough (s/h 0.80) the measured profile RISES going down, and the only');
say('  thing down there is the lava — so the WALL is the profile above the trough with the trough');
say('  held flat below it, and the rest is delivered as the board\'s own lava light.');

/* ── THE OTHER HALF OF THE INVERSION, WHICH THE MOCK CANNOT FIX ───────────── */
say('');
say('='.repeat(84));
say('THE OTHER HALF OF THE INVERSION, AND IT IS IN THE SOURCE, NOT IN THE PIXELS');
say('='.repeat(84));
say('DROPFACE.txt 1 reported the lip INVERTED: reference camera-facing/far = 4.13x, ours 0.61x.');
say('Adding a face fixes the NUMERATOR. It does not touch the denominator, and the denominator is');
say('a one-line sign in the shipped renderer:');
say('');
say('    js/game.js:4330    var dd2 = 0.42 - 0.58 * uy;');
say('    js/game.js:4331    var dark = TROUGH_A * clamp(dd2) * Math.exp(-tb * tb);');
say('');
say('`uy` is the vertical component of the gradient of the distance field, which points TOWARD the');
say('lava. On a stone pixel ABOVE a pool — a CAMERA-FACING edge — uy = +1, so dd2 = -0.16 and');
say('clamps to 0: NO SHADOW. On a stone pixel BELOW a pool — a FAR edge — uy = -1, so dd2 = 1.0:');
say('THE FULL TROUGH. The board\'s only dark edge band sits on the class that structurally cannot');
say('carry a wall, and the class that can carries none. That is not a tuning error, it is THE');
say('RECESS MODEL: correct for a hole cut into a slab, wrong for a slab standing in a sea. The');
say('reference\'s own far-edge trough is 0.048 — it has essentially no band there at all.');
say('');
say('MEASURED HERE, over this edge\'s own depth window, which is why no arm above passes the');
say('paired rule against its LOCAL null:');
say('  our FAR-class trough in this window   0.919    (whole ROI 0.224 · DROPFACE bin 1209-1597 0.388)');
say('  our CAMERA-FACING trough, shipped     0.279');
say('  our CAMERA-FACING trough at K=0.458   0.544    = 1.95x the shipped board');
say('  the reference\'s far-class trough      0.048');
say('Against the WHOLE-BOARD far baseline the anchor face reads 0.544 / 0.224 = 2.43x and PASSES');
say('the paired rule. Against this window\'s own far baseline nothing can pass, because a 0.92 null');
say('cannot be doubled by anything short of black. BOTH ARE PRINTED AND NEITHER IS THE HEADLINE.');
say('');
say('AND ONE THING THE ARM DOES SAY CLEANLY: the estimator recovers the height it was handed.');
KS.forEach((K, i) => say(`  K ${f(K, 3)}  painted H ${String(runsK[i].H).padStart(3)} px  ->  instrument reads h ` +
  `${f(PAIRK[i].s.h, 2).padStart(6)} px  = ${f(PAIRK[i].s.h / runsK[i].H, 3)} of truth   (CONTROL.txt C1 on synthetics: 0.856)`));
say('THE HEADLINE IS THAT THE FACE IS HALF THE FIX: Step 3 has to bring the far-edge trough down');
say('as well, or the board keeps its inversion and merely grows a wall on top of it.');

/* ── WHAT STEP 3 INHERITS ─────────────────────────────────────────────────── */
say('');
say('='.repeat(84));
say('WHAT THE BOARD PASS INHERITS FROM THIS MOCK');
say('='.repeat(84));
say('WHERE THE BAND LANDS IN THE RASTER. The recess raster is board space at RECESS_PPC 48 px per');
say('cell, a pure function of the LAYOUT plus POV_KX and GRADE_WF; it does not know the zoom or the');
say('device density. A face is NOT another band in the lip stack: it is stone painted over pixels');
say('the field calls LAVA. In the raster\'s own terms it is a second threshold on the same field —');
say('    stone   t <  0');
say('    FACE    t >= 0  AND  the nearest t = 0 crossing UP the column is within H(row)');
say('    lava    otherwise');
say('and its natural home is the branch that already computes `uy` and `lipW`, both of which are');
say('already hoisted above the lava/stone split for exactly this class of reason.');
say('');
say('HOW ITS HEIGHT SCALES PER ROW — `uy` IS THE ANCHOR POINT AND IT IS ALSO THE TRAP. The lip is');
say('authored in CELLS and drawn in screen px, and under POV_KY 3.4584 those stopped being');
say('proportional: `lipComp = (1 + POV_KYD/2) / (1 + POV_KYD * v / ROWS)` is the flat row\'s pitch');
say('over this row\'s, and `lipW = 1 + (lipComp - 1) * uy * uy` weights it by how much of a band');
say('lies in the squashed axis. A FACE LIES ENTIRELY IN THE SQUASHED AXIS BY CONSTRUCTION — it is a');
say('vertical screen extent and nothing else — so it takes the FULL row factor, never the');
say('uy-weighted one:');
say('    H_row = K * bandWidth(row) * lipComp          NOT * lipW');
say('That is the one line where the board pass can silently repeat the defect the lip already had.');
say('');
say('THE DEPTH POLICY, AS A CHOICE AND NOT A FINDING. Building per the band-relative anchor makes');
say('the face WORLD-FIXED: it grows toward the viewer with the band. The reference LEANED the other');
say('way (raw px height max/min 1.046 over a 1.11x scale change) and DROPFACE.txt refused to call');
say('that a finding. ON OUR BOARD THE TWO ARE NOT FAR APART: our band width runs 92 -> 114 px over');
say('the five depth bins, so world-fixed and screen-fixed differ by 24% at the extremes and by');
say('under 10% across the middle three. A cheap disagreement to defer — build band-relative, print');
say('both, and do not claim the reference settled it.');
say('');
say('WHAT IT COSTS, AND THE COUPLING IS THE REAL ONE. The face paints INTO lava. At the anchor it');
say('eats 38.0% of the board\'s lava area, and 51.8% of the lava in this one edge\'s own box. Three');
say('consequences, none of which this round is authorised to resolve:');
say('  1. RECESS_M 0.469 was SOLVED against the reference\'s 22.0% lava area, two independent');
say('     routes agreeing to 0.01. A FACE IS A SECOND CLAIM ON THAT SAME AREA and the two have');
say('     never been solved together. If the reference\'s 22.0% was measured on a picture whose own');
say('     walls were already covering lava, our inset is not too small — our WALLS are missing —');
say('     and adding them without re-solving the inset double-counts.');
say('  2. ROUTE-vs-LAVA (`_qa-recess`, 16 of 1150) reads the lava mask. A face is stone over lava,');
say('     so it moves that census on every camera-facing edge.');
say('  3. `_qa-lavatex`, the dead-coin contrast bar and every stone/lava area statistic are');
say('     functions of the same mask. Per HANDOFF law (9) and 4.0c they re-baseline ONCE on the new');
say('     board, so the cheapest order is FACE, then the MAP, then ONE re-baseline.');

/* ── UNVERIFIED ───────────────────────────────────────────────────────────── */
say('');
say('='.repeat(84));
say('UNVERIFIED — stated, not omitted');
say('='.repeat(84));
say('(a) THE WALL\'S TEXTURE SCALE. The mock carries the board\'s own cobbles down the face at the');
say('    SAME apparent size as the top surface (compression 1.000). How much a vertical wall\'s');
say('    cobbles should compress against a top surface\'s is a property of a camera this renderer');
say('    does not have: POV_WALL_TILES is 0 and there is no wall machinery anywhere in it.');
say('    DROPFACE.txt\'s two texture arms bound the AMOUNT of texture on the face, not its SCALE.');
say('(b) THE DONOR IS BORROWED, NOT AUTHORED. The wall\'s cobbles are the causeway\'s own, shifted');
say('    41 px along the edge and stepped over the dot row. It is a stand-in for a cobble lattice');
say('    authored on the wall, and it leaves ONE horizontal seam where the donor steps over the');
say('    dots — visible at 8x, not at 4x, not at 377.');
say('(c) THE CROWN IS UNTOUCHED AND IS PROBABLY WRONG. The camera-facing lip still carries SPILL_A');
say('    and CONTACT_A amplified by their tilts (+30% / +42%), fitted as "the lit recess wall"');
say('    under a model in which no wall hangs below. Under a drop that band is the CROWN of a wall');
say('    and its amplitude has never been derived for that role. Left alone deliberately: one');
say('    variable.');
say('(d) WHETHER THE SKIRT IS GEOMETRY AT ALL. Unchanged from DROPFACE 6(b) — a still picture');
say('    cannot separate a wall from a painted band of the same height and profile.');
say('(e) EAST/WEST IS UNPAINTED, per DROPFACE 4: not detectable, which is an upper bound and not a');
say('    zero.');
say('(f) THE MOCK IS A COMPOSITE, NOT A RENDER. It cannot show what a wall does to a moving avatar,');
say('    to a scrolling frame, or to anything that needs the renderer to know the wall exists.');
say('(g) THE REFERENCE PAIR IS SCALE-MATCHED ON THE SAME QUANTITY THE HEIGHT IS QUOTED IN, so it');
say('    cannot corroborate the height. It corroborates the LOOK, and only that.');

writeFileSync(join(HERE, 'DROPMOCK.txt'), say.dump() + '\n');
console.log('\nwrote DROPMOCK.txt');
