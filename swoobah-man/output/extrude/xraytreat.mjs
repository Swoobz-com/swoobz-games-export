/**
 * xraytreat.mjs — THE X-RAY TREATMENT, AS A BAKE-OFF.
 *
 * "Does the dot read as BEHIND the stone" is a judgement, and a judgement is
 * taken by LOOKING. This shoots the same tiles under several treatments from ONE
 * browser process (each variant is the working tree with one textual patch,
 * served from this file's own server, so no file on disk is ever mutated and the
 * variants cannot drift against each other), prints the numbers for each, and
 * writes the crops the verdict is actually taken from.
 *
 *   node output/extrude/xraytreat.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deltaE00, srgbToLab } from '../hfcoin/de2000.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5414);
const CSS_W = 377;

const GAME = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');

/* Every variant is expressed as textual substitutions against the SHIPPED file,
 * and every anchor is asserted unique — a patch that silently matched nothing
 * would render the shipped build under another name and score it twice. */
const VARIANTS = [
  ['SHIPPED', []],
  ['BLOOMDIM', [['    if (!dead) drawDotHalos(ctx, dots, dotsX, pow, powX, sc);',
                 '    if (!dead) { drawDotHalos(ctx, dots, [], pow, [], sc); ctx.save(); ctx.globalAlpha = COIN_XRAY_A; ' +
                 'drawDotHalos(ctx, dotsX, [], powX, [], sc); ctx.restore(); }']]],
  ['BLOOMOFF', [['    if (!dead) drawDotHalos(ctx, dots, dotsX, pow, powX, sc);',
                 '    if (!dead) drawDotHalos(ctx, dots, [], pow, [], sc);']]],
  ['NORING', [['        xraySeat(ctx, dotsX, COIN_R * sc, sq);', '        ;']]],
];

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const BUILT = {};
for (const [name, subs] of VARIANTS) {
  let src = GAME;
  for (const [from, to] of subs) {
    if (src.split(from).length - 1 !== 1) throw new Error(`${name}: anchor not unique — "${from.trim().slice(0, 50)}"`);
    src = src.replace(from, to);
  }
  BUILT[name] = src;
}
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const m = /^\/_v\/([A-Z+-]+)\.html$/.exec(rel);
    if (m) {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(INDEX.replace('<script src="js/game.js"></script>', `<script src="/_v/${m[1]}.js"></script>`)
                   .replace(/(href|src)="(?!http|\/)/g, '$1="/'));
      return;
    }
    const j = /^\/_v\/([A-Z+-]+)\.js$/.exec(rel);
    if (j && BUILT[j[1]]) {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(BUILT[j[1]]); return;
    }
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                         'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text'],
});

/* THE TILES, FIXED ACROSS EVERY VARIANT, and that is the point of naming them
 * here rather than letting each variant nominate its own worst case: a variant
 * that scored its own choice of tile would be graded on a different exam. They
 * are the ones the shipped build's own sweep returned — the three brightest
 * side faces and the two tightest separations. */
const TILES = [[9, 1, 8, 9], [13, 1, 16, 14], [21, 8, 16, 8], [17, 26, 16, 8], [11, 30, 8, 39]];

const runOne = async (name) => {
  const p = await browser.newPage();
  await p.goto(`http://127.0.0.1:${PORT}/_v/${name}.html`, { waitUntil: 'load' });
  await p.waitForFunction(() => window.SwoobahGame && window.SwoobahGame.COIN.ready(), { timeout: 15000 });
  const out = await p.evaluate(async ({ CSS_W, TILES }) => {
    const G = window.SwoobahGame, V = G.VIEW, T = V.TILE;
    const dpr = 3, devW = Math.round(CSS_W * dpr);
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    const W = cv.width, H = cv.height, k = W / V.W;
    const rowSquash = (r) => (V.povY(r + 1) - V.povY(r)) / (T * V.povS(r + 0.5));
    const lum = (R, Gg, B) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(R) + 0.7152 * f(Gg) + 0.0722 * f(B); };
    const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const pct = (v, f) => v[Math.min(v.length - 1, Math.floor(v.length * f))];
    const frame = (pc, pr, noOrbs) => {
      V.CAM.zoom(1.62);
      const s = G.newGame();
      s.player.x = pc * T + T / 2; s.player.y = pr * T + T / 2; s.player.col = pc; s.player.row = pr;
      for (const h of s.hunters) { h.row = -1; h.col = -1; h.x = -999; h.y = -999; }
      s.phase = 'play';
      if (noOrbs) for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
      x.clearRect(0, 0, W, H); G.render(s);
      return x.getImageData(0, 0, W, H).data;
    };
    const rows = [], shots = {};
    for (const [c, r, pc, pr] of TILES) {
      const A = frame(pc, pr, false), B = frame(pc, pr, true);
      const cell = V.cell(c, r), sc = V.povS(r + 0.5), sq = rowSquash(r);
      const rx = V.COIN_R * sc * k, ry = V.COIN_R * sc * sq * k, cx = cell.cx * k, cy = cell.cy * k;
      const OUT = 3.4;
      const ink = [], sur = [], ring = [], inkC = [0, 0, 0], surC = [0, 0, 0];
      let reached = 0, inN = 0, surN = 0;
      for (let py = Math.floor(cy - ry * OUT); py <= Math.ceil(cy + ry * OUT); py++) {
        for (let px = Math.floor(cx - rx * OUT); px <= Math.ceil(cx + rx * OUT); px++) {
          if (px < 0 || px >= W || py < 0 || py >= H) continue;
          const dx = (px + 0.5 - cx) / rx, dy = (py + 0.5 - cy) / ry, d2 = dx * dx + dy * dy, i = (py * W + px) * 4;
          if (d2 <= 1) { ink.push(lum(A[i], A[i + 1], A[i + 2])); inkC[0] += A[i]; inkC[1] += A[i + 1]; inkC[2] += A[i + 2]; inN++;
            if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) reached++; }
          /* THE SEAT'S OWN BAND, 1.15..1.75 radii — inside XRAY_SEAT_R (1.85)
           * and outside XRAY_SEAT_IN (1.02). The ink-vs-material ratio below
           * CANNOT SEE THE RING: its surround annulus starts at 2.4 radii, on
           * purpose, so that the material is measured and not the treatment's
           * own shadow. That makes it blind to whether the ring is there at all
           * — NORING scored bit-for-bit with SHIPPED on it. This is the term
           * that sees it, and NORING is its must-fail control. */
          else if (d2 >= 1.15 * 1.15 && d2 <= 1.75 * 1.75) ring.push(lum(A[i], A[i + 1], A[i + 2]));
          else if (d2 >= 2.4 * 2.4 && d2 <= OUT * OUT) { sur.push(lum(B[i], B[i + 1], B[i + 2]));
            surC[0] += B[i]; surC[1] += B[i + 1]; surC[2] += B[i + 2]; surN++; }
        }
      }
      ink.sort((p, q) => p - q); sur.sort((p, q) => p - q); ring.sort((p, q) => p - q);
      const surMed = pct(sur, 0.5);
      rows.push({ c, r, sep: +Math.max(ratio(pct(ink, 0.95), surMed), ratio(pct(ink, 0.05), surMed)).toFixed(3),
                  ring: +ratio(surMed, pct(ring, 0.5)).toFixed(3),
                  reached, inkRGB: inkC.map((v) => Math.round(v / inN)), surRGB: surC.map((v) => Math.round(v / surN)) });
      /* One crop per tile, magnified 8x with smoothing OFF. */
      frame(pc, pr, false);
      const HALF = 11 * k;
      const sx = Math.max(0, Math.round(cx - HALF)), sy = Math.max(0, Math.round(cy - HALF));
      const sw = Math.min(W - sx, Math.round(HALF * 2)), sh = Math.min(H - sy, Math.round(HALF * 2));
      const z = document.createElement('canvas'); z.width = sw * 8; z.height = sh * 8;
      const zx = z.getContext('2d'); zx.imageSmoothingEnabled = false;
      zx.drawImage(cv, sx, sy, sw, sh, 0, 0, z.width, z.height);
      shots[`${c}-${r}`] = z.toDataURL('image/png');
    }
    return { rows, shots };
  }, { CSS_W, TILES });
  await p.close();
  return out;
};

const all = {};
for (const [name] of VARIANTS) all[name] = await runOne(name);
await browser.close();
server.close();

/* ONE CONTACT SHEET PER TILE: every variant of the same tile, side by side, so
 * the comparison is made in one look instead of across four files. */
const { createCanvas, loadImage } = await (async () => {
  try { return await import('canvas'); } catch { return {}; }
})();
for (const [c, r] of TILES.map((t) => [t[0], t[1]])) {
  for (const [name] of VARIANTS) {
    const url = all[name].shots[`${c}-${r}`];
    writeFileSync(join(HERE, `TREAT-${c}-${r}-${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
}

const hex = (a) => '#' + a.map((v) => v.toString(16).padStart(2, '0')).join('');
console.log('\n  THE X-RAY TREATMENT — the same five tiles under four treatments, 377 CSS px, DPR 3\n');
console.log('    tile        ' + VARIANTS.map(([n]) => n.padStart(12)).join(''));
for (let i = 0; i < TILES.length; i++) {
  const [c, r] = TILES[i];
  console.log(`    (${String(c).padStart(2)},${String(r).padStart(2)})   sep ` +
    VARIANTS.map(([n]) => (all[n].rows[i].sep.toFixed(3) + ':1').padStart(12)).join(''));
  console.log('             dE00 ' +
    VARIANTS.map(([n]) => deltaE00(srgbToLab(all[n].rows[i].inkRGB), srgbToLab(all[n].rows[i].surRGB)).toFixed(2).padStart(12)).join(''));
  console.log('        ring dark ' + VARIANTS.map(([n]) => (all[n].rows[i].ring.toFixed(3) + 'x').padStart(12)).join(''));
  console.log('              ink ' + VARIANTS.map(([n]) => hex(all[n].rows[i].inkRGB).padStart(12)).join(''));
  console.log('           px ink ' + VARIANTS.map(([n]) => String(all[n].rows[i].reached).padStart(12)).join(''));
}
console.log('\n  crops: output/extrude/TREAT-<col>-<row>-<VARIANT>.png\n');
