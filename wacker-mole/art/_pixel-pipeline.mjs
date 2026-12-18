/* WACKER MOLE — pixel crew pipeline: CROP -> KEY -> NORMALISE. Zero credits.
 *
 *   node art/_pixel-pipeline.mjs
 *
 * Takes the raw 16-bit plates and produces the shipping sprites in assets/.
 *
 * ORDER MATTERS AND IT IS NOT OBVIOUS.
 *   1 CROP at the waist. Three plates came back with things the brief banned
 *     below the waistline — photoreal sneakers on the blackfuzz, a blue sweater
 *     hem on the monster, orange trousers on the gecko. All are below the knit
 *     hem, so one straight cut removes them and costs nothing. Generation could
 *     not be talked out of them; a crop can.
 *   2 KEY by FLOOD FILL FROM THE CORNERS, not by a global colour distance. A
 *     global key also deletes any interior pixel that happens to match the
 *     backdrop — and these characters wear teal-adjacent greys. Flood fill only
 *     removes background that is actually connected to the edge.
 *   3 NORMALISE last, on the SWEATER BAND, exactly as the plush cast was. The
 *     fox is swapped in under the fight cloud, so every plate has to sit on one
 *     camera or the reveal pops.
 *
 * Quantising to a sprite grid is deliberately NOT done here: these plates are
 * already drawn on a chunky grid, and re-quantising a second time would beat
 * the pixels into mush. The game renders them with image-rendering:pixelated.
 */
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync, writeFileSync, unlinkSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const IN = resolve('art/crew/pixel-raw');
const OUT = resolve('assets');
const KEYED = resolve('art/crew/pixel-keyed');

/* fraction of the image height to cut off the BOTTOM, per plate */
const CROP = {
  'bold-blackfuzz.png': 0.14,   // photoreal sneakers
  'mad-monster.png': 0.12,      // blue sweater hem
  'wild-gecko.png': 0.17,       // orange trousers
  'safe-rabbit.png': 0.02,
  'steady-panda.png': 0.02,
  'bust-fox.png': 0.02,
};
const FILES = Object.keys(CROP).filter(f => existsSync(join(IN, f)));
const SIZE = 512, BAND_TOP = 0.52, BAND_BOT = 0.95, TARGET_BAND = 0.56, BASELINE = 0.97;
/* the chest logo spans roughly this fraction of the sweater band, so one
 * constant converts a logo measurement into the band width the scaler wants */
const LOGO_FRAC_OF_BAND = 0.42;

mkdirSync(OUT, { recursive: true }); mkdirSync(KEYED, { recursive: true });
const tmp = join(IN, '._pipe-tmp.html');
writeFileSync(tmp, '<!doctype html><meta charset="utf-8"><title>pipe</title>', 'utf8');
const payload = FILES.map(f => ({ f, crop: CROP[f], uri: 'data:image/png;base64,' + readFileSync(join(IN, f)).toString('base64') }));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
let out;
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  out = await page.evaluate(async (payload, SIZE, BAND_TOP, BAND_BOT, TARGET_BAND, BASELINE, LOGO_FRAC_OF_BAND) => {
    const res = [];
    for (const { f, crop, uri } of payload) {
      const img = new Image(); img.src = uri; await img.decode();
      const W = img.naturalWidth, H0 = img.naturalHeight;
      const H = Math.round(H0 * (1 - crop));

      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, W, H, 0, 0, W, H);      // crop = draw only the top part
      const id = g.getImageData(0, 0, W, H), d = id.data;

      /* ---- flood fill the background from every edge pixel ---- */
      const seen = new Uint8Array(W * H);
      const stack = [];
      const at = (x, y) => (y * W + x);
      const near = (i, r, gg, b) =>
        Math.abs(d[i * 4] - r) + Math.abs(d[i * 4 + 1] - gg) + Math.abs(d[i * 4 + 2] - b) < 120;
      const c0 = 0;
      const kr = d[c0], kg = d[c0 + 1], kb = d[c0 + 2];
      for (let x = 0; x < W; x++) { stack.push(at(x, 0)); stack.push(at(x, H - 1)); }
      for (let y = 0; y < H; y++) { stack.push(at(0, y)); stack.push(at(W - 1, y)); }
      while (stack.length) {
        const i = stack.pop();
        if (seen[i]) continue;
        if (!near(i, kr, kg, kb)) continue;
        seen[i] = 1;
        const x = i % W, y = (i / W) | 0;
        if (x > 0) stack.push(i - 1);
        if (x < W - 1) stack.push(i + 1);
        if (y > 0) stack.push(i - W);
        if (y < H - 1) stack.push(i + W);
      }
      for (let i = 0; i < W * H; i++) if (seen[i]) d[i * 4 + 3] = 0;
      g.putImageData(id, 0, 0);

      /* ---- measure subject + sweater band ---- */
      const A = (x, y) => d[(y * W + x) * 4 + 3];
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (A(x, y) < 128) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      const bh = y1 - y0 + 1;
      const bt = Math.round(y0 + BAND_TOP * bh), bb = Math.round(y0 + BAND_BOT * bh);

      /* ---- ANCHOR ON THE TORSO RUN THROUGH THE CENTRE ----
       * Two earlier attempts and why each failed, so neither is tried again:
       *
       *  a) widest run of INK across the sweater rows — broke on the gecko,
       *     whose hands are raised to chest height. They widened the band, the
       *     scale came out small, and the gecko rendered visibly shorter than
       *     the rest of the cast.
       *  b) the orange chest logo, as a printed mark of fixed size — much worse
       *     (width spread 2.59x), because an "is it orange" test also matches
       *     the FOX'S ORANGE FUR AND PAWS, so its logo box spanned the whole
       *     animal. A colour anchor cannot work on a cast whose members are
       *     coloured like the mark.
       *
       * What does work: for each row, walk out from the subject's centre until
       * the ink stops. Raised hands are separated from the torso by background,
       * so the run terminates at the body edge and never reaches them. Take the
       * MEDIAN across the band's rows so one odd row cannot move the result. */
      const cxi = Math.round((x0 + x1) / 2);
      const runs = [];
      for (let y = bt; y <= bb; y++) {
        if (A(cxi, y) < 128) continue;
        let l = cxi; while (l > 0 && A(l - 1, y) >= 128) l--;
        let r = cxi; while (r < W - 1 && A(r + 1, y) >= 128) r++;
        runs.push({ w: r - l + 1, cx: (l + r) / 2 });
      }
      let bandW, bandCx, anchor;
      if (runs.length >= 8) {
        const sorted = runs.slice().sort((p, q) => p.w - q.w);
        const mid = sorted[Math.floor(sorted.length / 2)];
        bandW = mid.w;
        bandCx = runs.reduce((s, v) => s + v.cx, 0) / runs.length;
        anchor = 'torso';
      } else {
        let bx0 = W, bx1 = -1;
        for (let y = bt; y <= bb; y++) for (let x = 0; x < W; x++) {
          if (A(x, y) < 128) continue;
          if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
        }
        bandW = bx1 - bx0 + 1; bandCx = (bx0 + bx1) / 2;
        anchor = 'silhouette(fallback)';
      }

      const scale = (TARGET_BAND * SIZE) / bandW;
      const dx = SIZE / 2 - bandCx * scale, dy = BASELINE * SIZE - (y1 + 1) * scale;
      const dst = document.createElement('canvas'); dst.width = SIZE; dst.height = SIZE;
      const dg = dst.getContext('2d', { willReadFrequently: true });
      dg.imageSmoothingEnabled = false;                 // keep the pixels hard
      dg.setTransform(scale, 0, 0, scale, dx, dy);
      dg.drawImage(c, 0, 0);
      dg.setTransform(1, 0, 0, 1, 0, 0);

      const rd = dg.getImageData(0, 0, SIZE, SIZE).data;
      let rx0 = SIZE, ry0 = SIZE, rx1 = -1, ry1 = -1;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        if (rd[(y * SIZE + x) * 4 + 3] < 128) continue;
        if (x < rx0) rx0 = x; if (x > rx1) rx1 = x; if (y < ry0) ry0 = y; if (y > ry1) ry1 = y;
      }
      res.push({ f, scale, rx0, ry0, rx1, ry1, bandW, anchor, canvas: dst, keyed: c });
    }

    /* one shared crop rectangle for the whole set */
    const M = 0.05;
    let ux0 = Infinity, uy0 = Infinity, ux1 = -Infinity, uy1 = -Infinity;
    for (const r of res) {
      ux0 = Math.min(ux0, r.rx0); uy0 = Math.min(uy0, r.ry0);
      ux1 = Math.max(ux1, r.rx1); uy1 = Math.max(uy1, r.ry1);
    }
    const m = Math.round(M * Math.max(ux1 - ux0, uy1 - uy0));
    ux0 = Math.max(0, ux0 - m); uy0 = Math.max(0, uy0 - m);
    ux1 = Math.min(SIZE - 1, ux1 + m); uy1 = Math.min(SIZE - 1, uy1 + m);
    const cw = ux1 - ux0 + 1, ch = uy1 - uy0 + 1;

    const fin = [];
    for (const r of res) {
      const o = document.createElement('canvas'); o.width = cw; o.height = ch;
      const og = o.getContext('2d'); og.imageSmoothingEnabled = false;
      og.drawImage(r.canvas, ux0, uy0, cw, ch, 0, 0, cw, ch);
      fin.push({
        f: r.f, png: o.toDataURL('image/png'), keyed: r.keyed.toDataURL('image/png'),
        w: (r.rx1 - r.rx0 + 1) / cw, h: (r.ry1 - r.ry0 + 1) / ch, size: `${cw}x${ch}`, anchor: r.anchor,
      });
    }
    return fin;
  }, payload, SIZE, BAND_TOP, BAND_BOT, TARGET_BAND, BASELINE, LOGO_FRAC_OF_BAND);
} finally {
  await browser.close();
  try { unlinkSync(tmp); } catch {}
}

console.log(`\n  pixel pipeline — output canvas ${out[0].size}\n`);
console.log('  ' + 'file'.padEnd(22) + 'subject w%   h%');
for (const r of out) {
  writeFileSync(join(OUT, 'crew-' + r.f), Buffer.from(r.png.split(',')[1], 'base64'));
  writeFileSync(join(KEYED, r.f), Buffer.from(r.keyed.split(',')[1], 'base64'));
  console.log('  ' + r.f.padEnd(22) + (100 * r.w).toFixed(1).padStart(5) + (100 * r.h).toFixed(1).padStart(7) + '   ' + r.anchor);
}
const rat = (v) => Math.max(...v) / Math.min(...v);
console.log(`\n  width ratio  ${rat(out.map(r => r.w)).toFixed(2)}x`);
console.log(`  height ratio ${rat(out.map(r => r.h)).toFixed(2)}x   (ears/hands legitimately differ)`);
console.log(`  widest plate ${(100 * Math.max(...out.map(r => r.w))).toFixed(1)}% of canvas\n`);
