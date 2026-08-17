/* THE BAKE'S COST, MEASURED FAIRLY. The crust skin adds a 9-site Worley lookup
 * to every lava pixel of a 1200x2400 surface, so "it is still 7 ms" needs to be
 * a measurement rather than a hope.
 *
 * IT ALTERNATES A/B/A/B IN ONE BROWSER, and that is the whole point of the file.
 * `shoot.mjs` runs BEFORE then AFTER and reports 1300 ms against 7 ms — which is
 * not the bake, it is the first page in a cold V8 paying for the JIT of every
 * function in game.js. Whichever build goes first wins that number. Alternating
 * and dropping the first round of each is what separates the two.
 *
 *   node bakebench.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5489);
const BEFORE_REF = '0d68afb';
const BEFORE_GAME = execFileSync('git', ['show', `${BEFORE_REF}:swoobah-man/js/game.js`],
  { cwd: join(ROOT, '..'), maxBuffer: 64 * 1024 * 1024 });
const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
const BEFORE_HTML = INDEX.replace('<script src="js/game.js"></script>', '<script src="/_before-game.js"></script>');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (rel === '/_before.html') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }); res.end(BEFORE_HTML); return; }
    if (rel === '/_before-game.js') { res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' }); res.end(BEFORE_GAME); return; }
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

/* THE BAKE ALONE, forced. `VIEW.RECESS.flat(v)` drops the cached raster when the
 * value CHANGES, so flat(true) then flat(false) rebuilds the SHIPPED surface —
 * the second call is the one timed, and it is the shipping shader. */
const BENCH = `
window.__BAKE = function () {
  const G = window.SwoobahGame, V = G.VIEW;
  const cv = document.createElement('canvas');
  cv.width = 990; cv.height = 1741;
  const x = cv.getContext('2d', { willReadFrequently: true });
  G.__setContextsForTest(x, cv);
  const s = G.newGame();
  G.render(s);                                   // warm: everything cached
  const out = [];
  for (let k = 0; k < 5; k++) {
    V.RECESS.flat(true);  x.clearRect(0,0,cv.width,cv.height); G.render(s);   // drop + flat bake
    V.RECESS.flat(false);                                                     // drop again
    x.clearRect(0,0,cv.width,cv.height);
    const t0 = performance.now();
    G.render(s);                                 // THE SHIPPED BAKE + one projection
    out.push(performance.now() - t0);
  }
  return out;
};
`;

async function bake(url) {
  const p = await browser.newPage();
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => {
    const g = window.SwoobahGame;
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast);
  }, { timeout: 30000 });
  await p.evaluate(BENCH);
  const r = await p.evaluate(() => window.__BAKE());
  await p.close();
  return r;
}

const rows = { before: [], after: [] };
for (let round = 0; round < 3; round++) {
  rows.before.push(await bake(`http://127.0.0.1:${PORT}/_before.html`));
  rows.after.push(await bake(`http://127.0.0.1:${PORT}/`));
}
await browser.close();
server.close();

const med = (a) => { const v = [...a].sort((x, y) => x - y); return v[v.length >> 1]; };
console.log(`\n  THE BAKE — full 1200x2400 surface + one projection, ms, alternated A/B/A/B`);
console.log(`  round 1 is dropped from the summary: it carries the page's own JIT.\n`);
for (const k of ['before', 'after']) {
  rows[k].forEach((r, i) => console.log(`  ${k.padEnd(7)} round ${i + 1}  ${r.map((v) => v.toFixed(1).padStart(7)).join('')}`));
}
const flat = (k) => rows[k].slice(1).flat();
console.log(`\n  BEFORE (git ${BEFORE_REF})  median ${med(flat('before')).toFixed(1)} ms  over ${flat('before').length} bakes`);
console.log(`  AFTER  (working tree)  median ${med(flat('after')).toFixed(1)} ms  over ${flat('after').length} bakes`);
console.log(`  delta ${(med(flat('after')) - med(flat('before'))).toFixed(1)} ms `
  + `= ${(100 * (med(flat('after')) / med(flat('before')) - 1)).toFixed(0)}%\n`);
