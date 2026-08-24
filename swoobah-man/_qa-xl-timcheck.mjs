/* Read Tim's hand-marked overlay back into a grid, then answer his two
 * questions with numbers:
 *   1. where is there still lava inside cells he left walkable?
 *   2. do the painted rock rims land on cell borders, or straddle them --
 *      and is there a grid size / phase that makes them land?
 *
 * His marks are a translucent navy wash, so the read is DIFFERENTIAL: compare
 * each screenshot cell against the same cell of the clean flat plate. An
 * absolute threshold would not survive JPEG or his overlay slider.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, normalize, join } from 'node:path';

const PORT = 5326;
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.html': 'text/html' };
const server = createServer((q, r) => {
  const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[^a-zA-Z0-9_]+/, '');
  if (!rel) { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end('<body style="margin:0">'); }
  try {
    const b = readFileSync(join(process.cwd(), rel));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream' });
    r.end(b);
  } catch { r.writeHead(404); r.end('no'); }
});
await new Promise((res) => server.listen(PORT, res));

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
  const R = await page.evaluate(async () => {
    async function grab(url) {
      const im = new Image(); im.src = url; await im.decode();
      const c = document.createElement('canvas');
      c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(im, 0, 0);
      return { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data };
    }
    const shot = await grab('/output/boardxl/tim/overlaylavacheck.jpg');
    const flat = await grab('/output/boardxl/FLAT-plate.png');
    const P = (im, x, y) => { const o = (y * im.w + x) * 4; return [im.d[o], im.d[o + 1], im.d[o + 2]]; };
    const bright = (im, x, y) => { const p = P(im, x, y); return (p[0] + p[1] + p[2]) / 3; };

    /* the editor strokes a 50%-white 1px outline at the canvas edge */
    const cy = Math.floor(shot.h * 0.5), cx = Math.floor(shot.w * 0.5);
    let L = 0, Rr = shot.w - 1, T = 0, B = shot.h - 1;
    for (let x = 0; x < shot.w * 0.15; x++) if (bright(shot, x, cy) > 90) { L = x; break; }
    for (let x = shot.w - 1; x > shot.w * 0.85; x--) if (bright(shot, x, cy) > 90) { Rr = x; break; }
    for (let y = 0; y < shot.h * 0.15; y++) if (bright(shot, cx, y) > 90) { T = y; break; }
    for (let y = shot.h - 1; y > shot.h * 0.75; y--) if (bright(shot, cx, y) > 90) { B = y; break; }

    const COLS = 29, ROWS = 19, bw = Rr - L, bh = B - T;

    function mean(im, x0, y0, x1, y1, inset) {
      const ix = (x1 - x0) * inset, iy = (y1 - y0) * inset;
      let n = 0, s0 = 0, s1 = 0, s2 = 0;
      for (let y = Math.round(y0 + iy); y < y1 - iy; y++)
        for (let x = Math.round(x0 + ix); x < x1 - ix; x++) {
          const p = P(im, x, y); s0 += p[0]; s1 += p[1]; s2 += p[2]; n++;
        }
      return n ? [s0 / n, s1 / n, s2 / n] : [0, 0, 0];
    }

    /* ---- 1. Tim's marks vs the lava in the paint ---- */
    const markRows = [], lavaRows = [], cells = [];
    for (let r = 0; r < ROWS; r++) {
      let m = '', l = '';
      for (let c = 0; c < COLS; c++) {
        const S = mean(shot, L + c * bw / COLS, T + r * bh / ROWS, L + (c + 1) * bw / COLS, T + (r + 1) * bh / ROWS, 0.22);
        const F = mean(flat, c * flat.w / COLS, r * flat.h / ROWS, (c + 1) * flat.w / COLS, (r + 1) * flat.h / ROWS, 0.22);
        const lift = (S[2] - F[2]) - (S[0] - F[0]);
        const marked = lift > 14;
        let n = 0, h = 0;
        for (let y = Math.round(r * flat.h / ROWS); y < (r + 1) * flat.h / ROWS; y += 2)
          for (let x = Math.round(c * flat.w / COLS); x < (c + 1) * flat.w / COLS; x += 2) {
            const p = P(flat, x, y); n++;
            if (p[0] >= 120 && p[0] - p[2] >= 55) h++;
          }
        const f = h / n;
        m += marked ? '#' : '.';
        l += f >= .7 ? '#' : f >= .5 ? '8' : f >= .35 ? '5' : f >= .2 ? '2' : f >= .08 ? '.' : ' ';
        cells.push({ c, r, marked, lava: +f.toFixed(3), lift: +lift.toFixed(1) });
      }
      markRows.push(m); lavaRows.push(l);
    }

    /* ---- 2. does the grid land on the painted rock rims? ----
     * Binary lava mask + integral image, then for each candidate lattice and
     * sub-cell phase, score the share of cells that come out DECISIVELY one
     * thing. Art drawn on a grid peaks hard and collapses off-phase; art whose
     * rims straddle cell borders never peaks at all. */
    const W = flat.w, H = flat.h;
    const mask = new Uint8Array(W * H);
    for (let i = 0, o = 0; i < W * H; i++, o += 4)
      mask[i] = (flat.d[o] >= 120 && flat.d[o] - flat.d[o + 2] >= 55) ? 1 : 0;
    const ii = new Int32Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) {
      let row = 0;
      for (let x = 0; x < W; x++) {
        row += mask[y * W + x];
        ii[(y + 1) * (W + 1) + x + 1] = ii[y * (W + 1) + x + 1] + row;
      }
    }
    const sum = (x0, y0, x1, y1) => {
      x0 = Math.max(0, Math.min(W, Math.round(x0))); x1 = Math.max(0, Math.min(W, Math.round(x1)));
      y0 = Math.max(0, Math.min(H, Math.round(y0))); y1 = Math.max(0, Math.min(H, Math.round(y1)));
      if (x1 <= x0 || y1 <= y0) return { s: 0, n: 1 };
      return { s: ii[y1 * (W + 1) + x1] - ii[y0 * (W + 1) + x1] - ii[y1 * (W + 1) + x0] + ii[y0 * (W + 1) + x0],
               n: (x1 - x0) * (y1 - y0) };
    };
    function score(cols, rows, phx, phy) {
      const cw = W / cols, ch = H / rows;
      let ok = 0, tot = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x0 = (c + phx) * cw, y0 = (r + phy) * ch;
        if (x0 < -1 || y0 < -1 || x0 + cw > W + 1 || y0 + ch > H + 1) continue;
        const q = sum(x0 + cw * .15, y0 + ch * .15, x0 + cw * .85, y0 + ch * .85);
        const f = q.s / q.n;
        tot++; if (f > .8 || f < .2) ok++;
      }
      return tot ? ok / tot : 0;
    }
    const sizes = [];
    for (let cols = 13; cols <= 33; cols += 2) {
      for (let rows = 9; rows <= 23; rows += 2) {
        let best = -1, bp = null, worst = 2;
        for (let px = 0; px < 1; px += 0.1) for (let py = 0; py < 1; py += 0.1) {
          const s = score(cols, rows, px, py);
          if (s > best) { best = s; bp = [+px.toFixed(1), +py.toFixed(1)]; }
          if (s < worst) worst = s;
        }
        sizes.push({ cols, rows, best: +(best * 100).toFixed(1), phase: bp,
                     spread: +((best - worst) * 100).toFixed(1) });
      }
    }
    sizes.sort((a, b) => b.best - a.best);
    const at2919 = sizes.filter((s) => s.cols === 29 && s.rows === 19)[0];
    const rank2919 = sizes.findIndex((s) => s.cols === 29 && s.rows === 19) + 1;

    return { edge: { L, R: Rr, T, B }, shot: [shot.w, shot.h], flat: [flat.w, flat.h],
             markRows, lavaRows, cells, top: sizes.slice(0, 10), at2919, rank2919, nSizes: sizes.length };
  });

  console.log('screenshot', R.shot.join('x'), ' flat', R.flat.join('x'));
  console.log('board rect: L', R.edge.L, 'R', R.edge.R, 'T', R.edge.T, 'B', R.edge.B,
              ' cell', ((R.edge.R - R.edge.L) / 29).toFixed(1) + 'x' + ((R.edge.B - R.edge.T) / 19).toFixed(1), 'px');

  console.log('\n     TIM MARKED WALL                  LAVA IN THE PAINT');
  console.log('     (# = his wall)                  (# >=70%  8 >=50  5 >=35  2 >=20  . >=8)');
  for (let i = 0; i < 19; i++) console.log(String(i).padStart(2), ' ' + R.markRows[i], '   ' + R.lavaRows[i]);

  const walk = R.cells.filter((c) => !c.marked);
  const wall = R.cells.filter((c) => c.marked);
  const leftover = walk.filter((c) => c.lava >= 0.35).sort((a, b) => b.lava - a.lava);
  const overmark = wall.filter((c) => c.lava < 0.12).sort((a, b) => a.lava - b.lava);
  console.log('\nHIS MARKING:', wall.length, 'wall /', walk.length, 'walkable  of 551');
  console.log('  mean lava inside his WALL cells    ', (wall.reduce((a, b) => a + b.lava, 0) / wall.length).toFixed(3));
  console.log('  mean lava inside his WALKABLE cells', (walk.reduce((a, b) => a + b.lava, 0) / walk.length).toFixed(3));
  console.log('\nLAVA LEFT IN WALKABLE CELLS (>=35% of the cell is lava):', leftover.length);
  console.log('  ' + leftover.slice(0, 30).map((c) => `(${c.c},${c.r})=${(c.lava * 100) | 0}%`).join('  '));
  console.log('WALL CELLS WITH ALMOST NO LAVA (<12%):', overmark.length);
  console.log('  ' + overmark.slice(0, 30).map((c) => `(${c.c},${c.r})=${(c.lava * 100) | 0}%`).join('  '));

  const band = [0, 0, 0, 0, 0];
  R.cells.forEach((c) => { band[Math.min(4, Math.floor(c.lava / 0.2))]++; });
  console.log('\nHOW CLEANLY DO CELLS SPLIT?  (a grid that lines up with the paint is U-shaped)');
  ['0-20%', '20-40%', '40-60%', '60-80%', '80-100%'].forEach((k, i) =>
    console.log('  ' + k.padEnd(8) + String(band[i]).padStart(4) + ' cells  ' + '#'.repeat(Math.round(band[i] / 4))));
  const straddle = band[1] + band[2] + band[3];
  console.log('  neither one nor the other ->', straddle, '(' + (100 * straddle / 551).toFixed(1) + '%)  <- the straddlers');

  console.log('\nBEST LATTICE + PHASE  (share of cells decisively one thing, 15% inset)');
  console.log('  29x19 as we have it :', R.at2919.best + '%', ' best phase', R.at2919.phase,
              ' spread', R.at2919.spread, 'pts   rank', R.rank2919, 'of', R.nSizes);
  console.log('  top candidates:');
  R.top.forEach((s) => console.log(`    ${String(s.cols).padStart(2)}x${String(s.rows).padStart(2)}   ${String(s.best).padStart(5)}%   phase ${s.phase.join(',')}   spread ${s.spread}`));

  writeFileSync('output/boardxl/tim/timcheck.json', JSON.stringify({
    markRows: R.markRows, lavaRows: R.lavaRows, cells: R.cells, sizes: R.top, at2919: R.at2919 }, null, 1));
  console.log('\nwrote output/boardxl/tim/timcheck.json');
} finally { await browser.close(); server.close(); }
