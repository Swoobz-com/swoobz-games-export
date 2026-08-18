/* farnote.mjs — the two panel notes, measured rather than eyeballed.
 *
 * 1. DOES THE RECESS LIP STILL READ AT FAR ROWS? The lip is authored in CELLS —
 *    two bands either side of a stone/lava boundary — so a y-compression halves
 *    its height along with the row. Whether it still produces a visible ridge is
 *    a pixel question at the size the player gets, not a ratio.
 *
 * 2. THE BLACK WEDGE THAT ONLY APPEARS IN C. At POV_KX 1.7224 the far row is
 *    0.58 of the near row's width; the near row is pinned to BOARD_W and the
 *    camera window is 139.5 logical px wide, so the far row can end up NARROWER
 *    THAN THE VIEW and the board's own edge comes into frame. Measured as the
 *    count of background columns per row.
 *
 * Both run on the PANEL-*.png files at 377 CSS px — the size judged.
 *
 *   node output/pitch/farnote.mjs
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lumPlane, median } from './lattice.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const IDS = (process.argv[3] || 'CURRENT,A,B,C').split(',');
const R = JSON.parse(await readFile(join(HERE, 'PANELS-RESULT.json'), 'utf8'));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'], protocolTimeout: 600000,
});
const out = {};
try {
  const page = await browser.newPage();
  await page.goto('about:blank');
  for (const id of IDS) {
    const b64 = (await readFile(join(HERE, `PANEL-${id}.png`))).toString('base64');
    /* decoded AT 377 CSS px — judging the device buffer would judge a
     * resolution the player never sees */
    const img = await page.evaluate(async (b, W) => {
      const i = await new Promise((res, rej) => {
        const im = new Image(); im.onload = () => res(im); im.onerror = rej;
        im.src = 'data:image/png;base64,' + b;
      });
      const H = Math.round(W * i.height / i.width);
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(i, 0, 0, W, H);
      const d = x.getImageData(0, 0, W, H).data;
      let s = ''; const CH = 32768;
      for (let k = 0; k < d.length; k += CH) s += String.fromCharCode.apply(null, d.subarray(k, k + CH));
      return { w: W, h: H, b64: btoa(s) };
    }, b64, 377);
    const I = { w: img.w, h: img.h, d: new Uint8ClampedArray(Buffer.from(img.b64, 'base64')) };
    const L = lumPlane(I);
    const P = R[id];
    const scale = I.w / P.w;                    // device -> CSS

    /* ── 1. THE LIP RIDGE at the far rows ──────────────────────────────────
     * A lava/stone boundary is found by scanning down a column for a big
     * luminance step. The lip is the bright band on the STONE side of it. Its
     * amplitude is the peak within 3 CSS px above the step over the stone
     * plateau 6-10 px above — a ratio, so it does not care how bright the
     * frame is overall, only whether the ridge is still there. */
    const bandTop = Math.round(P.yFar * scale), bandBot = Math.round((P.yFar + 6 * P.pFar) * scale);
    const ridges = [];
    for (let x = 6; x < I.w - 6; x += 3) {
      for (let y = bandTop + 12; y < Math.min(bandBot, I.h - 12); y++) {
        const a = L[y * I.w + x], b = L[(y + 1) * I.w + x];
        if (!(b > a * 2.2 && b > 0.10)) continue;       // entering lava from stone
        let peak = 0;
        for (let k = 1; k <= 3; k++) peak = Math.max(peak, L[(y - k) * I.w + x]);
        const plateau = median([6, 7, 8, 9, 10].map((k) => L[(y - k) * I.w + x]));
        if (plateau > 1e-4) ridges.push(peak / plateau);
        y += 6;
      }
    }
    const ridge = median(ridges);

    /* ── 2. THE BOARD'S OWN EDGE IN FRAME ──────────────────────────────────
     * Background is what sits OUTSIDE the board: darker than any basalt and,
     * unlike basalt, uniform down a column. Counted per row as the run of such
     * pixels inward from each side. */
    const bgRun = (rowY, dir) => {
      const y = Math.round(rowY * scale);
      if (y < 0 || y >= I.h) return 0;
      let n = 0;
      for (let i = 0; i < I.w; i++) {
        const x = dir > 0 ? i : I.w - 1 - i;
        if (L[y * I.w + x] > 0.012) break;
        n++;
      }
      return n;
    };
    const edgeFar = bgRun(P.yFar + P.pFar * 0.5, 1) + bgRun(P.yFar + P.pFar * 0.5, -1);
    const edgeNear = bgRun(P.yNear - P.pNear * 0.5, 1) + bgRun(P.yNear - P.pNear * 0.5, -1);

    out[id] = { ridge, nRidges: ridges.length, edgeFarCss: edgeFar, edgeNearCss: edgeNear,
                farRowCss: P.pFar / 3, nearRowCss: P.pNear / 3 };
    console.log(`  ${id.padEnd(8)} far row ${(P.pFar / 3).toFixed(1)} CSS px   ` +
      `lip ridge ${ridge.toFixed(3)}x plateau (n=${ridges.length})   ` +
      `board edge in frame: far ${edgeFar} CSS px, near ${edgeNear}`);
  }
} finally {
  await browser.close();
}
/* THE RIDGE IS THE EXCESS OVER 1.0, NOT THE RATIO. A ratio of 1.000 means the
 * lip is GONE — the "bright band" is exactly as bright as the stone beside it.
 * So reporting C's 1.072 as "71% of CURRENT's 1.506" flatters it by comparing
 * two numbers whose zero point is 1, not 0. The contrast that exists is the
 * part above 1: 0.506 today, 0.072 at C. That is 14%, not 71%. Same class of
 * error as the corroboration-by-identity this round already found. */
const base = out.CURRENT.ridge - 1;
console.log('\n  LIP CONTRAST — the ridge\'s EXCESS over the stone plateau (1.000 = no lip at all):');
for (const id of IDS) {
  const ex = out[id].ridge - 1;
  out[id].excess = ex; out[id].excessPct = ex / base;
  console.log(`    ${id.padEnd(8)} +${(ex * 100).toFixed(1)}%  =  ${(ex / base * 100).toFixed(0)}% of CURRENT's` +
    `   ${ex / base < 0.40 ? '<-- the lip has stopped carrying the far edge' : ''}`);
}
console.log('\n  BOARD EDGE EXPOSED AT THE FAR ROW (0 = the board still fills the frame):');
for (const id of IDS)
  console.log(`    ${id.padEnd(8)} ${out[id].edgeFarCss} CSS px` +
    `${out[id].edgeFarCss > 2 ? '   <-- the board\'s own edge is visible' : ''}`);
writeFileSync(join(HERE, 'FARNOTE.json'), JSON.stringify(out, null, 2));
console.log('');
