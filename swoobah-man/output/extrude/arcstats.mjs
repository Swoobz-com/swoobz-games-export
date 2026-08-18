/**
 * arcstats.mjs — WHAT ACTUALLY CHANGED BETWEEN THE ARC PANELS, as numbers.
 *
 * The frames are arc.mjs's job. This is the check on my own description of
 * them, because the session's record is that descriptions have been wrong.
 *
 * For each panel (A 012f759 / B aec832a / C e074a25) at each position, every
 * maze cell whose footprint is fully on canvas is sampled over its inner 60%,
 * labelled WALL(lava) or OPEN(route) from `SwoobahMaze.isWall`, and reduced to
 * four features:
 *
 *   L    sRGB relative luminance          — the feature today's gate uses
 *   S    HSV saturation
 *   hue  degrees
 *   tex  mean |d| to the right and lower neighbour (local high-frequency energy)
 *
 * and for each feature ALONE the best single threshold's error is reported —
 * the same one-bit-classifier framing _qa-lavatex already uses, so the numbers
 * are comparable with the 165 -> 392 on the record.
 *
 * Measured at 377 CSS px (the size the player gets) AND at device resolution,
 * because a high-frequency material averages toward its mean under downsample
 * and that is a thing a description gets wrong.
 *
 *   node output/extrude/arcstats.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const REPO = join(ROOT, '..');
const PORT = Number(process.argv[2] || 5431);
const CSS_W = 377, DPR = 3;

const fromGit = (ref) => execFileSync('git', ['show', `${ref}:swoobah-man/js/game.js`],
  { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 });
const PANELS = [
  { id: 'A', ref: '012f759', src: fromGit('012f759'), zoom: null },
  { id: 'B', ref: 'aec832a', src: fromGit('aec832a'), zoom: 1.62 },
  { id: 'C', ref: 'e074a25', src: await readFile(join(ROOT, 'js', 'game.js'), 'utf8'), zoom: 1.62 },
];
const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
const BUILT = Object.fromEntries(PANELS.map((p) => [p.id, p.src]));

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const m = /^\/_v\/([A-Z]+)\.html$/.exec(rel);
    if (m && BUILT[m[1]]) {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(INDEX.replace('<script src="js/game.js"></script>', `<script src="/_v/${m[1]}.js"></script>`)
                   .replace(/(href|src)="(?!http|\/)/g, '$1="/')); return;
    }
    const j = /^\/_v\/([A-Z]+)\.js$/.exec(rel);
    if (j && BUILT[j[1]]) {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(BUILT[j[1]]); return;
    }
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                         'cache-control': 'no-store' }); res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});
const SPOTS = [['mid', 12, 25], ['open', 12, 9], ['spawn', 12, 40]];

const runOne = async (panel) => {
  const p = await browser.newPage();
  await p.goto(`http://127.0.0.1:${PORT}/_v/${panel.id}.html`, { waitUntil: 'load' });
  await p.waitForFunction(() => window.SwoobahGame && window.SwoobahGame.COIN
    && (!window.SwoobahGame.COIN.ready || window.SwoobahGame.COIN.ready()), { timeout: 15000 });
  const out = await p.evaluate(({ CSS_W, DPR, SPOTS, zoom }) => {
    const G = window.SwoobahGame, V = G.VIEW, T = V.TILE, M = window.SwoobahMaze;
    const devW = Math.round(CSS_W * DPR);
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    const grid = G.newGame().grid;

    const lum = (r, g, b) => {
      const f = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const hsv = (r, g, b) => {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      let h = 0;
      if (d) { h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? ((b - r) / d + 2) : ((r - g) / d + 4); h *= 60; }
      return { h, s: mx ? d / mx : 0, v: mx / 255 };
    };

    const sample = (data, w, h, scale) => {
      const rows = [];
      for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
        const cell = V.cell(c, r);
        const x0 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.2) * scale);
        const x1 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.8) * scale);
        const y0 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.2) * scale);
        const y1 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.8) * scale);
        if (x0 < 1 || y0 < 1 || x1 >= w - 1 || y1 >= h - 1 || x1 <= x0 || y1 <= y0) continue;
        let sL = 0, sS = 0, sHx = 0, sHy = 0, sT = 0, n = 0;
        for (let y = y0; y <= y1; y++) for (let px = x0; px <= x1; px++) {
          const i = (y * w + px) * 4;
          const R = data[i], Gc = data[i + 1], B = data[i + 2];
          sL += lum(R, Gc, B);
          const q = hsv(R, Gc, B);
          sS += q.s;
          const rad = q.h * Math.PI / 180; sHx += Math.cos(rad) * q.s; sHy += Math.sin(rad) * q.s;
          sT += Math.abs(Gc - data[i + 4]) + Math.abs(Gc - data[i + 4 * w + 1]);
          n++;
        }
        if (!n) continue;
        let hue = Math.atan2(sHy / n, sHx / n) * 180 / Math.PI; if (hue < 0) hue += 360;
        rows.push({ c, r, wall: M.isWall(grid, c, r) ? 1 : 0,
          L: sL / n, S: sS / n, hue, tex: sT / n / 255 });
      }
      return rows;
    };

    const res = {};
    for (const [nm, col, row] of SPOTS) {
      if (V.CAM && zoom != null) V.CAM.zoom(zoom);
      const s = G.newGame(); s.phase = 'play';
      s.player.x = col * T + T / 2; s.player.y = row * T + T / 2;
      s.player.col = col; s.player.row = row;
      x.clearRect(0, 0, cv.width, cv.height); G.render(s);
      x.clearRect(0, 0, cv.width, cv.height); G.render(s);

      const dev = x.getImageData(0, 0, cv.width, cv.height);
      res[`${nm}@device`] = sample(dev.data, cv.width, cv.height, cv.width / V.W);

      const small = document.createElement('canvas');
      small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
      const sx = small.getContext('2d', { willReadFrequently: true });
      sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      sx.drawImage(cv, 0, 0, small.width, small.height);
      const sd = sx.getImageData(0, 0, small.width, small.height);
      res[`${nm}@377`] = sample(sd.data, small.width, small.height, small.width / V.W);
    }
    return res;
  }, { CSS_W, DPR, SPOTS, zoom: panel.zoom });
  await p.close();
  return out;
};

const R = {};
for (const p of PANELS) R[p.id] = await runOne(p);
await browser.close(); server.close();

/* --------------------------------------------------------------- REDUCTION */

const med = (a) => { const s = a.slice().sort((p, q) => p - q); return s.length ? s[s.length >> 1] : NaN; };
/* THE BEST SINGLE THRESHOLD'S ERROR — the same one-bit-classifier framing
 * _qa-lavatex uses, so these numbers sit on the same axis as its 165 -> 392. */
const bayes = (rows, key) => {
  const vals = rows.map((r) => r[key]), lab = rows.map((r) => r.wall);
  const open = [], lava = [];
  for (let i = 0; i < vals.length; i++) (lab[i] ? lava : open).push(vals[i]);
  if (!open.length || !lava.length) return { wrong: NaN, pct: NaN };
  const all = vals.slice().sort((a, b) => a - b);
  let best = Infinity;
  for (let i = 0; i < all.length - 1; i++) {
    const th = (all[i] + all[i + 1]) / 2;
    const e1 = open.filter((v) => v > th).length + lava.filter((v) => v <= th).length;
    const e2 = open.filter((v) => v <= th).length + lava.filter((v) => v > th).length;
    const e = Math.min(e1, e2);
    if (e < best) best = e;
  }
  return { wrong: best, pct: +(100 * best / vals.length).toFixed(2),
           openMed: +med(open).toFixed(4), lavaMed: +med(lava).toFixed(4) };
};

console.log('');
console.log('  ARC STATS — every maze cell fully on canvas, inner 60%, labelled from SwoobahMaze.isWall');
console.log('  "wrong" = cells the best SINGLE threshold on that feature alone gets wrong (lower is more legible)');
for (const kind of ['@377', '@device']) {
  console.log('');
  console.log(`  ══ MEASURED ${kind === '@377' ? 'AT 377 CSS px — the size the player gets' : 'AT DEVICE RESOLUTION (DPR 3)'} ══`);
  console.log('  pos    panel  cells  open/lava   ' +
              'L open   L lava   L wrong    S open  S lava  S wrong   hue open hue lava hue wrong  tex open tex lava tex wrong');
  for (const [nm] of SPOTS.map((s) => [s[0]])) {
    for (const p of PANELS) {
      const rows = R[p.id][`${nm}${kind}`];
      const o = rows.filter((r) => !r.wall).length, w = rows.length - o;
      const L = bayes(rows, 'L'), S = bayes(rows, 'S'), H = bayes(rows, 'hue'), TX = bayes(rows, 'tex');
      console.log(`  ${nm.padEnd(6)} ${p.id}      ${String(rows.length).padStart(4)}   ${String(o).padStart(4)}/${String(w).padEnd(5)} ` +
        `${L.openMed.toFixed(4)}   ${L.lavaMed.toFixed(4)}   ${String(L.wrong).padStart(4)} ${String(L.pct).padStart(6)}%  ` +
        `${S.openMed.toFixed(3)}   ${S.lavaMed.toFixed(3)}  ${String(S.wrong).padStart(4)} ${String(S.pct).padStart(6)}%  ` +
        `${H.openMed.toFixed(1).padStart(6)}  ${H.lavaMed.toFixed(1).padStart(6)}  ${String(H.wrong).padStart(4)} ${String(H.pct).padStart(6)}%  ` +
        `${TX.openMed.toFixed(4)}  ${TX.lavaMed.toFixed(4)}  ${String(TX.wrong).padStart(4)} ${String(TX.pct).padStart(6)}%`);
    }
  }
}
console.log('');
