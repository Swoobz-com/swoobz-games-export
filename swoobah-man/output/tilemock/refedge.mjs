/* refedge.mjs — LOOK at the lip before modelling it.
 *
 * reflip.mjs's threshold walk escaped the centre pool through a lava channel
 * and reported a lava-to-lava isoline as "the stone boundary". That is exactly
 * the class of mistake this whole one-tile exercise exists to avoid, so the
 * edge gets eyes on it: two magnified plates with the measured cut drawn ON
 * them, so the profile and the picture cannot disagree in private.
 *
 *   node output/tilemock/refedge.mjs
 */
import { openPage, asDataURI, writeDataURL } from './lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map new.jpg';

const { browser, page } = await openPage();
const out = await page.evaluate(async (uri) => {
  const img = await new Promise((r, j) => {
    const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = uri;
  });
  const mk = (x, y, w, h, z, lines) => {
    const cv = document.createElement('canvas');
    cv.width = w * z; cv.height = h * z;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(img, x, y, w, h, 0, 0, w * z, h * z);
    c.strokeStyle = 'rgba(60,255,140,0.85)'; c.lineWidth = 2;
    for (const [x0, y0, x1, y1] of lines) {
      c.beginPath();
      c.moveTo((x0 - x) * z, (y0 - y) * z);
      c.lineTo((x1 - x) * z, (y1 - y) * z);
      c.stroke();
    }
    return cv.toDataURL('image/png');
  };
  return {
    /* the profiled cut, x=632 y 534..604 — a genuine stone/pool/stone crossing */
    cut: mk(576, 512, 128, 112, 7, [[632, 534, 632, 604]]),
    /* a whole pool with all four of its edges, mid-field */
    pool: mk(392, 196, 224, 176, 5, []),
  };
}, asDataURI(REF));

writeDataURL(`${HERE}/REF-EDGE-CUT.png`, out.cut);
writeDataURL(`${HERE}/REF-EDGE-POOL.png`, out.pool);
console.log('wrote REF-EDGE-CUT.png (7x, with the profiled cut drawn), REF-EDGE-POOL.png (5x)');
await browser.close();
