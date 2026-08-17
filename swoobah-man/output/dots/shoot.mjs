/* THE BEFORE/AFTER PAIRS FOR THE DOT PASS — one browser process, one copy of
 * every asset, only js/game.js differs between the two pages.
 *
 * BEFORE is git 84628d9, the recessed-lava checkpoint, served as its own page
 * out of git and never off disk. AFTER is the working tree.
 *
 * EVERY PANEL PRINTS ITS SHA256 and the run says so loudly if a pair matches:
 * "before" and "after" in a filename is not evidence, and this project has
 * already been burnt once by two pages that silently fell back to the same
 * code path and produced bit-identical pictures.
 *
 *   node shoot.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5482);
mkdirSync(HERE, { recursive: true });

const BEFORE_REF = '84628d9';
const BEFORE_GAME = execFileSync('git', ['show', `${BEFORE_REF}:swoobah-man/js/game.js`],
  { cwd: join(ROOT, '..'), maxBuffer: 64 * 1024 * 1024 });
const AFTER_GAME = await readFile(join(ROOT, 'js', 'game.js'));
const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);
console.log(`  BEFORE  git ${BEFORE_REF}      js/game.js sha256 ${sha(BEFORE_GAME)}`);
console.log(`  AFTER   working tree      js/game.js sha256 ${sha(AFTER_GAME)}`);
if (sha(BEFORE_GAME) === sha(AFTER_GAME)) {
  console.log('  *** THE TWO SOURCES ARE THE SAME FILE — there is nothing to compare ***');
  process.exit(1);
}

const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
const BEFORE_HTML = INDEX.replace('<script src="js/game.js"></script>', '<script src="/_before-game.js"></script>');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (rel === '/_before.html') {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(BEFORE_HTML); return;
    }
    if (rel === '/_before-game.js') {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(BEFORE_GAME); return;
    }
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, protocolTimeout: 900000,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});

/* the reference phone, and the three positions this project has always judged
 * on: mid-board, the open top, and the spawn end */
const CSS_W = 377, DPR = 2.625, DEV_W = Math.round(CSS_W * DPR);
const SPOTS = [['mid', 12, 25], ['open', 12, 9], ['spawn', 12, 40]];

const SHOOT = `
window.__SHOOT = function (DEV_W, CSS_W, spots) {
  const G = window.SwoobahGame, V = G.VIEW;
  function frame(devW, col, row) {
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    V.CAM.zoom(V.CAM.zoom());
    const s = G.newGame();
    s.player.x = col * V.TILE + V.TILE / 2;
    s.player.y = row * V.TILE + V.TILE / 2;
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);                       // cuts the camera onto the player
    s.player.x = -9999; s.player.y = -9999;
    for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; }
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);                       // the board alone, at that camera
    return cv;
  }
  const out = {};
  for (const [nm, col, row] of spots) {
    const t0 = performance.now();
    const f = frame(DEV_W, col, row);
    out['_ms_' + nm] = Math.round(performance.now() - t0);
    out[nm + '-DEVICE'] = f.toDataURL('image/png');
    const small = document.createElement('canvas');
    small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
    const sx = small.getContext('2d');
    sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
    sx.drawImage(f, 0, 0, small.width, small.height);
    out[nm + '-ATSIZE377'] = small.toDataURL('image/png');
  }
  out._size = { devW: DEV_W, devH: Math.round(DEV_W * V.H / V.W), cssW: CSS_W,
                viewW: V.W, viewH: V.H, wall: V.WALL, z: V.CAM.zoom() };
  return out;
};
`;

async function run(url, tag) {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.SwoobahGame;
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast);
  }, { timeout: 30000 });
  await page.evaluate(SHOOT);
  const r = await page.evaluate((a, b, c) => window.__SHOOT(a, b, c), DEV_W, CSS_W, SPOTS);
  if (errs.length) console.log(`  ${tag} PAGE ERRORS: ${errs.join(' | ')}`);
  await page.close();
  return r;
}

const before = await run(`http://127.0.0.1:${PORT}/_before.html`, 'BEFORE');
const after = await run(`http://127.0.0.1:${PORT}/`, 'AFTER');
await browser.close();
server.close();

const rows = [];
let identical = 0;
for (const [nm] of SPOTS) {
  for (const kind of ['ATSIZE377', 'DEVICE']) {
    const k = `${nm}-${kind}`;
    const bb = Buffer.from(before[k].split(',')[1], 'base64');
    const ab = Buffer.from(after[k].split(',')[1], 'base64');
    writeFileSync(join(HERE, `DOTS-BEFORE-84628d9-${k}.png`), bb);
    writeFileSync(join(HERE, `DOTS-AFTER-${k}.png`), ab);
    const same = sha(bb) === sha(ab);
    if (same) identical++;
    rows.push([k, sha(bb), sha(ab), same ? 'IDENTICAL — THE PAIR IS A LIE' : 'differ']);
  }
}
const out = [];
const say = (s) => { out.push(s); console.log(s); };
say(`\n  frame ${after._size.devW}x${after._size.devH} device px · ${CSS_W} CSS at DPR ${DPR} · CAM_Z ${after._size.z}`);
say(`  VIEW  before ${before._size.viewW}x${before._size.viewH} WALL ${before._size.wall.toFixed(3)}` +
    `  ·  after ${after._size.viewW}x${after._size.viewH} WALL ${after._size.wall.toFixed(3)}`);
say(`  first-frame ms (bake included) before ${SPOTS.map(([n]) => before['_ms_' + n]).join('/')}` +
    `  ·  after ${SPOTS.map(([n]) => after['_ms_' + n]).join('/')}`);
say('\n  panel                 BEFORE sha256      AFTER sha256       ');
for (const r of rows) say(`  ${r[0].padEnd(20)}  ${r[1]}   ${r[2]}   ${r[3]}`);
if (before._size.viewW !== after._size.viewW || before._size.viewH !== after._size.viewH) {
  say('\n  *** THE VIEW CHANGED SIZE — the pairs are not comparable ***');
}
say(identical ? `\n  ${identical} PAIR(S) BIT-IDENTICAL` : '\n  every pair differs');
say(`\n  BEFORE js/game.js sha256 ${sha(BEFORE_GAME)}  (git ${BEFORE_REF})`);
say(`  AFTER  js/game.js sha256 ${sha(AFTER_GAME)}  (working tree)`);
writeFileSync(join(HERE, 'RENDERS.txt'), out.join('\n') + '\n');
