/* cave.mjs — DOES THE EXPOSED REGION ALREADY READ AS CAVE ROCK?
 *
 * Tim's ask: fill the exposed region with near-black cave rock, a flat static
 * fill with a hint of texture, DARKER THAN THE DARKEST STONE, so the board edge
 * reads as a lit lip against void.
 *
 * CHECK THE PREMISE BEFORE BUILDING AGAINST IT. js/game.js:3886 already carries
 * "THE PLATE BEHIND THE SLAB", written for this exact wedge at POV_KX 1.3125
 * ("as soon as the camera clamps ... a wedge of canvas opens beside the far
 * rows"). It is PAL.pit + the crust texture at PLATE_ROCK_A over a darkening
 * gradient, parallaxed at 0.42. So the thing being asked for may already be
 * there and the only open question is whether it MEASURES right.
 *
 * Three numbers decide it, and none of them is an opinion:
 *   1. the darkest STONE on the board          (a low percentile, not the min —
 *                                               one crushed pixel is not a floor)
 *   2. the exposed region's own luminance      (median)
 *   3. the exposed region's texture contrast   (p95 - p05 inside it; a flat fill
 *                                               reads 0 and "a hint" does not)
 * The bar Tim set is (2) < (1). It is his bar, stated before this ran.
 *
 *   node output/pitch/cave.mjs [port]
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepo, launch, savePng } from './grab.mjs';
import { lumPlane, median } from './lattice.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5484);
const { server } = serveRepo(PORT);
const browser = await launch();
const out = {};
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.SwoobahGame;
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
  }, { timeout: 40000 });

  /* Sweep the route and keep the position with the WORST exposure — the wedge
   * is a function of where the camera clamps, so measuring it at one arbitrary
   * spot measures that spot. */
  const R = await page.evaluate(async () => {
    const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
    const cv = document.querySelector('canvas');
    const S = G.state();
    S.paused = true;
    const D4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const key = (c, r) => r * V.COLS + c;
    const prev = new Map([[key(M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row), null]]);
    const q = [[M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row]];
    while (q.length) {
      const [c, r] = q.shift();
      if (c === M.GATE.col && r === M.GATE.row) break;
      for (const k of Object.keys(D4)) {
        const nc = M.wrapCol(c + D4[k][0], r), nr = r + D4[k][1];
        if (nr < 0 || nr >= V.ROWS || M.isWall(S.grid, nc, nr) || prev.has(key(nc, nr))) continue;
        prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
      }
    }
    const path = []; let cur = [M.GATE.col, M.GATE.row];
    while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])) || null; }
    path.reverse();
    S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
    V.CAM.zoom(1.62);
    const put = (cc, rr) => {
      S.round.phase = { kind: 'active' };
      S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
      S.warden = null; S.idleFrames = 0; S.phase = 'play'; S.paused = false;
      S.player.x = cc * V.TILE + V.TILE / 2; S.player.y = rr * V.TILE + V.TILE / 2;
      S.player.col = cc; S.player.row = rr; S.player.dir = 'up'; S.player.wantDir = null;
      S.player.acc = 0; S.player.cornerPx = 0;
      S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0;
      G.tick(S);
    };
    const k = cv.width / V.W;
    /* exposure at a position = how much canvas the board does NOT cover on the
     * widest-open row, computed from the projection rather than from pixels */
    let best = null;
    for (let i = 0; i < path.length; i += 3) {
      const [c, r] = path[i];
      put(c, r); G.render(S);
      let worst = 0, atRow = -1;
      for (let rr = 0; rr < V.ROWS; rr++) {
        const y = V.povY(rr + 0.5) * k;
        if (y < 0 || y > cv.height) continue;
        const xl = V.povX(0, rr + 0.5) * k, xr = V.povX(V.COLS, rr + 0.5) * k;
        const gap = Math.max(0, xl) + Math.max(0, cv.width - xr);
        if (gap > worst) { worst = gap; atRow = rr; }
      }
      if (!best || worst > best.worst) best = { i, c, r, worst, atRow };
    }
    put(best.c, best.r); G.render(S); G.render(S);
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const im = ctx.getImageData(0, 0, cv.width, cv.height);
    let s = ''; const CH = 32768;
    for (let i = 0; i < im.data.length; i += CH) s += String.fromCharCode.apply(null, im.data.subarray(i, i + CH));
    /* the board's own left/right edge per canvas scanline, so the classifier
     * knows what is board and what is beside it */
    const edges = [];
    for (let py = 0; py < cv.height; py++) {
      let lo = null, hi = null;
      for (let rr = 0; rr < V.ROWS; rr++) {
        const y0 = V.povY(rr) * k, y1 = V.povY(rr + 1) * k;
        if (py >= y0 && py < y1) { lo = V.povX(0, rr + 0.5) * k; hi = V.povX(V.COLS, rr + 0.5) * k; break; }
      }
      edges.push([lo, hi]);
    }
    return { w: cv.width, h: cv.height, b64: btoa(s), edges, best,
             cssW: cv.getBoundingClientRect().width,
             plate: { PARALLAX_K: null } };
  });

  const img = { w: R.w, h: R.h, d: new Uint8ClampedArray(Buffer.from(R.b64, 'base64')) };
  const L = lumPlane(img);
  const dev2css = R.w / R.cssW;
  const stone = [], cave = [];
  const ov = new Uint8ClampedArray(img.d);
  for (let y = 0; y < img.h; y++) {
    const [lo, hi] = R.edges[y];
    if (lo === null) continue;
    for (let x = 0; x < img.w; x++) {
      const p = y * img.w + x;
      if (x < lo - 2 || x > hi + 2) {
        cave.push(L[p]);
        ov[p * 4] = Math.min(255, ov[p * 4] + 70);          // tint the exposed region
      } else if (x > lo + 6 && x < hi - 6) {
        stone.push(L[p]);
      }
    }
  }
  await savePng(page, join(HERE, 'CAVE-REGION.png'), { w: img.w, h: img.h, d: ov });
  /* the same frame UNTINTED — the numbers rank, the frame decides */
  await savePng(page, join(HERE, 'CAVE-FRAME.png'), img);
  /* and the wedge itself at 4x nearest-neighbour, both sides, so "a hint of
   * texture" can be judged as rock or as noise rather than as a percentile */
  {
    const CW = 120, z = 4;
    const rows = img.h;
    const d = new Uint8ClampedArray(CW * 2 * z * rows * z * 4);
    const W = CW * 2 * z;
    for (let y = 0; y < rows * z; y++) {
      for (let x = 0; x < W; x++) {
        const sxRaw = x < CW * z ? Math.floor(x / z) : img.w - CW + Math.floor((x - CW * z) / z);
        const sy = Math.floor(y / z);
        const si = (sy * img.w + sxRaw) * 4, di = (y * W + x) * 4;
        d[di] = img.d[si]; d[di + 1] = img.d[si + 1]; d[di + 2] = img.d[si + 2]; d[di + 3] = 255;
      }
    }
    await savePng(page, join(HERE, 'CAVE-WEDGE-4X.png'), { w: W, h: rows * z, d });
  }

  const pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(q * (s.length - 1))]; };
  /* the darkest STONE is a low percentile of the darkest MATERIAL on the board.
   * The board is stone + lava; lava is the bright half, so the low tail is
   * stone by construction and no classifier is needed for this question. */
  const stoneFloor = pct(stone, 0.01), stoneP5 = pct(stone, 0.05), stoneMed = median(stone);
  const caveMed = median(cave), caveP5 = pct(cave, 0.05), caveP95 = pct(cave, 0.95);

  console.log(`\n  worst exposure over the route: ${(R.best.worst / dev2css).toFixed(1)} CSS px ` +
    `at board row ${R.best.atRow}, player at (${R.best.c},${R.best.r}), path step ${R.best.i}`);
  console.log(`  sampled ${stone.length} board px and ${cave.length} exposed px\n`);
  console.log(`  STONE   p01 ${stoneFloor.toFixed(5)}   p05 ${stoneP5.toFixed(5)}   median ${stoneMed.toFixed(5)}`);
  console.log(`  CAVE    p05 ${caveP5.toFixed(5)}   median ${caveMed.toFixed(5)}   p95 ${caveP95.toFixed(5)}`);
  console.log(`  cave texture contrast (p95-p05) ${(caveP95 - caveP5).toFixed(5)}`);
  console.log(`\n  TIM'S BAR: the cave must be DARKER THAN THE DARKEST STONE.`);
  console.log(`    cave median ${caveMed.toFixed(5)} vs stone p01 ${stoneFloor.toFixed(5)}  ` +
    `-> ${caveMed < stoneFloor ? 'PASS' : 'FAIL'}`);
  console.log(`    cave median ${caveMed.toFixed(5)} vs stone p05 ${stoneP5.toFixed(5)}  ` +
    `-> ${caveMed < stoneP5 ? 'PASS' : 'FAIL'}`);
  console.log(`  A HINT OF TEXTURE: contrast ${(caveP95 - caveP5).toFixed(5)} ` +
    `-> ${caveP95 - caveP5 > 0.0005 ? 'present' : 'FLAT — no texture is resolving'}\n`);
  out.stone = { p01: stoneFloor, p05: stoneP5, median: stoneMed, n: stone.length };
  out.cave = { p05: caveP5, median: caveMed, p95: caveP95, contrast: caveP95 - caveP5, n: cave.length };
  out.worstExposureCss = R.best.worst / dev2css;
  out.at = { col: R.best.c, row: R.best.r, boardRow: R.best.atRow };
} finally {
  await browser.close();
  server.close();
}
writeFileSync(join(HERE, 'CAVE.json'), JSON.stringify(out, null, 2));
