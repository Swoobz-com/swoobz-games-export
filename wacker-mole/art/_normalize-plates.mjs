/* WACKER MOLE — normalise the crew plates onto ONE camera.
 *
 *   node art/_normalize-plates.mjs <inDir> <outDir> [size]
 *
 * THE PROBLEM. Six independently generated plates do not share a camera just
 * because the prompt asked them to. Measured on the real keyed set, the subject
 * box spans 63.7%..86.2% of the canvas — a 1.35x spread. Dropped into one CSS
 * box that would render the rabbit visibly smaller than the gecko, and it would
 * break the fight-cloud swap, because the cloud only hides the swoob->fox
 * substitution if BOTH sprites sit inside the covered region.
 *
 * THE ANCHOR: THE SWEATER, NOT THE BOUNDING BOX. Normalising on the full
 * bounding box is wrong — it would shrink the rabbit for having ears and the
 * gecko for raising its hands, making the actual bodies different sizes to
 * make the boxes equal. Every member of this cast wears the SAME knit sweater,
 * so the width of the shoulder band is a direct read of camera distance. Match
 * that and the plush all appear to be the same toy photographed the same way,
 * which is the thing we actually wanted.
 *
 * The band is sampled across the middle of the subject's lower body, which is
 * sweater on every plate and is never ears, ear tips or raised paws.
 */
import puppeteer from 'puppeteer-core';
import { readdirSync, existsSync, mkdirSync, writeFileSync, unlinkSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const inDir = resolve(process.argv[2] || 'art/crew/keyed');
const outDir = resolve(process.argv[3] || 'assets');
const SIZE = Number(process.argv[4] || 512);

/* The shoulder band, as a fraction of the subject's own height, measured down
 * from the top of the subject. 0.60..0.85 is sweater on all six plates. */
const BAND_TOP = 0.60, BAND_BOT = 0.85;
/* Target: the sweater spans this fraction of the output canvas. Chosen so the
 * widest plate still leaves transparent margin for the cloud to cover. */
const TARGET_BAND = 0.58;
/* The subject's lowest ink lands here, so every crew member stands on one line. */
const BASELINE = 0.96;

if (!existsSync(inDir)) { console.error('no such dir: ' + inDir); process.exit(2); }
mkdirSync(outDir, { recursive: true });
const files = readdirSync(inDir).filter(f => /\.png$/i.test(f) && !f.startsWith('_') && !f.startsWith('.')).sort();
if (!files.length) { console.error('no plates in ' + inDir); process.exit(2); }

const tmp = join(inDir, '._norm-tmp.html');
writeFileSync(tmp, '<!doctype html><meta charset="utf-8"><title>normalize</title>', 'utf8');

const payload = files.map(f => ({
  f, uri: 'data:image/png;base64,' + readFileSync(join(inDir, f)).toString('base64'),
}));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
let out;
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  out = await page.evaluate(async (payload, SIZE, BAND_TOP, BAND_BOT, TARGET_BAND, BASELINE) => {
    const res = [];
    for (const { f, uri } of payload) {
      const img = new Image();
      img.src = uri;
      await img.decode();
      const W = img.naturalWidth, H = img.naturalHeight;
      const src = document.createElement('canvas');
      src.width = W; src.height = H;
      const sg = src.getContext('2d', { willReadFrequently: true });
      sg.drawImage(img, 0, 0);
      const d = sg.getImageData(0, 0, W, H).data;
      const A = (x, y) => d[(y * W + x) * 4 + 3];

      /* subject box */
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (A(x, y) < 128) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      const bh = y1 - y0 + 1;

      /* shoulder band — widest run of ink inside the sweater rows */
      const bt = Math.round(y0 + BAND_TOP * bh), bb = Math.round(y0 + BAND_BOT * bh);
      let bx0 = W, bx1 = -1;
      for (let y = bt; y <= bb; y++) for (let x = 0; x < W; x++) {
        if (A(x, y) < 128) continue;
        if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
      }
      const bandW = bx1 - bx0 + 1;
      const bandCx = (bx0 + bx1) / 2;

      /* scale so the sweater is TARGET_BAND of the output, then anchor the
       * sweater's centre to the middle and the subject's feet to BASELINE. */
      const scale = (TARGET_BAND * SIZE) / bandW;
      const dx = SIZE / 2 - bandCx * scale;
      const dy = BASELINE * SIZE - (y1 + 1) * scale;

      const dst = document.createElement('canvas');
      dst.width = SIZE; dst.height = SIZE;
      const dg = dst.getContext('2d');
      dg.imageSmoothingEnabled = true;
      dg.imageSmoothingQuality = 'high';
      dg.setTransform(scale, 0, 0, scale, dx, dy);
      dg.drawImage(src, 0, 0);
      dg.setTransform(1, 0, 0, 1, 0, 0);

      /* re-measure the RESULT — never trust the transform, read the pixels */
      const rd = dg.getImageData(0, 0, SIZE, SIZE).data;
      let rx0 = SIZE, ry0 = SIZE, rx1 = -1, ry1 = -1;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        if (rd[(y * SIZE + x) * 4 + 3] < 128) continue;
        if (x < rx0) rx0 = x; if (x > rx1) rx1 = x;
        if (y < ry0) ry0 = y; if (y > ry1) ry1 = y;
      }
      res.push({
        f, srcBand: bandW, srcBox: `${x1 - x0 + 1}x${bh}`, scale,
        rx0, ry0, rx1, ry1,
        outBandFrac: (bandW * scale) / SIZE,
        clipped: rx0 <= 0 || ry0 <= 0 || rx1 >= SIZE - 1 || ry1 >= SIZE - 1,
        canvas: dst,
      });
    }

    /* ── PASS 2: crop every plate by the SAME rectangle ────────────────────
     * A plate normalised onto a 512 canvas is mostly empty, and an empty
     * margin is not free: the sprite is sized by its CANVAS in CSS, so the
     * padding shrinks the visible character inside its hole and pushes the
     * fight cloud into covering dead air.
     * The crop is the UNION of all six subjects plus a margin, applied
     * IDENTICALLY to every plate — cropping each to its own box would undo
     * exactly the shared camera pass 1 just established. */
    const MARGIN = 0.06;
    let ux0 = Infinity, uy0 = Infinity, ux1 = -Infinity, uy1 = -Infinity;
    for (const r of res) {
      if (r.rx0 < ux0) ux0 = r.rx0; if (r.ry0 < uy0) uy0 = r.ry0;
      if (r.rx1 > ux1) ux1 = r.rx1; if (r.ry1 > uy1) uy1 = r.ry1;
    }
    const m = Math.round(MARGIN * Math.max(ux1 - ux0, uy1 - uy0));
    ux0 = Math.max(0, ux0 - m); uy0 = Math.max(0, uy0 - m);
    ux1 = Math.min(SIZE - 1, ux1 + m); uy1 = Math.min(SIZE - 1, uy1 + m);
    const cw = ux1 - ux0 + 1, ch = uy1 - uy0 + 1;

    const out2 = [];
    for (const r of res) {
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const g = c.getContext('2d');
      g.drawImage(r.canvas, ux0, uy0, cw, ch, 0, 0, cw, ch);
      out2.push({
        f: r.f, srcBox: r.srcBox, scale: r.scale,
        outBox: `${r.rx1 - r.rx0 + 1}x${r.ry1 - r.ry0 + 1}`,
        outW: (r.rx1 - r.rx0 + 1) / cw, outH: (r.ry1 - r.ry0 + 1) / ch,
        outBandFrac: (r.outBandFrac * SIZE) / cw,
        bottom: (r.ry1 + 1 - uy0) / ch,
        clipped: r.clipped,
        canvasSize: `${cw}x${ch}`,
        png: c.toDataURL('image/png'),
      });
    }
    return out2;
  }, payload, SIZE, BAND_TOP, BAND_BOT, TARGET_BAND, BASELINE);
} finally {
  await browser.close();
  try { unlinkSync(tmp); } catch {}
}

console.log(`\n  normalising ${files.length} plates -> ${outDir} @ ${SIZE}px`);
console.log(`  anchor: sweater band = ${(100 * TARGET_BAND).toFixed(0)}% of canvas, feet at ${(100 * BASELINE).toFixed(0)}%\n`);
console.log('  ' + 'file'.padEnd(22) + 'src box'.padEnd(14) + 'scale'.padEnd(9) + 'out box'.padEnd(12) + 'band%'.padEnd(8) + 'feet'.padEnd(8) + 'clip');
let bad = 0;
for (const r of out) {
  const name = 'crew-' + r.f.replace(/^(safe|steady|bold|wild|mad|bust)-/, '$1-').replace(/\.png$/, '') + '.png';
  writeFileSync(join(outDir, name), Buffer.from(r.png.split(',')[1], 'base64'));
  if (r.clipped) bad++;
  console.log('  ' + r.f.padEnd(22) + r.srcBox.padEnd(14) + r.scale.toFixed(3).padEnd(9) +
    r.outBox.padEnd(12) + (100 * r.outBandFrac).toFixed(1).padEnd(8) +
    r.bottom.toFixed(3).padEnd(8) + (r.clipped ? 'CLIPPED' : 'ok'));
}

const w = out.map(r => r.outW), h = out.map(r => r.outH);
const ratio = (v) => Math.max(...v) / Math.min(...v);
console.log(`\n  AFTER normalisation — output canvas ${out[0].canvasSize}:`);
console.log(`    subject WIDTH  ratio ${ratio(w).toFixed(2)}x   (was 1.35x)`);
console.log(`    subject HEIGHT ratio ${ratio(h).toFixed(2)}x   (was 1.27x)`);
console.log(`    widest plate   ${(100 * Math.max(...w)).toFixed(1)}% of canvas  <- the cloud must cover this`);
console.log(`    tallest plate  ${(100 * Math.max(...h)).toFixed(1)}% of canvas`);
if (bad) { console.log(`\n  ${bad} plate(s) CLIPPED at the canvas edge — lower TARGET_BAND and re-run.\n`); process.exit(1); }
console.log(`\n  no plate touches the canvas edge.\n`);
