/* verdict.mjs — the one image the decision actually rests on: a reference
 * pool corner beside the mock's, at the SAME px/tile, at the same
 * magnification, unlabelled by any statistic.
 *
 * The decile table can agree while the picture disagrees, and it is the picture
 * Tim asked for. So this plate is deliberately not flattering: same scale, same
 * subject (a pool corner with a dotted causeway running past it), no crop of
 * the mock chosen to hide a weak area.
 *
 *   node output/tilemock/verdict.mjs
 */
import { openPage, asDataURI, writeDataURL } from './lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map new.jpg';

/* a reference pool corner with a dotted causeway alongside, ~3 x 2.9 cells */
const REF_CROP = [396, 206, 150, 143];
/* the mock's equivalent, in MOCK-REFSCALE.png (50 px/tile) — the big pool's
 * corner with the L of dots turning past it */
const MOCK_CROP = [76, 26, 150, 143];
const Z = 4;

const { browser, page } = await openPage();
const url = await page.evaluate(async (refURI, mockURI, rc, mc, Z) => {
  const load = (u) => new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u;
  });
  const a = await load(refURI), b = await load(mockURI);
  const W = rc[2] * Z, H = rc[3] * Z, GAP = 10, LAB = 26;
  const cv = document.createElement('canvas');
  cv.width = W * 2 + GAP * 3; cv.height = H + LAB + GAP * 2;
  const c = cv.getContext('2d');
  c.fillStyle = '#0d0d10'; c.fillRect(0, 0, cv.width, cv.height);
  c.imageSmoothingEnabled = false;
  c.drawImage(a, rc[0], rc[1], rc[2], rc[3], GAP, GAP, W, H);
  c.drawImage(b, mc[0], mc[1], mc[2], mc[3], GAP * 2 + W, GAP, W, H);
  c.strokeStyle = '#3a3a44';
  c.strokeRect(GAP - 0.5, GAP - 0.5, W + 1, H + 1);
  c.strokeRect(GAP * 2 + W - 0.5, GAP - 0.5, W + 1, H + 1);
  c.font = 'bold 17px monospace'; c.fillStyle = '#d8d8e0'; c.textBaseline = 'top';
  c.fillText('REFERENCE  map new.jpg', GAP + 2, GAP + H + 6);
  c.fillText('MOCK  (same 50 px/tile)', GAP * 2 + W + 2, GAP + H + 6);
  return cv.toDataURL('image/png');
}, asDataURI(REF), asDataURI(`${HERE}/MOCK-REFSCALE.png`), REF_CROP, MOCK_CROP, Z);

writeDataURL(`${HERE}/VERDICT-SIDE-BY-SIDE.png`, url);
console.log('wrote VERDICT-SIDE-BY-SIDE.png');
await browser.close();
