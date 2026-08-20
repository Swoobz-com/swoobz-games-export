/* pics.mjs — JOB 3 STEP 2's PICTURE SET. Tim's eye is the gate on these; the
 * numbers only rank.
 *
 * EVERY PAIR IS ONE VARIABLE. The BEFORE panel is not an older build and not an
 * older file: it is `V.RECESS.crackA(0)`, the same browser process, the same
 * field, the same pose, the same clock — and it is BYTE-IDENTICAL to the board
 * output/cracks/CRACKS.txt measured (raw-RGBA SHA-256 f624d3067...). A pair
 * taken across a rebuild would be comparing two boards instead of two paints.
 *
 * SCALE, WHERE THE REFERENCE IS IN THE PICTURE. The only resolution match either
 * picture supplies is the ratio of the two subjects' own median BEAD RADII —
 * 1.593 (CRACKS.txt, OURS-BEADMATCH). Our crop is taken 1.593x larger in pixels
 * than the reference's and both are then scaled to the same output box, so a
 * seam of the same physical size is the same size in both panels. That factor
 * is the picture's own, not a chosen one.
 *
 * Serves the repo READ-ONLY. Writes only into output/cracks/.
 */
import { serveRepo, launch, warmup, grabOurs, grabRef, savePng, fp256 } from '../pitch/grab.mjs';
import { masks } from '../tilemock2/metric.mjs';
import { crop, nnUp, blank, blit } from '../tilemock2/lib2.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5849;
const BEAD = 1.593;                       // CRACKS.txt's own bead-radius match
const OFF = 'V.RECESS.crackA(0);';        // the one variable

const say = (s = '') => console.log(s);

/** box-resample an RGBA image to an exact size (down or up), in sRGB bytes.
 *  Deliberately NOT the linear-light path metric.mjs uses for measurement: this
 *  is a PICTURE for a human, and it must show the bytes the screen shows. */
function fit(img, W, H) {
  const o = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
  const sx = img.w / W, sy = img.h / H;
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1 && yy < img.h; yy++)
        for (let xx = x0; xx < x1 && xx < img.w; xx++) {
          const i = (yy * img.w + xx) * 4;
          r += img.d[i]; g += img.d[i + 1]; b += img.d[i + 2]; n++;
        }
      const o2 = (y * W + x) * 4;
      o.d[o2] = r / n; o.d[o2 + 1] = g / n; o.d[o2 + 2] = b / n; o.d[o2 + 3] = 255;
    }
  }
  return o;
}

/** panels side by side on one plate, with a gutter in the board's own plate ink */
function row(imgs, gutter = 12) {
  const H = Math.max(...imgs.map((i) => i.h));
  const W = imgs.reduce((a, i) => a + i.w, 0) + gutter * (imgs.length - 1);
  const p = blank(W, H, [45, 28, 40, 255]);      // PLATE_INK #2d1c28
  let x = 0;
  for (const i of imgs) { blit(p, i, x, ((H - i.h) / 2) | 0); x += i.w + gutter; }
  return p;
}

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  const fresh = async (js) => {
    const p = await browser.newPage();
    try { const g = await grabOurs(p, PORT, js); return g; } finally { await p.close(); }
  };
  const pen = await browser.newPage();     // the page that only ever writes PNGs

  /* ── the two boards, one variable ───────────────────────────────────────── */
  const AFTER = await fresh(null);
  const BEFORE = await fresh(OFF);
  say(`  AFTER   raw-RGBA SHA-256  ${fp256(AFTER)}`);
  say(`  BEFORE  raw-RGBA SHA-256  ${fp256(BEFORE)}   (V.RECESS.crackA(0))`);

  /* ── WHICH WINDOW. Picked by the instrument, not by aim: the window with the
   *    most STONE in it, over a stride-24 scan of the middle of the board, so a
   *    reader can re-derive the choice instead of taking my word for where the
   *    board looks best. ─────────────────────────────────────────────────── */
  const CW = Math.round(120 * BEAD), CH2 = Math.round(90 * BEAD);   // 191 x 143
  const MA = masks(BEFORE);
  let best = null;
  for (let y = Math.round(BEFORE.h * 0.30); y < Math.round(BEFORE.h * 0.80) - CH2; y += 24)
    for (let x = Math.round(BEFORE.w * 0.05); x < BEFORE.w - CW - Math.round(BEFORE.w * 0.05); x += 24) {
      let stone = 0;
      for (let yy = y; yy < y + CH2; yy += 2)
        for (let xx = x; xx < x + CW; xx += 2) {
          const i = yy * BEFORE.w + xx;
          if (!MA.warm[i] && !MA.dot[i]) stone++;
        }
      if (!best || stone > best.s) best = { x, y, s: stone };
    }
  say(`  the stoniest ${CW}x${CH2} window on the board: (${best.x}, ${best.y})`);

  /* ── 1. THE CAUSEWAY CLOSE-UP, at the crop zoom ─────────────────────────── */
  /* a CAUSEWAY is a dotted corridor, so it is found by the dots: the window
   * with the MOST bead pixels, over the same scan. */
  let cw = null;
  for (let y = Math.round(BEFORE.h * 0.30); y < Math.round(BEFORE.h * 0.80) - CH2; y += 24)
    for (let x = Math.round(BEFORE.w * 0.05); x < BEFORE.w - CW - Math.round(BEFORE.w * 0.05); x += 24) {
      let d = 0;
      for (let yy = y; yy < y + CH2; yy += 2)
        for (let xx = x; xx < x + CW; xx += 2) if (MA.dot[yy * BEFORE.w + xx]) d++;
      if (!cw || d > cw.s) cw = { x, y, s: d };
    }
  say(`  the most-dotted (causeway) window: (${cw.x}, ${cw.y})`);
  await savePng(pen, join(HERE, 'PIC-CAUSEWAY-AFTER-4x.png'), nnUp(crop(AFTER, cw.x, cw.y, CW, CH2), 4));
  await savePng(pen, join(HERE, 'PIC-CAUSEWAY-BEFORE-4x.png'), nnUp(crop(BEFORE, cw.x, cw.y, CW, CH2), 4));
  await savePng(pen, join(HERE, 'PIC-CAUSEWAY-PAIR-4x.png'),
    row([nnUp(crop(BEFORE, cw.x, cw.y, CW, CH2), 4), nnUp(crop(AFTER, cw.x, cw.y, CW, CH2), 4)]));

  /* ── 2. CRACKED vs UNCRACKED, the same window on wall-mass stone ─────────── */
  await savePng(pen, join(HERE, 'PIC-CRACKED-PAIR-4x.png'),
    row([nnUp(crop(BEFORE, best.x, best.y, CW, CH2), 4), nnUp(crop(AFTER, best.x, best.y, CW, CH2), 4)]));

  /* ── 2b. AT THE SIZE TIM ACTUALLY GETS ──────────────────────────────────── */
  /* The canvas is 1131 device px wide at DPR 3, i.e. 377 CSS px — the ATSIZE377
   * framing HANDOFF 4.1 says to judge on. A box downsample by exactly 3 is
   * therefore the 1x view of this same frame, not a resize of a different one.
   * IT IS IN THE SET BECAUSE A SEAM 7 DEVICE PX WIDE IS 2.3 CSS PX WIDE, and a
   * pass that only reads at 4x is a pass nobody sees. */
  await savePng(pen, join(HERE, 'PIC-ATSIZE377-PAIR.png'),
    row([fit(BEFORE, Math.round(BEFORE.w / 3), Math.round(BEFORE.h / 3)),
         fit(AFTER, Math.round(AFTER.w / 3), Math.round(AFTER.h / 3))], 10));

  /* ── 3. BEFORE / AFTER AGAINST THE REFERENCE CROP ───────────────────────── */
  const ref = await grabRef(pen);
  /* the reference window is CRACKS.txt's own C-EYE MOLTEN BLOCK — hand-picked by
   * eye before the detector existed, and the one the file records as "seams
   * visibly orange". Not re-picked here. */
  const RX = 600, RY = 400, RW = 120, RH = 90;
  const OUT_W = 4 * CW, OUT_H = Math.round(OUT_W * RH / RW);
  const pRef = fit(crop(ref, RX, RY, RW, RH), OUT_W, OUT_H);
  const pBef = fit(crop(BEFORE, best.x, best.y, CW, CH2), OUT_W, OUT_H);
  const pAft = fit(crop(AFTER, best.x, best.y, CW, CH2), OUT_W, OUT_H);
  await savePng(pen, join(HERE, 'PIC-VS-REFERENCE.png'), row([pBef, pAft, pRef]));
  say('  PIC-VS-REFERENCE.png — BEFORE | AFTER | REFERENCE, scale-matched at 1.593x');

  /* ── 4. THE HERO PAIR — our whole board at the reference's framing ───────── */
  /* the zoom that FITS. Tried in descending order and the first one whose whole
   * board lands inside the canvas wins, so the framing is derived rather than
   * dialled. */
  let hero = null;
  for (const z of [1.00, 0.85, 0.70, 0.60, 0.50, 0.42]) {
    const g = await fresh(`V.CAM.zoom(${z});`);
    const P = g.P, k = 1;
    const x0 = Math.min(P.colsDev[0], P.colsDev[P.COLS]) * k;
    const x1 = Math.max(P.colsDev[0], P.colsDev[P.COLS]) * k;
    const y0 = P.rowsDev[0], y1 = P.rowsDev[P.ROWS];
    const fits = x0 > -1 && y0 > -1 && x1 < g.w + 1 && y1 < g.h + 1;
    say(`  zoom ${z.toFixed(2)}  board box x ${x0.toFixed(0)}..${x1.toFixed(0)} y ${y0.toFixed(0)}..${y1.toFixed(0)}  canvas ${g.w}x${g.h}  ${fits ? 'FITS' : 'clipped'}`);
    if (fits) { hero = { z, g, x0, x1, y0, y1 }; break; }
  }
  if (hero) {
    const { g, x0, x1, y0, y1, z } = hero;
    const bw = Math.round(x1 - x0), bh = Math.round(y1 - y0);
    const ours = crop(g, Math.round(x0), Math.round(y0), bw, bh);
    /* the reference's own board quad bbox — output/stones/stones.mjs's quad,
     * verbatim, the same rectangle cracks.mjs measures inside */
    const Q = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170 };
    const rx0 = Math.min(Q.xTopL, Q.xBotL), rx1 = Math.max(Q.xTopR, Q.xBotR);
    const refBoard = crop(ref, rx0, Q.yTop, rx1 - rx0, Q.yBot - Q.yTop);
    /* SAME SIZE means same HEIGHT with each panel's own aspect kept. Squashing
     * ours into the reference's aspect would be a picture of a resample. */
    const H = refBoard.h;
    const oursFit = fit(ours, Math.round(ours.w * H / ours.h), H);
    await savePng(pen, join(HERE, 'PIC-HERO-PAIR.png'), row([oursFit, refBoard], 18));
    await savePng(pen, join(HERE, 'PIC-HERO-OURS.png'), ours);
    say(`  PIC-HERO-PAIR.png — ours at CAM_Z ${z} (${bw}x${bh} device px, shown ${oursFit.w}x${oursFit.h})`);
    say(`                      beside the reference's board quad (${refBoard.w}x${refBoard.h})`);
    say(`  ours, hero framing, raw-RGBA SHA-256  ${fp256(g)}`);
  } else {
    say('  NO ZOOM IN THE LADDER FITS THE WHOLE BOARD — the hero pair is NOT produced.');
  }
  await pen.close();
} finally {
  if (browser) await browser.close();
  server.close();
}
