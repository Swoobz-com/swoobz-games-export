/* XL BOARD — STEP 5: the picture that settles it without any numbers.
 *
 * The agreement percentage says the plate and mapspec disagree. A percentage is
 * a thing you have to trust; a rectified board is a thing you can look at. This
 * un-projects the plate through the fitted homography into a flat top-down
 * 29 x 19 board and stands it next to the blueprint mapspec was drawn from, at
 * the same scale, with the same grid on both.
 *
 * If the two mazes are the same maze, the pools line up. If they are not, no
 * amount of camera solving will make them.
 */
import { readFileSync } from 'node:fs';
import { loadRaw, px, canvas, applyH, homography, COLS, ROWS, cellAt } from './_xl-lib.mjs';

const OUT = 'output/boardxl/';
const plate = loadRaw('plate');
const bp = loadRaw('blueprint');

/* THE CORNERS ARE TIM'S, NOT THE OPTIMISER'S. _qa-xl-fit.mjs lets the four
 * corners move to maximise agreement, which is right for asking "how well can
 * this grid POSSIBLY fit"; it is wrong for a picture, because with nothing real
 * to lock onto the optimiser wanders — it pulled the top-left corner 100 px in
 * and the rectified board came out with a pool touching the top edge where the
 * plate plainly paints a ring road. For LOOKING at, the board's four corners are
 * the ones Tim traced by hand. */
const seeds = JSON.parse(readFileSync(OUT + 'corner-seeds.json', 'utf8'));
const Hm = homography([[0, 0], [COLS, 0], [COLS, ROWS], [0, ROWS]], [seeds.tl, seeds.tr, seeds.br, seeds.bl]);

const CELL = 46;                                  // px per cell in the flat view
const BW = COLS * CELL, BH = ROWS * CELL;
const PAD = 28, GAP = 26, TITLE = 34;

const cv = canvas(BW + PAD * 2, TITLE + BH * 2 + GAP + PAD * 2 + TITLE);
for (let i = 0; i < cv.data.length; i += 4) {
  cv.data[i] = 14; cv.data[i + 1] = 13; cv.data[i + 2] = 18; cv.data[i + 3] = 255;
}

/** 5x7 stamp font, enough for a one-line label. */
const GLYPH = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'], D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'], H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'], J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'], L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'], N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'], R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'], T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'], V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'], X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'], Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'], 3: ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], 9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'], '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'], ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'], '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'], '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'], "'": ['00100', '00100', '00000', '00000', '00000', '00000', '00000'],
};
function text(x, y, str, s, r, g, b) {
  let cx = x;
  for (const ch of str.toUpperCase()) {
    const gl = GLYPH[ch] || GLYPH[' '];
    for (let ry = 0; ry < 7; ry++) for (let rx = 0; rx < 5; rx++) {
      if (gl[ry][rx] !== '1') continue;
      for (let sy = 0; sy < s; sy++) for (let sx = 0; sx < s; sx++) cv.set(cx + rx * s + sx, y + ry * s + sy, r, g, b);
    }
    cx += 6 * s;
  }
}

function grid(ox, oy) {
  for (let r = 0; r <= ROWS; r++) cv.line(ox, oy + r * CELL, ox + BW, oy + r * CELL, 70, 245, 245, r === 0 || r === ROWS ? 210 : 70, 1);
  for (let c = 0; c <= COLS; c++) cv.line(ox + c * CELL, oy, ox + c * CELL, oy + BH, 70, 245, 245, c === 0 || c === COLS ? 210 : 70, 1);
}

// ── PANEL A: the plate, un-projected to flat 29x19 ─────────────────────────
const ax = PAD, ay = TITLE;
text(ax, ay - 24, "THE PLATE, UN-PROJECTED THROUGH TIM'S OWN TRACED BOARD EDGE", 3, 235, 235, 240);
for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
  const [X, Y] = applyH(Hm, (x / CELL), (y / CELL));
  const p = px(plate, X, Y);
  cv.set(ax + x, ay + y, p[0], p[1], p[2], 255);
}
grid(ax, ay);

// ── PANEL B: the blueprint mapspec was painted from ────────────────────────
const by = ay + BH + GAP + TITLE;
text(ax, by - 24, "MAPSPEC-XL.JSON - THE BLUEPRINT IT WAS PAINTED FROM", 3, 235, 235, 240);
{
  /* Board extent, majority-detected, exactly as the positive control does it. */
  const isHot = (p) => p[0] >= 120 && p[0] - p[2] >= 55;
  const isBoard = (p) => isHot(p) || p[0] + p[1] + p[2] > 150;
  const rowFrac = (y) => { let n = 0; for (let x = 0; x < bp.w; x++) if (isBoard(px(bp, x, y))) n++; return n / bp.w; };
  const colFrac = (x) => { let n = 0; for (let y = 0; y < bp.h; y++) if (isBoard(px(bp, x, y))) n++; return n / bp.h; };
  let y0 = 0; while (rowFrac(y0) < 0.5) y0++;
  let y1 = bp.h - 1; while (rowFrac(y1) < 0.5) y1--;
  let x0 = 0; while (colFrac(x0) < 0.5) x0++;
  let x1 = bp.w - 1; while (colFrac(x1) < 0.5) x1--;
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const p = px(bp, x0 + (x / BW) * (x1 - x0 + 1), y0 + (y / BH) * (y1 - y0 + 1));
    cv.set(ax + x, by + y, p[0], p[1], p[2], 255);
  }
  grid(ax, by);
}

// ── the cells mapspec calls LAVA, marked identically on BOTH panels ────────
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  if (cellAt(c, r) !== 0) continue;
  for (const oy of [ay, by]) {
    const x = ax + c * CELL + CELL / 2, y = oy + r * CELL + CELL / 2;
    cv.disc(x, y, 6, 255, 40, 190);
    cv.disc(x, y, 3, 255, 255, 255);
  }
}
text(ax, by + BH + 12, "MAGENTA PIP = A CELL MAPSPEC CALLS LAVA. ON THE BLUEPRINT EVERY PIP IS ON ORANGE.", 2, 255, 90, 190);
text(ax, by + BH + 30, "ON THE PLATE THEY ARE NOT - 40 PERCENT OF THEM LAND ON PAINTED STONE.", 2, 255, 90, 190);

cv.save(OUT + 'STAGE1-plate-vs-blueprint.png');
console.log(`\n  wrote ${OUT}STAGE1-plate-vs-blueprint.png  (${cv.w}x${cv.h})\n`);
