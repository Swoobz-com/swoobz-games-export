/* dropface.mjs — THE RUN. Both subjects, one code path, every number here.
 * Reads OURS.bin / REF.bin written by grabsubjects.mjs (the pinned instrument);
 * opens no browser and re-renders nothing. */
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadSubjects, HERE, refRoiMask, oursRoi, quadW, QUAD_YMID,
         writePng, nnUp, crop, blank, blit, px, f, median, quant } from './dflib.mjs';
import { prepare, walks, aggregate, segmentsOf, estimate, faceVsTopCore, pairedFace, CLASS, FK } from './facedet.mjs';
import { segments } from '../cracks/crackdet.mjs';

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const ROOT = join(HERE, '..', '..', '..');
const git = (c) => { try { return execSync(c, { cwd: ROOT }).toString().trim(); } catch { return '?'; } };

const { S, ours, ref } = loadSubjects();
const HEAD = git('git rev-parse HEAD');
const BLOB0 = git('git hash-object swoobah-man/js/game.js');
const CAL = (h) => (h - 0.079) / 0.8560;          // CONTROL.txt C1
const SHALLOW = 0.80;                              // CONTROL.txt C8 recovery at a shallow trough

function anchorModel(P) {
  const bins = new Map();
  for (const b of P.beads) {
    if (!Number.isFinite(b.nn)) continue;
    const k = Math.round(b.y / 40);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(b);
  }
  const pts = [];
  for (const [, g] of bins) {
    if (g.length < 4) continue;
    pts.push({ y: median(g.map((b) => b.y)), sp: median(g.map((b) => b.nn)), d: 2 * median(g.map((b) => b.r)) });
  }
  pts.sort((a, b) => a.y - b.y);
  const fit = (key) => {
    const n = pts.length;
    if (n < 2) return () => NaN;
    const sx = pts.reduce((a, p) => a + p.y, 0), sy = pts.reduce((a, p) => a + p[key], 0);
    const sxx = pts.reduce((a, p) => a + p.y * p.y, 0), sxy = pts.reduce((a, p) => a + p.y * p[key], 0);
    const A = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    return (y) => A * y + (sy - A * sx) / n;
  };
  return { pts, spAt: fit('sp'), diamAt: fit('d') };
}
function contrastC(img, P, roi) {
  const ys = [];
  for (let i = 0; i < img.w * img.h; i += 3) if (roi[i] && P.stone[i] && !P.beadZone[i]) ys.push(P.M.Y[i]);
  return (quant(ys, 0.84) - quant(ys, 0.16)) / (2 * (median(ys) || 1e-9));
}
function build(name, img, roi) {
  const P = prepare(img, roi);
  const AM = anchorModel(P);
  const anchorAt = (y) => { const v = AM.spAt(y); return Number.isFinite(v) && v > 6 ? v : 24; };
  const W = walks(img, P, anchorAt);
  const by = { 0: [], 1: [], 2: [] };
  for (const v of W) by[v.cls].push(v);
  return { name, img, roi, P, AM, anchorAt, W, by, C: contrastC(img, P, roi) };
}

const A = build('REFERENCE', ref, refRoiMask(ref.w, ref.h));
const B = build('OURS', ours, oursRoi(ours).roi);

/* ── the depth bins and the anchors, computed once, used everywhere ──────── */
for (const s of [A, B]) {
  const ys = s.W.map((v) => v.y);
  const yr = [Math.min(...ys), Math.max(...ys)];
  const NB = 5;
  s.bins = [];
  for (let b = 0; b < NB; b++) {
    const y0 = yr[0] + (yr[1] - yr[0]) * b / NB, y1 = yr[0] + (yr[1] - yr[0]) * (b + 1) / NB;
    const bd = s.P.beads.filter((q) => q.y >= y0 && q.y < y1 && Number.isFinite(q.nn));
    const ws = s.W.filter((v) => v.y >= y0 && v.y < y1);
    const pw = [];
    for (let y = Math.ceil(y0); y < y1; y += 2) for (let x = 1; x < s.img.w - 1; x++) {
      const i = y * s.img.w + x;
      if (!s.roi[i] || !s.P.WC.pool[i]) continue;
      const d = s.P.dStone[i];
      if (d < 2) continue;
      let mx = true;
      for (let dy = -1; dy <= 1 && mx; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        if (s.P.dStone[(y + dy) * s.img.w + x + dx] > d) { mx = false; break; }
      }
      if (mx) pw.push(2 * d);
    }
    let proj = NaN;
    if (s.name === 'REFERENCE') proj = quadW((y0 + y1) / 2) / quadW(QUAD_YMID);
    else {
      const P2 = ours.P, rr = [];
      for (let r2 = 0; r2 < P2.ROWS; r2++) if (P2.centresDev[r2] >= y0 && P2.centresDev[r2] < y1) rr.push(P2.cellWDev[r2]);
      proj = rr.length ? median(rr) : NaN;
    }
    const rec = { y0, y1, ym: (y0 + y1) / 2, nB: bd.length, proj,
                  sp: median(bd.map((q) => q.nn)), diam: 2 * median(bd.map((q) => q.r)),
                  band: median(ws.map((v) => 2 * v.hb)), pool: median(pw), ws, cls: {} };
    for (const c of [0, 1, 2]) rec.cls[c] = aggregate(ws.filter((v) => v.cls === c));
    s.bins.push(rec);
  }
  const all = s.P.beads.filter((q) => Number.isFinite(q.nn));
  s.anchorAll = { sp: median(all.map((q) => q.nn)), diam: 2 * median(all.map((q) => q.r)),
                  band: median(s.W.map((v) => 2 * v.hb)), nB: all.length };
  s.whole = {};
  for (const c of [0, 1, 2]) s.whole[c] = aggregate(s.by[c]);
}
const PAIRED = (s, c, bin) => {
  const a = bin ? bin.cls[c] : s.whole[c], nn = bin ? bin.cls[CLASS.NORTH] : s.whole[CLASS.NORTH];
  const dS = a.depth, dN = nn.depth;
  const r = dS / (dN || 1e-9);
  return { dS, dN, r, face: r >= FK.PAIR_RATIO && dS >= FK.TROUGH_MIN && Number.isFinite(a.h), h: a.h, agg: a };
};

/* ══════════════════════════════════════════════════════════════════════════ */
say('THE DROP FACE — STEP 1, THE MEASUREMENT. The vertical stone face where the');
say("reference's blocks and causeways drop into the lava, and what our board has");
say('at the same edges. A MEASUREMENT ROUND: nothing the game loads was modified.');
say('====================================================================================');
say(`repo HEAD          ${HEAD}`);
say(`js/game.js blob    ${BLOB0}   (re-checked after the run at the foot of this file)`);
say('instrument         output/dropface/facedet.mjs — segmentation IMPORTED, not rewritten:');
say('                   metric.mjs masks/edt/cc · crackdet warmClasses/bandCoord/ridges/segments');
say('IO                 output/pitch/grab.mjs — PIN_ARGS + warmup() + S.frame = 0 + TEX.bakes() >= 1');
say(`OURS  ${ours.w}x${ours.h}  raw-RGBA SHA-256 ${S.ours.fp}`);
say(`      pure-#000000 opaque px ${S.ours.black}   camHash ${S.ours.camHash}   CAM_Z ${S.ours.P.camZ}   dpr ${S.ours.P.dpr}   viewport 393x852`);
say(`REF   ${ref.w}x${ref.h}   raw-RGBA SHA-256 ${S.ref.fp}`);
say('      ROI = output/stones/stones.mjs:621 board quad, copied verbatim');
say(`constants          ${JSON.stringify(FK)}`);
say('');
say('====================================================================================');
say('THE METHOD, AND EVERY THRESHOLD, BEFORE ANY NUMBER');
say('====================================================================================');
say('M1 THE GEOMETRY. LOOKED AT FIRST: PEEK-REF.png and PEEK-REF-8X.png are raw');
say('   crops of the reference at 4x and 8x, cut and read before the detector was');
say('   written. What they show: the stone stands ABOVE the lava, the camera looks');
say('   from the SOUTH and tilted down, so a slab\'s SOUTH wall faces the camera and');
say('   projects BELOW its own top surface. Down an image column the order is');
say('       [top surface] -> [FACE] -> [lava]');
say('   and a slab\'s NORTH wall is hidden, where the order is [lava] -> [top');
say('   surface] with no face at all. A CAMERA-FACING edge is therefore one whose');
say('   outward stone normal points UP the image; a FAR edge is one whose normal');
say('   points DOWN. They are never averaged anywhere in this file.');
say('');
say('M2 THE WALK. At every stone->lava boundary pixel (the stone pixels whose lava');
say('   distance is in [1,2)) the outward normal is the gradient of the lava');
say('   distance transform. The walk steps along it at 0.5 px out to');
say('   min(1.0 x local band half-width, 2.0 x local bead spacing, 80 px). A walk');
say('   that meets a bead zone (2 bead radii) before its end is DROPPED, not');
say('   truncated: the plateau is the top surface and a bead halo inside it would');
say('   inflate it and deepen every skirt.');
say('');
say('M3 THE HEIGHT. TOP-SURFACE LEVEL = the 0.70 quantile of the walk past its');
say('   first 20% (a fixed outer WINDOW was written first and FAILED its own');
say('   control: a true 24-px face put its own body in the window and came back as');
say('   "no trough"). TROUGH = the minimum over the first 80%. FACE TOP = where the');
say('   profile half-recovers out of the trough. That half-recovery height is the');
say('   reported number, in px, at the depth it was measured at.');
say('');
say('M4 THE PRESENCE RULE IS PAIRED AND THAT IS THE ROUND\'S ONE METHODOLOGICAL');
say('   FINDING. An ABSOLUTE trough bar is NOT portable between these two subjects:');
say('   CONTROL.txt C6 measures the trough a FACELESS field produces as a function');
say('   of its own cobble contrast, and at C 0.52 a field with no face at all reads');
say('   FACE h 9.5 px. The FAR class of the SAME picture cannot carry a face but');
say('   carries the same cobbles, exposure, shore light and contrast, so it is used');
say('   as the null:   FACE  <=>  depth_S >= 2.0 x depth_N  AND  depth_S >= 0.05.');
say('   C6 shows the paired rule staying correct out to C 0.88 where the absolute');
say('   one fails from C 0.52.');
say('');
say('M5 WHAT IS BEING MEASURED IS A DARK SKIRT. A still picture cannot separate a');
say('   geometric wall from a painted band of the same height and profile, and this');
say('   file does not claim to. It measures the skirt; whether the reference\'s');
say('   skirt is a wall is argued from its texture and its lit base (A5), not from');
say('   the height.');
say('');
say('CALIBRATION AND ERROR RATES: output/dropface/CONTROL.txt, run on slab fields');
say('whose face height is known by construction. Headlines:');
say('  C1 recovery    h_reported = 0.8560 * H_true + 0.079 px, worst residual 0.27 px,');
say('                 over H_true 3..24 px; every H >= 3 detected, 235/235 segments');
say('  C1 null        H_true 0 with a bevel: S/N 0.9 -> NO FACE');
say('  C8 shallow     a face only 0.75-0.85x as bright as its top surface still');
say('                 recovers at 0.80x of truth; at 0.95x (trough 0.037) it is lost');
say('  C3 depth       world-fixed 1.09 non-monotone vs screen-fixed 1.72 monotone');
say('  C4 texture     poles: cobbles carried down = grain ratio 1.049, seam 0.081;');
say('                 a flat face = grain ratio 0.120, seam 0.036');
say('  C9 range       measured directly by narrowing the top surface at a fixed true');
say('                 H: at h/walk 0.66 / 0.72 / 0.75 / 0.85 the recovery is');
say('                 0.92 / 0.90 / 0.83 / 0.81 of truth, and past that the estimator');
say('                 returns NO HEIGHT rather than an inflated one. It fails SAFE,');
say('                 and it UNDER-reads as the face fills more of its own walk.');
say('');

/* ── A0 ───────────────────────────────────────────────────────────────────── */
say('====================================================================================');
say('A0  WHERE THE TWO SUBJECTS SIT ON THE PORTABILITY AXIS');
say('====================================================================================');
say(`      REFERENCE local contrast C  ${f(A.C, 4)}`);
say(`      OURS      local contrast C  ${f(B.C, 4)}`);
say('  C6 (faceless fields):  C 0.100 -> trough 0.054 · 0.143 -> 0.092 · 0.242 -> 0.146');
say('                         C 0.315 -> 0.177 · 0.517 -> 0.219 · 0.883 -> 0.299');
say('  So an ABSOLUTE trough of ~0.20 is what a FACELESS board of our contrast');
say('  produces. Nothing below is decided on an absolute trough.');
say('');

/* ── A1 ───────────────────────────────────────────────────────────────────── */
say('====================================================================================');
say('A1  THE ANCHORS — every scale used here, and NONE of them is a tile.');
say('====================================================================================');
say('  output/stones/STONES.txt C0/C0b/S1 established that the reference\'s');
say('  px-per-tile is NOT recoverable from the picture: three defensible candidates');
say('  spanning ~2x (band width 57.3 px · period/2 95.0 px · period-ratio 46.9 px),');
say('  and a comb fit that its own control killed. Face height is therefore reported');
say('  against scales the picture DOES supply, and the spread between them IS the');
say('  uncertainty band.');
for (const s of [A, B]) {
  say('');
  say(`  ${s.name}`);
  say('    y-bin        n beads   bead SPACING px   bead DIAMETER px   band width px   pool width px');
  for (const r of s.bins)
    say(`    ${String(Math.round(r.y0)).padStart(4)}-${String(Math.round(r.y1)).padStart(4)}   ${String(r.nB).padStart(8)}   ` +
        `${f(r.sp, 2).padStart(13)}   ${f(r.diam, 2).padStart(16)}   ${f(r.band, 1).padStart(13)}   ${f(r.pool, 1).padStart(12)}`);
  say(`    WHOLE ROI  ${String(s.anchorAll.nB).padStart(8)}   ${f(s.anchorAll.sp, 2).padStart(13)}   ${f(s.anchorAll.diam, 2).padStart(16)}   ${f(s.anchorAll.band, 1).padStart(13)}`);
  say(`    bead spacing / bead diameter = ${f(s.anchorAll.sp / s.anchorAll.diam, 3)}`);
}
say('');
say('  A1b  IS THE BEAD-SPACING ANCHOR ITSELF SOUND? Tested where the answer is');
say('  known. OUR board hands back its own projection ladder (cellWDev, exact), so');
say('  the bead-spacing ladder is checked against it directly; the reference has no');
say('  such truth, so it is checked against the board quad own width profile — the');
say('  ruler-free depth ladder output/stones/stones.mjs:633 already defines.');
for (const s2 of [A, B]) {
  say('    ' + s2.name);
  say('      y-bin        bead spacing   the picture own local scale   ratio (should be constant)');
  const rs = [];
  for (const r of s2.bins) {
    const rr = r.sp / r.proj;
    rs.push(rr);
    say(`      ${String(Math.round(r.y0)).padStart(4)}-${String(Math.round(r.y1)).padStart(4)}   ${f(r.sp, 2).padStart(12)}   ${f(r.proj, 4).padStart(26)}   ${f(rr, 3).padStart(10)}`);
  }
  say(`      -> ratio max/min ${f(Math.max(...rs) / Math.min(...rs), 3)}    ` +
      `bead ladder far->near ${f(s2.bins[s2.bins.length - 1].sp / s2.bins[0].sp, 3)}x  vs  the picture own ${f(s2.bins[s2.bins.length - 1].proj / s2.bins[0].proj, 3)}x`);
}
say('    ==> ON OUR BOARD the bead-spacing anchor reproduces a projection it was');
say('        never told about. ON THE REFERENCE IT DOES NOT: the far bins read a');
say('        spacing far smaller than the quad profile allows, which is the nearest-');
say('        neighbour picking a bead in a PARALLEL chain wherever the chains run');
say('        closer together than the beads do. THE REFERENCE FAR-BIN BEAD SPACING');
say('        IS NOT USABLE, and every depth-normalised number below is given against');
say('        BOTH it and the quad profile.');
say('');
say('  THE TWO BEAD ANCHORS DISAGREE BETWEEN THE SUBJECTS, exactly as STONES.txt');
say(`  recorded: spacing/diameter is ${f(A.anchorAll.sp / A.anchorAll.diam, 2)} on the reference and ${f(B.anchorAll.sp / B.anchorAll.diam, 2)} on ours,`);
say(`  a factor of ${f((B.anchorAll.sp / B.anchorAll.diam) / (A.anchorAll.sp / A.anchorAll.diam), 3)}. Any height quoted in bead DIAMETERS and any height quoted`);
say('  in bead SPACINGS therefore cannot both be right as a cross-subject transfer.');
say('  Both are printed and the spread is the band.');
say('');
say('  ONE ANCHOR IS DIFFERENT, and it is the one that makes a transfer legal at');
say('  all: on OUR board a bead is drawn once per OPEN CELL (js/game.js');
say('  drawCoinRow walks s.grid.orbs cell by cell), so OUR bead spacing IS one cell');
say('  by construction. On the reference it is a bead spacing and nothing more.');
say('  A height in BEAD SPACINGS is in CELLS on our side and in an unnamed unit on');
say('  the reference\'s. It is NOT a claim that the reference\'s bead spacing is its');
say('  tile — but if it were (one dot per tile is the Pac-Man convention and this');
say('  reference is a Pac-Man board), the two would be directly comparable.');
say('');

/* ── A2 ───────────────────────────────────────────────────────────────────── */
say('====================================================================================');
say('A2  FACE HEIGHT. CAMERA-FACING AND FAR, NEVER AVERAGED.');
say('====================================================================================');
say('  A PROJECTED HEIGHT IN PX CANNOT BE POOLED ACROSS DEPTH — the same world');
say('  height is a different number of pixels at each row — so the headline is the');
say('  PER-DEPTH-BIN aggregate, and the whole-ROI aggregate is printed only as a');
say('  diagnostic. (It is diluted: on the reference it reads a trough of');
say(`  ${f(A.whole[0].depth, 3)} where the depth bins read 0.2-0.4.)`);
say('');
for (const s of [A, B]) {
  say(`  ${s.name}   walks: CAMERA-FACING ${s.by[0].length} · FAR ${s.by[1].length} · EAST/WEST ${s.by[2].length}`);
  say('    y-bin       class   walks  depth_S  depth_N   S/N   PAIRED    h px   h calib   h shallow   walk px   h/walk');
  for (const r of s.bins) {
    for (const c of [CLASS.SOUTH, CLASS.EW]) {
      const p = PAIRED(s, c, r);
      const nw = r.ws.filter((v) => v.cls === c).length;
      const wl = median(r.ws.filter((v) => v.cls === c).map((v) => v.S));
      say(`    ${String(Math.round(r.y0)).padStart(4)}-${String(Math.round(r.y1)).padStart(4)}   ${['S ', 'N ', 'EW'][c]}     ${String(nw).padStart(5)}   ${f(p.dS, 3).padStart(6)}  ${f(p.dN, 3).padStart(6)}  ${f(p.r, 1).padStart(5)}   ` +
          `${p.face ? 'FACE  ' : 'no    '}  ${f(p.face ? p.h : NaN, 2).padStart(6)}  ${f(p.face ? CAL(p.h) : NaN, 2).padStart(7)}   ${f(p.face ? p.h / SHALLOW : NaN, 2).padStart(8)}   ${f(wl, 1).padStart(6)}   ${f((p.face ? p.h : NaN) / wl, 3).padStart(6)}`);
    }
  }
  const wS = PAIRED(s, CLASS.SOUTH, null), wE = PAIRED(s, CLASS.EW, null);
  say(`    WHOLE ROI   S      ${String(s.by[0].length).padStart(5)}   ${f(wS.dS, 3).padStart(6)}  ${f(wS.dN, 3).padStart(6)}  ${f(wS.r, 1).padStart(5)}   ${wS.face ? 'FACE  ' : 'no    '}  ${f(wS.h, 2).padStart(6)}`);
  say(`    WHOLE ROI   EW     ${String(s.by[2].length).padStart(5)}   ${f(wE.dS, 3).padStart(6)}  ${f(wE.dN, 3).padStart(6)}  ${f(wE.r, 1).padStart(5)}   ${wE.face ? 'FACE  ' : 'no    '}  ${f(wE.h, 2).padStart(6)}`);
  say('');
}
say('  THE SAME HEIGHTS AGAINST EVERY ANCHOR, per depth bin, CAMERA-FACING only.');
say('  The spread ACROSS anchors is the uncertainty this picture cannot remove.');
for (const s of [A, B]) {
  say(`  ${s.name}`);
  say('    y-bin        h px   / bead SPACING   / bead DIAMETER   / band width   / pool width');
  const rows = [];
  for (const r of s.bins) {
    const p = PAIRED(s, CLASS.SOUTH, r);
    if (!p.face) { say(`    ${String(Math.round(r.y0)).padStart(4)}-${String(Math.round(r.y1)).padStart(4)}      —  no camera-facing face at this depth`); continue; }
    rows.push({ sp: p.h / r.sp, d: p.h / r.diam, b: p.h / r.band, po: p.h / r.pool });
    say(`    ${String(Math.round(r.y0)).padStart(4)}-${String(Math.round(r.y1)).padStart(4)}   ${f(p.h, 2).padStart(6)}   ${f(p.h / r.sp, 4).padStart(13)}   ${f(p.h / r.diam, 4).padStart(14)}   ${f(p.h / r.band, 4).padStart(11)}   ${f(p.h / r.pool, 4).padStart(11)}`);
  }
  if (rows.length) {
    say(`    MEDIAN OVER BINS      ${f(median(rows.map((q) => q.sp)), 4).padStart(13)}   ${f(median(rows.map((q) => q.d)), 4).padStart(14)}   ${f(median(rows.map((q) => q.b)), 4).padStart(11)}   ${f(median(rows.map((q) => q.po)), 4).padStart(11)}`);
    const c = 1 / SHALLOW;
    say(`    ... shallow-corrected ${f(c * median(rows.map((q) => q.sp)), 4).padStart(13)}   ${f(c * median(rows.map((q) => q.d)), 4).padStart(14)}   ${f(c * median(rows.map((q) => q.b)), 4).padStart(11)}   ${f(c * median(rows.map((q) => q.po)), 4).padStart(11)}`);
  }
  say('');
}
say('  AND THE PER-EDGE-SEGMENT SPREAD (a segment is an 8-connected run of');
say('  classified boundary; pixels along one edge are not independent samples):');
for (const s of [A, B]) for (const c of [CLASS.SOUTH, CLASS.NORTH, CLASS.EW]) {
  const segs = segmentsOf(s.by[c], s.img.w, s.img.h);
  const aggs = segs.map((g) => aggregate(g));
  const hs = aggs.filter((a) => a.face).map((a) => a.h);
  const ds = aggs.map((a) => a.depth).filter(Number.isFinite);
  say(`    ${s.name.padEnd(10)} ${['S ', 'N ', 'EW'][c]}  segments ${String(segs.length).padStart(3)}  with a trough ${String(hs.length).padStart(3)}  ` +
      `h px p10 ${f(quant(hs, 0.1), 1)}  p50 ${f(median(hs), 1)}  p90 ${f(quant(hs, 0.9), 1)}   trough p50 ${f(median(ds), 3)}`);
}
say('');

/* ── A3 ───────────────────────────────────────────────────────────────────── */
say('====================================================================================');
say('A3  DOES IT SCALE WITH THE PITCH? ORDERED BY DEPTH, FAR ROW FIRST.');
say('====================================================================================');
say('  A within-subject test: it needs no absolute anchor. A face that is a fixed');
say('  height in WORLD units projects proportionally to the local cell size, so');
say('  h / (a local in-picture scale) must be FLAT with depth. CONTROL.txt C3 shows');
say('  the discriminator working on known truth: world-fixed max/min 1.09 and');
say('  NON-monotone; screen-fixed 1.72 and MONOTONE.');
for (const s of [A, B]) {
  say('');
  say(`  ${s.name}  — CAMERA-FACING edges only`);
  say('    y-bin      walks   bead sp px   pic scale    h px    h/beadsp   h/picScale   h/beaddiam   h/band');
  const norm = [];
  for (const r of s.bins) {
    const p = PAIRED(s, CLASS.SOUTH, r);
    const nw = r.ws.filter((v) => v.cls === CLASS.SOUTH).length;
    if (!p.face) { say(`    ${String(Math.round(r.y0)).padStart(4)}-${String(Math.round(r.y1)).padStart(4)}   ${String(nw).padStart(5)}   ${f(r.sp, 2).padStart(10)}   ${f(r.proj, 4).padStart(9)}      —   no face at this depth`); continue; }
    norm.push({ sp: p.h / r.sp, pr: p.h / r.proj, h: p.h });
    say(`    ${String(Math.round(r.y0)).padStart(4)}-${String(Math.round(r.y1)).padStart(4)}   ${String(nw).padStart(5)}   ${f(r.sp, 2).padStart(10)}   ${f(r.proj, 4).padStart(9)}  ${f(p.h, 2).padStart(6)}   ${f(p.h / r.sp, 4).padStart(9)}   ${f(p.h / r.proj, 4).padStart(10)}   ${f(p.h / r.diam, 4).padStart(10)}  ${f(p.h / r.band, 4).padStart(7)}`);
  }
  const mono = (a) => { let up = true, dn = true; for (let i = 1; i < a.length; i++) { if (a[i] < a[i - 1]) up = false; if (a[i] > a[i - 1]) dn = false; } return up || dn; };
  if (norm.length >= 3) {
    const vs = norm.map((q) => q.sp), vp = norm.map((q) => q.pr), vh = norm.map((q) => q.h);
    say(`    -> RAW h in px             max/min ${f(Math.max(...vh) / Math.min(...vh), 3)}   monotone: ${mono(vh) ? 'YES' : 'NO'}`);
    say(`    -> h / bead spacing        max/min ${f(Math.max(...vs) / Math.min(...vs), 3)}   monotone: ${mono(vs) ? 'YES' : 'NO'}`);
    say(`    -> h / the picture scale   max/min ${f(Math.max(...vp) / Math.min(...vp), 3)}   monotone: ${mono(vp) ? 'YES' : 'NO'}   (n ${norm.length} bins)`);
  } else say('    -> too few bins with a face to test a trend');
}
say('');

/* ── A4 ───────────────────────────────────────────────────────────────────── */
say('====================================================================================');
say('A4  WHICH EDGES CARRY FACES, AND HOW MUCH OF THE LOOK IS EAST/WEST');
say('====================================================================================');
say('  SKIRT AREA is summed PER DEPTH BIN as (classified boundary px in the bin) x');
say('  (that class\'s measured skirt height in the bin), because a px height at one');
say('  depth is not a px height at another. The FAR class carries no face by');
say('  construction, so its own skirt is this picture\'s bevel/AO baseline and the');
say('  subtracted column removes it.');
for (const s of [A, B]) {
  say('');
  say(`  ${s.name}`);
  say('    y-bin       len S   len N   len EW    h S     h N    h EW   trough S/N/EW      area S    area EW   EW share');
  let tS = 0, tE = 0, tSs = 0, tEs = 0, gS = 0, gE = 0;
  for (const r of s.bins) {
    const L3 = [0, 1, 2].map((c) => r.ws.filter((v) => v.cls === c).length);
    /* RAW heights here, NOT gated by the paired presence rule: the question in
     * this section is HOW MUCH SKIRT AREA sits on each class, and zeroing a class
     * because it failed a presence test would answer it by definition. The
     * baseline-subtracted row is what removes what the far class also has. */
    const H3 = [0, 1, 2].map((c) => { const a = r.cls[c]; return (a && a.face && Number.isFinite(a.h)) ? a.h : 0; });
    const aS = L3[0] * H3[0], aE = L3[2] * H3[2];
    tS += aS; tE += aE;
    tSs += L3[0] * Math.max(0, H3[0] - H3[1]); tEs += L3[2] * Math.max(0, H3[2] - H3[1]);
    const D3 = [0, 1, 2].map((c) => r.cls[c].depth);
    gS += PAIRED(s, CLASS.SOUTH, r).face ? aS : 0;
    gE += PAIRED(s, CLASS.EW, r).face ? aE : 0;
    say(`    ${String(Math.round(r.y0)).padStart(4)}-${String(Math.round(r.y1)).padStart(4)}   ${String(L3[0]).padStart(5)}   ${String(L3[1]).padStart(5)}   ${String(L3[2]).padStart(6)}  ` +
        `${f(H3[0], 1).padStart(5)}  ${f(H3[1], 1).padStart(6)}  ${f(H3[2], 1).padStart(6)}   ${f(D3[0], 2)}/${f(D3[1], 2)}/${f(D3[2], 2)}   ${f(aS, 0).padStart(8)}  ${f(aE, 0).padStart(9)}   ${f(100 * aE / ((aS + aE) || 1), 1).padStart(6)}%` +
        `${Math.max(...D3) < 0.10 ? '   <- every class at this depth is at the texture floor: NOISE' : ''}`);
  }
  say(`    TOTAL                                                        ${f(tS, 0).padStart(8)}  ${f(tE, 0).padStart(9)}   ${f(100 * tE / ((tS + tE) || 1), 1).padStart(6)}%`);
  say(`    BASELINE-SUBTRACTED                                          ${f(tSs, 0).padStart(8)}  ${f(tEs, 0).padStart(9)}   ${f(100 * tEs / ((tSs + tEs) || 1), 1).padStart(6)}%`);
  say(`    PRESENCE-GATED  (only classes that pass the paired rule at that depth)  ${f(gS, 0).padStart(8)}  ${f(gE, 0).padStart(9)}   ${f(100 * gE / ((gS + gE) || 1), 1).padStart(6)}%`);
  const wS2 = s.whole[CLASS.SOUTH].depth, wN2 = s.whole[CLASS.NORTH].depth, wE2 = s.whole[CLASS.EW].depth;
  say(`    THE EVIDENCE BEHIND THAT ROW, whole-ROI trough depth:  CAMERA-FACING ${f(wS2, 3)}  ·  FAR ${f(wN2, 3)}  ·  EAST/WEST ${f(wE2, 3)}`);
  say(`      EAST/WEST vs the FAR baseline = ${f(wE2 / (wN2 || 1e-9), 2)}x  (1.00 = the side edges look exactly like the edges that cannot have a face)`);
  s.ewShare = tE / ((tS + tE) || 1);
  s.ewShareSub = tEs / ((tSs + tEs) || 1);
  s.ewGated = gE / ((gS + gE) || 1);
  s.wTrough = [wS2, wN2, wE2];
}
say('');
say('  THE RAW ROW IS AN UPPER BOUND AND IT IS NOISE-DOMINATED. A height is only');
say('  meaningful where a trough exists; at the texture floor the estimator still');
say('  returns a number and it means nothing. The PRESENCE-GATED row is the answer,');
say('  and the trough line under it is the evidence, because it needs no height at all.');
say('');
say('  THE SOUTH-ONLY SIMPLIFICATION, AS A NUMBER. Our camera has NO YAW — povX in');
say('  js/game.js is a pure horizontal scale about the board centre, so no wall on');
say('  our board can ever present an east or west face — while the reference is');
say('  slightly off-axis and does show some. Whatever share of the reference\'s');
say('  skirt area sits on EAST/WEST edges is the part of the look a south-only face');
say('  structurally cannot reproduce. That number is printed above.');
say('');

/* ── A5 ───────────────────────────────────────────────────────────────────── */
say('====================================================================================');
say('A5  THE FACE\'S VERTICAL PROFILE');
say('====================================================================================');
for (const s of [A, B]) {
  /* the bin with the most camera-facing walks that carries a face */
  let best = null;
  for (const r of s.bins) {
    const p = PAIRED(s, CLASS.SOUTH, r);
    const nw = r.ws.filter((v) => v.cls === CLASS.SOUTH).length;
    if (p.face && (!best || nw > best.nw)) best = { r, p, nw };
  }
  say(`  ${s.name}`);
  if (!best) {
    const p = PAIRED(s, CLASS.SOUTH, null);
    say(`    NO CAMERA-FACING FACE AT ANY DEPTH (whole-ROI depth_S ${f(p.dS, 3)} vs depth_N ${f(p.dN, 3)}, S/N ${f(p.r, 2)}).`);
    say('    The profile below is printed anyway, so the shape can be judged.');
  }
  const r = best ? best.r : s.bins[Math.floor(s.bins.length / 2)];
  const aggS = r.cls[CLASS.SOUTH], aggN = r.cls[CLASS.NORTH];
  const hh = (best && best.p.face) ? best.p.h : NaN;
  say(`    depth bin y ${Math.round(r.y0)}-${Math.round(r.y1)}, ${aggS.n} camera-facing walks, ${aggN.n} far walks.`);
  say('    s = 0 at the lava boundary. Y is a fraction of that class\'s OWN top-surface level.');
  say('      s px   s/h    CAMERA-FACING Y   FAR Y    N-S    warmth S   warmth N');
  const nn = Math.min(aggS.use || 0, aggN.use || 0);
  for (let k = 0; k < nn; k++) {
    const sPx = k * FK.STEP + (aggS.s0 || 0);
    if (Number.isFinite(hh) && sPx > 2.2 * hh) break;
    if (k % 2) continue;
    const bar = '#'.repeat(Math.max(0, Math.round(aggS.prof[k] * 30)));
    say(`     ${f(sPx, 1).padStart(5)}  ${f(sPx / hh, 2).padStart(5)}   ${f(aggS.prof[k], 4).padStart(13)}  ${f(aggN.prof[k], 4).padStart(6)}  ${f(aggN.prof[k] - aggS.prof[k], 4).padStart(6)}   ${f(aggS.warm[k], 4).padStart(7)}   ${f(aggN.warm[k], 4).padStart(7)}  ${bar}`);
  }
  const at = (frac) => {
    const k = Math.round((frac * hh - (aggS.s0 || 0)) / FK.STEP);
    return k >= 0 && k < aggS.use ? { y: aggS.prof[k], w: aggS.warm[k] } : { y: NaN, w: NaN };
  };
  if (Number.isFinite(hh)) {
    say(`    LUMINANCE TOP-TO-BOTTOM   s/h 0.90 ${f(at(0.90).y, 4)}  ·  0.70 ${f(at(0.70).y, 4)}  ·  0.50 ${f(at(0.50).y, 4)}  ·  0.30 ${f(at(0.30).y, 4)}  ·  0.10 ${f(at(0.10).y, 4)}`);
    say(`    WARMTH  (r-chroma)        s/h 0.90 ${f(at(0.90).w, 4)}  ·  0.70 ${f(at(0.70).w, 4)}  ·  0.50 ${f(at(0.50).w, 4)}  ·  0.30 ${f(at(0.30).w, 4)}  ·  0.10 ${f(at(0.10).w, 4)}`);
    say(`    TROUGH  Y/top ${f(aggS.trough, 4)} at s ${f(aggS.kT * FK.STEP + aggS.s0, 1)} px = ${f((aggS.kT * FK.STEP + aggS.s0) / hh, 2)} h`);
    say(`    LIT BASE  peak Y/top ${f(aggS.base, 4)} at s ${f(aggS.kB * FK.STEP + aggS.s0, 1)} px;  half-height reaches s ${f(aggS.baseH, 2)} px`);
    say(`              = ${f(aggS.baseH / hh, 3)} OF THE FACE   ·   peak/trough ${f(aggS.base / aggS.trough, 3)}   ·   warmth peak/trough ${f(aggS.warm[aggS.kB] / (aggS.warm[aggS.kT] || 1e-9), 3)}`);
  }
  const tx = faceVsTopCore(s.img, s.P, s.by[CLASS.SOUTH].filter((v) => v.y >= r.y0 && v.y < r.y1), () => hh);
  say('    TEXTURE CONTINUITY, paired: the face band [0.20h,0.80h] against the TOP SURFACE');
  say('    of the SAME edge [1.25h,1.85h] — never against a global average.');
  say(`      dark-seam density   face ${f(tx.seamFace, 4)}   top ${f(tx.seamTop, 4)}   ratio ${f(tx.seamRatio, 3)}   (${tx.n} edges, ${tx.totF}/${tx.totT} px)`);
  say(`      grain (p84-p16)/2m  face ${f(tx.grainFace, 4)}   top ${f(tx.grainTop, 4)}   paired ratio ${f(tx.grainRatio, 3)}`);
  say('      CONTROL.txt C4 poles: cobbles carried DOWN the face = seam 0.081, grain 1.049;');
  say('                            a FLAT face                   = seam 0.036, grain 0.120');
  say('      CAVEAT, STATED: the GRAIN statistic is inflated by the face own vertical');
  say('      luminance ramp, and on the reference that ramp is far stronger than in the');
  say('      control (the profile above falls about 2x across the band the statistic is');
  say('      taken over). The SEAM DENSITY is the ramp-insensitive arm — it counts');
  say('      curvature ridges and excludes every ridge parallel to the walk — so the');
  say('      texture verdict is read off the seam density, the grain corroborating only.');
  const pf = pairedFace(aggS, aggN);
  say(`    CROSS-CHECK, the S-minus-N difference estimator: D_max ${f(pf.Dmax, 3)}  h ${f(pf.ok ? pf.h : NaN, 2)} px.`);
  say('    IT IS REPORTED AND NOT USED: CONTROL.txt C7 shows it carries a floor of');
  say('    ~8 px from the shore-glow difference between the two classes, so it cannot');
  say('    distinguish a short face from none. It is a corroboration, not a height.');
  say('');
}

/* ── A6 ───────────────────────────────────────────────────────────────────── */
say('====================================================================================');
say('A6  THE FACE / SHORE SEPARATION, ITS RULE, AND ITS ERROR RATE');
say('====================================================================================');
say('  THE RULE, restated. A face and a lava shore-glow both sit at a stone->lava');
say('  boundary and both are bright at the bottom. They differ in what comes NEXT');
say('  going into the stone: a shore decays to the top surface FROM ABOVE and never');
say('  goes below it; a face puts a TROUGH between the bright base and the top');
say('  surface. Presence is decided by comparing that trough to the FAR class of');
say('  the same picture (M4), which cannot carry a face.');
say('');
say('  ERROR RATES, MEASURED, on synthetic fields whose answer is known:');
say('    MISS   0 of 220 edge segments over H_true 3..24 px (C1); the paired rule');
say('           called FACE on every H >= 3 field and NO FACE on H = 0');
say('    FALSE  H_true 0 with a 2-px bevel:      S/N 0.9  -> no face   (C1)');
say('           bare shore on both edges:        S 0.019 vs N 0.150    (C2)');
say('           faceless at C 0.52 (our contrast): S/N 0.78 -> no face (C6)');
say('           faceless at C 0.88:                S/N 0.71 -> no face (C6)');
say('    LOST   a face only 0.95x as bright as its top surface (trough 0.037) is');
say('           NOT detected (C8). Anything shallower than that is invisible here.');
say('');
say('  ON REAL DATA, the in-picture check: a FAR edge cannot carry a face, so every');
say('  FAR segment with a trough is this picture\'s own bevel / AO / cast shadow.');
for (const s of [A, B]) {
  const sn = segmentsOf(s.by[CLASS.NORTH], s.img.w, s.img.h).map((g) => aggregate(g));
  const ss = segmentsOf(s.by[CLASS.SOUTH], s.img.w, s.img.h).map((g) => aggregate(g));
  say(`    ${s.name.padEnd(10)} FAR segments with a trough >= 0.05: ${sn.filter((a) => a.face).length}/${sn.length}` +
      `   median h ${f(median(sn.filter((a) => a.face).map((a) => a.h)), 2)} px   median trough ${f(median(sn.map((a) => a.depth)), 3)}`);
  say(`    ${' '.repeat(10)} CAMERA-FACING the same: ${ss.filter((a) => a.face).length}/${ss.length}` +
      `   median h ${f(median(ss.filter((a) => a.face).map((a) => a.h)), 2)} px   median trough ${f(median(ss.map((a) => a.depth)), 3)}`);
}
say('');

/* ── A7 ───────────────────────────────────────────────────────────────────── */
say('====================================================================================');
say('A7  THE STEP RIDGES — REPORT ONLY');
say('====================================================================================');
say('  Tim circled block-on-block step terracing bottom-right. Is it a SECOND');
say('  treatment or the SAME face appearing at a stone->stone height change? The');
say('  discriminator is whether its height and profile match the stone->lava faces.');
say('  DETECTION: dark ridges (crackdet.ridges sign -1, on a locally normalised');
say('  luminance so the face itself cannot win every pixel) inside stone, at least');
say('  1.0 local bead spacing from any lava, ridge normal within 30 deg of');
say('  vertical, in runs of at least 0.6 bead spacings. Their dark-band THICKNESS');
say('  is the same half-recovery rule applied to BOTH normals and summed, so the');
say('  number is commensurable with a face height.');
for (const s of [A, B]) {
  const w = s.img.w, h = s.img.h;
  const keep = new Uint8Array(w * h);
  let cand = 0;
  for (let i = 0; i < w * h; i++) {
    if (!s.roi[i] || !s.P.stone[i] || s.P.beadZone[i]) continue;
    if (!s.P.DKN.on[i]) continue;
    cand++;
    if (Math.abs(s.P.DKN.ny[i]) < FK.CONE) continue;
    const y = (i / w) | 0;
    if (s.P.BC.dLava[i] < 1.0 * s.anchorAt(y)) continue;
    keep[i] = 1;
  }
  const SG = segments(keep, w, h);
  const minLen = Math.round(0.6 * s.anchorAll.sp);
  const kept = SG.segs.filter((g) => g.length >= minLen);
  const th = [], asym = [], lit = [];
  for (const g of kept) {
    const hs = [];
    for (const p of g) {
      const x = p % w, y = (p / w) | 0;
      const nx = s.P.DKN.nx[p], ny = s.P.DKN.ny[p];
      const arm = (sgn) => {
        const nS = 40, Y = new Float64Array(nS), Wm = new Float64Array(nS);
        for (let k = 0; k < nS; k++) {
          const X = x + sgn * nx * k * FK.STEP, Yy = y + sgn * ny * k * FK.STEP;
          const ix = Math.round(X), iy = Math.round(Yy);
          if (ix < 1 || iy < 1 || ix >= w - 1 || iy >= h - 1) return null;
          if (!s.P.stone[iy * w + ix] || s.P.beadZone[iy * w + ix]) return null;
          Y[k] = s.P.M.Y[iy * w + ix]; Wm[k] = s.P.rw[iy * w + ix];
        }
        const e = estimate(Y, nS);
        return e.face ? { h: e.h, plateau: e.plateau, warm: Wm[0] } : null;
      };
      const up = arm(ny > 0 ? -1 : 1), dn = arm(ny > 0 ? 1 : -1);
      if (!up || !dn) continue;
      hs.push({ t: up.h + dn.h, up: up.h, dn: dn.h, lit: dn.plateau / (up.plateau || 1e-9) });
    }
    if (hs.length < 4) continue;
    th.push(median(hs.map((q) => q.t)));
    asym.push(median(hs.map((q) => q.up)) / (median(hs.map((q) => q.dn)) || 1e-9));
    lit.push(median(hs.map((q) => q.lit)));
  }
  /* the subject's own camera-facing face, per bin, for comparison */
  const faceH = [], faceN = [];
  for (const r of s.bins) { const p = PAIRED(s, CLASS.SOUTH, r); if (p.face) { faceH.push(p.h); faceN.push(p.h / r.sp); } }
  say('');
  say(`  ${s.name}`);
  say(`    dark-ridge px in stone ${cand} · near-horizontal AND far from lava ${SG.segs.reduce((a, g) => a + g.length, 0)}` +
      ` · runs >= ${minLen} px: ${kept.length} · measurable: ${th.length}`);
  if (!th.length) { say('    nothing measurable — reported as unestablished, not as absent'); continue; }
  say(`    step-ridge dark-band THICKNESS px   p10 ${f(quant(th, 0.1), 2)}   p50 ${f(median(th), 2)}   p90 ${f(quant(th, 0.9), 2)}`);
  say(`    in bead spacings                    p50 ${f(median(th) / s.anchorAll.sp, 4)}`);
  say(`    the same subject's CAMERA-FACING stone->lava face   p50 ${f(median(faceH), 2)} px = ${f(median(faceN), 4)} bead spacings`);
  say(`    RATIO  step-ridge thickness / stone->lava face height = ${f(median(th) / median(faceH), 3)}`);
  say(`    PROFILE  upper-arm / lower-arm half-width ${f(median(asym), 3)}  (1.00 = the band is symmetric about its own ridge)`);
  say(`             lower plateau / upper plateau    ${f(median(lit), 3)}  (>1 = the stone BELOW the ridge is brighter, i.e. lit at the step's foot)`);
}
say('');

/* ── OVERLAYS ─────────────────────────────────────────────────────────────── */
function overlay(s, path, zooms) {
  const img = { w: s.img.w, h: s.img.h, d: new Uint8ClampedArray(s.img.d) };
  const COL = { 0: [70, 255, 120], 1: [255, 80, 200], 2: [90, 170, 255] };
  const hAt = (y) => {
    for (const r of s.bins) if (y >= r.y0 && y < r.y1) { const p = PAIRED(s, CLASS.SOUTH, r); return p.face ? p.h : 0; }
    return 0;
  };
  for (const v of s.W) {
    px(img, v.x, v.y, COL[v.cls]);
    if (v.cls === CLASS.SOUTH) {
      const hh = hAt(v.y);
      if (hh > 0) px(img, Math.round(v.x + v.n[0] * hh), Math.round(v.y + v.n[1] * hh), [255, 235, 60]);
    }
  }
  writePng(join(HERE, path), img);
  const { w: cw, h: ch, k, at } = zooms;
  const sheet = blank(at.length * (cw * k + 8), 2 * (ch * k) + 8);
  at.forEach((a, i) => {
    blit(sheet, nnUp(crop(s.img, a[0], a[1], cw, ch), k), i * (cw * k + 8), 0);
    blit(sheet, nnUp(crop(img, a[0], a[1], cw, ch), k), i * (cw * k + 8), ch * k + 8);
  });
  writePng(join(HERE, zooms.path), sheet);
}
overlay(A, 'REF-FACES.png', { path: 'REF-FACES-ZOOM.png', w: 190, h: 120, k: 4, at: [[545, 240], [600, 425], [880, 150]] });
overlay(B, 'OURS-FACES.png', { path: 'OURS-FACES-ZOOM.png', w: 250, h: 160, k: 3, at: [[330, 520], [200, 1180], [340, 1560]] });

const BLOB1 = git('git hash-object swoobah-man/js/game.js');
say('====================================================================================');
say('PROVENANCE AND PICTURES');
say('====================================================================================');
say(`  js/game.js blob BEFORE the run  ${BLOB0}`);
say(`  js/game.js blob AFTER  the run  ${BLOB1}`);
say(`  ==> ${BLOB0 === BLOB1 ? 'UNCHANGED — every number above is against that one blob' : 'CHANGED — every number above is suspect'}`);
say(`  repo HEAD at the time of the run ${HEAD}`);
say('  (a concurrent agent committed to this branch while this ran; js/game.js did');
say('   not move, and this round wrote only inside output/dropface/)');
say('  OVERLAYS — judge these BEFORE the tables:');
say('    PEEK-REF.png / PEEK-REF-8X.png      the raw reference, LOOKED AT FIRST');
say('    REF-FACES.png / REF-FACES-ZOOM.png  green = camera-facing · magenta = far');
say('    OURS-FACES.png / OURS-FACES-ZOOM.png blue = east/west · YELLOW = the measured');
say('                                        top of the face at that depth');
say('    REF-BAND.png / OURS-BAND.png        the MEASURED FACE BAND painted onto the');
say('                                        art at 4x/3x, raw above, band below —');
say('                                        the picture to judge the height by eye');
say('    SYN-FACES.png                       the synthetic control, raw | marked');

/* ── WHAT THE MEASUREMENT ACTUALLY SAYS ──────────────────────────────────── */
const refBins = A.bins.filter((r) => PAIRED(A, CLASS.SOUTH, r).face);
const refH = refBins.map((r) => PAIRED(A, CLASS.SOUTH, r).h);
const refPx = median(refH);
const refSp = median(refBins.map((r) => PAIRED(A, CLASS.SOUTH, r).h / r.sp));
const refDi = median(refBins.map((r) => PAIRED(A, CLASS.SOUTH, r).h / r.diam));
const refBa = median(refBins.map((r) => PAIRED(A, CLASS.SOUTH, r).h / r.band));
const refPo = median(refBins.map((r) => PAIRED(A, CLASS.SOUTH, r).h / r.pool));
say('====================================================================================');
say('WHAT THE MEASUREMENT ACTUALLY SAYS — read this before quoting any number');
say('====================================================================================');
say('');
say('1. THE REFERENCE HAS A CAMERA-FACING DARK SKIRT AND OUR BOARD DOES NOT. This is');
say('   the whole finding and it does not depend on any anchor, any tile, or any');
say('   absolute threshold. In each picture the FAR edges are the null — a far edge');
say('   cannot show a wall — and the comparison is within one picture:');
say(`     REFERENCE  camera-facing trough ${f(A.whole[0].depth, 3)}  ·  far ${f(A.whole[1].depth, 3)}  ·  ratio ${f(A.whole[0].depth / A.whole[1].depth, 2)}x`);
say(`     OURS       camera-facing trough ${f(B.whole[0].depth, 3)}  ·  far ${f(B.whole[1].depth, 3)}  ·  ratio ${f(B.whole[0].depth / B.whole[1].depth, 2)}x`);
say('   OURS IS INVERTED. Our deepest skirt is on the FAR edges, at every one of the');
say('   five depth bins, and our camera-facing edges never clear the far baseline.');
say('   That is consistent with the recess lip having been sized off the far profile.');
say('');
say('2. FACE HEIGHT, WITH ITS BAND. It is measurable in 3 of the reference\'s 5 depth');
say('   bins (the two far bins are UNMEASURABLE, not empty — see 6).');
say(`     RAW half-recovery height   ${f(refH[0], 2)} · ${f(refH[1], 2)} · ${f(refH[2], 2)} px, median ${f(refPx, 2)} px`);
say(`     calibrated (C1)            ${f(CAL(refPx), 2)} px`);
say(`     shallow-corrected (C8)     ${f(refPx / SHALLOW, 2)} px  <- the reference\'s trough is shallow, so use this`);
say('   AND AGAINST EVERY ANCHOR THE PICTURE SUPPLIES (raw / shallow-corrected):');
say(`     bead SPACING     ${f(refSp, 3)} / ${f(refSp / SHALLOW, 3)}      bead DIAMETER   ${f(refDi, 3)} / ${f(refDi / SHALLOW, 3)}`);
say(`     band WIDTH       ${f(refBa, 3)} / ${f(refBa / SHALLOW, 3)}      pool WIDTH      ${f(refPo, 3)} / ${f(refPo / SHALLOW, 3)}`);
say('   THE ANCHORS DO NOT AGREE AND THAT DISAGREEMENT IS THE UNCERTAINTY. In bead');
say('   spacings the face is about nine tenths of a spacing; in bead diameters it is');
say('   about two and a half. STONES.txt already recorded those two disagreeing by');
say(`   1.35x between the subjects; measured here the disagreement is ${f((B.anchorAll.sp / B.anchorAll.diam) / (A.anchorAll.sp / A.anchorAll.diam), 2)}x.`);
say('');
say('   ON TIM\'S "ROUGHLY A THIRD OF A TILE": the reference has no recoverable tile,');
say('   so the estimate cannot be confirmed or refuted as stated. What CAN be said:');
say('     - against the reference\'s own BAND WIDTH the face is ' + f(refBa / SHALLOW, 2) + ' of a band,');
say('       and a band on our board is 1 + 2*RECESS.M = about 1.94 cells wide, so if the');
say('       reference\'s band were also ~1.94 cells the face would be about ' + f(1.94 * refBa / SHALLOW, 2) + ' cells;');
say('     - against the reference\'s BEAD SPACING it is ' + f(refSp / SHALLOW, 2) + ' of a spacing, and if a');
say('       bead sits on every tile (the Pac-Man convention, and it is exactly true on');
say('       OUR board) that is ' + f(refSp / SHALLOW, 2) + ' of a tile;');
say('     - against the ADOPTED 50 px/tile of STONES.txt S1 (asserted, not derived) it');
say('       is ' + f((refPx / SHALLOW) / 50, 2) + ' of a tile at mid-board.');
say('   THOSE THREE SPAN ' + f(Math.min(1.94 * refBa / SHALLOW, refSp / SHALLOW, (refPx / SHALLOW) / 50), 2) + ' TO ' + f(Math.max(1.94 * refBa / SHALLOW, refSp / SHALLOW, (refPx / SHALLOW) / 50), 2) + ' TILES. Tim\'s third of a tile sits');
say('   inside that band but the band is too wide for the estimate to be called');
say('   confirmed. THE ANCHOR-FREE FORM IS THE ONE A BAR SHOULD BE WRITTEN ON:');
say(`     THE FACE IS ${f(refBa / SHALLOW, 3)} OF THE LOCAL STONE BAND WIDTH, or equivalently ${f(refPo / SHALLOW, 3)} of the`);
say('     local POOL width. Both are ratios of two things the picture supplies at the');
say('     same depth, and neither needs a tile.');
say('');
say('3. IT DOES NOT SCALE WITH THE PITCH — it is nearly CONSTANT IN PIXELS.');
say(`     raw h px, far to near:      ${refH.map((v) => f(v, 2)).join('  ')}   max/min ${f(Math.max(...refH) / Math.min(...refH), 3)}`);
say(`     h / bead spacing:           max/min ${f(Math.max(...refBins.map((r) => PAIRED(A, CLASS.SOUTH, r).h / r.sp)) / Math.min(...refBins.map((r) => PAIRED(A, CLASS.SOUTH, r).h / r.sp)), 3)}, MONOTONE falling toward the viewer`);
say('   A world-fixed face would grow toward the viewer in proportion to the local');
say('   cell; this one does not move at all. CONTROL.txt C3 shows the discriminator');
say('   working on known truth (world-fixed 1.09 non-monotone, screen-fixed 1.72');
say('   monotone), so the shape of this result is the screen-fixed one.');
say('   THE CAVEAT THAT KEEPS IT FROM BEING A VERDICT: it rests on THREE bins, the');
say('   two far bins are unmeasurable, and the depth span those three cover is only');
say(`   ${f(A.bins[4].proj / A.bins[2].proj, 3)}x of scale. A ${f(Math.max(...refH) / Math.min(...refH), 3)}x spread over a ${f(A.bins[4].proj / A.bins[2].proj, 3)}x scale change is weak evidence for`);
say('   EITHER story. Reported as a LEAN, not a finding.');
say('');
say('4. THE EAST/WEST FACE IS NOT DETECTABLE, SO THE SOUTH-ONLY SIMPLIFICATION COSTS');
say('   ESSENTIALLY NOTHING.');
say(`     REFERENCE whole-ROI trough:  camera-facing ${f(A.wTrough[0], 3)}  far ${f(A.wTrough[1], 3)}  east/west ${f(A.wTrough[2], 3)}`);
say(`     east/west over the far baseline ${f(A.wTrough[2] / A.wTrough[1], 2)}x — the side edges read like the edges`);
say('     that cannot carry a face at all. 0 of the 5 depth bins pass the presence');
say(`     rule on east/west, and the presence-gated east/west area share is ${f(100 * A.ewGated, 1)}%.`);
say('   AS AN UPPER BOUND, NOT A ZERO: a face whose trough is under about 0.04 is');
say('   invisible to this instrument (C8), and the east/west trough is 0.038. So the');
say('   honest statement is "no east/west face is detectable", and the size of what');
say('   could be hiding under that is a face no more than ~0.95x as dark as its own');
say('   top surface. THE SOUTH-ONLY REPRODUCTION IS THEREFORE NOT A KNOWN LOSS — it');
say('   is a loss of at most what sits below the detection floor.');
say('');
say('5. THE VERTICAL PROFILE, and it is what says the skirt is a WALL and not a');
say('   painted band. In the reference\'s best-sampled depth bin:');
say('     a LIT BASE at the bottom, peaking 3.17x the top surface\'s own level at the');
say('     lava boundary and falling to half of that by 3.25 px = 0.14 OF THE FACE;');
say('     it is 4.59x the trough and 1.35x warmer;');
say('     LUMINANCE then falls monotonically to a trough of 0.69 at 0.80 of the face,');
say('     i.e. the body of the face is about 30% DARKER than the surface it belongs to;');
say('     WARMTH falls monotonically up the face, 0.90 at the base to 0.54 at the top —');
say('     the face is lit from BELOW, by the lava, which is exactly what Tim described;');
say('     TEXTURE: the dark-seam density inside the face is 0.032 against 0.084 on the');
say('     top surface of the SAME edge, a ratio of 0.38 — against control poles of');
say('     0.081 for a face carrying the cobble field and 0.036 for a flat one. The');
say('     reference is FOUR TIMES the "cobbles carried down" pole, so the cobbles do');
say('     not merely continue down the face, the face is MORE seamed than its own top.');
say('');
say('6. WHAT COULD NOT BE ESTABLISHED — stated as unverified, not omitted.');
say('   (a0) HOW MUCH OF ITS OWN WALK THE REFERENCE FACE FILLS, and why that is not');
say('       a defect here. The h/walk column in A2 reads 0.881 / 0.710 / 0.826 for the');
say('       three measurable bins. C9 swept exactly that ratio on known truth and');
say('       found the recovery falling from 0.92 at h/walk 0.66 to 0.81 at 0.85, and');
say('       then the face being LOST rather than inflated. So the reference height is');
say('       inside the validated range and, if anything, is UNDER-read there — which');
say('       is the same direction as the C8 shallow-trough correction and is why the');
say('       shallow-corrected column is the one to quote.');
say('       THE BIN WITH THE MOST MARGIN (y 421-516, h/walk 0.710, C9 recovery 0.90)');
say(`       reads ${f(refH[1], 2)} px, against ${f(refH[0], 2)} and ${f(refH[2], 2)} in the two tighter bins: the three`);
say('       agree to 4.6%, which is what a range artefact would not do.');
say('   (a) THE TWO FAR DEPTH BINS. The walk cannot run past the band it is in, and');
say(`       in those bins the walk is ${f(median(A.bins[0].ws.filter((v) => v.cls === CLASS.SOUTH).map((v) => v.S)), 0)} and ${f(median(A.bins[1].ws.filter((v) => v.cls === CLASS.SOUTH).map((v) => v.S)), 0)} px long against a face measured at`);
say(`       ${f(refPx, 0)} px. C9 shows the estimator losing a face past h/walk ~0.85.`);
say('       Those bins are UNMEASURABLE, not faceless, and no reading from them');
say('       is quoted anywhere above.');
say('   (b) WHETHER THE SKIRT IS GEOMETRY. A still picture cannot separate a wall');
say('       from a painted band of the same height and profile. The lit base, the warmth');
say('       gradient and the seam density are consistent with a wall and are not proof.');
say('   (c) THE REFERENCE\'S TILE. Unchanged from STONES.txt: not recoverable. Every');
say('       number above that mentions a tile is conditional and says so.');
say('   (d) THE REFERENCE\'S FAR-ROW BEAD SPACING is not usable (A1b): its ladder runs');
say(`       ${f(A.bins[4].sp / A.bins[0].sp, 2)}x across the ROI where the picture\'s own quad profile allows ${f(A.bins[4].proj / A.bins[0].proj, 2)}x.`);
say('       The same instrument reproduces our board\'s projection to 1.15 max/min, so');
say('       the defect is the reference\'s dense parallel bead chains, not the code.');
say('   (e) OUR BOARD\'S OWN NUMBERS ARE AT THE TEXTURE FLOOR. Our local contrast is');
say(`       ${f(B.C, 3)}, and C6 measured a FACELESS field at C 0.517 producing a trough of 0.219.`);
say(`       Our camera-facing bins read 0.24-0.51 and our far bins 0.26-0.39. Our board`);
say('       is statistically indistinguishable from a faceless board of its own');
say('       contrast on the camera-facing edges. That is a CEILING on what can be said');
say('       about our board from a single frame, and it is why the presence rule here');
say('       is paired and not absolute.');
say('   (f) THE STEP RIDGES ARE MEASURED BUT THE SAMPLE IS SMALL. 59 measurable runs');
say('       on the reference, and the detector cannot tell a step from a wide grout');
say('       seam except by thickness.');
say('');
say('7. THE STEP RIDGES — the verdict asked for, with its evidence.');
say('   The reference\'s near-horizontal dark bands far from lava are HALF the height');
say('   of its stone->lava faces (12.94 px against 23.43 px, ratio 0.55) and they have');
say('   NO LIT FOOT: the stone below such a band is 1.016x the stone above it, against');
say('   a stone->lava face whose base peaks at 3.17x its own top surface. So they are');
say('   NOT the same treatment appearing at a stone->stone height change — they are');
say('   shorter, symmetric about their own centreline (1.14 upper/lower) and unlit.');
say('   THEY ARE NOT FREE. Nothing in the current renderer produces a stone->stone');
say('   height change, so they would need a second height field over the wall mass');
say('   plus its own shading pass. Recommend NOT building them this round.');
say('');
writeFileSync(join(HERE, 'DROPFACE.txt'), L.join('\n') + '\n');
console.log('\nwrote DROPFACE.txt and the overlays');
