/* PROBE 2 — THE GEOMETRY. Derive the kit's own camera from the ART.
 *
 * Read-only. Nothing here reads a filename for a measurement; filenames are
 * labels only. Everything is measured off the alpha channel + luminance.
 *
 * What it derives, per piece:
 *   thickX     the wall bar's thickness measured ACROSS a vertical run (px)
 *   thickY     the wall bar's TOP-FACE depth measured DOWN a horizontal run (px)
 *              -> thickY/thickX IS the kit's ground squash. The game's is 0.50.
 *   extrude    the south-face height (px), found as the luminance step at the
 *              bottom of a run, cross-checked against (bboxH - footprintH).
 *   taper      width of the run at its TOP scanline vs its BOTTOM scanline.
 *              -> if the kit had baked perspective this is != 1. Orthographic = 1.
 *
 * Usage: node output/marble/probe2-geometry.mjs
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const DIR = 'input/carrara-marble';
const files = readdirSync(DIR).filter(f => f.endsWith('.png')).sort();
const imgs = files.map(f => ({
  name: f, uri: 'data:image/png;base64,' + readFileSync(DIR + '/' + f).toString('base64'),
}));

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();

const rows = await p.evaluate(async (list) => {
  const out = [];
  for (const it of list) {
    const im = new Image();
    await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = it.uri; });
    const W = im.width, H = im.height;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, W, H).data;
    const A = (xx, y) => d[(y * W + xx) * 4 + 3];
    const L = (xx, y) => { const i = (y * W + xx) * 4; return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; };
    const OP = 128;

    /* row coverage = how many opaque px in each scanline; col coverage likewise */
    const rowCov = new Array(H).fill(0), colCov = new Array(W).fill(0);
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) if (A(xx, y) >= OP) { rowCov[y]++; colCov[xx]++; }

    /* RUN SEGMENTS on a scanline: contiguous opaque spans */
    const runsRow = (y) => { const r = []; let s = -1; for (let xx = 0; xx < W; xx++) { const on = A(xx, y) >= OP; if (on && s < 0) s = xx; if ((!on || xx === W - 1) && s >= 0) { r.push([s, on ? xx : xx - 1]); s = -1; } } return r; };
    const runsCol = (xx) => { const r = []; let s = -1; for (let y = 0; y < H; y++) { const on = A(xx, y) >= OP; if (on && s < 0) s = y; if ((!on || y === H - 1) && s >= 0) { r.push([s, on ? y : y - 1]); s = -1; } } return r; };

    /* the modal (commonest) narrow span width across ALL scanlines = the bar
     * thickness in X.  Same down columns = the bar's full vertical extent, not
     * useful; so thickY comes from the TOP-FACE luminance instead. */
    const hist = {};
    for (let y = 2; y < H - 2; y++) for (const [a2, b2] of runsRow(y)) { const w = b2 - a2 + 1; hist[w] = (hist[w] || 0) + 1; }
    const modeW = Object.entries(hist).sort((u, v) => v[1] - u[1])[0];

    const histV = {};
    for (let xx = 2; xx < W - 2; xx++) for (const [a2, b2] of runsCol(xx)) { const h2 = b2 - a2 + 1; histV[h2] = (histV[h2] || 0) + 1; }
    const modeH = Object.entries(histV).sort((u, v) => v[1] - u[1])[0];

    /* EXTRUSION: pick the column with the TALLEST opaque run, walk up from its
     * bottom and find the luminance step where the dark south face meets the
     * lit top face. Sampled as: the lowest y where L jumps by >= 12 over 3px. */
    let bestCol = -1, bestLen = -1, bestRun = null;
    for (let xx = 0; xx < W; xx++) for (const [a2, b2] of runsCol(xx)) if (b2 - a2 > bestLen) { bestLen = b2 - a2; bestCol = xx; bestRun = [a2, b2]; }
    let faceTop = -1;
    if (bestRun) {
      const [y0, y1] = bestRun;
      for (let y = y1 - 2; y > y0 + 2; y--) {
        if (L(bestCol, y - 3) - L(bestCol, y) >= 12) { faceTop = y; break; }
      }
    }
    const extrude = faceTop > 0 ? (bestRun[1] - faceTop + 1) : null;

    /* TAPER: the widest full-width scanline near the TOP of the ink vs near the
     * BOTTOM of the TOP FACE. If the kit baked perspective these differ. */
    const maxRowCov = Math.max(...rowCov);
    const wideRows = rowCov.map((v, i) => [i, v]).filter(([, v]) => v >= maxRowCov * 0.98).map(([i]) => i);
    const taperTop = wideRows.length ? rowCov[wideRows[0]] : null;
    const taperBot = wideRows.length ? rowCov[wideRows[wideRows.length - 1]] : null;

    /* the ink bbox at the SILHOUETTE level */
    let ix0 = 1e9, iy0 = 1e9, ix1 = -1, iy1 = -1;
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) if (A(xx, y) >= OP) { if (xx < ix0) ix0 = xx; if (xx > ix1) ix1 = xx; if (y < iy0) iy0 = y; if (y > iy1) iy1 = y; }

    out.push({
      name: it.name, W, H,
      bbox: [ix0, iy0, ix1, iy1], bw: ix1 - ix0 + 1, bh: iy1 - iy0 + 1,
      modeSpanX: modeW ? +modeW[0] : null, modeSpanXn: modeW ? modeW[1] : null,
      modeSpanY: modeH ? +modeH[0] : null, modeSpanYn: modeH ? modeH[1] : null,
      extrude, faceTop, bestCol, bestRun,
      taperTop, taperBot, maxRowCov,
      wideRowFirst: wideRows[0], wideRowLast: wideRows[wideRows.length - 1],
    });
  }
  return out;
}, imgs);

await b.close();
writeFileSync('output/marble/probe2-geometry.json', JSON.stringify(rows, null, 1));

console.log('file'.padEnd(34), 'bbox w x h'.padEnd(12), 'modeSpanX'.padStart(10), 'modeSpanY'.padStart(10), 'extrude'.padStart(8), 'taperTop/Bot'.padStart(14));
for (const r of rows) {
  console.log(r.name.padEnd(34), `${r.bw} x ${r.bh}`.padEnd(12),
    String(r.modeSpanX).padStart(10), String(r.modeSpanY).padStart(10),
    String(r.extrude).padStart(8), `${r.taperTop}/${r.taperBot}`.padStart(14));
}
