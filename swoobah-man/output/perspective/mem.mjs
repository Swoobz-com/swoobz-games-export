/* MEM — THE FULL-DETAIL BAKE, PROJECTED ONTO A PIXEL 7 AND AN IPHONE 14 PRO,
 * BEFORE ANY BLOCK CLASS IS AUTHORED. Tim's explicit instruction.
 *
 * MEASURED, NOT REMEMBERED. Each device is a real emulated viewport; `resize()`
 * runs its own arithmetic (cssW = min(availW, availH * VIEW_W/VIEW_H), devW =
 * round(cssW*dpr), dscale = devW/VIEW_W) and the bake is FORCED and then read
 * off `VIEW.TEX.size()`. Nothing here is derived from a number in a commit
 * message — restoring POV_WALL_TILES changes VIEW_H, which changes the aspect
 * ratio, which can change which axis binds, and only running resize() knows.
 *
 *   node output/perspective/mem.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5419);

const GAME = (await readFile(join(ROOT, 'js', 'game.js'), 'utf8')).replace(/\r\n/g, '\n');
function patch(src, from, to, name) {
  const n = src.split(from).length - 1;
  if (n !== 1) throw new Error(`${name}: expected 1 site, found ${n}`);
  return src.replace(from, to);
}
function build(kx, wall) {
  let s = GAME;
  s = patch(s, 'var POV_KX     = 1.000;', `var POV_KX     = ${kx};`, 'POV_KX');
  s = patch(s, 'var POV_WALL_TILES = 0.10;', `var POV_WALL_TILES = ${wall};`, 'WALL');
  return s;
}
const BUILDS = {
  today: GAME,                              // KX 1.000, WALL 0.10 — as shipped
  full: build('1.3125', '1.15'),            // the restored camera
};

const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    const m = /^\/_b-([a-z0-9]+)\.(html|js)$/.exec(rel);
    if (m && BUILDS[m[1]]) {
      if (m[2] === 'js') { res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' }); res.end(BUILDS[m[1]]); return; }
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(INDEX.replace('<script src="js/game.js"></script>', `<script src="/_b-${m[1]}.js"></script>`));
      return;
    }
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'],
});

const DEVICES = [
  { name: 'Pixel 7', w: 412, h: 915, dpr: 2.625 },
  { name: 'iPhone 14 Pro', w: 393, h: 852, dpr: 3 },
];

const R = {};
for (const [tag, bname] of [['today', 'today'], ['full', 'full']]) {
  R[tag] = {};
  for (const d of DEVICES) {
    const p = await browser.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e && e.message || e)));
    await p.setViewport({ width: d.w, height: d.h, deviceScaleFactor: d.dpr, isMobile: true, hasTouch: true });
    await p.goto(`http://127.0.0.1:${PORT}/_b-${bname}.html`, { waitUntil: 'load' });
    await new Promise((r) => setTimeout(r, 700));
    R[tag][d.name] = await p.evaluate(() => {
      const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
      const cv = document.getElementById('screen');
      /* FORCE the bake on the LIVE canvas + live dscale: render one frame with
       * the tiles on. `V.TEX.size()` is then the real allocation, not a model. */
      const s = G.newGame();
      G.render(s); G.render(s);
      const b = V.TEX.size();
      /* the maze's own wall census + whether the LAYOUT is mirror-symmetric,
       * because a symmetric board can bake half and blit mirrored */
      const grid = G.newGame().grid;
      let walls = 0, open = 0, asym = 0;
      for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
        (M.isWall(grid, c, r) ? walls++ : open++);
        if (M.isWall(grid, c, r) !== M.isWall(grid, M.W - 1 - c, r)) asym++;
      }
      /* how many adjacent wall-wall pairs there are — the denominator for
       * "how often does a repeat land next to itself" */
      let adj = 0;
      for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
        if (!M.isWall(grid, c, r)) continue;
        if (c + 1 < M.W && M.isWall(grid, c + 1, r)) adj++;
        if (r + 1 < M.H && M.isWall(grid, c, r + 1)) adj++;
      }
      return {
        dpr: window.devicePixelRatio,
        cssW: +cv.style.width.replace('px', ''),
        devW: cv.width, devH: cv.height,
        dscale: V.scale(), zoom: V.CAM.zoom(),
        VIEW_W: V.W, VIEW_H: V.H, WALL: V.WALL,
        bake: b,
        nearBlockCss: ((V.povX(1, M.H) - V.povX(0, M.H)) / V.W) * (+cv.style.width.replace('px', '')),
        farBlockCss: ((V.povX(1, 0) - V.povX(0, 0)) / V.W) * (+cv.style.width.replace('px', '')),
        nearBlockDev: (V.povX(1, M.H) - V.povX(0, M.H)) * V.scale(),
        walls, open, asym, adj, cells: M.W * M.H,
        texCells: V.TEX.CELLS,
      };
    });
    if (errs.length) R[tag][d.name].errs = errs;
    await p.close();
  }
}
await browser.close();
server.close();
writeFileSync(join(HERE, 'mem.json'), JSON.stringify(R, null, 1));

const MiB = (px) => px * 4 / 1048576;
const f = (v, n = 2) => Number(v).toFixed(n);
console.log('\n  THE BAKE, MEASURED ON A REAL EMULATED VIEWPORT (resize() ran its own arithmetic)\n');
console.log('  build                device          cssW   devW x devH   dscale    k     bake w x h      Mpx     MiB');
for (const tag of ['today', 'full']) {
  for (const d of DEVICES) {
    const o = R[tag][d.name], b = o.bake;
    const mpx = b.w * b.h / 1e6;
    console.log(`  ${(tag === 'today' ? 'KX 1.000 WALL 0.10' : 'KX 1.3125 WALL 1.15').padEnd(20)} ${d.name.padEnd(15)} ${String(o.cssW).padStart(4)}  ` +
      `${String(o.devW).padStart(4)} x ${String(o.devH).padEnd(5)} ${f(o.dscale, 3).padStart(6)} ${f(b.k, 3).padStart(6)}  ` +
      `${String(b.w).padStart(4)} x ${String(b.h).padEnd(5)} ${f(mpx, 3).padStart(6)}  ${f(MiB(b.w * b.h)).padStart(6)}`);
  }
}

console.log('\n  THE DENSITY LADDER — the ONLY lever that moves the bake, and what each rung costs');
console.log('  (the bake is VIEW_W x VIEW_H at k = dscale x Z; capping k upscales the NEAR row at blit)\n');
console.log('   bake Z    near row      Pixel 7                iPhone 14 Pro');
console.log('             upscale       Mpx      MiB           Mpx      MiB');
const full = R.full;
for (const bz of [1.62, 1.45, 1.30, 1.277, 1.15, 1.00]) {
  const cols = DEVICES.map((d) => {
    const o = full[d.name];
    const k = o.dscale * bz;
    const w = Math.ceil(o.VIEW_W * k), h = Math.ceil(o.VIEW_H * k);
    return { mpx: w * h / 1e6, mib: MiB(w * h) };
  });
  console.log(`   ${f(bz).padStart(5)}     ${f(1.62 / bz, 3).padStart(6)}x     ${f(cols[0].mpx, 3).padStart(6)}  ${f(cols[0].mib).padStart(6)}        ${f(cols[1].mpx, 3).padStart(6)}  ${f(cols[1].mib).padStart(6)}`);
}

const o7 = R.full['Pixel 7'], oi = R.full['iPhone 14 Pro'];
console.log('\n  WHAT A BLOCK VARIANT ACTUALLY COSTS (the source atlas — NOT the bake)');
console.log(`   a wall block draws ${f(o7.nearBlockCss)} CSS px near / ${f(o7.farBlockCss)} CSS px far on a Pixel 7`);
console.log(`   = ${f(o7.nearBlockDev)} DEVICE px at the near row, so a source tile of 128 px is 1:1 at TEX_CELLS ${o7.texCells}`);
for (const n of [2, 8, 16, 25, 40]) {
  console.log(`   ${String(n).padStart(3)} variants at 128x128 RGBA = ${f(n * 128 * 128 * 4 / 1048576).padStart(6)} MiB decoded` +
              `  (${f(100 * (n * 128 * 128 * 4 / 1048576) / MiB(o7.bake.w * o7.bake.h), 1)}% of the Pixel 7 bake)`);
}

console.log('\n  THE BOARD, AND THE ONE STRUCTURAL HALVING AVAILABLE');
console.log(`   ${o7.cells} cells · ${o7.walls} wall · ${o7.open} open · ${o7.adj} adjacent wall-wall pairs`);
console.log(`   layout mirror asymmetry: ${o7.asym} cells differ from their mirror` +
            (o7.asym === 0 ? '  -> the board IS symmetric: half a bake + a mirrored blit is available'
                           : '  -> NOT symmetric: a half bake is NOT available'));
console.log('');
