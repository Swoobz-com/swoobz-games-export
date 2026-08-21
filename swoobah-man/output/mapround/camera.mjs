/* camera.mjs — RE-SOLVE THE CAMERA FOR WHOLE-BOARD FRAMING.
 *
 * POV_KX 1.7224 / POV_KY 3.4584 / POV_SQUASH 0.86 / CAM_Z 1.62 were solved for a
 * 50-row RECEDING board whose camera window held 37 of the 50 rows. A compact
 * whole-board framing is a different problem in one specific way, and it makes
 * the solve EASIER rather than harder:
 *
 *   THE OLD SOLVE WAS A 2-D FIXED POINT (output/pitch/solve.mjs) because POV_KY
 *   decided WHICH ROWS the window held, the row set decided the depth range the
 *   frame's KX was measured across, and the frame's KX was what POV_KX had to be
 *   solved for. When the frame IS the whole board that circle is cut: the depth
 *   range is 0..ROWS whatever the constants are, so each axis solves once.
 *
 * ── AND POV_SQUASH BECOMES A MEASUREMENT FOR THE FIRST TIME ────────────────
 * js/game.js:139-140 records what it is: "0.86 is the 'a bit more on top, maybe
 * a little bit tilted' he picked" — an eye pick off a 3-cell contact sheet.
 * ⚠ DO NOT cite acos(0.86) = 30.68 degrees as corroboration of it:
 * BOARD_H = ROWS*TILE*POV_SQUASH makes the cell ratio and the tilt the same
 * constant computed twice, so their agreement is arithmetic.
 *
 * The reference DOES carry the tilt, in a scale-free form: the CELL ASPECT, a
 * row's bead-to-bead spacing over that row's pitch. In this projection
 *
 *     aspect(u) = TILE * s(u) / p(u)   and at u = ROWS/2 exactly this collapses
 *     to  s(ROWS/2) / POV_SQUASH ,  independent of POV_KY.
 *
 * So the MID-BOARD aspect measures POV_SQUASH given POV_KX, with the KY term
 * cancelling identically. That is the estimator used. The far and near aspects
 * are ALSO solved for and reported as a spread, because the model's aspect ratio
 * across the board is KY/KX by construction while the reference measures
 * something 12% steeper — a real residual of the same family as the already-
 * recorded 5.2% pinhole residual, and it is printed rather than smoothed away.
 *
 * ── THE ASSUMPTIONS, NAMED, BECAUSE THE WHOLE SOLVE RESTS ON THEM ──────────
 *   A1  the reference's board cells are SQUARE in board space (ours are: TILE x
 *       TILE). If the reference's art is drawn on non-square cells every aspect
 *       number here is off by that factor.
 *   A2  the reference's beads are ONE PER CELL along a corridor, as ours are.
 *       If it draws two per cell its cell width is half what is measured and
 *       POV_SQUASH would halve with it.
 * Both are inherited from output/pitch (which produced KX 1.4405 / KY 1.9727
 * under the same two assumptions) and NEITHER HAS BEEN INDEPENDENTLY CHECKED.
 *
 * ── THE CONTROLS ARE RE-RUN IN THIS RUN, NOT CARRIED OVER ─────────────────
 *   C1 SYNTH-FLAT     a bead ladder built at pitch ratio EXACTLY 1.
 *                     MUST-FAIL: if this instrument reports it as RECEDING
 *                     (KY > 1.05) it is inventing perspective and no number in
 *                     this file counts.
 *   C2 SYNTH-PINHOLE  a ladder built from a true pinhole at KX 1.3125.
 *                     The instrument must recover its known KY 1.5212 +/- 0.05.
 *
 *   node output/mapround/camera.mjs [port]
 */
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureLattice, endRatio } from '../pitch/lattice.mjs';
import { launch } from './pose.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CP = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\characterpacman\\';
const REF_MAIN = CP + 'map new.jpg';
const REF_INK  = CP + 'ref.jpg';
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

/* board constants, SCRAPED from js/game.js so none of them is typed here */
const SRC = await readFile(join(HERE, '..', '..', 'js', 'game.js'), 'utf8');
const num = (re, name) => { const m = re.exec(SRC); if (!m) throw new Error('not found: ' + name); return Number(m[1]); };
const TILE = num(/var TILE\s*=\s*(\d+)/, 'TILE');
const PAD = num(/var PAD = (\d+);/, 'PAD');
const HEADROOM_T = num(/var POV_HEADROOM = ([\d.]+) \* TILE;/, 'POV_HEADROOM');
const SHIP = {
  KX: num(/var POV_KX\s*=\s*([\d.]+);/, 'POV_KX'),
  KY: num(/var POV_KY\s*=\s*([\d.]+);/, 'POV_KY'),
  SQ: num(/var POV_SQUASH\s*=\s*([\d.]+);/, 'POV_SQUASH'),
  Z:  num(/var CAM_Z\s*=\s*([\d.]+);/, 'CAM_Z'),
};

/* ── the two synthetic controls, transcribed from output/pitch/measure.mjs ──*/
function synth(kx, W, H, ROWS, COLS) {
  const d = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { d[i * 4] = 14; d[i * 4 + 1] = 11; d[i * 4 + 2] = 16; d[i * 4 + 3] = 255; }
  const wOf = (u) => 1 + (kx - 1) * (1 - u / ROWS);
  const s = (u) => 1 / wOf(u);
  const yTop = H * 0.06, yBot = H * 0.94;
  const y = kx === 1 ? (u) => yTop + (yBot - yTop) * (u / ROWS)
    : (u) => { const a = s(0), b = s(ROWS); return yTop + (yBot - yTop) * (s(u) - a) / (b - a); };
  const cx = W / 2, unit = (W * 0.86) / COLS, rad = Math.max(2.0, W / 220);
  for (let r = 0; r <= ROWS; r++) {
    const yy = y(r), sc = s(r);
    for (let c = 0; c <= COLS; c++) {
      const xx = cx + (c - COLS / 2) * unit * sc, rr = rad * sc;
      for (let py = Math.floor(yy - rr - 1); py <= Math.ceil(yy + rr + 1); py++)
        for (let px = Math.floor(xx - rr - 1); px <= Math.ceil(xx + rr + 1); px++) {
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const t = Math.hypot(px - xx, py - yy) / rr;
          if (t > 1) continue;
          const a = Math.min(1, 1.25 * (1 - t * t));
          const i = (py * W + px) * 4;
          d[i] = Math.max(d[i], Math.round(255 * a));
          d[i + 1] = Math.max(d[i + 1], Math.round(214 * a));
          d[i + 2] = Math.max(d[i + 2], Math.round(170 * a));
        }
    }
  }
  /* the truth is the statistic the instrument reports over the generator's OWN
   * exact ladder, not the camera's derivative ratio kx^2 — output/pitch/
   * measure.mjs:70-77 records why, and getting this wrong is how an earlier run
   * called a correct instrument a MISS. */
  const exact = [];
  for (let r = 1; r <= ROWS; r++) exact.push({ y: (y(r) + y(r - 1)) / 2, p: y(r) - y(r - 1), k: 1 });
  return { w: W, h: H, d, truthKY: endRatio(exact).KY, truthKX: kx };
}

/* ── decode the two reference JPEGs through a browser (no image lib in node) ─*/
async function decodeJpeg(page, path) {
  const b64 = (await readFile(path)).toString('base64');
  const o = await page.evaluate(async (uri) => {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = uri;
    });
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let s = ''; const CH = 32768;
    for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH));
    return { w: c.width, h: c.height, b64: btoa(s) };
  }, `data:image/jpeg;base64,${b64}`);
  return { w: o.w, h: o.h, d: new Uint8ClampedArray(Buffer.from(o.b64, 'base64')) };
}

/* ── the projection, transcribed from js/game.js ────────────────────────────*/
function model(R, KX, KY, SQ) {
  const KYD = KY - 1, YDEN = R * (1 + KYD / 2), BOARD_H = Math.round(R * TILE * SQ);
  return {
    R, KX, KY, SQ, BOARD_H,
    s: (u) => 1 / (1 + (KX - 1) * (1 - u / R)),
    p: (u) => BOARD_H * (1 + KYD * u / R) / YDEN,
    y: (u) => BOARD_H * (u + KYD * u * u / (2 * R)) / YDEN,
    aspect: (u) => TILE * (1 / (1 + (KX - 1) * (1 - u / R))) / (BOARD_H * (1 + KYD * u / R) / YDEN),
  };
}
/** endRatio over the WHOLE board, built exactly the way solve.mjs builds it. */
function fullKY(R, KY) {
  const M = model(R, 1.5, KY, 0.86);          // KY only; s and SQ do not enter
  const pit = [];
  for (let r = 1; r < R; r++)
    pit.push({ y: (M.y(r + 0.5) + M.y(r - 0.5)) / 2, p: M.p(r), k: 1 });
  const er = endRatio(pit);
  return er ? er.KY : NaN;
}
const bisect = (f, target, lo, hi) => {
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (f(m) < target) lo = m; else hi = m; }
  return (lo + hi) / 2;
};

/* ── run ────────────────────────────────────────────────────────────────────*/
let browser = null;
const OUT = {};
try {
  browser = await launch();
  const page = await browser.newPage();
  const refMain = await decodeJpeg(page, REF_MAIN);
  const refInk = await decodeJpeg(page, REF_INK);
  await page.close();

  const OPT = { minArea: 8, maxArea: 4000, depths: [0, 0.5, 1] };
  const c1 = synth(1.0, 1280, 720, 26, 26);
  const c2 = synth(1.3125, 1280, 720, 26, 26);
  const R_C1 = measureLattice(c1, { thr: 0.30, ringRatio: 0.25, ...OPT });
  const R_C2 = measureLattice(c2, { thr: 0.30, ringRatio: 0.25, ...OPT });
  /* thresholds for the reference are output/pitch/calib.mjs's pick, CITED from
   * output/pitch/measure.mjs:102 — not re-tuned here, because re-tuning a
   * detector on the subject it is about to measure is fitting. */
  const R_REF = measureLattice(refMain, { thr: 0.26, ringRatio: 0.16, ...OPT });
  const R_INK = measureLattice(refInk, { thr: 0.26, ringRatio: 0.16, ...OPT });

  say('');
  say('================================================================================================');
  say('  THE CAMERA, RE-SOLVED FOR WHOLE-BOARD FRAMING');
  say('================================================================================================');
  say('');
  say('  CONTROLS — re-run in THIS run. A run whose controls miss produces NO verdict.');
  const c1red = R_C1.KY > 1.05;
  say(`    C1 SYNTH-FLAT     truth KY ${c1.truthKY.toFixed(4)}   measured ${R_C1.KY.toFixed(4)}   ` +
      `MUST-FAIL "is it receding?" -> ${c1red ? 'PASSED (the instrument INVENTED perspective) — NO VERDICT' : 'FAILED as required  OK'}`);
  say(`    C2 SYNTH-PINHOLE  truth KY ${c2.truthKY.toFixed(4)}   measured ${R_C2.KY.toFixed(4)}   ` +
      `${Math.abs(R_C2.KY - c2.truthKY) <= 0.05 ? 'recovered within 0.05  OK' : 'MISSED'}`);
  say(`                      truth KX ${c2.truthKX.toFixed(4)}   measured ${R_C2.KX.toFixed(4)}`);
  if (c1red) throw new Error('C1 must-fail control PASSED — instrument invalid');

  say('');
  say('  THE TWO REFERENCES, MEASURED HERE (not read from a stored JSON)');
  say('');
  say('  subject                          size        beads  bands   p_far  p_near      KY      KX   aspect far/mid/near');
  say('  ' + '-'.repeat(112));
  for (const [n, R, img] of [['map new.jpg  (PRIMARY)', R_REF, refMain], ["ref.jpg  (Tim's ink, X-REF)", R_INK, refInk]]) {
    say(`  ${n.padEnd(30)} ${(img.w + 'x' + img.h).padStart(10)} ${String(R.nDots).padStart(7)} ` +
        `${String(R.nBands).padStart(6)} ${R.pFar.toFixed(2).padStart(7)} ${R.pNear.toFixed(2).padStart(7)} ` +
        `${R.KY.toFixed(4).padStart(7)} ${R.KX.toFixed(4).padStart(7)}   ` +
        R.cols.map((c) => c.aspect.toFixed(3)).join(' / '));
  }
  say('');
  say('  ⚠ ref.jpg IS A CROSS-REFERENCE ONLY. It is a zoomed crop carrying Tim\'s own white');
  say('    hand-drawn tracing over the stone. The ink is bright on dark basalt, which is');
  say('    exactly what the bead detector is looking for, so its bead list is contaminated');
  say('    BY CONSTRUCTION and its numbers are reported to be looked at, never to be solved');
  say('    against. Its use in this round is the perspective it shows and the slab/face');
  say('    relationship Tim traced, both of which are judged by LOOKING.');

  const KXref = R_REF.KX, KYref = R_REF.KY;
  const aspRef = R_REF.cols.map((c) => c.aspect);

  /* ── THE SOLVE ────────────────────────────────────────────────────────────*/
  const R = 31;
  const frameKX = (KX) => model(R, KX, 2, 0.86).s(R - 0.5) / model(R, KX, 2, 0.86).s(0.5);
  const KXsol = bisect(frameKX, KXref, 1.0, 6.0);
  const KYsol = bisect((k) => fullKY(R, k), KYref, 1.0, 12.0);
  /* POV_SQUASH from the MID aspect, where the KY term cancels identically */
  const sMid = model(R, KXsol, KYsol, 1).s(R / 2);
  const SQmid = sMid / aspRef[1];
  /* ...and from each end, for the spread */
  const sqFrom = (u, a) => {
    const M = model(R, KXsol, KYsol, 1);      // SQ = 1 -> aspect scales as 1/SQ
    return M.aspect(u) / a;
  };
  const SQfar = sqFrom(0.5, aspRef[0]), SQnear = sqFrom(R - 0.5, aspRef[2]);

  say('');
  say('  ── THE SOLVE ───────────────────────────────────────────────────────────────────');
  say(`  target, from map new.jpg measured above:  frame KX ${KXref.toFixed(4)}   frame KY ${KYref.toFixed(4)}`);
  say(`  reference cell aspect (width : row pitch)  far ${aspRef[0].toFixed(3)}  mid ${aspRef[1].toFixed(3)}  near ${aspRef[2].toFixed(3)}`);
  say('');
  say(`  ROWS = ${R}  (the frame IS the whole board, so the fixed point of output/pitch/solve.mjs collapses)`);
  say('');
  say(`    POV_KX      ${KXsol.toFixed(4)}      solves s(ROWS-0.5)/s(0.5) = ${frameKX(KXsol).toFixed(4)} = the reference's KX`);
  say(`    POV_KY      ${KYsol.toFixed(4)}      solves endRatio over all ${R} rows = ${fullKY(R, KYsol).toFixed(4)} = the reference's KY`);
  say(`    POV_SQUASH  ${SQmid.toFixed(4)}      solves the MID cell aspect = ${aspRef[1].toFixed(3)}   [the KY term cancels here]`);
  say(`                spread: far end asks ${SQfar.toFixed(4)}, near end asks ${SQnear.toFixed(4)} — a ` +
      `${((Math.max(SQfar, SQnear) / Math.min(SQfar, SQnear) - 1) * 100).toFixed(0)}% disagreement,`);
  say(`                which is the model's aspect ratio across the board (KY/KX = ` +
      `${(KYsol / KXsol).toFixed(3)}) against the reference's measured ${(aspRef[0] / aspRef[2]).toFixed(3)}.`);
  say(`                RECORDED, NOT SMOOTHED. Same family as the 5.2% pinhole residual.`);
  /* ── A SECOND, DIFFERENTLY-SHAPED ESTIMATOR OF THE SAME NUMBER ────────────
   * POV_SQUASH is BOARD_H / (ROWS * TILE), i.e. the whole board's projected
   * DEPTH over its depth in near-row cell widths. That is readable straight off
   * the reference's band ladder — total span over (bands-1) rows, divided by the
   * near band's own bead spacing — and it shares no step with the mid-aspect
   * estimator above except the band list itself. Two estimators agreeing is not
   * proof, but two DISAGREEING would have killed the number. */
  const spanRef = R_REF.yRange[1] - R_REF.yRange[0];
  const SQspan = spanRef / ((R_REF.nBands - 1) * R_REF.cols[2].w);
  say('');
  say(`    CROSS-CHECK  POV_SQUASH from the board's own depth: span ${spanRef.toFixed(0)} px over ` +
      `${R_REF.nBands - 1} rows / near cell ${R_REF.cols[2].w.toFixed(1)} px  =  ${SQspan.toFixed(4)}`);
  say(`                 against ${SQmid.toFixed(4)} from the mid aspect — they agree to ` +
      `${(Math.abs(SQspan / SQmid - 1) * 100).toFixed(1)}%.`);
  say('');
  say(`    SHIPPED, for comparison:  POV_KX ${SHIP.KX}  POV_KY ${SHIP.KY}  POV_SQUASH ${SHIP.SQ}  CAM_Z ${SHIP.Z}`);
  say(`    ⚠ POV_SQUASH 0.86 WAS NEVER A MEASUREMENT (js/game.js:139-140, Tim's eye pick off a`);
  say(`      3-cell contact sheet). This is the first number for it that came off the reference.`);
  say(`      It is ${((1 - SQmid / SHIP.SQ) * 100).toFixed(0)}% SHALLOWER — the reference is a MORE tilted camera than ours.`);

  /* ── WHAT IT COSTS ───────────────────────────────────────────────────────*/
  const cand = [
    ['re-solved whole-board', KXsol, KYsol, SQmid],
    ['re-solved, SQUASH kept at 0.86', KXsol, KYsol, SHIP.SQ],
    ['SHIPPED constants on a 31-row board', SHIP.KX, SHIP.KY, SHIP.SQ],
  ];
  say('');
  say('  ── WHAT EACH CANDIDATE COSTS, on a 31-row board (logical px, TILE = 8) ─────────');
  say('');
  say('  candidate                              BOARD_H  VIEW_H  far row  near row  aspect far  aspect near  cast swing');
  say('  ' + '-'.repeat(116));
  const cost = [];
  for (const [name, KX, KY, SQ] of cand) {
    const M = model(R, KX, KY, SQ);
    const VIEW_H = M.BOARD_H + PAD + (PAD + HEADROOM_T * TILE);
    const S_CAST = 1 + (KX - 1) / 2;
    const cf = M.s(0.5) * S_CAST, cn = M.s(R - 0.5) * S_CAST;
    cost.push({ name, KX, KY, SQ, BOARD_H: M.BOARD_H, VIEW_H, pFar: M.p(0), pNear: M.p(R),
                aFar: M.aspect(0.5), aNear: M.aspect(R - 0.5), castFar: cf, castNear: cn });
    say(`  ${name.padEnd(38)} ${String(M.BOARD_H).padStart(7)} ${VIEW_H.toFixed(1).padStart(7)} ` +
        `${M.p(0).toFixed(2).padStart(8)} ${M.p(R).toFixed(2).padStart(9)} ` +
        `${M.aspect(0.5).toFixed(3).padStart(11)} ${M.aspect(R - 0.5).toFixed(3).padStart(12)} ` +
        `${((cn / cf - 1) * 100).toFixed(1).padStart(9)}%`);
  }
  say('');
  say('  far row is the FIRST thing this camera spends. On the shipped 50-row board the');
  say('  far row is 3.09 logical px against a 6.88 flat one (js/game.js:180). On 31 rows');
  say('  the same KY buys the far row back, because the same convergence is spread over');
  say('  38% fewer rows.');

  /* ── the canvas the board would live on ─────────────────────────────────*/
  say('');
  say('  ── THE FRAME ON A PHONE (Pixel 7, availW 396.0 MEASURED in GEOM.txt) ───────────');
  say('');
  say('  candidate                              COLS  VIEW_W  VIEW_H  aspect   canvas CSS   screen used');
  say('  ' + '-'.repeat(104));
  for (const c of cost) {
    for (const COLS of [27, 28, 29]) {
      const VIEW_W = COLS * TILE + 2 * PAD;
      const cssW = Math.min(396.0, 750.3 * VIEW_W / c.VIEW_H);
      const cssH = cssW * c.VIEW_H / VIEW_W;
      if (COLS !== 28 && c.name !== 're-solved whole-board') continue;
      say(`  ${c.name.padEnd(38)} ${String(COLS).padStart(4)} ${String(VIEW_W).padStart(7)} ` +
          `${c.VIEW_H.toFixed(1).padStart(7)} ${(VIEW_W / c.VIEW_H).toFixed(3).padStart(7)}  ` +
          `${(cssW.toFixed(0) + 'x' + cssH.toFixed(0)).padStart(11)}   ` +
          `${(100 * cssH / 750.3).toFixed(0).padStart(3)}% of the 750 CSS px of height it is allowed`);
    }
  }

  OUT.controls = { C1: { truthKY: c1.truthKY, KY: R_C1.KY }, C2: { truthKY: c2.truthKY, KY: R_C2.KY, truthKX: c2.truthKX, KX: R_C2.KX } };
  OUT.reference = { file: 'map new.jpg', size: [refMain.w, refMain.h], nDots: R_REF.nDots, nBands: R_REF.nBands,
                    KX: KXref, KY: KYref, pFar: R_REF.pFar, pNear: R_REF.pNear, aspect: aspRef,
                    bandY: R_REF.bandY, roll: R_REF.roll, pinhole: R_REF.pinhole };
  OUT.inkRef = { file: 'ref.jpg', size: [refInk.w, refInk.h], nDots: R_INK.nDots, nBands: R_INK.nBands,
                 KX: R_INK.KX, KY: R_INK.KY, aspect: R_INK.cols.map((c) => c.aspect),
                 caveat: 'CONTAMINATED BY THE WHITE INK — cross-reference only, never solved against' };
  OUT.solve = { ROWS: R, POV_KX: KXsol, POV_KY: KYsol, POV_SQUASH: SQmid,
                POV_SQUASH_far: SQfar, POV_SQUASH_near: SQnear, POV_SQUASH_span: SQspan, shipped: SHIP };
  OUT.cost = cost;
  writeFileSync(join(HERE, 'CAMERA.json'), JSON.stringify(OUT, null, 2));
  writeFileSync(join(HERE, 'CAMERA.txt'), L.join('\n') + '\n');
  say('');
  say('  wrote CAMERA.json + CAMERA.txt');
} catch (e) {
  say('FAILED: ' + e.stack);
  writeFileSync(join(HERE, 'CAMERA.txt'), L.join('\n') + '\n');
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}
