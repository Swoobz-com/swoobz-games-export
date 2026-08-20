/* crop.mjs — the watermark box out of the two BEFORE frames, side by side at 6x,
 * so the 1407-px number in RESULTS.txt can be LOOKED AT rather than trusted.
 * House law: numbers rank, the eye decides — and a diff you have not seen is a
 * diff you are taking on faith. */
import { serveRepo, launch, savePng, PIN_ARGS } from '../pitch/grab.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = 5435;
const J = JSON.parse(readFileSync(join(HERE, 'PROBE-BEFORE.json'), 'utf8'));
const B = J.netVsBlocked.bbox;
const PAD = 14, Z = 6;
const x0 = Math.max(0, B.x0 - PAD), y0 = Math.max(0, B.y0 - PAD);
const w = B.w + PAD * 2, h = B.h + PAD * 2;

const { server } = serveRepo(PORT);
const browser = await launch(PIN_ARGS);
try {
  const page = await browser.newPage();
  const load = async (f) => {
    const b64 = readFileSync(join(HERE, f)).toString('base64');
    return page.evaluate(async (uri) => {
      const im = await new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = uri; });
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let s = ''; const CH = 32768;
      for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH));
      return { w: c.width, h: c.height, b64: btoa(s) };
    }, `data:image/png;base64,${b64}`);
  };
  const dec = (o) => ({ w: o.w, h: o.h, d: new Uint8ClampedArray(Buffer.from(o.b64, 'base64')) });
  const net = dec(await load('FRAME-BEFORE-networked.png'));
  const blk = dec(await load('FRAME-BEFORE-blocked.png'));

  /* two crops stacked, nearest-neighbour so a pixel stays a pixel */
  const OW = w * Z, OH = h * Z * 2 + 8;
  const out = new Uint8ClampedArray(OW * OH * 4).fill(0);
  for (let i = 3; i < out.length; i += 4) out[i] = 255;
  const blit = (src, oy) => {
    for (let y = 0; y < h * Z; y++) for (let x = 0; x < w * Z; x++) {
      const sx = x0 + ((x / Z) | 0), sy = y0 + ((y / Z) | 0);
      const s = (sy * src.w + sx) * 4, d = ((oy + y) * OW + x) * 4;
      out[d] = src.d[s]; out[d + 1] = src.d[s + 1]; out[d + 2] = src.d[s + 2]; out[d + 3] = 255;
    }
  };
  blit(net, 0);
  blit(blk, h * Z + 8);
  await savePng(page, join(HERE, 'WATERMARK-6X.png'), { w: OW, h: OH, d: out });
  console.log(`WATERMARK-6X.png  ${OW}x${OH}  top = networked (Geist Mono), bottom = blocked (fallback)`);
  console.log(`crop x ${x0}..${x0 + w - 1}  y ${y0}..${y0 + h - 1}  (bbox ${B.w}x${B.h} + ${PAD}px pad, ${Z}x)`);
} finally { await browser.close(); server.close(); }
