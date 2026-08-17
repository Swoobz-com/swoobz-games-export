/**
 * pair.mjs — THE CHANGE, NOT THE STATE.
 *
 * Tim: "When you bring me the finished frame, bring the previous frame with it,
 * same camera position, same size. I want to judge the change, not the state."
 *
 * BEFORE is the `b5762b9` checkpoint — the tree as it stood before this pass's
 * three fixes — and AFTER is the working tree. Both are served from THIS
 * process, so they run in one browser, at one moment, against identical assets;
 * a pair shot across two runs is two boards, not two paints.
 *
 * Only `js/game.js` differs between them: everything else (index.html, the
 * sheets, styles) is read from disk once and shared. That is what makes the
 * pair attributable — if a wall moves, it moved because of game.js.
 *
 *   node output/extrude/pair.mjs [port]
 *
 * BEFORE-*.png / AFTER-*.png at the three standard positions at 377 CSS px, and
 * the x-ray worst case at DEVICE resolution — a dark ring on a 6.7 CSS px dot is
 * exactly the thing that is invisible at 377 and decisive at device res.
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const REPO = join(ROOT, '..');
const PORT = Number(process.argv[2] || 5419);
const CSS_W = 377;
const CHECKPOINT = 'b5762b9';

/* THE BEFORE, out of git rather than off disk — there is no copy of it in the
 * working tree and there must not be one. */
const BEFORE_GAME = execFileSync('git', ['show', `${CHECKPOINT}:swoobah-man/js/game.js`],
  { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 });
const AFTER_GAME = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
if (BEFORE_GAME === AFTER_GAME) throw new Error('BEFORE and AFTER game.js are identical — nothing to pair');
const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
const BUILT = { BEFORE: BEFORE_GAME, AFTER: AFTER_GAME };

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const m = /^\/_v\/([A-Z]+)\.html$/.exec(rel);
    if (m) {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(INDEX.replace('<script src="js/game.js"></script>', `<script src="/_v/${m[1]}.js"></script>`)
                   .replace(/(href|src)="(?!http|\/)/g, '$1="/'));
      return;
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
                         'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});

/* THE SAME CAMERA POSITIONS IN BOTH, named here so neither side can choose its
 * own. mid / open / spawn are the positions _qa-lavatex and output/perspective/
 * already shoot, so these are comparable with everything on the record. */
const SPOTS = [['mid', 12, 25], ['open', 12, 9], ['spawn', 12, 40]];
/* The x-ray worst case, at DEVICE resolution: the tile the shipped sweep
 * returned as the tightest dot-vs-material pair on the whole board. */
const XRAY = { col: 9, row: 1, from: [8, 15] };

const runOne = async (tag) => {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e && e.message || e)));
  await p.goto(`http://127.0.0.1:${PORT}/_v/${tag}.html`, { waitUntil: 'load' });
  await p.waitForFunction(() => window.SwoobahGame && window.SwoobahGame.COIN.ready(), { timeout: 15000 });
  const out = await p.evaluate(({ CSS_W, SPOTS, XRAY, tag }) => {
    const G = window.SwoobahGame, V = G.VIEW, T = V.TILE;
    const dpr = 3, devW = Math.round(CSS_W * dpr);
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    const k = cv.width / V.W;
    const shots = {};
    const frame = (col, row) => {
      V.CAM.zoom(1.62);
      const s = G.newGame();
      s.phase = 'play';
      s.player.x = col * T + T / 2; s.player.y = row * T + T / 2;
      s.player.col = col; s.player.row = row;
      x.clearRect(0, 0, cv.width, cv.height); G.render(s);
      x.clearRect(0, 0, cv.width, cv.height); G.render(s);
    };
    for (const [nm, col, row] of SPOTS) {
      frame(col, row);
      const small = document.createElement('canvas');
      small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
      const sx = small.getContext('2d');
      sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      sx.drawImage(cv, 0, 0, small.width, small.height);
      shots[`${tag}-${nm}-ATSIZE377`] = small.toDataURL('image/png');
    }
    /* THE X-RAY CROP, 1:1 DEVICE PIXELS, no resample in either direction, then
     * a 6x nearest-neighbour beside it so the ring can be counted. */
    frame(XRAY.from[0], XRAY.from[1]);
    const cell = V.cell(XRAY.col, XRAY.row);
    const HALF = Math.round(13 * k);
    const sx0 = Math.max(0, Math.round(cell.cx * k - HALF)), sy0 = Math.max(0, Math.round(cell.cy * k - HALF));
    const sw = Math.min(cv.width - sx0, HALF * 2), sh = Math.min(cv.height - sy0, HALF * 2);
    const one = document.createElement('canvas');
    one.width = sw; one.height = sh;
    one.getContext('2d').drawImage(cv, sx0, sy0, sw, sh, 0, 0, sw, sh);
    shots[`${tag}-xray-${XRAY.col}-${XRAY.row}-DEVICE1x`] = one.toDataURL('image/png');
    const z = document.createElement('canvas');
    z.width = sw * 6; z.height = sh * 6;
    const zx = z.getContext('2d'); zx.imageSmoothingEnabled = false;
    zx.drawImage(cv, sx0, sy0, sw, sh, 0, 0, z.width, z.height);
    shots[`${tag}-xray-${XRAY.col}-${XRAY.row}-DEVICE6x`] = z.toDataURL('image/png');
    return { shots, bake: V.TEX.size(), zoom: V.CAM.zoom() };
  }, { CSS_W, SPOTS, XRAY, tag });
  await p.close();
  return { ...out, errs };
};

const B = await runOne('BEFORE');
const A = await runOne('AFTER');
await browser.close();
server.close();

for (const src of [B, A]) {
  for (const [k, url] of Object.entries(src.shots)) {
    writeFileSync(join(HERE, `PAIR-${k}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
}

console.log(`\n  BEFORE = ${CHECKPOINT} (js/game.js out of git) · AFTER = the working tree`);
console.log(`  same browser, same assets, same camera positions, DPR 3 at ${CSS_W} CSS px\n`);
for (const [nm, tag] of [['BEFORE', B], ['AFTER', A]]) {
  const mpx = tag.bake ? tag.bake.w * tag.bake.h / 1e6 : 0;
  const mib = tag.bake ? tag.bake.w * tag.bake.h * 4 / 1048576 : 0;
  console.log(`  ${nm.padEnd(7)} CAM_Z ${tag.zoom}  bake ${tag.bake ? tag.bake.w + 'x' + tag.bake.h : 'null'}  ` +
              `${mpx.toFixed(3)} Mpx (area)  ${mib.toFixed(2)} MiB (memory)  ` +
              `page errors ${tag.errs.length ? tag.errs.join(' | ') : 'none'}`);
}
console.log('\n  pairs written:');
for (const k of Object.keys(A.shots)) console.log(`    PAIR-BEFORE-${k.replace(/^AFTER-/, '')}  <->  PAIR-${k}`);
console.log('');
