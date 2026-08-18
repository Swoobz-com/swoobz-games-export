/* THE CONTROLS — without these, strip.mjs's numbers are decoration.
 *
 * C1  IS THE 1-3% BAKE-vs-LIVE RESIDUAL CAUSED BY PERSPECTIVE, OR IS IT THE
 *     KNOWN HALF-TEXEL SOURCE ROUNDING? Same comparison at POV_KX 1.000 — the
 *     SHIPPED projection, where `_qa-lavatex` already proves the window lands.
 *     If the residual is the same size at KX 1 as at KX 1.3125, perspective
 *     costs the bake nothing and the bake is camera-independent.
 * C2  MUST-FAIL: window the bake from a deliberately WRONG source origin (one
 *     tile off). If C1's comparison cannot show itself failing it is blind.
 * C3  MUST-FAIL: strips drawn with a 1-device-px vertical GAP. If the key-hole
 *     counter cannot see that, its "0 holes" means nothing.
 * C4  THE CAMERA SWEEP: does the bake-vs-live residual GROW with how far the
 *     camera has panned? A projected bake that is only valid from one camera
 *     position must get worse the further you pan. Eight positions.
 *
 *   node output/perspective/ctl.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5417);
const CSS_W = 377, DPR = 2.625, DEV_W = Math.round(CSS_W * DPR);

const GAME = (await readFile(join(ROOT, 'js', 'game.js'), 'utf8')).replace(/\r\n/g, '\n');
function patch(src, from, to, name) {
  const n = src.split(from).length - 1;
  if (n !== 1) throw new Error(`${name}: expected 1 site, found ${n}`);
  return src.replace(from, to);
}
const P_BLIT_FROM = '    ctx.drawImage(b.cv, sx, sy, sw, sh, 0, 0, sw, sh);';
const P_BLIT_TO =
`    var SUB = root.__STRIP_SUB | 0;
    var OFF = +root.__WIN_OFF || 0;               // C2: a WRONG window origin
    var GAP = +root.__STRIP_GAP || 0;             // C3: a deliberate strip gap
    if (SUB > 0) {
      var cxk = POV_CX * b.k, r, j, drawn = 0;
      for (r = -4; r <= ROWS; r++) {
        for (j = 0; j < SUB; j++) {
          var u0 = r + j / SUB, u1 = r + (j + 1) / SUB;
          var by0 = povY0(u0) * b.k, by1 = povY0(u1) * b.k - GAP;
          if (by0 < 0) by0 = 0;
          if (by1 > b.h) by1 = b.h;
          if (by1 <= by0) continue;
          var dy0 = by0 - sy, dy1 = by1 - sy;
          if (dy1 <= 0 || dy0 >= sh) continue;
          var uc = (u0 + u1) / 2;
          if (uc < 0) uc = 0; else if (uc > ROWS) uc = ROWS;
          var st = 1 / (1 + (POV_KX - 1) * (1 - uc / ROWS));
          ctx.drawImage(b.cv, 0, by0, b.w, by1 - by0,
                        cxk * (1 - st) - sx, dy0, b.w * st, dy1 - dy0);
          drawn++;
        }
      }
      root.__STRIP_DRAWN = drawn;
    } else {
      ctx.drawImage(b.cv, sx + OFF, sy, sw, sh, 0, 0, sw, sh);
    }`;
const P_PAT_FROM = '  function texPattern(x, img, dy) {\n    var p = x.createPattern(img, \'repeat\');';
const P_PAT_TO = '  function texPattern(x, img, dy) {\n    if (root.__NO_PATTERN) return null;\n    var p = x.createPattern(img, \'repeat\');';

function build(kx, wall) {
  let s = GAME;
  s = patch(s, 'var POV_KX     = 1.000;', `var POV_KX     = ${kx};`, 'POV_KX');
  s = patch(s, 'var POV_WALL_TILES = 0.10;', `var POV_WALL_TILES = ${wall};`, 'POV_WALL_TILES');
  s = patch(s, P_PAT_FROM, P_PAT_TO, 'texPattern');
  s = patch(s, P_BLIT_FROM, P_BLIT_TO, 'blit');
  return s;
}
const BUILDS = {
  'kx100': build('1.000', '1.15'),          // C1 control: today's flat projection
  'kx1312': build('1.3125', '1.15'),        // the restored perspective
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
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});

const KIT = `
window.__KIT = (function () {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  function mk(devW) { const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    return { cv, x: cv.getContext('2d', { willReadFrequently: true }) }; }
  function frame(o) {
    const { cv, x } = mk(o.devW);
    G.__setContextsForTest(x, cv);
    V.TEX.on(o.tex !== false);
    window.__NO_PATTERN = true;
    window.__STRIP_SUB = o.sub | 0;
    window.__WIN_OFF = +o.winOff || 0;
    window.__STRIP_GAP = +o.gap || 0;
    V.CAM.zoom(o.z);
    const s = G.newGame();
    s.player.x = o.col * V.TILE + V.TILE / 2;
    s.player.y = o.row * V.TILE + V.TILE / 2;
    for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
    G.render(s);
    s.player.x = -9999; s.player.y = -9999;
    for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; }
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    return { cv, x, w: cv.width, h: cv.height, data: x.getImageData(0, 0, cv.width, cv.height).data,
             cam: V.CAM.at() };
  }
  function diff(a, b) {
    const da = a.data, db = b.data; let n = 0, tot = 0, sum = 0, mx = 0;
    for (let i = 0; i < da.length; i += 4) {
      if (da[i + 3] < 8 && db[i + 3] < 8) continue;
      tot++;
      const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]));
      sum += d; if (d > mx) mx = d; if (d > 8) n++;
    }
    return { pct: +(100 * n / tot).toFixed(2), mean: +(sum / tot).toFixed(2), max: mx };
  }
  function keyHoles(o) {
    const f = frame(o);
    const cv = document.createElement('canvas'); cv.width = f.w; cv.height = f.h;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#12b04a'; x.fillRect(0, 0, cv.width, cv.height);
    x.drawImage(f.cv, 0, 0);
    const d = x.getImageData(0, 0, cv.width, cv.height).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 40 && d[i + 1] > 150 && d[i + 2] < 90) h++;
    return h;
  }
  return { G, V, M, frame, diff, keyHoles };
}());
`;

async function open(name) {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e && e.message || e)));
  await p.goto(`http://127.0.0.1:${PORT}/_b-${name}.html`, { waitUntil: 'load' });
  if (errs.length) { console.error(name, errs); process.exit(1); }
  await p.evaluate(KIT);
  await new Promise((r) => setTimeout(r, 500));
  return p;
}

const OUT = {};
for (const name of ['kx100', 'kx1312']) {
  const p = await open(name);
  OUT[name] = await p.evaluate(({ DEV_W }) => {
    const K = window.__KIT, V = K.V, Z = V.CAM.zoom(), M = K.M;
    const r = { sweep: [], ctlWrongWindow: null, ctlGap: null, holes0: null };
    /* C1 + C4: bake+window vs live trapezoids, across a pan of the whole board */
    for (const [col, row] of [[12, 2], [12, 9], [12, 16], [12, 25], [12, 33], [12, 40], [12, 47], [3, 30], [21, 30]]) {
      const a = K.frame({ devW: DEV_W, z: Z, col, row, tex: true, sub: 0 });
      const b = K.frame({ devW: DEV_W, z: Z, col, row, tex: false });
      r.sweep.push({ at: `${col},${row}`, cam: [+a.cam.x.toFixed(2), +a.cam.y.toFixed(2)], d: K.diff(a, b) });
    }
    /* C2 MUST-FAIL: the window read one TILE off */
    {
      const a = K.frame({ devW: DEV_W, z: Z, col: 12, row: 25, tex: true, sub: 0, winOff: Math.round(V.TILE * Z * (DEV_W / V.W)) });
      const b = K.frame({ devW: DEV_W, z: Z, col: 12, row: 25, tex: false });
      r.ctlWrongWindow = K.diff(a, b);
    }
    /* C3 MUST-FAIL: strips with a 1-device-px vertical gap */
    r.holes0 = K.keyHoles({ devW: DEV_W, z: Z, col: 12, row: 25, tex: true, sub: 1, gap: 0 });
    r.ctlGap = K.keyHoles({ devW: DEV_W, z: Z, col: 12, row: 25, tex: true, sub: 1, gap: 1 });
    return r;
  }, { DEV_W });
  await p.close();
}
await browser.close();
server.close();
writeFileSync(join(HERE, 'ctl.json'), JSON.stringify(OUT, null, 1));

console.log('\n  C1/C4 · BAKE+WINDOW vs LIVE TRAPEZOIDS, across a full pan of the board');
console.log('        (if a projected bake were valid from one camera only, this GROWS with the pan)\n');
console.log('   camera    KX 1.000 (shipped)          KX 1.3125 (perspective)');
console.log('             cam y     %>8   mean  max   cam y     %>8   mean  max');
for (let i = 0; i < OUT.kx100.sweep.length; i++) {
  const a = OUT.kx100.sweep[i], b = OUT.kx1312.sweep[i];
  console.log(`   ${a.at.padEnd(7)}  ${String(a.cam[1]).padStart(7)} ${String(a.d.pct).padStart(6)} ${String(a.d.mean).padStart(6)} ${String(a.d.max).padStart(4)}` +
              `   ${String(b.cam[1]).padStart(7)} ${String(b.d.pct).padStart(6)} ${String(b.d.mean).padStart(6)} ${String(b.d.max).padStart(4)}`);
}
console.log('\n  C2 · MUST-FAIL control — the window read ONE TILE off');
console.log(`     KX 1.000  : ${OUT.kx100.ctlWrongWindow.pct}% >8, mean ${OUT.kx100.ctlWrongWindow.mean}`);
console.log(`     KX 1.3125 : ${OUT.kx1312.ctlWrongWindow.pct}% >8, mean ${OUT.kx1312.ctlWrongWindow.mean}`);
console.log('\n  C3 · MUST-FAIL control — key-colour holes, strips with no gap vs a 1-device-px gap');
console.log(`     KX 1.000  : ${OUT.kx100.holes0} -> ${OUT.kx100.ctlGap}`);
console.log(`     KX 1.3125 : ${OUT.kx1312.holes0} -> ${OUT.kx1312.ctlGap}\n`);
