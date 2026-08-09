/* THE PLAYSET BOARD — grid-aligned, photoreal-textured.
 *
 * The whole point: an AI model cannot draw a maze that maps to the engine's
 * 28x31 tile grid, so the GEOMETRY is drawn here, procedurally, from the real
 * topology — and the generated art supplies only the MATERIAL and the props.
 * That is what makes this a board the engine could actually drive, rather than
 * a picture of a board.
 *
 * Inputs (output/concept-art/): the wall-block material study, the coin, the
 * gate arch, and the 4-view character turnaround.
 * Output: output/BOARD-PLAYSET.png
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const g = {};
new Function('window', readFileSync(ROOT + 'js/maze.js', 'utf8'))(g);
const Maze = g.SwoobahMaze;
const grid = Maze.build();
const W = Maze.W, H = Maze.H;

const walls = [], dots = [], power = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
  const k = r * W + c;
  if (Maze.isWall(grid, c, r)) walls.push([c, r]);
  else if (grid.power[k]) power.push([c, r]);
  else if (grid.orbs[k]) dots.push([c, r]);
}
/* Do NOT inline the sources as base64. The 4K turnaround alone is 25MB, and
 * pushing that through setContent or as an evaluate() argument hangs the CDP
 * channel outright. Serve the folder over HTTP and let the page fetch normally. */
const PORT = +(process.argv[2] || 5199);
let PAGE = '';
const server = createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  if (rel === 'board.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(PAGE);
  }
  try {
    const buf = readFileSync(ROOT + rel);
    const ext = rel.split('.').pop().toLowerCase();
    res.writeHead(200, { 'Content-Type': ext === 'png' ? 'image/png' : 'image/jpeg' });
    res.end(buf);
  } catch { res.writeHead(404); res.end('no'); }
}).listen(PORT);

const browser0 = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});

const BASE = 'http://127.0.0.1:' + PORT;
const ASSETS = {
  block: BASE + '/output/concept-art/03-wall-block.jpg',
  coin: BASE + '/output/concept-art/11-coin-raw.png',
  gate: BASE + '/output/concept-art/12-gate-raw.png',
  turn: BASE + '/output/concept-art/20-turnaround-green.png',
};
const DATA = JSON.stringify({ W, H, walls, dots, power, gate: Maze.GATE, spawn: Maze.PLAYER_SPAWN });

const html = `
<style>html,body{margin:0;background:#05070a}canvas{display:block}</style>
<canvas id="c"></canvas>
<script>
const D = ${DATA};
const SRC = ${JSON.stringify(ASSETS)};
const TILE = 44, EXT = 30, PAD = 60;      // tile px, extrusion px, board margin
const BW = D.W * TILE, BH = D.H * TILE;

const load = (s) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = s; });

/** Crop a patch out of an image into its own canvas, for use as a fill pattern. */
function patch(img, sx, sy, sw, sh, outw) {
  const c = document.createElement('canvas'); c.width = outw; c.height = outw;
  c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, outw, outw);
  return c;
}

/** Pull a photographed material back toward a palette token. The felt render is
 *  brighter and greener than PAL's #126873, and untinted it reads as mint. */
function tint(cv, hex, amount) {
  const x = cv.getContext('2d');
  x.globalCompositeOperation = 'source-atop';
  x.globalAlpha = amount; x.fillStyle = hex;
  x.fillRect(0, 0, cv.width, cv.height);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  return cv;
}

/** Key a flat studio backdrop to transparent by flooding in from the corners.
 *  Cheap, and enough for a mock — the real sprite pipeline would use a proper
 *  matte (see alpha-keying). Tolerance is deliberately tight so the near-white
 *  hoodie survives against the mid-grey seamless. */
function keyOut(img, tol) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, w = c.width, h = c.height;
  const seen = new Uint8Array(w * h), q = [];
  const push = (i) => { if (!seen[i]) { seen[i] = 1; q.push(i); } };
  for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i); }
  for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1); }
  const at = (ix) => [p[ix * 4], p[ix * 4 + 1], p[ix * 4 + 2]];
  const refs = [at(0), at(w - 1), at((h - 1) * w), at(h * w - 1)];
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi], o = i * 4;
    let dist = 1e9;
    for (const r of refs) dist = Math.min(dist, Math.abs(p[o] - r[0]) + Math.abs(p[o + 1] - r[1]) + Math.abs(p[o + 2] - r[2]));
    if (dist > tol) continue;
    p[o + 3] = 0;
    const cx = i % w, cy = (i - cx) / w;
    if (cx > 0) push(i - 1); if (cx < w - 1) push(i + 1);
    if (cy > 0) push(i - w); if (cy < h - 1) push(i + w);
  }
  x.putImageData(d, 0, 0);
  return c;
}
/** Tight bbox of the non-transparent pixels, so slices sit on a common baseline. */
function bbox(cv) {
  const x = cv.getContext('2d'), d = x.getImageData(0, 0, cv.width, cv.height).data;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < cv.height; y++) for (let xx = 0; xx < cv.width; xx++) {
    if (d[(y * cv.width + xx) * 4 + 3] > 24) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

window.RENDER = (async () => {
  const [block, coin, gate, turnFull] = await Promise.all([load(SRC.block), load(SRC.coin), load(SRC.gate), load(SRC.turn)]);
  /* Flood-filling 17M pixels of 4K turnaround is pointless when each sprite ends
   * up ~70px on the board. Downscale in-page first — 1500px is ample. */
  const turn = (() => {
    const s = 1500 / turnFull.width;
    const c = document.createElement('canvas');
    c.width = Math.round(turnFull.width * s); c.height = Math.round(turnFull.height * s);
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(turnFull, 0, 0, c.width, c.height);
    return c;
  })();

  /* MATERIAL from the generated block: a lit top face and a shadowed side. */
  const topPat = tint(patch(block, 700, 380, 320, 220, 96), '#126873', 0.42);
  const sidePat = tint(patch(block, 430, 1050, 320, 320, 96), '#071F23', 0.52);

  /* PROPS keyed off their black seamless. */
  const coinC = tint(keyOut(coin, 60), '#f0b542', 0.30), gateC = keyOut(gate, 60);
  const coinB = bbox(coinC), gateB = bbox(gateC);

  /* CHARACTER: key the grey seamless, then slice the 4 views on equal columns. */
  const turnC = keyOut(turn, 240);
  const tb = bbox(turnC);
  const views = [];
  for (let i = 0; i < 4; i++) {
    const cw = Math.floor(tb.w / 4);
    const s = document.createElement('canvas'); s.width = cw; s.height = tb.h;
    s.getContext('2d').drawImage(turnC, tb.x + i * cw, tb.y, cw, tb.h, 0, 0, cw, tb.h);
    views.push({ cv: s, b: bbox(s) });
  }

  const cv = document.getElementById('c');
  cv.width = BW + PAD * 2; cv.height = BH + PAD * 2 + EXT + 26;
  const x = cv.getContext('2d');

  /* ROOM + BASE */
  const room = x.createLinearGradient(0, 0, 0, cv.height);
  room.addColorStop(0, '#0a0e14'); room.addColorStop(1, '#05070a');
  x.fillStyle = room; x.fillRect(0, 0, cv.width, cv.height);
  x.fillStyle = '#12161d';
  x.beginPath(); x.roundRect(10, 10, cv.width - 20, cv.height - 20, 10); x.fill();
  x.fillStyle = '#080a0e';
  x.beginPath(); x.roundRect(PAD - 12, PAD - 12, BW + 24, BH + 24 + EXT, 6); x.fill();

  /* FLOOR of the maze */
  x.fillStyle = '#0b0e12'; x.fillRect(PAD, PAD, BW, BH);

  const isWall = new Set(D.walls.map(w => w[1] * D.W + w[0]));
  const WALL = (c, r) => c < 0 || c >= D.W || r < 0 || r >= D.H ? false : isWall.has(r * D.W + c);
  const topFill = x.createPattern(topPat, 'repeat');
  const sideFill = x.createPattern(sidePat, 'repeat');

  /* WALLS, back to front so nearer blocks overlap farther ones. */
  for (let r = 0; r < D.H; r++) {
    for (let c = 0; c < D.W; c++) {
      if (!WALL(c, r)) continue;
      const px = PAD + c * TILE, py = PAD + r * TILE;
      // contact shadow into the corridor in front
      if (!WALL(c, r + 1)) {
        const sh = x.createLinearGradient(0, py + TILE, 0, py + TILE + 16);
        sh.addColorStop(0, 'rgba(0,0,0,0.72)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = sh; x.fillRect(px, py + TILE, TILE, 16);
      }
      // the visible thickness (front face)
      x.save(); x.translate(px, py + TILE - EXT); x.fillStyle = sideFill;
      x.fillRect(0, 0, TILE, EXT + TILE * 0.34); x.restore();
      x.fillStyle = 'rgba(0,0,0,0.52)'; x.fillRect(px, py + TILE - EXT, TILE, EXT + TILE * 0.34);
      // the top face
      x.save(); x.translate(px, py - EXT); x.fillStyle = topFill;
      x.fillRect(0, 0, TILE, TILE); x.restore();
      // directional light: lift the top-left edges only
      if (!WALL(c, r - 1)) { x.fillStyle = 'rgba(255,255,255,0.20)'; x.fillRect(px, py - EXT, TILE, 3); }
      if (!WALL(c - 1, r)) { x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(px, py - EXT, 2, TILE); }
      if (!WALL(c + 1, r)) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(px + TILE - 2, py - EXT, 2, TILE); }
    }
  }

  /* COINS */
  const cs = Math.round(TILE * 0.44);
  for (const [c, r] of D.dots) {
    x.drawImage(coinC, coinB.x, coinB.y, coinB.w, coinB.h,
      PAD + c * TILE + (TILE - cs) / 2, PAD + r * TILE + (TILE - cs) / 2, cs, cs);
  }
  const ps = Math.round(TILE * 0.72);
  for (const [c, r] of D.power) {
    x.drawImage(coinC, coinB.x, coinB.y, coinB.w, coinB.h,
      PAD + c * TILE + (TILE - ps) / 2, PAD + r * TILE + (TILE - ps) / 2, ps, ps);
  }

  /* THE GATE — two tiles wide, sitting on its row */
  const gw = TILE * 2.6, gh = gw * (gateB.h / gateB.w);
  x.drawImage(gateC, gateB.x, gateB.y, gateB.w, gateB.h,
    PAD + D.gate.col * TILE + TILE / 2 - gw / 2, PAD + D.gate.row * TILE + TILE - gh - EXT * 0.2, gw, gh);

  /* CHARACTERS — view 0 front, 1 three-quarter, 2 side, 3 back. */
  function place(view, col, row, tiles) {
    const v = views[view];
    const w2 = TILE * tiles, h2 = w2 * (v.b.h / v.b.w);
    x.save();
    x.globalAlpha = 0.42; x.fillStyle = '#000';
    x.beginPath(); x.ellipse(PAD + col * TILE + TILE / 2, PAD + row * TILE + TILE * 0.92, w2 * 0.34, w2 * 0.13, 0, 0, 7); x.fill();
    x.restore();
    x.drawImage(v.cv, v.b.x, v.b.y, v.b.w, v.b.h,
      PAD + col * TILE + TILE / 2 - w2 / 2, PAD + row * TILE + TILE - h2, w2, h2);
  }
  /* Only ever stand them on tiles the engine says are open — eyeballing
   * coordinates put two of them inside a wall on the first render. */
  const open = D.dots.slice();
  const pick = (want) => open.reduce((a, b) =>
    (Math.hypot(b[0] - want[0], b[1] - want[1]) < Math.hypot(a[0] - want[0], a[1] - want[1]) ? b : a));
  place(0, D.spawn.col, D.spawn.row, 1.9);
  const h1 = pick([6, 14]), h2 = pick([21, 8]), h3 = pick([13, 19]);
  place(2, h1[0], h1[1], 1.8);
  place(3, h2[0], h2[1], 1.8);
  place(1, h3[0], h3[1], 1.8);

  return cv.toDataURL('image/jpeg', 0.94);
})();
</script>`;

/* Hand the built page to the server BEFORE navigating. It was serving an empty
 * string, so the inline script never ran and window.RENDER never existed — and
 * a second browser was being launched here while the assets lived on the first. */
PAGE = html;
const page = await browser0.newPage();
page.on('pageerror', (e) => console.error('PAGE ERROR:', String(e).slice(0, 400)));
await page.setViewport({ width: 1400, height: 1400, deviceScaleFactor: 1 });
await page.goto('http://127.0.0.1:' + PORT + '/board.html', { waitUntil: 'networkidle0' });
const dataUrl = await page.evaluate(async () => {
  if (!window.RENDER) return null;
  try { return await window.RENDER; } catch (e) { return 'ERR:' + String(e).slice(0, 300); }
});
if (!dataUrl) throw new Error('window.RENDER never defined — the page script did not run');
if (String(dataUrl).startsWith('ERR:')) throw new Error(dataUrl);
await browser0.close();
server.close();
writeFileSync(ROOT + 'output/BOARD-PLAYSET.jpg', Buffer.from(dataUrl.split(',')[1], 'base64'));
console.log('written: output/BOARD-PLAYSET.jpg');
