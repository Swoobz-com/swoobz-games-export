/* WACKER MOLE — comic-ink treatment of an EXISTING keyed plate. ZERO CREDITS.
 *
 *   node art/_comicify.mjs <inDir> <outDir>
 *
 * The style guide's rule is "build them a room, don't redraw them", and its
 * comic section wants flat ink, a black keyline and halftone. This asks whether
 * we can get the comic READ out of the plush plates we already paid for, with
 * no generation at all — which is the cheapest possible answer to "should the
 * art be comic?" and the honest control for any generated alternative.
 *
 * Three passes, all local:
 *   1 POSTERIZE  — quantise to flat bands. Comic ink has no gradient.
 *   2 KEYLINE    — dilate the alpha and fill black behind the subject, so it
 *                  survives any background (a guide rule: 3px black outline).
 *   3 HALFTONE   — a dot screen multiplied into the shadow bands only. This is
 *                  what sells "printed" instead of "filter".
 */
import puppeteer from 'puppeteer-core';
import { readdirSync, existsSync, mkdirSync, writeFileSync, unlinkSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const inDir = resolve(process.argv[2] || 'assets');
const outDir = resolve(process.argv[3] || 'art/crew/comic');
const LEVELS = Number(process.argv[4] || 5);     // posterise bands
const KEY = Number(process.argv[5] || 5);        // keyline thickness, px
const DOT = 5;                                    // halftone cell, px

if (!existsSync(inDir)) { console.error('no such dir: ' + inDir); process.exit(2); }
mkdirSync(outDir, { recursive: true });
const files = readdirSync(inDir).filter(f => /^crew-.*\.png$/i.test(f)).sort();
if (!files.length) { console.error('no crew-*.png in ' + inDir); process.exit(2); }

const tmp = join(inDir, '._comic-tmp.html');
writeFileSync(tmp, '<!doctype html><meta charset="utf-8"><title>comic</title>', 'utf8');
const payload = files.map(f => ({ f, uri: 'data:image/png;base64,' + readFileSync(join(inDir, f)).toString('base64') }));

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
let out;
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  out = await page.evaluate(async (payload, LEVELS, KEY, DOT) => {
    const res = [];
    for (const { f, uri } of payload) {
      const img = new Image(); img.src = uri; await img.decode();
      const W = img.naturalWidth, H = img.naturalHeight;
      const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };

      const src = mk(), sg = src.getContext('2d', { willReadFrequently: true });
      sg.drawImage(img, 0, 0);
      const id = sg.getImageData(0, 0, W, H), d = id.data;

      /* 1 POSTERIZE in HSL-ish space: quantise LIGHTNESS only, so hues stay
       * true to the character and only the shading goes flat. Quantising RGB
       * directly shifts the beanie orange, which is brand. */
      const step = 255 / (LEVELS - 1);
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 8) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
        const q = Math.round(l / step) * step;
        const k = l === 0 ? 1 : q / l;
        d[i] = Math.min(255, r * k); d[i + 1] = Math.min(255, g * k); d[i + 2] = Math.min(255, b * k);
      }
      sg.putImageData(id, 0, 0);

      /* 3 HALFTONE — multiply a dot screen into the DARK bands only, so the
       * lit side of the character stays clean flat ink. */
      const hg = sg;
      hg.save(); hg.globalCompositeOperation = 'multiply';
      for (let y = 0; y < H; y += DOT) for (let x = 0; x < W; x += DOT) {
        const i = (y * W + x) * 4;
        if (d[i + 3] < 128) continue;
        const l = (Math.max(d[i], d[i + 1], d[i + 2]) + Math.min(d[i], d[i + 1], d[i + 2])) / 2 / 255;
        if (l > 0.55) continue;                      // lit areas: no screen
        const r = (0.55 - l) / 0.55 * (DOT * 0.5);
        hg.beginPath(); hg.arc(x, y, r, 0, 6.2832);
        hg.fillStyle = 'rgba(0,0,0,.55)'; hg.fill();
      }
      hg.restore();

      /* 2 KEYLINE — a BLACK silhouette, dilated, stamped behind the art.
       * Built from the ALPHA CHANNEL, not with ctx.filter='brightness(0)':
       * that filter silently did nothing here, so the ring-stamp smeared the
       * character's own cream sweater outward and produced a WHITE halo. A
       * white keyline looks fine on this dark stage and disappears completely
       * on a light one — which is the whole reason the guide specifies black. */
      const sil = mk(), qg = sil.getContext('2d', { willReadFrequently: true });
      qg.drawImage(src, 0, 0);
      const sid = qg.getImageData(0, 0, W, H), s = sid.data;
      for (let i = 0; i < s.length; i += 4) { s[i] = 0; s[i + 1] = 0; s[i + 2] = 0; }
      qg.putImageData(sid, 0, 0);

      const dst = mk(), dg = dst.getContext('2d');
      for (let a = 0; a < 32; a++) {
        const t = a / 32 * 6.2832;
        dg.drawImage(sil, Math.cos(t) * KEY, Math.sin(t) * KEY);
      }
      dg.drawImage(src, 0, 0);

      res.push({ f, png: dst.toDataURL('image/png') });
    }
    return res;
  }, payload, LEVELS, KEY, DOT);
} finally {
  await browser.close();
  try { unlinkSync(tmp); } catch {}
}

for (const r of out) writeFileSync(join(outDir, r.f), Buffer.from(r.png.split(',')[1], 'base64'));
console.log(`  comic-ified ${out.length} plates -> ${outDir}  (levels=${LEVELS}, keyline=${KEY}px, dot=${DOT}px, 0 credits)`);
