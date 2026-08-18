/* probe-mortar.mjs — where are the GROUT LINES?
 *
 * A world-space brick texture may only be cut ON a mortar line: cut it through
 * a brick and the repeat shows up as a visible fault every 3.5 tiles.  So the
 * grout has to be located, in pixels, before anything is cropped.
 *
 * Grout is the local luminance MINIMUM of a row/column profile taken inside the
 * crown (or inside the side face).  Reported with the piece's own scale so the
 * brick PERIOD can be read off it, which is the number the tiling rect is built
 * from.
 *
 * usage: node output/target/probe-mortar.mjs [port]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5231';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const uri = (p) => 'data:image/png;base64,' + readFileSync(p).toString('base64');

/* the four candidate material sources, and the region of each to profile */
const SRC = [
  { id: 'sand-crown', file: 'input/sandbrick/001_18.png', box: [0, 0, 297, 296] },
  { id: 'sand-crown2', file: 'input/sandbrick/001_4.png', box: [0, 0, 592, 86] },
  { id: 'sand-side', file: 'input/sandbrick/001_4.png', box: [0, 92, 592, 216] },
  { id: 'sand-side2', file: 'input/sandbrick/001_1.png', box: [0, 304, 592, 427] },
  { id: 'marb-crown', file: 'input/carrara-marble/straight-long-horizontal.png', box: [0, 0, 592, 74] },
  { id: 'marb-crownV', file: 'input/carrara-marble/straight-long-vertical.png', box: [0, 0, 85, 578] },
  { id: 'marb-side', file: 'input/carrara-marble/straight-long-horizontal.png', box: [0, 80, 592, 216] },
];

const br = await puppeteer.launch({ executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'] });
const page = await br.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

const out = {};
for (const s of SRC) {
  const r = await page.evaluate(async (u, box) => {
    const im = new Image();
    await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = u; });
    const [bx0, by0, bx1, by1] = box, W = bx1 - bx0, H = by1 - by0;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, bx0, by0, W, H, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data;
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const lum = (i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
    const col = new Float64Array(W), row = new Float64Array(H);
    const colN = new Int32Array(W), rowN = new Int32Array(H);
    let sum = 0, n = 0, R = 0, G = 0, B = 0;
    for (let y = 0; y < H; y++) for (let x2 = 0; x2 < W; x2++) {
      const i = (y * W + x2) * 4;
      if (d[i + 3] < 250) continue;
      const l = lum(i);
      col[x2] += l; colN[x2]++; row[y] += l; rowN[y]++;
      sum += l; n++; R += d[i]; G += d[i + 1]; B += d[i + 2];
    }
    const norm = (a, nn) => Array.from(a, (v, i) => nn[i] ? +(v / nn[i]).toFixed(4) : -1);
    return { W, H, mean: sum / n, n,
      rgb: [Math.round(R / n), Math.round(G / n), Math.round(B / n)],
      col: norm(col, colN), row: norm(row, rowN) };
  }, uri(s.file), s.box);

  /* local minima of each profile, at least 20px apart and at least 4% below the
   * running mean — that is a grout line and not grain. */
  const minima = (p) => {
    const v = p.filter((u) => u >= 0);
    const m = v.reduce((a, b) => a + b, 0) / v.length;
    const res = [];
    for (let i = 3; i < p.length - 3; i++) {
      if (p[i] < 0) continue;
      let isMin = true;
      for (let k = -3; k <= 3; k++) if (k && p[i + k] >= 0 && p[i + k] < p[i]) isMin = false;
      if (isMin && p[i] < m * 0.94 && (!res.length || i - res[res.length - 1] >= 20)) res.push(i);
    }
    return res;
  };
  const cm = minima(r.col), rm = minima(r.row);
  const per = (a) => a.length > 1 ? a.slice(1).map((v, i) => v - a[i]) : [];
  out[s.id] = { ...s, W: r.W, H: r.H, mean: r.mean, rgb: r.rgb, colMin: cm, rowMin: rm };
  console.log(`\n  ${s.id.padEnd(12)} ${s.file}  box ${s.box.join(',')}  ${r.W}x${r.H}`);
  console.log(`    mean rel.lum ${r.mean.toFixed(4)}   mean rgb rgb(${r.rgb.join(',')})  #${r.rgb.map((u) => u.toString(16).padStart(2, '0')).join('')}`);
  console.log(`    vertical grout at x = [${cm.join(', ')}]   spacings ${JSON.stringify(per(cm))}`);
  console.log(`    horizontal grout at y = [${rm.join(', ')}]   spacings ${JSON.stringify(per(rm))}`);
}
writeFileSync('output/target/probe-mortar.json', JSON.stringify(out, null, 1));
console.log('\n  wrote output/target/probe-mortar.json');
await br.close();
