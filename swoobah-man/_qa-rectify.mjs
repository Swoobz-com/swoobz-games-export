/* RECTIFY — un-project the desert-ruin reference onto its own ground plane.
 *
 * WHY: Tim asked for the map to be REBUILT from `characterpacman/map.jpg`. That
 * map is photographed at a pitch (and a little yaw), so every wall in it is a
 * trapezoid and no distance measured on screen is a distance on the floor. You
 * cannot read a tile grid off a perspective photo — the far end of the compound
 * is compressed and the near end is stretched, so "corridor is 3 tiles wide"
 * measures differently at the top of the frame than at the bottom.
 *
 * So: take the four corners of the SAND FLOOR (the ground plane, not the wall
 * tops — the wall tops are a different, higher plane and rectifying against
 * them shears every wall base) and apply the inverse homography that sends that
 * quad back to a rectangle. Everything lying ON the floor then measures true.
 *
 * A homography, not a bilinear quad map: bilinear gets the corners right and
 * everything between them wrong, which is precisely the error that would make
 * the far corridors read narrower than the near ones.
 *
 * Modes:
 *   node _qa-rectify.mjs grid     → the reference with a labelled % grid, so the
 *                                   four corners can be READ OFF instead of guessed
 *   node _qa-rectify.mjs warp     → the rectified top-down plate
 *   node _qa-rectify.mjs warp N   → rectified, plus an N-column tile grid drawn on top
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';

const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map.jpg';
const OUT = 'output/ruin';
const PORT = 5207;

/* The perimeter's WALL-TOP quad, in FRACTIONS of the reference image, clockwise
 * from the top-left. Fractions so the numbers survive a re-render at any size.
 *
 * Deliberately the wall TOPS and not the sand: the top face IS the wall's true
 * plan footprint, so rectifying that plane makes every wall read as its real
 * rectangle. The front faces are the projection artifact we are removing. A
 * plane parallel to the ground rectifies to the same shape, just offset — so
 * this costs nothing in topology and buys a far cleaner read.
 *
 * SELF-CHECK, and the reason these numbers can be trusted: if the quad is
 * right, the interior walls come out AXIS-ALIGNED and rectangular. If it is
 * wrong they come out as parallelograms fanning toward one side. That is a
 * checkable signal, not an opinion — read the output before believing it. */
const QUAD = [
  [0.1813, 0.0861], // top-left      (u=0, v=0)
  [0.8141, 0.0667], // top-right     (u=1, v=0)
  [0.6875, 0.8889], // bottom-right  (u=1, v=1)
  [0.0563, 0.7861], // bottom-left   (u=0, v=1)
];

const mode = process.argv[2] || 'grid';
const tileCols = Number(process.argv[3] || 0);

mkdirSync(OUT, { recursive: true });

const server = createServer((q, r) => {
  if (q.url === '/img') {
    r.writeHead(200, { 'Content-Type': 'image/jpeg' });
    return r.end(readFileSync(REF));
  }
  r.writeHead(200, { 'Content-Type': 'text/html' });
  r.end('<body style="margin:0"><canvas id=c></canvas><script>' +
    'window.R=(async()=>{const i=new Image();i.src="/img";await i.decode();' +
    'const c=document.getElementById("c");c.width=i.width;c.height=i.height;' +
    'const x=c.getContext("2d");x.drawImage(i,0,0);' +
    'window.SRC=x.getImageData(0,0,i.width,i.height);return [i.width,i.height];})()' +
    '</script></body>');
}).listen(PORT);

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
const [W, H] = await p.evaluate(() => window.R);
console.log(`  reference ${W}x${H}`);

let dataUrl;

if (mode === 'grid') {
  /* Draw a labelled 5% grid over the reference. 10% lines are heavy and
   * labelled; 5% lines are hairlines. The point is to READ the four ground
   * corners off it, not to guess them — guessing corners is how the last
   * session's depth audit produced confident wrong numbers. */
  dataUrl = await p.evaluate((w, h) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.putImageData(window.SRC, 0, 0);
    x.font = 'bold 22px monospace';
    x.textBaseline = 'top';
    for (let i = 0; i <= 20; i++) {
      const f = i / 20, heavy = i % 2 === 0;
      x.strokeStyle = heavy ? 'rgba(255,0,220,0.85)' : 'rgba(255,0,220,0.30)';
      x.lineWidth = heavy ? 2 : 1;
      x.beginPath(); x.moveTo(f * w, 0); x.lineTo(f * w, h); x.stroke();
      x.beginPath(); x.moveTo(0, f * h); x.lineTo(w, f * h); x.stroke();
      if (heavy) {
        const label = (f * 100).toFixed(0);
        x.fillStyle = 'rgba(0,0,0,0.75)';
        x.fillRect(f * w + 3, 3, 42, 24);
        x.fillRect(3, f * h + 3, 42, 24);
        x.fillStyle = '#00ffcc';
        x.fillText(label, f * w + 6, 5);
        x.fillText(label, 6, f * h + 5);
      }
    }
    return c.toDataURL('image/jpeg', 0.92);
  }, W, H);
  writeFileSync(`${OUT}/REF-GRID.jpg`, Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log(`  wrote ${OUT}/REF-GRID.jpg — read the four GROUND corners off this`);
} else {
  /* ── the homography ──────────────────────────────────────────────────────
   * Unit square (0,0)(1,0)(1,1)(0,1) → the quad. Heckbert's closed form for
   * the 4-point case; exact, no least squares needed with exactly 4 points. */
  dataUrl = await p.evaluate((quad, w, h, cols) => {
    const P = quad.map(([u, v]) => [u * w, v * h]);
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = P;
    const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    let a, bb, c0, d, e, f, g, hh;
    if (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) {
      a = x1 - x0; bb = x2 - x1; c0 = x0;
      d = y1 - y0; e = y2 - y1; f = y0;
      g = 0; hh = 0;
    } else {
      const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
      const den = dx1 * dy2 - dx2 * dy1;
      g = (sx * dy2 - dx2 * sy) / den;
      hh = (dx1 * sy - sx * dy1) / den;
      a = x1 - x0 + g * x1; bb = x3 - x0 + hh * x3; c0 = x0;
      d = y1 - y0 + g * y1; e = y3 - y0 + hh * y3; f = y0;
    }

    /* Output size: keep the mean edge lengths so the plate is not stretched.
     * (It is still only approximately square-pixelled — the true aspect needs a
     * vanishing-point calibration — but it is close enough to READ a grid off,
     * and the tile grid drawn on top is what settles the topology anyway.) */
    const len = (p1, p2) => Math.hypot(p1[0] - p2[0], p1[1] - p2[1]);
    const wid = Math.round((len(P[0], P[1]) + len(P[3], P[2])) / 2);
    const hei = Math.round((len(P[0], P[3]) + len(P[1], P[2])) / 2);

    const c = document.createElement('canvas');
    c.width = wid; c.height = hei;
    const x = c.getContext('2d');
    const dst = x.createImageData(wid, hei);
    const S = window.SRC.data;

    for (let vy = 0; vy < hei; vy++) {
      const v = (vy + 0.5) / hei;
      for (let ux = 0; ux < wid; ux++) {
        const u = (ux + 0.5) / wid;
        const den2 = g * u + hh * v + 1;
        const fx = (a * u + bb * v + c0) / den2;
        const fy = (d * u + e * v + f) / den2;
        // bilinear sample of the source
        const ix = Math.floor(fx), iy = Math.floor(fy);
        const tx = fx - ix, ty = fy - iy;
        const o = (vy * wid + ux) * 4;
        if (ix < 0 || iy < 0 || ix >= w - 1 || iy >= h - 1) {
          dst.data[o] = 0; dst.data[o + 1] = 0; dst.data[o + 2] = 0; dst.data[o + 3] = 255;
          continue;
        }
        for (let k = 0; k < 3; k++) {
          const i00 = (iy * w + ix) * 4 + k, i10 = (iy * w + ix + 1) * 4 + k;
          const i01 = ((iy + 1) * w + ix) * 4 + k, i11 = ((iy + 1) * w + ix + 1) * 4 + k;
          dst.data[o + k] =
            S[i00] * (1 - tx) * (1 - ty) + S[i10] * tx * (1 - ty) +
            S[i01] * (1 - tx) * ty + S[i11] * tx * ty;
        }
        dst.data[o + 3] = 255;
      }
    }
    x.putImageData(dst, 0, 0);

    if (cols > 0) {
      /* Square tiles: derive the row count from the plate's aspect so a tile is
       * a tile in both axes. Label every 5th line — a grid you cannot count is
       * a grid you will miscount. */
      const pitch = wid / cols;
      const rows = Math.round(hei / pitch);
      x.lineWidth = 1;
      x.font = 'bold 13px monospace';
      x.textBaseline = 'top';
      for (let i = 0; i <= cols; i++) {
        x.strokeStyle = i % 5 === 0 ? 'rgba(255,0,220,0.9)' : 'rgba(255,0,220,0.35)';
        x.beginPath(); x.moveTo(i * pitch, 0); x.lineTo(i * pitch, hei); x.stroke();
        if (i % 5 === 0 && i < cols) {
          x.fillStyle = 'rgba(0,0,0,0.8)'; x.fillRect(i * pitch + 2, 2, 26, 16);
          x.fillStyle = '#00ffcc'; x.fillText(String(i), i * pitch + 4, 3);
        }
      }
      for (let j = 0; j <= rows; j++) {
        x.strokeStyle = j % 5 === 0 ? 'rgba(255,0,220,0.9)' : 'rgba(255,0,220,0.35)';
        x.beginPath(); x.moveTo(0, j * pitch); x.lineTo(wid, j * pitch); x.stroke();
        if (j % 5 === 0 && j < rows) {
          x.fillStyle = 'rgba(0,0,0,0.8)'; x.fillRect(2, j * pitch + 2, 26, 16);
          x.fillStyle = '#00ffcc'; x.fillText(String(j), 4, j * pitch + 3);
        }
      }
      window.GRIDINFO = { cols, rows, pitch: +pitch.toFixed(2), wid, hei };
    } else {
      window.GRIDINFO = { wid, hei };
    }
    return c.toDataURL('image/jpeg', 0.94);
  }, QUAD, W, H, tileCols);

  const info = await p.evaluate(() => window.GRIDINFO);
  const name = tileCols > 0 ? `RECT-GRID-${tileCols}.jpg` : 'RECT.jpg';
  writeFileSync(`${OUT}/${name}`, Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log(`  rectified plate ${info.wid}x${info.hei}` +
    (tileCols > 0 ? ` · grid ${info.cols}x${info.rows} @ ${info.pitch}px/tile` : ''));
  console.log(`  wrote ${OUT}/${name}`);
}

await b.close();
server.close();
