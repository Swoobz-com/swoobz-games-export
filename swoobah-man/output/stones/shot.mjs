/* shot.mjs — ONE PAGE, MANY ART STATES, ONE CAMERA. And the ROI that goes with it.
 *
 * WHY THIS FILE EXISTS. output/stones/basegrad.mjs and output/stones/FIXPOP/
 * fixpop.mjs both need to render the SAME pose under several art states with
 * ONE camera, and both are SCRIPTS that run their measurement at import time,
 * so the second copied ~90 lines out of the first. This round would have been
 * the third copy. The pose, the parking, the clock pin, the ladder read-back
 * and the ROI arithmetic are moved here VERBATIM instead, so a future round
 * imports them.
 *
 * WHY NOT grabOurs's `before` SEAM. output/pitch/grab.mjs IS the pinned IO path
 * and grabOurs is used here to load and pose the page. But grabOurs does a
 * page.goto, and the camera is not reproducible across a page load — a matcher
 * that pairs regions by position cannot survive the follow-cam having eased a
 * different number of frames. So the FIRST shot comes from grabOurs and every
 * later state is re-rendered on that SAME page by `shoot`, which re-poses from
 * grabOurs's own midCol/midRow and re-reads the projection ladder each time.
 * Every shot carries its own `cam` hash so "same camera" is asserted, not
 * assumed.
 *
 * THE PROOF THAT THE MOVE IS FAITHFUL IS NOT THIS COMMENT: a caller runs the V1
 * validity gate — the crack-OFF and crack-ON SHELL/G1/G2/G3/band-n must come
 * back at the values the previous round published, to full double precision. If
 * the pose, the ROI or the band had drifted, they would not.
 */
import { fp256, blackCount } from '../pitch/grab.mjs';
import { renderTilePx } from '../ruler/ruler.mjs';

/* ── ✗ STRUCK 2026-08-22 — RETIRED, NOT DELETED ─────────────────────────────
 *      export const PXT = 50;      // px per tile, the reference's own scale
 *
 * A SECOND, INDEPENDENT definition of output/tilemock2/metric.mjs:9's literal.
 * Its comment was wrong twice over: it is not the reference's scale (the
 * reference measures 21.17..28.19 px/cell and varies with depth,
 * output/stonescale/STONESCALE.json), and it is not a scale of anything
 * MEASURED — it is the RENDER TARGET this round chose for OUR board, "make a
 * mid-board cell come out 50 device px".
 *
 * What it is actually used for below is exactly that: `roiOf` reports which
 * rows of OUR OWN rendered frame have a cell width inside +-5% of the render
 * target. That is a legitimate question about our render, so THE VALUE DOES NOT
 * MOVE — only its provenance does. It now comes from output/ruler/ruler.mjs's
 * board-keyed registry, so a DIFFERENT board (the compact ~28x31 map candidate)
 * THROWS here instead of silently inheriting the 25x50 board's number.
 * RULER SWEEP, 2026-08-22 — output/ruler/RULER.json. */
export const PXT = renderTilePx('25x50', 'stones/shot.mjs');  // = 50, DERIVED from the registry
export const BAND = [0.95, 1.05];    // the matched-scale band, in tile widths
export const INSET = 10;             // ROI inset from the board's side edges, px

/** Render ONE art state on an already-posed page.
 *
 *  `st` is { crack, ao } and each is INDEPENDENT:
 *     undefined  the hook is NOT called and the value is left where it is
 *     'RESTORE'  the hook is called with null — what the SOURCE says, never
 *                what a probe left behind
 *     a number   a probe amplitude
 *
 *  ⚠ `V.RECESS.baseAO` invalidates recRaster/texBake only when the new value
 *  DIFFERS from the current one (js/game.js:8037), unlike `crackA`, which is
 *  unconditional. HANDOFF §4.0a carry-item 1: "an instrument hook that races at
 *  exactly the shipped value is a stale-number generator". This file cannot fix
 *  that hook, so it hands back `aoCalled` and the value the hook RETURNED, and
 *  a caller that cares must sequence its states so no baseAO call is ever a
 *  no-change call. That is a property of the caller's shot order and it is
 *  checkable from the returned rows.
 */
export async function shoot(page, grabP, st = {}) {
  const o = await page.evaluate((midCol, midRow, ck, ao) => {
    const G = window.SwoobahGame, V = G.VIEW;
    const cv = document.querySelector('canvas');
    const S = G.state();
    S.paused = true;
    S.round.phase = { kind: 'active' };
    S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
    S.warden = null; S.idleFrames = 0; S.phase = 'play';
    S.player.x = midCol * V.TILE + V.TILE / 2;
    S.player.y = midRow * V.TILE + V.TILE / 2;
    S.player.col = midCol; S.player.row = midRow;
    S.player.dir = 'up'; S.player.wantDir = null; S.player.acc = 0; S.player.cornerPx = 0;
    S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0;
    S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
    let crackNow = null, aoNow = null, hook = false, ckCalled = false, aoCalled = false;
    if (V.RECESS && typeof V.RECESS.crackA === 'function') {
      hook = true;
      if (ck === 'RESTORE') { V.RECESS.crackA(null); ckCalled = true; }
      else if (ck !== null && ck !== undefined) { V.RECESS.crackA(ck); ckCalled = true; }
      crackNow = V.RECESS.crackA();
    }
    if (V.RECESS && typeof V.RECESS.baseAO === 'function') {
      if (ao === 'RESTORE') { V.RECESS.baseAO(null); aoCalled = true; }
      else if (ao !== null && ao !== undefined) { V.RECESS.baseAO(ao); aoCalled = true; }
      aoNow = V.RECESS.baseAO();
    }
    V.CAM.zoom(1.62);
    S.frame = 0;                      /* the animation clock, pinned. */
    G.render(S);
    const x = cv.getContext('2d', { willReadFrequently: true });
    const im = x.getImageData(0, 0, cv.width, cv.height);
    let s2 = ''; const CH = 32768;
    for (let i = 0; i < im.data.length; i += CH) s2 += String.fromCharCode.apply(null, im.data.subarray(i, i + CH));
    const k = cv.width / V.W;
    const rowsDev = [], centresDev = [], cellWDev = [];
    for (let r = 0; r <= V.ROWS; r++) rowsDev.push(V.povY(r) * k);
    for (let r = 0; r < V.ROWS; r++) centresDev.push(V.povY(r + 0.5) * k);
    for (let r = 0; r < V.ROWS; r++) cellWDev.push((V.povX(1, r + 0.5) - V.povX(0, r + 0.5)) * k);
    const cxDev = V.povX(V.COLS / 2, V.ROWS / 2) * k;
    let ch = 2166136261 >>> 0;
    const mixc = (q) => { ch = (ch ^ (Math.round(q * 4096) | 0)) >>> 0; ch = Math.imul(ch, 16777619) >>> 0; };
    for (const v of rowsDev) mixc(v);
    for (const v of cellWDev) mixc(v);
    mixc(cxDev); mixc(V.CAM.zoom() * 1000); mixc(cv.width); mixc(cv.height);
    return { w: cv.width, h: cv.height, b64: btoa(s2),
             crack: crackNow, ao: aoNow, hook, ckCalled, aoCalled, cam: ch >>> 0,
             P: { ROWS: V.ROWS, COLS: V.COLS, rowsDev, centresDev, cellWDev, cxDev,
                  camZ: V.CAM.zoom(), dpr: window.devicePixelRatio } };
  }, grabP.midCol, grabP.midRow,
     st.crack === undefined ? null : st.crack,
     st.ao === undefined ? null : st.ao);
  const img = { w: o.w, h: o.h, d: new Uint8ClampedArray(Buffer.from(o.b64, 'base64')),
                P: o.P, crack: o.crack, ao: o.ao, hook: o.hook,
                ckCalled: o.ckCalled, aoCalled: o.aoCalled, cam: o.cam };
  img.sha = fp256(img);
  img.black = blackCount(img);
  return img;
}

/** THE ROI, built from the SHOT's own ladders — never from a transcribed
 *  rectangle. Cuts the board's side edges by INSET, cuts the avatar out, and
 *  reports the rows whose cell width is inside the matched-scale BAND. */
export function roiOf(shot, grabP) {
  const w = shot.w, h = shot.h, P = shot.P;
  const rowOf = new Int32Array(h).fill(-1);
  for (let r = 0; r < P.ROWS; r++) {
    const y0 = Math.max(0, Math.ceil(P.rowsDev[r])), y1 = Math.min(h - 1, Math.floor(P.rowsDev[r + 1]));
    for (let y = y0; y <= y1; y++) rowOf[y] = r;
  }
  const roi = new Uint8Array(w * h);
  const cellPxRow = new Float64Array(h);
  for (let y = 0; y < h; y++) {
    const r = rowOf[y];
    if (r < 0) continue;
    cellPxRow[y] = P.cellWDev[r];
    const half = (P.COLS / 2) * P.cellWDev[r] - INSET;
    const x0 = Math.max(0, Math.ceil(P.cxDev - half)), x1 = Math.min(w - 1, Math.floor(P.cxDev + half));
    for (let x = x0; x <= x1; x++) roi[y * w + x] = 1;
  }
  const pxDev = P.cxDev + (grabP.midCol + 0.5 - P.COLS / 2) * P.cellWDev[grabP.midRow];
  const pyDev = P.centresDev[grabP.midRow], pc = P.cellWDev[grabP.midRow];
  for (let y = Math.max(0, Math.floor(pyDev - 3.4 * pc)); y <= Math.min(h - 1, Math.ceil(pyDev + 1.6 * pc)); y++)
    for (let x = Math.max(0, Math.floor(pxDev - 2.2 * pc)); x <= Math.min(w - 1, Math.ceil(pxDev + 2.2 * pc)); x++)
      roi[y * w + x] = 0;
  /* THE BAND ANCHOR IS DERIVED FROM THE SHOT'S OWN BOARD, NOT FROM A LITERAL.
   * P.COLS/P.ROWS come out of the camera solve that produced this very frame
   * (see `shoot` above), so a shot of a different board asks the registry for
   * ITS OWN render scale and gets a throw if none has been solved — it can no
   * longer inherit the 25x50 board's 50. Same board, same number.
   * RULER SWEEP, 2026-08-22. */
  const anchor = renderTilePx({ COLS: P.COLS, ROWS: P.ROWS }, 'stones/shot.mjs roiOf');
  let rowLo = -1, rowHi = -1;
  for (let r = 0; r < P.ROWS; r++)
    if (P.cellWDev[r] >= anchor * BAND[0] && P.cellWDev[r] <= anchor * BAND[1]) { if (rowLo < 0) rowLo = r; rowHi = r; }
  return { roi, cellPxRow, rowLo, rowHi, w, h, bandY: [P.rowsDev[rowLo], P.rowsDev[rowHi + 1]] };
}
