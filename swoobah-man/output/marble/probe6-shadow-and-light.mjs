/* PROBE 6 — (a) does the SOURCE atlas carry a contact shadow the cutouts lost?
 *              (b) which way is the kit's key light, measured?
 *
 * (a) The 18 PNGs measured ZERO dark partial-alpha (probe3: partDark 0.0%), so
 *     they carry no shadow. That is only half the question: if `atlas.jfif`
 *     HAS one, the cutouts threw it away and it has to be re-derived. Measured
 *     by banding the green field by distance-to-stone and comparing luminance.
 *
 * (b) The game lights NORTH + WEST (game.js drawWallRow step 4 draws the lit
 *     rim on `!up` and `!lf`). Measure the kit's own rim: mean luminance of the
 *     left vs right 8 columns of a vertical bar's top face, and top vs bottom
 *     8 rows of a horizontal bar's top face.
 *
 * Usage: node output/marble/probe6-shadow-and-light.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const atlas = 'data:image/jpeg;base64,' + readFileSync('input/carrara-marble/atlas.jfif').toString('base64');
const vbar = 'data:image/png;base64,' + readFileSync('input/carrara-marble/straight-long-vertical.png').toString('base64');
const hbar = 'data:image/png;base64,' + readFileSync('input/carrara-marble/straight-long-horizontal.png').toString('base64');

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
const res = await p.evaluate(async (atlasU, vbarU, hbarU) => {
  const load = async (u) => { const im = new Image(); await new Promise((r, j) => { im.onload = r; im.onerror = j; im.src = u; }); return im; };
  const grab = (im) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data }; };

  /* ── (a) the atlas ── */
  const A = grab(await load(atlasU));
  const N = A.w * A.h;
  const green = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const r = A.d[i * 4], g = A.d[i * 4 + 1], bl = A.d[i * 4 + 2];
    green[i] = (g > r + 30 && g > bl + 30) ? 1 : 0;
  }
  let gN = 0; for (let i = 0; i < N; i++) gN += green[i];
  /* distance-to-stone by successive dilation of the NON-green set */
  const dist = new Int16Array(N).fill(-1);
  let frontier = [];
  for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) {
    const i = y * A.w + x;
    if (green[i]) continue;
    dist[i] = 0; frontier.push(i);
  }
  const MAXD = 60;
  for (let d = 1; d <= MAXD && frontier.length; d++) {
    const next = [];
    for (const i of frontier) {
      const y = (i / A.w) | 0, x = i - y * A.w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= A.w || ny >= A.h) continue;
        const j = ny * A.w + nx;
        if (dist[j] !== -1) continue;
        dist[j] = d; next.push(j);
      }
    }
    frontier = next;
  }
  const bands = [[1, 3], [4, 8], [9, 16], [17, 30], [31, 60]];
  const bandStats = bands.map(([lo, hi]) => {
    let n = 0, sr = 0, sg = 0, sb = 0;
    for (let i = 0; i < N; i++) { const dd = dist[i]; if (dd >= lo && dd <= hi && green[i]) { n++; sr += A.d[i * 4]; sg += A.d[i * 4 + 1]; sb += A.d[i * 4 + 2]; } }
    return { lo, hi, n, r: n ? sr / n : 0, g: n ? sg / n : 0, b: n ? sb / n : 0 };
  });
  /* the FAR field: green with dist > MAXD (never reached) */
  let fn = 0, fr = 0, fg = 0, fb = 0;
  for (let i = 0; i < N; i++) if (green[i] && dist[i] === -1) { fn++; fr += A.d[i * 4]; fg += A.d[i * 4 + 1]; fb += A.d[i * 4 + 2]; }

  /* ── (b) the light ── */
  const lightOf = (G, box, axis) => {
    // box = [x0,y0,x1,y1] inside the TOP face; axis 'x' compares left/right, 'y' top/bottom
    const lum = (x, y) => { const i = (y * G.w + x) * 4; return 0.2126 * G.d[i] + 0.7152 * G.d[i + 1] + 0.0722 * G.d[i + 2]; };
    const [x0, y0, x1, y1] = box, K = 8;
    let aS = 0, aN = 0, bS = 0, bN = 0, mS = 0, mN = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const near = axis === 'x' ? (x - x0 < K) : (y - y0 < K);
      const far = axis === 'x' ? (x1 - x < K) : (y1 - y < K);
      const l = lum(x, y);
      if (near) { aS += l; aN++; } else if (far) { bS += l; bN++; } else { mS += l; mN++; }
    }
    return { lead: aS / aN, trail: bS / bN, middle: mS / mN };
  };
  const V = grab(await load(vbarU));   // 86 x 723, bar x1..85, top face y1..~592
  const Hh = grab(await load(hbarU));  // 593 x 216, bar y0..85, x1..592
  return {
    atlas: { w: A.w, h: A.h, greenPx: gN, greenFrac: gN / N, bands: bandStats, far: { n: fn, r: fn ? fr / fn : 0, g: fn ? fg / fn : 0, b: fn ? fb / fn : 0 } },
    vbarLR: lightOf(V, [1, 200, 85, 400], 'x'),
    hbarTB: lightOf(Hh, [100, 0, 500, 85], 'y'),
  };
}, atlas, vbar, hbar);
await b.close();

writeFileSync('output/marble/probe6-shadow-and-light.json', JSON.stringify(res, null, 1));
console.log('-- (a) atlas.jfif ' + res.atlas.w + 'x' + res.atlas.h + ', green field = ' + (100 * res.atlas.greenFrac).toFixed(1) + '% of the sheet --');
console.log('   band (px from stone)   n px      mean R    mean G    mean B');
for (const s of res.atlas.bands) console.log(`   ${String(s.lo).padStart(3)}..${String(s.hi).padEnd(3)}            ${String(s.n).padStart(8)}  ${s.r.toFixed(1).padStart(8)}  ${s.g.toFixed(1).padStart(8)}  ${s.b.toFixed(1).padStart(8)}`);
console.log(`   >60 (open field)      ${String(res.atlas.far.n).padStart(8)}  ${res.atlas.far.r.toFixed(1).padStart(8)}  ${res.atlas.far.g.toFixed(1).padStart(8)}  ${res.atlas.far.b.toFixed(1).padStart(8)}`);
const near = res.atlas.bands[0], far = res.atlas.far;
console.log(`   -> green 1-3px from stone is ${(100 * (far.g - near.g) / far.g).toFixed(1)}% darker than the open field.`);

console.log('\n-- (b) the key light --');
console.log(`   vertical bar top face: LEFT 8 cols L=${res.vbarLR.lead.toFixed(1)}   middle L=${res.vbarLR.middle.toFixed(1)}   RIGHT 8 cols L=${res.vbarLR.trail.toFixed(1)}`);
console.log(`   horizontal bar top face: TOP 8 rows L=${res.hbarTB.lead.toFixed(1)}   middle L=${res.hbarTB.middle.toFixed(1)}   BOTTOM 8 rows L=${res.hbarTB.trail.toFixed(1)}`);
console.log(`   the game lights NORTH + WEST (game.js drawWallRow step 4: rim on !up and !lf).`);
