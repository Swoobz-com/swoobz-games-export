/* WACKER MOLE — the hole, drawn as PIXEL ART. Zero credits.
 *
 *   node art/_make-hole.mjs
 *
 * THE DEFECT THIS FIXES. The holes were CSS `border-radius: 50%` ellipses: a
 * smooth, anti-aliased vector curve in a board where the crew, the rooftop and
 * the fence are all drawn on a chunky pixel grid. They were the only element on
 * screen made of a different material, which is exactly why they read as
 * unfinished no matter what colour they were given.
 *
 * So the hole is authored the same way the rest of the art is: on a small
 * integer grid, with hard steps and no anti-aliasing anywhere, then scaled up
 * with image-rendering:pixelated.
 *
 * It emits TWO sprites, because a hole is not one object:
 *   hole-back.png   the opening and its far rim  — painted BEHIND the crew
 *   hole-front.png  the near kerb and rubble     — painted IN FRONT of the crew
 * That split is what makes a crew member climb OUT of the roof instead of
 * standing on a decal, and it is why the two are generated together from one
 * ellipse: they have to share an edge exactly or the seam shows.
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync, unlinkSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = resolve('assets');
const GW = 105, GH = 50;   // logical grid, chosen so the hole lands on the same ~1.5px block as every other asset
const SPLIT = 0.52;              // where the far rim ends and the near kerb starts

const tmp = join(OUT, '._hole-tmp.html');
writeFileSync(tmp, '<!doctype html><meta charset="utf-8"><title>hole</title>', 'utf8');

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
let out;
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  out = await page.evaluate((GW, GH, SPLIT) => {
    /* palette lifted from the rooftop backdrop so the hole belongs to the floor
     * it is cut into, rather than to a swatch chosen in isolation */
    /* Toned down from the first pass: at 124,138,146 the near kerb read as a
     * bright chalk outline drawn AROUND the hole rather than as concrete broken
     * INTO it. The rim now sits just above the floor's own value, and the top
     * band is thinner, so the eye reads a broken edge instead of a ring. */
    const SLAB_HI = [104, 116, 125];
    const SLAB    = [ 78,  89,  98];
    const SLAB_LO = [ 52,  61,  69];
    const VOID_HI = [ 26,  30,  40];
    const VOID    = [ 12,  14,  20];
    const INK     = [  8,   9,  13];

    const mk = () => { const c = document.createElement('canvas'); c.width = GW; c.height = GH; return c; };
    const back = mk(), front = mk();
    const bg = back.getContext('2d'), fg = front.getContext('2d');
    const px = (ctx, x, y, rgb, a = 1) => {
      ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
      ctx.fillRect(x, y, 1, 1);
    };

    const cx = (GW - 1) / 2, cy = (GH - 1) / 2;
    const rx = GW / 2 - 2, ry = GH / 2 - 2;
    /* a deterministic jitter so the rim is BROKEN CONCRETE, not a clean ellipse.
     * Seeded arithmetic, not Math.random — the sprite must be reproducible. */
    const wob = (i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;

    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        const nx = (x - cx) / rx, ny = (y - cy) / ry;
        const ang = Math.atan2(ny, nx);
        const bite = (wob(Math.round((ang + Math.PI) * 9)) - 0.5) * 0.13;
        const d = Math.sqrt(nx * nx + ny * ny) + bite;
        if (d > 1.02) continue;                     // outside the hole entirely

        const nearHalf = y > cy + (GH * (SPLIT - 0.5));
        const ctx = nearHalf ? fg : bg;

        if (d > 0.94) {
          /* the kerb: a lit lip on the near side, a dark one on the far side.
           * DITHERED on a 2px checker rather than filled flat — a solid band of
           * one value reads as an outline, a dithered one reads as rubble, and
           * dithering is how a 16-bit palette fakes a value between two others. */
          const dither = ((x + y) & 1) === 0;
          px(ctx, x, y, nearHalf ? (dither ? SLAB_HI : SLAB) : SLAB_LO);
        } else if (d > 0.84) {
          px(ctx, x, y, nearHalf ? SLAB : SLAB_LO);
        } else if (d > 0.76) {
          px(ctx, x, y, INK);                        // hard inner edge, no blur
        } else {
          /* the void. Slightly lifted at the top so the far wall of the shaft
           * catches a little light and the hole reads as having depth. */
          const depth = (y - cy) / ry;
          px(ctx, x, y, depth < -0.25 ? VOID_HI : VOID);
        }
      }
    }

    /* a few chips of rubble on the near kerb — asymmetric, so nine copies of
     * this sprite do not read as nine identical stamps at a glance */
    const chips = [[10, 2], [18, 1], [30, 2], [44, 1], [55, 2], [62, 1]];
    for (const [i, w] of chips) {
      const t = i / GW * Math.PI;             // spread along the near arc
      const x = Math.round(cx + Math.cos(Math.PI - t) * rx * 0.92);
      const y = Math.round(cy + Math.sin(t) * ry * 0.96);
      for (let k = 0; k < w; k++) px(fg, x + k, Math.min(GH - 1, y + 1), SLAB_HI);
    }
    return { back: back.toDataURL('image/png'), front: front.toDataURL('image/png') };
  }, GW, GH, SPLIT);
} finally {
  await browser.close();
  try { unlinkSync(tmp); } catch {}
}

writeFileSync(join(OUT, 'hole-back.png'), Buffer.from(out.back.split(',')[1], 'base64'));
writeFileSync(join(OUT, 'hole-front.png'), Buffer.from(out.front.split(',')[1], 'base64'));
console.log(`  hole sprites -> assets/hole-back.png + hole-front.png  (${GW}x${GH} grid, 0 credits)`);
