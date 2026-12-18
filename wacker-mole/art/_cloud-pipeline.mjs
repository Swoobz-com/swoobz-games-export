/* WACKER MOLE — pixel fight-cloud pipeline: KEY -> WARM-PIXEL AUDIT -> emit.
 *
 *   node art/_cloud-pipeline.mjs
 *
 * THE LAW THIS ENFORCES. The cloud is the cover for the swoob->fox swap, so it
 * plays BEFORE the player knows the outcome. If any frame contains a warm
 * colour, it reads as a fox limb and the cloud spoils its own reveal — which is
 * exactly what happened to the flat-cartoon candidate in the first art round: it
 * came back with an orange arm and a brown boot poking out of the puff. The
 * prompt then said "no tail", which did not stop it; the fix was to ban by
 * COLOUR. This script is the second half of that fix — it measures.
 *
 * Frames 0..3 play before or during the cover and must be COLD (no warm pixel
 * at all). Frame 4 is the clear, by which point the fox is already being
 * revealed, so a stray warm speck there cannot leak anything — it is reported
 * but not fatal. That asymmetry is deliberate and is the whole point of
 * knowing WHICH frame a defect is in.
 */
import puppeteer from 'puppeteer-core';
import { readdirSync, existsSync, mkdirSync, writeFileSync, unlinkSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const IN = resolve('art/cloudpx/raw');
const OUT = resolve('assets');
const KEEP = resolve('art/cloudpx/keyed');
const SIZE = 512;
const NAMES = {
  '0-impact.png': 'cloud-0-impact.png',
  '1-boilA.png': 'cloud-1-boilA.png',
  '2-boilB.png': 'cloud-2-boilB.png',
  '3-boilC.png': 'cloud-3-boilC.png',
  '4-clear.png': 'cloud-4-clear.png',
};
const COVER_FRAMES = ['0-impact.png', '1-boilA.png', '2-boilB.png', '3-boilC.png'];

mkdirSync(OUT, { recursive: true }); mkdirSync(KEEP, { recursive: true });
const files = Object.keys(NAMES).filter(f => existsSync(join(IN, f)));
const tmp = join(IN, '._cloud-tmp.html');
writeFileSync(tmp, '<!doctype html><meta charset="utf-8"><title>cloud</title>', 'utf8');
const payload = files.map(f => ({ f, uri: 'data:image/png;base64,' + readFileSync(join(IN, f)).toString('base64') }));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
let out;
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  out = await page.evaluate(async (payload, SIZE) => {
    const res = [];
    for (const { f, uri } of payload) {
      const img = new Image(); img.src = uri; await img.decode();
      const W = img.naturalWidth, H = img.naturalHeight;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0);
      const id = g.getImageData(0, 0, W, H), d = id.data;

      /* flood-fill the flat teal from every edge pixel */
      const seen = new Uint8Array(W * H), stack = [];
      const kr = d[0], kg = d[1], kb = d[2];
      const near = i => Math.abs(d[i * 4] - kr) + Math.abs(d[i * 4 + 1] - kg) + Math.abs(d[i * 4 + 2] - kb) < 110;
      for (let x = 0; x < W; x++) { stack.push(x); stack.push((H - 1) * W + x); }
      for (let y = 0; y < H; y++) { stack.push(y * W); stack.push(y * W + W - 1); }
      while (stack.length) {
        const i = stack.pop();
        if (seen[i] || !near(i)) continue;
        seen[i] = 1;
        const x = i % W, y = (i / W) | 0;
        if (x > 0) stack.push(i - 1); if (x < W - 1) stack.push(i + 1);
        if (y > 0) stack.push(i - W); if (y < H - 1) stack.push(i + W);
      }
      for (let i = 0; i < W * H; i++) if (seen[i]) d[i * 4 + 3] = 0;
      g.putImageData(id, 0, 0);

      /* WARM-PIXEL AUDIT — anything meaningfully redder than it is blue */
      let warm = 0, ink = 0;
      for (let i = 0; i < W * H; i++) {
        if (d[i * 4 + 3] < 128) continue;
        ink++;
        const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
        if (r - b > 28 && r > 90 && !(r > 200 && gg > 200 && b > 190)) warm++;
      }

      /* trim to ink, then centre on a square canvas so all five share a frame */
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (d[(y * W + x) * 4 + 3] < 128) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      const dst = document.createElement('canvas'); dst.width = SIZE; dst.height = SIZE;
      const dg = dst.getContext('2d'); dg.imageSmoothingEnabled = false;
      /* every frame keeps its RELATIVE size — the impact puff must stay small
       * and boilB must stay huge, because the coverage gate depends on it */
      const s = (SIZE * 0.98) / Math.max(W, H);
      dg.drawImage(c, 0, 0, W, H, (SIZE - W * s) / 2, (SIZE - H * s) / 2, W * s, H * s);

      res.push({ f, warm, ink, warmPct: ink ? 100 * warm / ink : 0, box: `${bw}x${bh}`,
                 fill: (100 * bw * bh / (W * H)).toFixed(1), png: dst.toDataURL('image/png') });
    }
    return res;
  }, payload, SIZE);
} finally {
  await browser.close();
  try { unlinkSync(tmp); } catch {}
}

console.log('\n  PIXEL FIGHT CLOUD — key + warm-pixel audit\n');
console.log('  frame           ink px     warm px   warm%    subject box');
let fatal = 0;
for (const r of out) {
  const isCover = COVER_FRAMES.includes(r.f);
  const bad = isCover && r.warm > 0;
  if (bad) fatal++;
  console.log('  ' + r.f.padEnd(15) + String(r.ink).padStart(8) + String(r.warm).padStart(10) +
    r.warmPct.toFixed(3).padStart(9) + '   ' + r.box.padStart(9) +
    (bad ? '   *** WARM PIXELS IN A COVER FRAME — FOX TELL ***' : isCover ? '   cold' : '   (clear frame, post-reveal)'));
  writeFileSync(join(KEEP, r.f), Buffer.from(r.png.split(',')[1], 'base64'));
}
if (fatal) {
  console.log(`\n  ${fatal} cover frame(s) carry a warm pixel. NOT written to assets/.\n`);
  process.exit(1);
}
for (const r of out) writeFileSync(join(OUT, NAMES[r.f]), Buffer.from(r.png.split(',')[1], 'base64'));
console.log('\n  all cover frames cold — written to assets/\n');
