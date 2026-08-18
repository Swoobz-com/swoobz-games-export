/* PROBE 3 — (a) where the bars actually sit  (b) how good the existing matte is.
 *
 * (a) BAR POSITIONS. For every piece, at the scanline through the middle of the
 *     TOP face, list the opaque spans -> vertical-bar x positions. At the column
 *     through the middle of each vertical bar, list the opaque spans -> the
 *     piece's y extent. This settles the kit's tile pitch by measurement.
 *
 * (b) THE MATTE. The files already carry alpha (probe1: 0.0% green, corners
 *     a=0). So the question is not "can it be keyed" but "was it keyed well".
 *     Measured here, per the alpha-keying skill's verify step:
 *       - the EDGE BAND: dilate the transparent region 3px, intersect opaque.
 *       - inside that band, count GREEN-ISH px at three tolerances.
 *       - the partial-alpha band width (a soft drop shadow would be 10-40px of
 *         low-alpha DARK NEUTRAL outside the stone; AA is 1-2px).
 *       - the SPECULAR: max luminance and where it sits.
 *
 * Usage: node output/marble/probe3-bars-and-key.mjs
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const DIR = 'input/carrara-marble';
const files = readdirSync(DIR).filter(f => f.endsWith('.png')).sort();
const imgs = files.map(f => ({
  name: f, uri: 'data:image/png;base64,' + readFileSync(DIR + '/' + f).toString('base64'),
}));

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();

const rows = await p.evaluate(async (list) => {
  const out = [];
  for (const it of list) {
    const im = new Image();
    await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = it.uri; });
    const W = im.width, H = im.height;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, W, H).data;
    const A = (xx, y) => (xx < 0 || y < 0 || xx >= W || y >= H) ? 0 : d[(y * W + xx) * 4 + 3];
    const RGB = (xx, y) => { const i = (y * W + xx) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    const LUM = (xx, y) => { const [r, g, bl] = RGB(xx, y); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
    const OP = 128;
    const spansRow = (y) => { const r = []; let s = -1; for (let xx = 0; xx < W; xx++) { const on = A(xx, y) >= OP; if (on && s < 0) s = xx; if (s >= 0 && (!on || xx === W - 1)) { r.push([s, on ? xx : xx - 1]); s = -1; } } return r; };
    const spansCol = (xx) => { const r = []; let s = -1; for (let y = 0; y < H; y++) { const on = A(xx, y) >= OP; if (on && s < 0) s = y; if (s >= 0 && (!on || y === H - 1)) { r.push([s, on ? y : y - 1]); s = -1; } } return r; };

    /* (a) sample rows at 8 evenly spaced depths, and columns likewise */
    const rowSamples = [], colSamples = [];
    for (let k = 1; k <= 7; k++) { const y = Math.round(H * k / 8); rowSamples.push({ y, spans: spansRow(y) }); }
    for (let k = 1; k <= 7; k++) { const xx = Math.round(W * k / 8); colSamples.push({ x: xx, spans: spansCol(xx) }); }

    /* (b) EDGE BAND: opaque px within 3px of a transparent px */
    let bandN = 0, g1 = 0, g2 = 0, g3 = 0, bandLumSum = 0;
    let worst = null;
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
      if (A(xx, y) < 200) continue;
      let near = false;
      for (let dy = -3; dy <= 3 && !near; dy++) for (let dx = -3; dx <= 3; dx++) if (A(xx + dx, y + dy) < 16) { near = true; break; }
      if (!near) continue;
      bandN++;
      const [r, g, bl] = RGB(xx, y);
      bandLumSum += LUM(xx, y);
      const ex = g - Math.max(r, bl);          // "green excess" over the other two
      if (ex > 4) g1++;
      if (ex > 10) g2++;
      if (ex > 25) g3++;
      if (!worst || ex > worst.ex) worst = { x: xx, y, r, g, b: bl, ex };
    }

    /* partial-alpha ring: how thick is it, and is it DARK (a shadow) or the
     * stone's own colour (AA)? */
    let partN = 0, partLum = 0, partDark = 0;
    let maxRing = 0;
    for (let y = 0; y < H; y++) {
      let run = 0;
      for (let xx = 0; xx < W; xx++) {
        const a = A(xx, y);
        if (a > 8 && a < 240) { partN++; partLum += LUM(xx, y); if (LUM(xx, y) < 90) partDark++; run++; if (run > maxRing) maxRing = run; }
        else run = 0;
      }
    }

    /* SPECULAR: brightest 0.1% of opaque px, and their bbox */
    const lums = [];
    for (let y = 0; y < H; y += 2) for (let xx = 0; xx < W; xx += 2) if (A(xx, y) >= 250) lums.push(LUM(xx, y));
    lums.sort((u, v) => u - v);
    const pct = (q) => lums.length ? lums[Math.min(lums.length - 1, Math.floor(lums.length * q))] : null;

    out.push({
      name: it.name, W, H,
      rowSamples, colSamples,
      band: { n: bandN, g1, g2, g3, meanLum: bandN ? bandLumSum / bandN : null, worst },
      part: { n: partN, meanLum: partN ? partLum / partN : null, darkFrac: partN ? partDark / partN : null, maxRunPx: maxRing },
      lum: { p01: pct(0.01), p50: pct(0.50), p99: pct(0.99), p999: pct(0.999), max: lums[lums.length - 1] },
    });
  }
  return out;
}, imgs);

await b.close();
writeFileSync('output/marble/probe3-bars-and-key.json', JSON.stringify(rows, null, 1));

console.log('=== (a) BAR POSITIONS — opaque spans at 7 sample scanlines ===');
for (const r of rows) {
  console.log('\n' + r.name + '   ' + r.W + 'x' + r.H);
  console.log('  rows: ' + r.rowSamples.map(s => `y${s.y}:[${s.spans.map(v => v.join('-')).join(' ')}]`).join('  '));
  console.log('  cols: ' + r.colSamples.map(s => `x${s.x}:[${s.spans.map(v => v.join('-')).join(' ')}]`).join('  '));
}

console.log('\n=== (b) THE MATTE ===');
console.log('file'.padEnd(34), 'band px'.padStart(8), 'g>4'.padStart(7), 'g>10'.padStart(7), 'g>25'.padStart(7), 'partA px'.padStart(9), 'ringMax'.padStart(8), 'partDark%'.padStart(10), 'worst ex'.padStart(9));
for (const r of rows) {
  console.log(r.name.padEnd(34),
    String(r.band.n).padStart(8), String(r.band.g1).padStart(7), String(r.band.g2).padStart(7), String(r.band.g3).padStart(7),
    String(r.part.n).padStart(9), String(r.part.maxRunPx).padStart(8),
    (100 * r.part.darkFrac).toFixed(1).padStart(10),
    (r.band.worst ? r.band.worst.ex : '-').toString().padStart(9));
}
console.log('\nfile'.padEnd(34), 'lum p01'.padStart(8), 'p50'.padStart(8), 'p99'.padStart(8), 'p99.9'.padStart(8), 'max'.padStart(8));
for (const r of rows) {
  const L2 = r.lum;
  console.log(r.name.padEnd(34), (L2.p01 || 0).toFixed(1).padStart(8), (L2.p50 || 0).toFixed(1).padStart(8), (L2.p99 || 0).toFixed(1).padStart(8), (L2.p999 || 0).toFixed(1).padStart(8), (L2.max || 0).toFixed(1).padStart(8));
}
