/* EXTRUDE — the frame, at the size the player gets, on the two reference phones.
 *
 * Shoots the WORKING TREE (the constants are in js/, no replacement) and, as the
 * control, the SAME tree with the scale re-normalisation switched off — so the
 * pair isolates exactly one decision: where povS is normalised. Both pages run
 * in the same browser process, so they cannot drift.
 *
 * Board positions are the ones _qa-lavatex and output/perspective/ shoot —
 * mid (12,25), open (12,9), spawn (12,40) — so output/extrude/*-ATSIZE377.png
 * is directly comparable with output/perspective/AFTER-*-ATSIZE377.png.
 *
 *   node output/extrude/shot.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5413);
mkdirSync(HERE, { recursive: true });

const CSS_W = 377;
const PHONES = [
  { id: 'pixel7', dpr: 2.625, label: 'Pixel 7        412x915 DPR 2.625' },
  { id: 'iphone14pro', dpr: 3, label: 'iPhone 14 Pro  393x852 DPR 3' },
];
const SPOTS = [['mid', 12, 25], ['open', 12, 9], ['spawn', 12, 40], ['corner', 1, 3]];

/* THE CONTROL: normalisation OFF, everything else identical. */
const GAME = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const NORM_FROM = 'var POV_S_CAST = 1 + (POV_KX - 1) * (1 - POV_S_ANCHOR / ROWS);';
const NORM_TO   = 'var POV_S_CAST = 1;';
if (GAME.split(NORM_FROM).length - 1 !== 1) throw new Error('POV_S_CAST: not exactly 1 site');
const NONORM_GAME = GAME.replace(NORM_FROM, NORM_TO);
const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
const NONORM_HTML = INDEX.replace('<script src="js/game.js"></script>',
                                  '<script src="/_nonorm-game.js"></script>');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (rel === '/_nonorm.html') {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(NONORM_HTML); return;
    }
    if (rel === '/_nonorm-game.js') {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(NONORM_GAME); return;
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
  headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});

const KIT = ({ CSS_W, PHONES, SPOTS, tag, shoot }) => {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  const shots = {}, R = { phones: {}, geom: {} };

  function mount(devW) {
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    return { cv, x };
  }
  /* col/row MUST be set as well as x/y. `standOn` scales the sprite by
   * `povS(e.row + 0.5)` — the TILE index, not the pixel position — so a probe
   * that moves only x/y measures the cast at its SPAWN depth wherever it puts
   * the figure. output/perspective/persp.mjs has this bug; it did not matter
   * there because povS was 1 at every row. */
  function frame(m, col, row, reframe) {
    /* THE CAMERA ONLY CUTS ONCE. `render` cuts while `camReady` is false and
     * `camFollow` lives in `tick`, so a second frame() against a new state
     * leaves the view where the FIRST one put it — three "different" board
     * positions that are the same picture. setZoom is the seam that clears
     * camReady, so the SHOTS ask for it and the cast sweep does not (povS(row)
     * does not depend on where the camera is, and re-baking 48 times to learn
     * that would only be slow). */
    if (reframe) V.CAM.zoom(1.62);
    const s = G.newGame();
    s.player.x = col * V.TILE + V.TILE / 2;
    s.player.y = row * V.TILE + V.TILE / 2;
    s.player.col = col; s.player.row = row;
    G.render(s);                       // frame 1 CUTS the camera onto the player
    m.x.clearRect(0, 0, m.cv.width, m.cv.height);
    G.render(s);
    return s;
  }

  return (async function () {
    const atlas = await new Promise((res) => {
      const i = new Image();
      i.onload = () => {
        const cell = i.height / 6;
        const c = document.createElement('canvas');
        c.width = i.width; c.height = i.height;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(i, 0, 0);
        const d = x.getImageData(0, 0, cell, cell).data;
        let x0 = cell, x1 = -1, y0 = cell, y1 = -1;
        for (let p = 0; p < cell * cell; p++) {
          if (d[p * 4 + 3] < 8) continue;
          const px = p % cell, py = (p / cell) | 0;
          if (px < x0) x0 = px; if (px > x1) x1 = px;
          if (py < y0) y0 = py; if (py > y1) y1 = py;
        }
        res({ cell, sheetW: i.width, figH: y1 - y0 + 1, figW: x1 - x0 + 1 });
      };
      i.src = window.SwoobahCast.src;
    });
    R.atlas = atlas;

    /* THE PLAYER's own blit, isolated by its atlas ROW (CAST_ROW.player === 0),
     * so a hunter standing nearer than him cannot be mistaken for him. */
    function castDevice(m, col, row) {
      const proto = CanvasRenderingContext2D.prototype, orig = proto.drawImage;
      const seen = [];
      proto.drawImage = function (...a) {
        if (a.length === 9 && a[3] === atlas.cell && a[4] === atlas.cell && a[2] === 0 &&
            (a[0].naturalWidth || a[0].width) === atlas.sheetW) {
          seen.push(a[8] * this.getTransform().d);
        }
        return orig.apply(this, a);
      };
      frame(m, col, row);
      proto.drawImage = orig;
      return seen.length ? Math.max(...seen) : 0;
    }

    const nearW = V.povX(M.W, M.H) - V.povX(0, M.H);
    const farW = V.povX(M.W, 0) - V.povX(0, 0);
    const z = V.CAM.zoom();
    R.geom = {
      VIEW_W: V.W, VIEW_H: +V.H.toFixed(3), BOARD_W: M.W * V.TILE,
      cols: M.W, rows: M.H, zoom: z,
      WALL_screen: +V.WALL.toFixed(3),
      rowDepth: +(V.povY(1) - V.povY(0)).toFixed(4),
      wallRows: +(V.WALL / (V.povY(1) - V.povY(0))).toFixed(3),
      convergence: +(nearW / farW).toFixed(6),
      sFar: +(V.povS(0) / z).toFixed(6), sMid: +(V.povS(M.H / 2) / z).toFixed(6),
      sNear: +(V.povS(M.H) / z).toFixed(6),
      /* Read off the exported FUNCTION, not a constant — see the note on
       * VIEW.povSCast. `CAST_S` was the constant and it is retired: an
       * instrument that multiplies by it is the second definition. */
      castNorm: +(V.povSCast(M.H / 2) / V.povS(M.H / 2)).toFixed(6),
      nearRowW: +(nearW / z).toFixed(2), farRowW: +(farW / z).toFixed(2),
      /* THE OVERFLOW, RESOLVED RATHER THAN ASSERTED. The near row is wider than
       * VIEW_W, so its own side edges fall outside the bake. The question is
       * whether a player can ever SEE that — walked over the whole clamp range,
       * in base space, off the build's own povX and its own camera. */
      nearEdge: (function () {
        const cam = V.CAM.at();
        const base = (col, u) => (V.povX(col, u) - V.W / 2) / z + cam.x;
        const HX = V.W / (2 * z);
        const L = base(0, M.H), Rt = base(M.W, M.H);
        let seen = 0, n = 0;
        for (let cx = HX; cx <= V.W - HX + 1e-9; cx += 0.1) {
          n++;
          if (L >= cx - HX || Rt <= cx + HX) seen++;
        }
        return { leftBase: +L.toFixed(3), rightBase: +Rt.toFixed(3),
                 clampLo: +HX.toFixed(3), clampHi: +(V.W - HX).toFixed(3),
                 framesEdgeVisible: seen, framesTested: n };
      }()),
    };

    for (const ph of PHONES) {
      const devW = Math.round(CSS_W * ph.dpr);
      const m = mount(devW);
      V.CAM.zoom(1.62);
      const b0 = V.TEX.bakes();
      const rec = { dpr: ph.dpr, devW, dscale: +(devW / V.W).toFixed(4), rungs: [] };
      const byRow = [];
      for (let r = 1; r < M.H - 1; r++) {
        const dh = castDevice(m, 12, r);
        byRow.push({ r, cellDev: +dh.toFixed(2), cellCss: +(dh / ph.dpr).toFixed(2),
                     figCss: +((dh * atlas.figH / atlas.cell) / ph.dpr).toFixed(2) });
      }
      rec.byRow = byRow;
      let cur = null;
      for (const q of byRow) {
        if (!cur || Math.abs(cur.cellDev - q.cellDev) > 0.01) {
          cur = { cellDev: q.cellDev, cellCss: q.cellCss, figCss: q.figCss, r0: q.r, r1: q.r };
          rec.rungs.push(cur);
        } else cur.r1 = q.r;
      }
      rec.bake = V.TEX.size();
      rec.bakesForThisDensity = V.TEX.bakes() - b0;

      if (shoot) {
        for (const [nm, col, row] of SPOTS) {
          frame(m, col, row, true);
          shots[`${tag}-${ph.id}-${nm}-DEVICE`] = m.cv.toDataURL('image/png');
          const small = document.createElement('canvas');
          small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
          const sx = small.getContext('2d');
          sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
          sx.drawImage(m.cv, 0, 0, small.width, small.height);
          shots[`${tag}-${ph.id}-${nm}-ATSIZE377`] = small.toDataURL('image/png');
        }
      }
      R.phones[ph.id] = rec;
    }
    return { R, shots };
  }());
};

async function run(url, tag, shoot) {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e && e.message || e)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto(url, { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 700));
  const out = await p.evaluate(KIT, { CSS_W, PHONES, SPOTS, tag, shoot });
  await p.close();
  return { ...out, errs };
}

const OFF = await run(`http://127.0.0.1:${PORT}/_nonorm.html`, 'NONORM', false);
const ON = await run(`http://127.0.0.1:${PORT}/`, 'NORM', true);

await browser.close();
server.close();

for (const [k, url] of Object.entries(ON.shots)) {
  writeFileSync(join(HERE, `${k}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
writeFileSync(join(HERE, 'shot.json'), JSON.stringify(
  { norm: ON.R, nonorm: OFF.R, errs: { norm: ON.errs, nonorm: OFF.errs } }, null, 1));

const g = ON.R.geom, g0 = OFF.R.geom;
console.log('\n  THE RE-NORMALISED FRAME — KX 1.3125 · WALL 1.15 tiles · CAM_Z 1.62 (unchanged)\n');
console.log(`  VIEW ${g.VIEW_W} x ${g.VIEW_H}   board ${g.cols} x ${g.rows}   BOARD_W ${g.BOARD_W}`);
console.log(`  wall extrusion ${g.WALL_screen} screen px = ${g.wallRows} rows deep`);
console.log('');
console.log('                                    NORM OFF (control)     NORM ON (shipped)');
const row = (k, a, b) => console.log(`  ${k.padEnd(30)} ${String(a).padStart(18)}   ${String(b).padStart(18)}`);
row('convergence near/far', g0.convergence, g.convergence);
row('povS  far row', g0.sFar, g.sFar);
row('povS  mid row (anchor)', g0.sMid, g.sMid);
row('povS  near row', g0.sNear, g.sNear);
row('near row width, base px', g0.nearRowW, g.nearRowW);
row('far  row width, base px', g0.farRowW, g.farRowW);
console.log(`\n  VIEW_W is ${g.VIEW_W}; the near row overflows it by `
  + `${(g.nearRowW - g.VIEW_W).toFixed(2)} base px (${((g.nearRowW - g.VIEW_W) / 2).toFixed(2)} each side).`);
console.log('\n  THE CAST, off the renderer\'s own drawImage — atlas cell '
  + ON.R.atlas.cell + ' px, figure ' + ON.R.atlas.figW + 'x' + ON.R.atlas.figH + '\n');
for (const ph of PHONES) {
  const a = OFF.R.phones[ph.id], b = ON.R.phones[ph.id];
  console.log(`  ${ph.label}   dscale ${b.dscale}   canvas ${b.devW} px`);
  const fmt = (r) => r.rungs.map((k) => `rows ${k.r0}-${k.r1}: ${k.figCss} CSS`).join('   |   ');
  console.log(`      NORM OFF   ${fmt(a)}`);
  console.log(`      NORM ON    ${fmt(b)}`);
  const mib = b.bake ? (b.bake.w * b.bake.h * 4 / 1048576) : 0;
  const mpx = b.bake ? (b.bake.w * b.bake.h / 1e6) : 0;
  console.log(`      bake ${b.bake ? b.bake.w + 'x' + b.bake.h : 'null'}   `
    + `${mpx.toFixed(3)} Mpx (area)   ${mib.toFixed(2)} MiB (memory)   `
    + `bakes at this density ${b.bakesForThisDensity}\n`);
}
console.log('  page errors  NORM:', ON.errs.length ? ON.errs : 'none');
console.log('  page errors  CTRL:', OFF.errs.length ? OFF.errs : 'none');
console.log('\n  pictures in output/extrude/ — judge NORM-*-ATSIZE377.png\n');
