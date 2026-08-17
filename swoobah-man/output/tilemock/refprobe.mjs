/* refprobe.mjs — pick reference crops by LOOKING, not by guessing coordinates.
 *
 * Writes REF-OVERVIEW.png (the reference with numbered boxes drawn on it) and
 * REF-CONTACT.png (those boxes at 3x, labelled). Both get read back by eye
 * before any of them is used as the measurement crop, because descriptions of
 * this image have been wrong repeatedly and a coordinate typed from memory is
 * a description.
 *
 *   node output/tilemock/refprobe.mjs
 */
import { openPage, asDataURI, writeDataURL } from './lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map new.jpg';

/* Candidates, [x, y, w, h, label]. Deliberately spread across depth because
 * this is a perspective render: the material's on-screen scale is not constant
 * and a crop taken at the near edge is not the same measurement as one taken
 * at the far edge. */
const BOXES = [
  [592, 296, 96, 96, '1 centre lava pool'],
  [268, 132, 96, 96, '2 upper-left stone'],
  [520, 236, 96, 96, '3 lip: stone meets lava'],
  [880, 400, 96, 96, '4 right lava'],
  [258, 596, 96, 96, '5 near stone + dots'],
  [604, 540, 96, 96, '6 near-centre causeway'],
  [156, 392, 96, 96, '7 left mid stone'],
  [744, 150, 96, 96, '8 far stone block'],
  [430, 430, 96, 96, '9 mid causeway corner'],
  [960, 250, 96, 96, '10 right-far mixed'],
];

const { browser, page } = await openPage();
const out = await page.evaluate(async (uri, boxes) => {
  const img = await new Promise((r, j) => {
    const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = uri;
  });

  /* overview */
  const ov = document.createElement('canvas');
  ov.width = img.width; ov.height = img.height;
  const o = ov.getContext('2d');
  o.drawImage(img, 0, 0);
  o.lineWidth = 3; o.font = 'bold 22px monospace'; o.textBaseline = 'top';
  boxes.forEach((b, i) => {
    o.strokeStyle = '#22ff88'; o.strokeRect(b[0], b[1], b[2], b[3]);
    o.fillStyle = '#22ff88'; o.fillText(String(i + 1), b[0] + 3, b[1] + 3);
  });

  /* contact sheet, 5 x 2 at 3x */
  const Z = 3, CW = 96 * Z, PAD = 26, COLS = 5;
  const rows = Math.ceil(boxes.length / COLS);
  const cs = document.createElement('canvas');
  cs.width = COLS * (CW + 8) + 8; cs.height = rows * (CW + PAD + 8) + 8;
  const c = cs.getContext('2d');
  c.fillStyle = '#101014'; c.fillRect(0, 0, cs.width, cs.height);
  c.imageSmoothingEnabled = false;
  c.font = '15px monospace'; c.textBaseline = 'top';
  boxes.forEach((b, i) => {
    const cx = 8 + (i % COLS) * (CW + 8), cy = 8 + Math.floor(i / COLS) * (CW + PAD + 8);
    c.drawImage(img, b[0], b[1], b[2], b[3], cx, cy, CW, CW);
    c.strokeStyle = '#444'; c.strokeRect(cx - 0.5, cy - 0.5, CW + 1, CW + 1);
    c.fillStyle = '#cfcfd6'; c.fillText(b[4], cx + 2, cy + CW + 5);
  });

  return { ov: ov.toDataURL('image/png'), cs: cs.toDataURL('image/png'),
           w: img.width, h: img.height };
}, asDataURI(REF), BOXES);

writeDataURL(`${HERE}/REF-OVERVIEW.png`, out.ov);
writeDataURL(`${HERE}/REF-CONTACT.png`, out.cs);
console.log(`reference ${out.w}x${out.h} — wrote REF-OVERVIEW.png, REF-CONTACT.png`);
await browser.close();
