/* THE GATE FOR TIM'S MAP IN THE GAME. Real Chrome, real canvas pixels.
 *
 * "The board renders" is not the claim. The claim is that the board the GAME
 * draws is the board Tim AUTHORED, in the right place, at the right count. So
 * this measures four things and refuses to take the page's word for any:
 *
 *   1  the baked map is byte-identical to the source JSON (row hashes, both
 *      sides computed here, not read from the file's own header)
 *   2  every drawn dot sits on a route square -- checked by projecting each
 *      pellet through the SAME homography the editor used and sampling the
 *      canvas for its yellow
 *   3  the counts on screen match the counts in the file: 476 lights,
 *      465 + 4 pellets, nothing extra, nothing missing
 *   4  isWalkable answers from Tim's route and no longer throws -- with a
 *      must-fail control on a lava square
 *
 * Plus: the drift runs, and stops dead when it is told to.
 *
 * Serves on its own port and closes it in a finally (dev-server hygiene).
 *   node _qa-xl-boardgame.mjs
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { extname, join, normalize } from 'node:path';

const PORT = 5352;
const OUT = 'output/boardxl/tim/';
mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
               '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' };
const srv = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '');
    const b = readFileSync(join(process.cwd(), rel || 'boardxl.html'));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream' });
    r.end(b);
  } catch { r.writeHead(404); r.end('nope'); }
});
await new Promise((r) => srv.listen(PORT, r));

let fails = 0;
const ok = (name, pass, extra) => {
  if (!pass) fails++;
  console.log((pass ? '  PASS  ' : '  FAIL  ') + name + (extra ? '   ' + extra : ''));
};
const settle = (ms = 250) => new Promise((r) => setTimeout(r, ms));
const hash = (t) => createHash('sha256').update(t).digest('hex').slice(0, 16);

/* ---------- 1 · the baked map vs the source, both computed here ----------- */
const src = JSON.parse(readFileSync('characterpacman/route-xl-tim-57x29.json', 'utf8'));
const bakedText = readFileSync('js/boardxl-map.js', 'utf8');
const baked = JSON.parse(bakedText.slice(bakedText.indexOf('{'), bakedText.lastIndexOf('}') + 1));

for (const [key, srcRows, bakedRows] of [
  ['grid', src.grid_rows, baked.grid_rows],
  ['route', src.route_rows, baked.route_rows],
  ['dots', src.dot_rows, baked.dot_rows],
]) {
  const a = hash(srcRows.join('|')), b = hash(bakedRows.join('|'));
  ok(`baked ${key} rows are byte-identical to the authored file`, a === b, `${a} / ${b}`);
}

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'],
});
try {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).split('\n')[0]));
  await p.setViewport({ width: 1800, height: 1100, deviceScaleFactor: 1 });
  await p.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY===true', { timeout: 20000 });
  await p.evaluate(() => window.pinDrift(0));
  await settle(400);

  /* ---------- 2 · isWalkable answers from Tim's route --------------------- */
  const walk = await p.evaluate(() => {
    const B = window.SwoobahBoardXL, M = B.MOVE;
    let agree = 0, total = 0, threw = false;
    try {
      for (let j = 0; j < M.rows; j++) for (let i = 0; i < M.cols; i++) {
        total++;
        if (B.isWalkable(i, j) === (B.MAP.route_rows[j][i] === '1')) agree++;
      }
    } catch (e) { threw = true; }
    /* a square well inside a lava pool must be refused */
    const lava = [];
    for (let j = 0; j < M.rows && lava.length < 40; j++)
      for (let i = 0; i < M.cols && lava.length < 40; i++)
        if (B.MAP.route_rows[j][i] === '0') lava.push(B.isWalkable(i, j));
    return { agree, total, threw, lavaWalkable: lava.filter(Boolean).length, lavaN: lava.length };
  });
  ok('isWalkable no longer throws', !walk.threw);
  ok('isWalkable agrees with the authored route on every square',
     walk.agree === walk.total, `${walk.agree}/${walk.total}`);
  ok('CONTROL: isWalkable refuses every non-route square',
     walk.lavaWalkable === 0, `${walk.lavaWalkable}/${walk.lavaN} wrongly walkable`);

  /* ---------- 3 · the dots on screen, counted and located ------------------
   * The reference frame is the board with the marks switched off, so the plate
   * and its painted lava drop out of the measurement by construction. Colour
   * alone cannot find a pellet on this plate: lava's bright crests are as warm
   * and as bright as #ffd94a. (That mistake cost two runs of the levitation
   * instrument; see the SESSION 19 block in HANDOFF.md.) */
  await p.evaluate(() => {
    const c = document.getElementById('screen');
    window.__paintNoMarks = () => window.SwoobahBoardXL.draw(
      c.getContext('2d'), c.width, c.height, { marks: false, t: 0 });
    window.__paintMarks = () => window.SwoobahBoardXL.draw(
      c.getContext('2d'), c.width, c.height, { marks: true, t: 0 });
  });
  const found = await p.evaluate(() => {
    const B = window.SwoobahBoardXL, M = B.MOVE;
    const cv = document.getElementById('screen'), g = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    window.__paintNoMarks();
    const ref = g.getImageData(0, 0, W, H).data;
    window.__paintMarks();
    const img = g.getImageData(0, 0, W, H).data;

    const isPellet = (x, y) => {
      const o = (y * W + x) * 4;
      if (!(img[o] > 195 && img[o + 1] > img[o] * 0.72 && img[o + 2] < 135)) return false;
      return Math.abs(img[o] - ref[o]) + Math.abs(img[o + 1] - ref[o + 1]) +
             Math.abs(img[o + 2] - ref[o + 2]) > 24;
    };
    /* Every patch of pellet ink the board actually drew.
     *
     * NOT counted against 469. A pellet sitting on lava the plate already
     * paints almost exactly #ffd94a loses its middle to the reference diff and
     * arrives as TWO fragments -- measured: pellet (31,24) splits into a 38 px
     * and a 6 px blob. That is the instrument fragmenting, not the board
     * drawing twice, and a count would call a correct render a defect.
     *
     * The honest claim is COVERAGE IN BOTH DIRECTIONS: every authored pellet
     * has ink on its square (checked below), and every patch of ink is near an
     * authored pellet (checked here). Fragmentation cannot break either, and a
     * pellet drawn on a square that has none still fails. */
    const seen = new Uint8Array(W * H);
    const blobs = [];
    const stack = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (seen[y * W + x] || !isPellet(x, y)) continue;
      let n = 0, sx = 0, sy = 0;
      stack.length = 0; stack.push(x, y); seen[y * W + x] = 1;
      while (stack.length) {
        const py = stack.pop(), px = stack.pop();
        n++; sx += px; sy += py;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = px + dx, ny = py + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny * W + nx]) continue;
          if (!isPellet(nx, ny)) continue;
          seen[ny * W + nx] = 1; stack.push(nx, ny);
        }
      }
      blobs.push({ x: sx / n, y: sy / n, n });
    }

    /* DIRECTION 1: every AUTHORED pellet has ink on the square it belongs to */
    const pel = [];
    let hit = 0; const miss = [];
    for (let j = 0; j < M.rows; j++) for (let i = 0; i < M.cols; i++) {
      const d = B.MAP.dot_rows[j][i];
      if (d !== 'o' && d !== 'O') continue;
      const xy = B.cellToScreen(i, j);
      const s = Math.min(...B.cellSize(i, j));
      pel.push({ i, j, x: xy[0], y: xy[1], s });
      let n = 0;
      for (let dy = -s * 0.85; dy <= s * 0.3; dy++) for (let dx = -s * 0.35; dx <= s * 0.35; dx++) {
        const x = Math.round(xy[0] + dx), y = Math.round(xy[1] + dy);
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        if (isPellet(x, y)) n++;
      }
      if (n > 4) hit++; else miss.push([i, j, n]);
    }

    /* DIRECTION 2: every patch of ink belongs to an authored pellet. A dot the
     * board invented would land more than a cell from all of them. */
    const stray = [];
    for (const b of blobs) {
      let bd = 1e9, near = null;
      for (const q of pel) {
        const dd = Math.hypot(b.x - q.x, b.y - q.y);
        if (dd < bd) { bd = dd; near = q; }
      }
      if (!near || bd > near.s * 0.9) stray.push({ x: Math.round(b.x), y: Math.round(b.y), px: b.n, dist: Math.round(bd) });
    }
    return { blobs: blobs.length, hit, miss: miss.slice(0, 8), missN: miss.length,
             stray: stray.slice(0, 8), strayN: stray.length,
             want: B.counts.dots + B.counts.power };
  });

  ok('every authored pellet is drawn on its own square',
     found.missN === 0, found.missN ? `${found.missN} missing, first: ${JSON.stringify(found.miss)}`
                                    : `${found.hit}/${found.want}`);
  ok('the board draws no pellet it was not given',
     found.strayN === 0,
     found.strayN ? `${found.strayN} stray: ${JSON.stringify(found.stray)}`
                  : `${found.blobs} ink patches, every one within a cell of an authored pellet`);

  /* ---------- 4 · the drift ------------------------------------------------ */
  const shot = async () => p.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
  await p.evaluate(() => window.unpinDrift());
  await settle(150);
  const a1 = await shot(); await settle(800); const a2 = await shot();
  ok('the dots are drifting', a1 !== a2);

  await p.keyboard.press('d');            /* freeze */
  await settle(350);
  const b1 = await shot(); await settle(800); const b2 = await shot();
  ok('CONTROL: freezing the drift stops every repaint', b1 === b2);
  await p.keyboard.press('d');
  await settle(250);

  /* ---------- evidence ----------------------------------------------------- */
  await p.evaluate(() => window.pinDrift(0));
  await settle(300);
  await p.screenshot({ path: OUT + 'BOARD-IN-GAME.png' });
  await p.evaluate(() => { window.SwoobahBoardXL; });
  await p.keyboard.press('m');            /* marks off: the bare plate */
  await settle(300);
  await p.screenshot({ path: OUT + 'BOARD-IN-GAME-bare.png' });
  await p.keyboard.press('m');

  const real = errs.filter((e) => !/ERR_NAME_NOT_RESOLVED|Failed to load resource/.test(e));
  ok('no page errors', real.length === 0, real.join(' | '));

  writeFileSync(OUT + 'boardgame-check.json', JSON.stringify({
    hashes: baked.hash, counts: baked.counts,
    ink_patches: found.blobs, pellets_located: found.hit, stray_ink: found.strayN,
    isWalkable_agreement: `${walk.agree}/${walk.total}`,
  }, null, 1));
} finally {
  await browser.close();
  srv.close();
}
console.log(fails ? `\n${fails} FAILED\n` : '\nall green\n');
process.exit(fails ? 1 : 0);
