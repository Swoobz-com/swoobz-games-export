/* refmeasure.mjs — the reference's OWN numbers, so the mock has something to
 * be wrong against.
 *
 * Two products:
 *   REF-VERIFY.png   the sub-rects this script measured, at 6x, so their purity
 *                    is checked by eye and not asserted. A decile table taken
 *                    from a rect that quietly contains three dots is a lie with
 *                    error bars on it.
 *   stdout           per-rect deciles (LINEAR luminance, printed as the sRGB
 *                    byte that encodes it), hue/sat of the darkest and brightest
 *                    tenth, and a luminance PROFILE across a stone->lava edge.
 *
 *   node output/tilemock/refmeasure.mjs
 */
import { openPage, asDataURI, writeDataURL, lum, hsv, deciles, l2s, mean } from './lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map new.jpg';

/* Sub-rects chosen off REF-CONTACT.png, each meant to be ONE material. */
const RECTS = [
  ['stone_mid',    478, 478, 44, 44],   // causeway plate, box 9, no dots
  ['stone_far',    316, 180, 40, 40],   // box 2 stone, far field
  ['stone_near',   262, 645, 64, 40],   // box 5 lower half, near field
  ['lava_body',    600, 300, 56, 34],   // centre pool, avoiding the big crust blob
  ['lava_full',    592, 296, 96, 96],   // centre pool WITH its crust islands
  ['lava_far',     470, 130, 40, 30],   // a far pool
  ['dotzone',      330, 400, 60, 60],   // box 7 dots + their spill
];

/* A vertical cut that crosses stone -> pool edge -> lava -> stone again. */
const PROFILE = { x: 632, y0: 534, y1: 604 };

const { browser, page } = await openPage();
const res = await page.evaluate(async (uri, rects, prof) => {
  const img = await new Promise((r, j) => {
    const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = uri;
  });
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0);
  const full = c.getImageData(0, 0, img.width, img.height).data;

  const px = {};
  for (const [name, x, y, w, h] of rects) {
    const arr = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = ((y + j) * img.width + (x + i)) * 4;
      arr.push([full[o], full[o + 1], full[o + 2]]);
    }
    px[name] = arr;
  }

  const profile = [];
  for (let y = prof.y0; y <= prof.y1; y++) {
    /* average 5 px across so one JPEG artefact cannot be the edge */
    let r = 0, g = 0, b = 0;
    for (let dx = -2; dx <= 2; dx++) {
      const o = (y * img.width + (prof.x + dx)) * 4;
      r += full[o]; g += full[o + 1]; b += full[o + 2];
    }
    profile.push([y, r / 5, g / 5, b / 5]);
  }

  /* verify sheet at 6x */
  const Z = 6, PAD = 22, GAP = 8;
  const ws = rects.map((r) => r[3] * Z), hs = rects.map((r) => r[4] * Z);
  const W = ws.reduce((s, v) => s + v + GAP, GAP);
  const H = Math.max(...hs) + PAD + GAP * 2;
  const vs = document.createElement('canvas');
  vs.width = W; vs.height = H;
  const v = vs.getContext('2d');
  v.fillStyle = '#101014'; v.fillRect(0, 0, W, H);
  v.imageSmoothingEnabled = false;
  v.font = '13px monospace'; v.textBaseline = 'top';
  let cx = GAP;
  rects.forEach((r, i) => {
    v.drawImage(img, r[1], r[2], r[3], r[4], cx, GAP, ws[i], hs[i]);
    v.strokeStyle = '#555'; v.strokeRect(cx - 0.5, GAP - 0.5, ws[i] + 1, hs[i] + 1);
    v.fillStyle = '#cfcfd6'; v.fillText(r[0], cx + 1, GAP + Math.max(...hs) + 4);
    cx += ws[i] + GAP;
  });

  return { px, profile, verify: vs.toDataURL('image/png') };
}, asDataURI(REF), RECTS, PROFILE);

writeDataURL(`${HERE}/REF-VERIFY.png`, res.verify);

const report = [];
const say = (s) => { report.push(s); console.log(s); };

say('REFERENCE: map new.jpg  (1280x720)');
say('');
say('DECILE TABLE — linear relative luminance, printed as the sRGB byte encoding it.');
say('Each column is the MEAN of that tenth of the pixels, darkest tenth first.');
say('');
say('rect'.padEnd(12) + ['D1','D2','D3','D4','D5','D6','D7','D8','D9','D10'].map(s=>s.padStart(5)).join('')
    + '   meanY   min  max');
const stats = {};
for (const [name] of RECTS) {
  const arr = res.px[name];
  const Y = arr.map(([r, g, b]) => lum(r, g, b));
  const d = deciles(Y);
  stats[name] = { d, arr, Y };
  say(name.padEnd(12) + d.bucket.map(y => String(l2s(y)).padStart(5)).join('')
      + '   ' + mean(Y).toFixed(4) + '  ' + l2s(d.P[0]).toString().padStart(3)
      + '  ' + l2s(d.P[10]).toString().padStart(4));
}

say('');
say('HUE / SATURATION of the darkest tenth and the brightest tenth (sRGB HSV):');
say('rect'.padEnd(12) + '  D1 hue   D1 sat   D1 rgb          D10 hue  D10 sat  D10 rgb');
for (const [name] of RECTS) {
  const { arr, Y } = stats[name];
  const idx = Y.map((y, i) => [y, i]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const n = Math.max(1, Math.floor(idx.length / 10));
  const grab = (list) => {
    const hs = [], ss = [], rgb = [0, 0, 0];
    for (const i of list) {
      const [r, g, b] = arr[i]; const t = hsv(r, g, b);
      /* circular mean not needed: every sample here is in the red-violet arc */
      hs.push(t.h > 300 ? t.h - 360 : t.h); ss.push(t.s);
      rgb[0] += r; rgb[1] += g; rgb[2] += b;
    }
    return { h: mean(hs), s: mean(ss),
             rgb: rgb.map(v => Math.round(v / list.length)) };
  };
  const lo = grab(idx.slice(0, n)), hi = grab(idx.slice(-n));
  const fmt = (t) => `${t.h.toFixed(0).padStart(5)}  ${t.s.toFixed(3).padStart(7)}  `
    + `#${t.rgb.map(v => v.toString(16).padStart(2, '0')).join('')}`;
  say(name.padEnd(12) + '  ' + fmt(lo) + '     ' + fmt(hi));
}

say('');
say(`EDGE PROFILE — vertical cut at x=${PROFILE.x}, 5px wide average.`);
say('  y     rgb            Ylin     bar');
for (const [y, r, g, b] of res.profile) {
  const Y = lum(r, g, b);
  const bar = '#'.repeat(Math.round(Y * 60));
  say(`${String(y).padStart(4)}  #${[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')}`
      + `  ${Y.toFixed(4)}  ${bar}`);
}

writeFileSync(`${HERE}/REF-MEASURE.txt`, report.join('\n') + '\n');
await browser.close();
