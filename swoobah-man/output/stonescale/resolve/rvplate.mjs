/* rvplate.mjs — PREREG-RESOLVE ④(c)'s deliverable: a CORRECTED same-scale plate
 * at ONE MEASURED cell scale, beside a rebuild of the original.
 *
 * THE ORIGINAL PANEL IS REBUILT, NOT READ. output/colour/PLATE-SAMESCALE-2X.png
 * is a PNG and this round decodes nothing; instead the identical construction is
 * re-run here off the same two .bin subjects — colour.mjs:924-929, verbatim in
 * geometry:
 *     CW 430, CH2 300
 *     LEFT   crop(ref,   380, 250, CW, CH2)                     then nearest x2
 *     RIGHT  crop(oursD, centre, CW, CH2)                       then nearest x2
 *     oursD = ours box-downsampled by kScale = oursCellMid / 50
 *             = 52.473 / 50 = 1.0495   (colour.mjs:782, COLOUR.txt:119,123)
 * so the left panel is the reference at NATIVE resolution and the right is our
 * board brought to 50 px per TILE. The basis is the CELL, not the stone.
 */
import { join } from 'node:path';
import { boxDown, crop, blank, blit, text, writePng, HERE, f } from './rvlib.mjs';
import { resample } from './rvcount.mjs';

import { readFileSync as _rf } from 'node:fs';
import { ourCellPx } from '../../ruler/ruler.mjs';

export const CW = 430, CH2 = 300;
/* ⚠ CITED_PXT IS DELIBERATELY STILL 50 AND MUST STAY 50. This module's
 * `original()` REBUILDS THE RETIRED PLATE on purpose, so the corrected plate
 * beside it has something to be corrected FROM. It is the "before" panel, not a
 * ruler anyone should adopt. The constant itself was retired 2026-08-22 —
 * output/tilemock2/metric.mjs:9, output/ruler/SWEEP.txt. */
export const CITED_PXT = 50;                    // ✗ RETIRED — kept as the "before" panel only
/* ✗ WAS TYPED: export const OURS_CELL_MID = 52.473;   // output/colour/COLOUR.txt:119
 * A MEASUREMENT typed into an instrument is a stale-number generator. It is now
 * read out of the camera solve of the very subject this module resamples —
 * SUBJECTS.json's P.cellWDev at the frame's vertical centre, which is how
 * output/colour/colour.mjs:391 obtained 52.473 in the first place.
 * RULER SWEEP, 2026-08-22. */
export const OURS_CELL_MID = (() => {
  const S = JSON.parse(_rf(new URL('./SUBJECTS.json', import.meta.url), 'utf8'));
  return ourCellPx(S.oursOn.P, 'rvplate.mjs').atY(S.oursOn.h / 2);
})();
export const OURS_CELL_MID_RETIRED = 52.473;    // ✗ what was typed here
export const K_SCALE = OURS_CELL_MID / CITED_PXT;
export const REF_CROP = { x: 380, y: 250 };     // output/colour/colour.mjs:927

/** the original plate's two panels, rebuilt */
export function original(ref, ours) {
  const oursD = boxDown(ours, K_SCALE);
  const L = crop(ref, REF_CROP.x, REF_CROP.y, REF_CROP.x + CW, REF_CROP.y + CH2, 2);
  const cx = Math.max(0, (oursD.w >> 1) - (CW >> 1)), cy = Math.max(0, (oursD.h >> 1) - (CH2 >> 1));
  const R = crop(oursD, cx, cy, cx + CW, cy + CH2, 2);
  return { L, R, oursD, oursCrop: { x: cx, y: cy } };
}

/**
 * The CORRECTED plate. Both boards are brought to ONE MEASURED scale — the same
 * number of plate pixels per DOT PITCH — using each image's own measured pitch at
 * the depth of its own crop. No repo constant is read.
 * @param refPitch  MEASURED px per dot pitch on the reference at the crop's y
 * @param oursPitch MEASURED px per dot pitch on our board at the crop's y
 * @param target    plate px per dot pitch, the same for both
 */
export function corrected(ref, ours, refPitch, oursPitch, target = 100) {
  const kr = target / refPitch, ko = target / oursPitch;
  /* the same FIELD OF VIEW on both, measured in dot pitches, so the two panels
   * show the same amount of BOARD rather than the same number of pixels */
  const fovPitches = 8.0;
  const srcRefW = Math.round(fovPitches * refPitch), srcRefH = Math.round(srcRefW * CH2 / CW);
  const srcOurW = Math.round(fovPitches * oursPitch), srcOurH = Math.round(srcOurW * CH2 / CW);
  const rx = Math.max(0, Math.min(ref.w - srcRefW, REF_CROP.x + (CW >> 1) - (srcRefW >> 1)));
  const ry = Math.max(0, Math.min(ref.h - srcRefH, REF_CROP.y + (CH2 >> 1) - (srcRefH >> 1)));
  const ox = Math.max(0, (ours.w >> 1) - (srcOurW >> 1));
  const oy = Math.max(0, (ours.h >> 1) - (srcOurH >> 1));
  const L = resample(crop(ref, rx, ry, rx + srcRefW, ry + srcRefH, 1), kr);
  const R = resample(crop(ours, ox, oy, ox + srcOurW, oy + srcOurH, 1), ko);
  return { L, R, kr, ko, srcRefW, srcOurW, rect: { rx, ry, ox, oy } };
}

export function writePlate(file, O, C, note) {
  const GAP = 16, CAP = 30;
  const w = Math.max(O.L.w + O.R.w, C.L.w + C.R.w) + 3 * GAP;
  const h = CAP + O.L.h + CAP + Math.max(C.L.h, C.R.h) + 4 * GAP + 40;
  const img = blank(w, h, [10, 10, 12]);
  let y = GAP;
  text(img, 'ORIGINAL PLATE-SAMESCALE-2X REBUILT - NORMALISED PER TILE ON THE CITED PXT 50', GAP, y, [255, 210, 90], 2); y += CAP;
  blit(img, O.L, GAP, y); blit(img, O.R, GAP * 2 + O.L.w, y);
  text(img, 'LEFT REFERENCE NATIVE', GAP + 6, y + 6, [255, 255, 255], 2);
  text(img, 'RIGHT OURS AT 50 PX/TILE', GAP * 2 + O.L.w + 6, y + 6, [255, 255, 255], 2);
  y += O.L.h + GAP * 2;
  text(img, 'CORRECTED - BOTH AT ONE MEASURED SCALE, 100 PLATE PX PER DOT PITCH', GAP, y, [120, 255, 150], 2); y += CAP;
  blit(img, C.L, GAP, y); blit(img, C.R, GAP * 2 + C.L.w, y);
  text(img, 'LEFT REFERENCE', GAP + 6, y + 6, [255, 255, 255], 2);
  text(img, 'RIGHT OURS', GAP * 2 + C.L.w + 6, y + 6, [255, 255, 255], 2);
  y += Math.max(C.L.h, C.R.h) + GAP;
  for (const [i, s] of note.entries()) text(img, s, GAP, y + i * 18, [200, 200, 210], 2);
  writePng(join(HERE, file), img);
  return { file, w: img.w, h: img.h };
}
export { f };
