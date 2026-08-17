/* refprofile.mjs — the AVERAGE lip, over every stone/lava boundary in the
 * reference, split by which way the edge faces.
 *
 * One hand-picked cut is an anecdote and this image has already produced three
 * wrong descriptions. So: classify every pixel, VERIFY the classifier by
 * writing the mask out to be looked at, then average the perpendicular profile
 * over thousands of boundary crossings. If the far edge really does behave
 * differently from the near edge, it will survive averaging; if it was one
 * lucky scanline, it will wash out.
 *
 * Only the maze interior is used (the cave walls and the near foreground are
 * cropped out) because those are not causeway/pool boundaries.
 *
 *   node output/tilemock/refprofile.mjs
 */
import { openPage, asDataURI, writeDataURL, lum, hsv, l2s, mean } from './lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map new.jpg';
/* maze interior only — measured off REF-OVERVIEW.png */
const ROI = [110, 80, 1060, 560];
const REACH = 14;            // how far either side of a boundary to profile

const { browser, page } = await openPage();
const D = await page.evaluate(async (uri) => {
  const img = await new Promise((r, j) => {
    const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = uri;
  });
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0);
  return { d: Array.from(c.getImageData(0, 0, img.width, img.height).data),
           w: img.width, h: img.height };
}, asDataURI(REF));
await browser.close();

const { d, w, h } = D;
const at = (x, y) => { const o = (y * w + x) * 4; return [d[o], d[o + 1], d[o + 2]]; };

/* ── classifier ──────────────────────────────────────────────────────────
 * LAVA is emissive: it is both bright AND orange. Stone is dark AND its hue
 * sits in the magenta/violet arc. The crust islands inside pools are dark and
 * warm-neutral — they classify as NOT-LAVA, which is correct for an edge
 * study: a crust island's rim is the same lighting event as a causeway lip. */
const LAVA_Y = 0.09;
const cls = new Uint8Array(w * h);          // 1 = lava
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const [r, g, b] = at(x, y);
  const Y = lum(r, g, b), t = hsv(r, g, b);
  cls[y * w + x] = (Y > LAVA_Y && t.h >= 0 && t.h <= 60 && t.s > 0.35) ? 1 : 0;
}

/* verify plate: lava tinted green, stone left alone */
const { browser: b2, page: p2 } = await openPage();
const maskURL = await p2.evaluate(async (uri, cls, w, h, roi) => {
  const img = await new Promise((r, j) => {
    const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = uri;
  });
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'); c.drawImage(img, 0, 0);
  const im = c.getImageData(0, 0, w, h);
  for (let i = 0; i < w * h; i++) {
    if (cls[i]) { im.data[i * 4 + 1] = Math.min(255, im.data[i * 4 + 1] + 90); }
  }
  c.putImageData(im, 0, 0);
  c.strokeStyle = '#00e5ff'; c.lineWidth = 2;
  c.strokeRect(roi[0], roi[1], roi[2], roi[3]);
  return cv.toDataURL('image/png');
}, asDataURI(REF), Array.from(cls), w, h, ROI);
writeDataURL(`${HERE}/REF-MASK.png`, maskURL);
await b2.close();

/* ── average the profile at every boundary, by facing ────────────────────── */
const dirs = {
  FAR:   { dx: 0,  dy: 1,  desc: 'stone ABOVE, lava below  (pool far edge)' },
  NEAR:  { dx: 0,  dy: -1, desc: 'stone BELOW, lava above  (pool near edge)' },
  LEFT:  { dx: 1,  dy: 0,  desc: 'stone LEFT,  lava right  (pool left edge)' },
  RIGHT: { dx: -1, dy: 0,  desc: 'stone RIGHT, lava left   (pool right edge)' },
};
const acc = {};
for (const k in dirs) acc[k] = { n: 0, sum: Array.from({ length: 2 * REACH + 1 }, () => [0, 0, 0]) };

const [rx, ry, rw, rh] = ROI;
for (let y = ry + REACH; y < ry + rh - REACH; y++) {
  for (let x = rx + REACH; x < rx + rw - REACH; x++) {
    for (const k in dirs) {
      const { dx, dy } = dirs[k];
      /* boundary: this px is stone, the next one along the facing is lava, and
       * the run stays consistent for 4px either side so a speck is not an edge */
      let ok = cls[y * w + x] === 0 && cls[(y + dy) * w + (x + dx)] === 1;
      if (!ok) continue;
      /* THE DOTS CLASSIFY AS LAVA — they are bright and orange, so the mask
       * plate shows every coin tinted. A stone->dot crossing is not a lip and
       * would inflate the near-edge peak. A dot is ~8px across and a hot seam
       * in the stone is thinner still, so requiring the lava run to continue
       * for the whole REACH excludes both and keeps only real pool edges. */
      for (let s = 2; s <= REACH && ok; s++) {
        if (s <= 4 && cls[(y - dy * s) * w + (x - dx * s)] !== 0) ok = false;
        if (cls[(y + dy * s) * w + (x + dx * s)] !== 1) ok = false;
      }
      if (!ok) continue;
      const a = acc[k];
      for (let t = -REACH; t <= REACH; t++) {
        const p = at(x + dx * t, y + dy * t);
        const s = a.sum[t + REACH];
        s[0] += p[0]; s[1] += p[1]; s[2] += p[2];
      }
      a.n++;
    }
  }
}

const out = [];
const say = (s) => { out.push(s); console.log(s); };
say(`ROI ${ROI.join(',')}   lava coverage inside ROI: ` + (() => {
  let n = 0, tot = 0;
  for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) { tot++; n += cls[y * w + x]; }
  return (100 * n / tot).toFixed(1) + '%';
})());
say('');
for (const k in dirs) {
  const a = acc[k];
  say(`── ${k}: ${dirs[k].desc}   n=${a.n} crossings ──`);
  say('   t    rgb        Ylin     x/stone  bar        (t<0 stone, t>=0 lava)');
  const base = (() => { const s = a.sum[0]; return lum(s[0]/a.n, s[1]/a.n, s[2]/a.n); })();
  for (let t = -REACH; t <= REACH; t++) {
    const s = a.sum[t + REACH];
    const r = s[0] / a.n, g = s[1] / a.n, b = s[2] / a.n;
    const Y = lum(r, g, b);
    say(`  ${String(t).padStart(3)}   #${[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')}`
      + `  ${Y.toFixed(4)}   ${(Y / base).toFixed(2).padStart(5)}   ${'#'.repeat(Math.round(Y * 55))}`);
  }
  say('');
}

writeFileSync(`${HERE}/REF-PROFILE.txt`, out.join('\n') + '\n');
