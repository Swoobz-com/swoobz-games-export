/* panels.mjs — THE FIVE PANELS. One frame set, no board bake, no merge.
 *
 *   CURRENT   POV_KX 1.3125  POV_KY 1.0000   what ships today
 *   A         POV_KX 1.3125  POV_KY 3.4580   match the reference's PITCH only
 *   B         POV_KX 1.3125  POV_KY 2.5000   match its cell-aspect profile
 *   C         POV_KX 1.7224  POV_KY 3.4584   match it on BOTH axes  <- Tim's pick
 *   REFERENCE characterpacman/map new.jpg
 *
 * THE CONSTANTS ARE PATCHED AT SERVE TIME, not edited. The server rewrites the
 * two `var POV_K?` lines in js/game.js as it hands the file to the page, so the
 * shipped source keeps its shipped values and this exploration cannot leave a
 * constant behind in the repo. Precedent: output/extrude/shot.mjs patches
 * POV_S_CAST by string for the same reason.
 *
 * EVERY PANEL IS THE SAME FRAME: the same mid-route tile, the same CAM_Z, the
 * same canvas, the same crop. The only thing that differs between them is the
 * two numbers. That is what makes the side-by-side a comparison rather than an
 * illustration.
 *
 *   node output/pitch/panels.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { endRatio } from './lattice.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5441);
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const REF = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\characterpacman\\map new.jpg';
mkdirSync(HERE, { recursive: true });

const CONFIGS = [
  { id: 'CURRENT', kx: 1.3125, ky: 1.0000, note: 'ships today' },
  { id: 'A', kx: 1.3125, ky: 3.4580, note: 'pitch only, current KX' },
  { id: 'B', kx: 1.3125, ky: 2.5000, note: 'aspect profile, current KX' },
  { id: 'C', kx: 1.7224, ky: 3.4584, note: 'both axes from the reference' },
];

/* ── the server, with the projection patch ────────────────────────────────── */
let PATCH = null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    let b = await readFile(f);
    if (PATCH && rel.replace(/\\/g, '/').endsWith('/js/game.js')) {
      let s = b.toString('utf8');
      const before = s;
      s = s.replace(/var POV_KX\s*=\s*[\d.]+;/, `var POV_KX     = ${PATCH.kx};`)
           .replace(/var POV_KY\s*=\s*[\d.]+;/, `var POV_KY     = ${PATCH.ky};`);
      if (s === before) throw new Error('PATCH DID NOT APPLY — the var lines moved');
      b = Buffer.from(s, 'utf8');
    }
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                         'cache-control': 'no-store' });
    res.end(b);
  } catch (e) { res.writeHead(500).end(String(e.message)); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
  protocolTimeout: 900000,
});
const out = {};
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));

  for (const cfg of CONFIGS) {
    PATCH = cfg;
    await page.goto(`http://127.0.0.1:${PORT}/?panel=${cfg.id}`, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const g = window.SwoobahGame;
      return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
    }, { timeout: 40000 });

    const R = await page.evaluate(async (want) => {
      const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
      const cv = document.querySelector('canvas');
      const S = G.state();
      S.paused = true;

      /* ── the CAST PROBE ───────────────────────────────────────────────────
       * The figure's drawn height is not a constant this file may assert: it
       * goes through povSCast AND through castSnapH, which quantises against
       * the LIVE CTM. So it is read at the instant of the call, off the same
       * transform the browser is about to use — the method session 11 used to
       * falsify "a 24px sprite draws at ~13px". */
      const ctx = cv.getContext('2d');
      const seen = [];
      const rawDraw = ctx.drawImage;
      ctx.drawImage = function (img, ...a) {
        /* castBlit's call is identifiable by its SHAPE, not by a size guess:
         *   drawImage(castImg, pose*CELL, row*CELL, CELL, CELL, x, y, dh, dh)
         * — the 9-arg form with a SQUARE source cell and a SQUARE destination.
         * Nothing else in the renderer draws a square cell out of a square
         * source. An earlier version of this probe filtered on "small source,
         * plausible dh" and picked the coin sheet, reporting a 46 CSS px figure
         * against a build whose figure is 29.5. */
        if (a.length === 8 && a[2] === a[3] && a[6] === a[7] && a[2] <= 32) {
          const t = ctx.getTransform();
          seen.push({ cell: a[2], dh: a[7], sy: t.d, sx: t.a,
                      srcW: img && img.width, srcH: img && img.height });
        }
        return rawDraw.apply(ctx, [img, ...a]);
      };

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
      /* THE SAME TILE IN EVERY PANEL. Passed in rather than recomputed, because
       * the route is identical across panels only if nothing about the camera
       * touches it — true, but "true" is not the same as "pinned". */
      const [c, r] = want || path[Math.floor(path.length * 0.55)];
      if (M.isWall(S.grid, c, r)) throw new Error('mid tile is a WALL: ' + c + ',' + r);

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
      S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
      V.CAM.zoom(1.62);
      put(c, r);
      G.render(S);                       // cold bake happens here
      seen.length = 0;
      G.render(S);                       // and this is the frame that is measured
      const shot = cv.toDataURL('image/png');

      /* which rows the window holds, and the projection's own ladder */
      const k = cv.width / V.W;
      const rows = [];
      for (let rr = 0; rr < V.ROWS; rr++) {
        const y = V.povY(rr + 0.5) * k;
        if (y >= 0 && y <= cv.height) rows.push({ r: rr, y, p: (V.povY(rr + 1) - V.povY(rr)) * k,
                                                  w: (V.povX(1, rr + 0.5) - V.povX(0, rr + 0.5)) * k });
      }
      const castSizes = {};
      /* the cast at the FAR-most and NEAR-most legal tile in frame */
      for (const [tag, rr] of [['far', rows[0].r], ['near', rows[rows.length - 1].r]]) {
        let cc = -1;
        for (let d = 0; d < V.COLS; d++) {
          for (const t of [c + d, c - d]) {
            const w = M.wrapCol(t, rr);
            if (w >= 0 && w < V.COLS && !M.isWall(S.grid, w, rr)) { cc = w; break; }
          }
          if (cc >= 0) break;
        }
        if (cc < 0) { castSizes[tag] = null; continue; }
        put(cc, rr);
        seen.length = 0;
        G.render(S);
        const best = seen.length ? seen.reduce((a, b) => (b.dh * b.sy > a.dh * a.sy ? b : a)) : null;
        castSizes[tag] = best ? { row: rr, col: cc, devPx: best.dh * best.sy,
                                  cssPx: best.dh * best.sy / (cv.width / cv.getBoundingClientRect().width),
                                  dh: best.dh, sy: best.sy, cell: best.cell,
                                  src: best.srcW + 'x' + best.srcH, candidates: seen.length } : null;
      }
      put(c, r); G.render(S);            // restore the frame that was shot

      return { shot, w: cv.width, h: cv.height, cssW: cv.getBoundingClientRect().width,
               tile: [c, r], rows: rows.length, ladder: rows,
               rFar: rows[0].r, rNear: rows[rows.length - 1].r,
               pFar: rows[0].p, pNear: rows[rows.length - 1].p,
               wFar: rows[0].w, wNear: rows[rows.length - 1].w,
               castSizes,
               yFar: rows[0].y, yNear: rows[rows.length - 1].y };
    }, out.CURRENT ? out.CURRENT.tile : null);

    /* THE COMPARABLE KY — endRatio's 20%-depth-window statistic, the one the
     * reference was measured with. The raw extreme-row ratio pNear/pFar is a
     * DIFFERENT number (2.65 where this reads 2.01) and putting it on a panel
     * beside the reference's 1.9727 would be comparing two statistics and
     * calling it a match. */
    const pitches = R.ladder.slice(1).map((q, i) => ({ y: (q.y + R.ladder[i].y) / 2, p: q.p, k: 1 }));
    const er = endRatio(pitches);
    out[cfg.id] = { ...R, cfg, frameKY: er.KY, frameKYraw: R.pNear / R.pFar, frameKX: R.wNear / R.wFar };
    writeFileSync(join(HERE, `PANEL-${cfg.id}.png`), Buffer.from(R.shot.split(',')[1], 'base64'));
    console.log(`  ${cfg.id.padEnd(8)} KX ${cfg.kx} KY ${cfg.ky}  tile (${R.tile})  ` +
      `${R.rows} rows r${R.rFar}-${R.rNear}  pitch ${R.pFar.toFixed(1)}->${R.pNear.toFixed(1)} dev px`);
    console.log(`           frame KX ${(R.wNear / R.wFar).toFixed(4)} [ref 1.4405]   ` +
      `frame KY ${er.KY.toFixed(4)} [ref 1.9727]   (raw extreme-row ratio ${(R.pNear / R.pFar).toFixed(4)})`);
    const cf = R.castSizes.far, cn = R.castSizes.near;
    console.log(`           cast  far r${cf ? cf.row : '-'} ${cf ? cf.cssPx.toFixed(1) : '?'} CSS px   ` +
      `near r${cn ? cn.row : '-'} ${cn ? cn.cssPx.toFixed(1) : '?'} CSS px   ` +
      `[floor is 24.0]  ${cf && cf.cssPx < 24 ? '<<< UNDER THE FLOOR' : ''}`);
  }
  PATCH = null;
  writeFileSync(join(HERE, 'PANEL-REFERENCE.png'), await readFile(REF));
} finally {
  await browser.close();
  server.close();
}
writeFileSync(join(HERE, 'PANELS-RESULT.json'),
  JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { ...v, shot: undefined }])), null, 2));
console.log('\n  wrote PANEL-{CURRENT,A,B,C}.png + PANEL-REFERENCE.png + PANELS-RESULT.json\n');
