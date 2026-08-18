/* boardshots.mjs — THE THREE POSITIONS, for Tim's phone.
 *
 * The board as it ships: POV_KX 1.7224 / POV_KY 3.4584 / CAM_Z 1.62, with the
 * cavern plate re-grained, the lip compensated, and the cast where it really
 * stands. Three positions along the real route:
 *
 *   SPAWN   row 48, where the run starts and the cast is biggest (56 CSS px)
 *   MID     0.55 of the way, the frame every measurement in this round used
 *   GATE    near row 1, the far end — where the pitch is doing the most work,
 *           the wedge is widest and the lip is thinnest
 *
 * Written twice each: ATSIZE377 (377 CSS px, the size a 393px phone hands the
 * eye — HANDOFF lesson 2, judge here) and DEVICE (1131 px, so a detail can be
 * looked at without re-shooting). Plus, per position, a 6x nearest-neighbour
 * crop of the FAR ROWS, which is where the lip either reads or does not.
 *
 * THE 6x CROP IS TAKEN OFF THE CSS-SIZE FRAME, NOT THE DEVICE BUFFER. Blowing
 * up the device buffer would show a resolution the player never gets and would
 * make the lip look better than it is. Downsample first, magnify second.
 *
 *   node output/pitch/boardshots.mjs [port]
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepo, launch, savePng } from './grab.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5512);
const CSS_W = 377;

const { server } = serveRepo(PORT);
const browser = await launch();
const meta = {};
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.SwoobahGame;
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
  }, { timeout: 40000 });

  const R = await page.evaluate(async (CSSW) => {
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

    /* THE CAST IS ON THE BOARD, because a board photographed empty is not the
     * thing being judged — the pitch changes how the crew sits in depth and
     * that is half of what these frames are for. Every tile asserted open. */
    const castNear = (c, r) => {
      const spots = [];
      for (let rad = 2; rad <= 9 && spots.length < S.hunters.length; rad++)
        for (let dr = -rad; dr <= rad && spots.length < S.hunters.length; dr++)
          for (const dc of [-rad, rad, 0]) {
            const cc = M.wrapCol(c + dc, r + dr), rr = r + dr;
            if (rr < 1 || rr >= V.ROWS - 1 || cc < 0 || cc >= V.COLS) continue;
            if (M.isWall(S.grid, cc, rr) || (cc === c && rr === r)) continue;
            if (spots.some((s2) => s2[0] === cc && s2[1] === rr)) continue;
            spots.push([cc, rr]);
          }
      S.hunters.forEach((h, i) => {
        const s2 = spots[i % spots.length];
        if (!s2) return;
        h.x = s2[0] * V.TILE + V.TILE / 2; h.y = s2[1] * V.TILE + V.TILE / 2;
        h.col = s2[0]; h.row = s2[1]; h.dir = 'up'; h.mode = 'stalk'; h.eaten = false;
      });
    };
    const put = (c, r) => {
      if (M.isWall(S.grid, c, r)) throw new Error('shot tile is a WALL: ' + c + ',' + r);
      S.round.phase = { kind: 'active' };
      S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
      S.warden = null; S.idleFrames = 0; S.phase = 'play'; S.paused = false;
      S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
      S.player.col = c; S.player.row = r; S.player.dir = 'up'; S.player.wantDir = null;
      S.player.acc = 0; S.player.cornerPx = 0;
      S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0;
      castNear(c, r);
      G.tick(S);
    };
    V.CAM.zoom(1.62);

    const SPOTS = [
      ['1-SPAWN', path[0]],
      ['2-MID', path[Math.floor(path.length * 0.55)]],
      ['3-GATE', path[path.length - 2]],
    ];
    const out = [];
    for (const [name, [c, r]] of SPOTS) {
      put(c, r);
      G.render(S);            // cold bake
      G.render(S);            // the frame that is kept
      const dev = cv.toDataURL('image/png');
      const sm = document.createElement('canvas');
      sm.width = CSSW; sm.height = Math.round(CSSW * cv.height / cv.width);
      const sx = sm.getContext('2d');
      sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      sx.drawImage(cv, 0, 0, sm.width, sm.height);
      const at = sm.toDataURL('image/png');

      /* the FAR ROWS at 6x, off the CSS frame */
      const k = cv.width / V.W, toCss = CSSW / cv.width;
      const rows = [];
      for (let rr = 0; rr < V.ROWS; rr++) {
        const y = V.povY(rr + 0.5) * k * toCss;
        if (y >= 0 && y <= sm.height) rows.push({ r: rr, y, p: (V.povY(rr + 1) - V.povY(rr)) * k * toCss });
      }
      const cropH = Math.max(24, Math.round(rows.slice(0, 6).reduce((a, q) => a + q.p, 0)));
      const Z = 6, cw = Math.min(sm.width, 150);
      const cvz = document.createElement('canvas');
      cvz.width = cw * Z; cvz.height = cropH * Z;
      const zx = cvz.getContext('2d');
      zx.imageSmoothingEnabled = false;
      zx.drawImage(sm, Math.round((sm.width - cw) / 2), Math.max(0, Math.round(rows[0].y - rows[0].p)),
                   cw, cropH, 0, 0, cw * Z, cropH * Z);
      out.push({ name, col: c, row: r, dev, at, far: cvz.toDataURL('image/png'),
                 rows: rows.length, rFar: rows[0].r, pFarCss: rows[0].p,
                 rNear: rows[rows.length - 1].r, pNearCss: rows[rows.length - 1].p,
                 cropH, cw });
    }
    return { out, devW: cv.width, devH: cv.height, cssW: CSSW };
  }, CSS_W);

  for (const s of R.out) {
    const w = (n, uri) => writeFileSync(join(HERE, n), Buffer.from(uri.split(',')[1], 'base64'));
    w(`BOARD-${s.name}-ATSIZE377.png`, s.at);
    w(`BOARD-${s.name}-DEVICE.png`, s.dev);
    w(`BOARD-${s.name}-FARROW6X.png`, s.far);
    meta[s.name] = { col: s.col, row: s.row, rows: s.rows, rFar: s.rFar, rNear: s.rNear,
                     pFarCss: s.pFarCss, pNearCss: s.pNearCss };
    console.log(`  ${s.name.padEnd(9)} tile (${s.col},${s.row})  ${s.rows} rows r${s.rFar}-${s.rNear}  ` +
      `far row ${s.pFarCss.toFixed(1)} CSS px · near row ${s.pNearCss.toFixed(1)} CSS px  ` +
      `· far crop ${s.cw}x${s.cropH} at 6x`);
  }
  console.log(`\n  ATSIZE377 ${R.cssW} px wide · DEVICE ${R.devW}x${R.devH}`);
} finally {
  await browser.close();
  server.close();
}
writeFileSync(join(HERE, 'BOARDSHOTS.json'), JSON.stringify(meta, null, 2));
console.log('  wrote BOARD-{1-SPAWN,2-MID,3-GATE}-{ATSIZE377,DEVICE,FARROW6X}.png\n');
