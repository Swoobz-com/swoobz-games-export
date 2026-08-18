/* probe-material.mjs — MEASURE Tim's two wall kits before a single pixel of the
 * mockup is drawn.  READ-ONLY on input/.  Writes only into output/target/.
 *
 * The question this answers is NOT "what shape is each piece" (probe2 in
 * output/marble already answered that).  It is:
 *
 *   WHERE IN EACH PIECE IS FLAT MATERIAL — a rectangle of stone with the
 *   coursing in it and NO baked bevel, big enough to become a world-space
 *   texture patch?
 *
 * Because the previous pass cropped tile-sized junctions out of a RIB LATTICE,
 * and every crop carried the rib's own rounded shoulder, so a 3x6 island came
 * out as a stack of sugar cubes.  A world-space texture cannot be sampled from
 * a bevel; it has to be sampled from the middle of a slab.
 *
 * METHOD, per piece:
 *   1  alpha bbox + the fully-opaque interior
 *   2  the CROWN/SIDE split: a row-mean luminance profile down the piece; the
 *      side face is baked below the crown and is materially darker, so the
 *      split is the largest single-row drop in the lower half.
 *   3  the FLATNESS map: for every candidate window, the low-frequency
 *      luminance range (a 1/8-scale blur) inside it.  A bevel is exactly a
 *      large low-frequency range; flat material is a small one.  Report the
 *      biggest window under a flatness threshold — that is the patch.
 *
 * usage: node output/target/probe-material.mjs [port]
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5231';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const uri = (p) => {
  const b = readFileSync(p);
  const ext = p.toLowerCase().endsWith('.png') ? 'png' : 'jpeg';
  return `data:image/${ext};base64,` + b.toString('base64');
};

const SAND = readdirSync('input/sandbrick').filter((f) => /^001_\d+\.png$/.test(f))
  .sort((a, b) => (+a.match(/\d+/g)[1]) - (+b.match(/\d+/g)[1]));
const MARB = readdirSync('input/carrara-marble').filter((f) => f.endsWith('.png')).sort();

const jobs = [];
for (const f of SAND) jobs.push({ set: 'sandbrick', file: f, uri: uri('input/sandbrick/' + f) });
for (const f of MARB) jobs.push({ set: 'carrara', file: f, uri: uri('input/carrara-marble/' + f) });
jobs.push({ set: 'floor', file: 'floor.jfif', uri: uri('input/sandbrick/floor.jfif') });

const br = await puppeteer.launch({ executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'] });
const page = await br.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

const out = [];
for (const j of jobs) {
  const r = await page.evaluate(async (u) => {
    const im = new Image();
    await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = u; });
    const W = im.naturalWidth, H = im.naturalHeight;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, W, H).data;

    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const lum = (r0, g0, b0) => 0.2126 * lin(r0) + 0.7152 * lin(g0) + 0.0722 * lin(b0);

    /* 1 — alpha bbox and the fully-opaque core */
    let x0 = W, y0 = H, x1 = -1, y1 = -1, opaque = 0, semi = 0;
    for (let y = 0; y < H; y++) for (let x2 = 0; x2 < W; x2++) {
      const a = d[(y * W + x2) * 4 + 3];
      if (a === 0) continue;
      if (a === 255) opaque++; else semi++;
      if (x2 < x0) x0 = x2; if (x2 > x1) x1 = x2;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }

    /* 2 — row-mean luminance over opaque pixels only, and the coverage per row */
    const rowL = new Float64Array(H), rowN = new Int32Array(H);
    for (let y = 0; y < H; y++) {
      let s = 0, n = 0;
      for (let x2 = 0; x2 < W; x2++) {
        const i = (y * W + x2) * 4;
        if (d[i + 3] < 250) continue;
        s += lum(d[i], d[i + 1], d[i + 2]); n++;
      }
      rowL[y] = n ? s / n : -1; rowN[y] = n;
    }
    /* the crown/side split: biggest DROP in row luminance in the lower 60% of
     * the covered rows, requiring both sides to be reasonably covered. */
    let split = -1, drop = 0;
    const yA = y0 + Math.floor((y1 - y0) * 0.35);
    for (let y = yA; y < y1 - 2; y++) {
      if (rowL[y] < 0 || rowL[y + 1] < 0) continue;
      if (rowN[y] < (x1 - x0) * 0.4 || rowN[y + 1] < (x1 - x0) * 0.4) continue;
      const dd = rowL[y] - rowL[y + 2];
      if (dd > drop) { drop = dd; split = y + 1; }
    }

    /* 3 — FLATNESS.  Downsample luminance 8x (that kills the grain and keeps
     * the bevel), then for every 1/8-scale cell record the local range over a
     * 3x3 neighbourhood.  A patch is flat where that range is small. */
    const SS = 8, LW = Math.ceil(W / SS), LH = Math.ceil(H / SS);
    const lo = new Float64Array(LW * LH).fill(-1);
    for (let ly = 0; ly < LH; ly++) for (let lx = 0; lx < LW; lx++) {
      let s = 0, n = 0;
      for (let y = ly * SS; y < Math.min(H, ly * SS + SS); y++)
        for (let x2 = lx * SS; x2 < Math.min(W, lx * SS + SS); x2++) {
          const i = (y * W + x2) * 4;
          if (d[i + 3] < 250) continue;
          s += lum(d[i], d[i + 1], d[i + 2]); n++;
        }
      lo[ly * LW + lx] = (n === SS * SS) ? s / n : -1;      // fully opaque cells only
    }
    return { W, H, bbox: [x0, y0, x1, y1], opaque, semi, split, drop,
             rowL: Array.from(rowL, (v) => +v.toFixed(4)),
             lo: Array.from(lo, (v) => +v.toFixed(4)), LW, LH, SS };
  }, j.uri);
  out.push({ ...j, uri: undefined, ...r });
  const bw = r.bbox[2] - r.bbox[0] + 1, bh = r.bbox[3] - r.bbox[1] + 1;
  console.log(`${j.set.padEnd(9)} ${j.file.padEnd(34)} ${String(r.W).padStart(4)}x${String(r.H).padStart(4)}` +
    `  bbox ${String(bw).padStart(4)}x${String(bh).padStart(4)}` +
    `  semi-alpha ${String(r.semi).padStart(6)}` +
    `  crown/side split y=${String(r.split).padStart(4)} (drop ${r.drop.toFixed(4)})`);
}

writeFileSync('output/target/probe-material.json', JSON.stringify(out, null, 1));
console.log('\nwrote output/target/probe-material.json');
await br.close();
