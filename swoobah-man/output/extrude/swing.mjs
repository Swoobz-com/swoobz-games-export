/**
 * swing.mjs — WHAT THE ±15% CAST SWING ACTUALLY DOES AT WALKING SPEED.
 *
 * Tim accepted the swing (`nearer is bigger is also just correct`) and asked two
 * things confirmed: does its FLOOR still read at 377 CSS px, and does its RATE
 * read as the world pumping. Both are measured here off the renderer's own
 * `drawImage` with the live CTM — never worked out from 13 x dscale x povS,
 * because the number that reaches the screen has been through `castSnapH` and
 * that is where the interesting part is.
 *
 * ── WHY A STILL CANNOT ANSWER THE SECOND QUESTION ────────────────────────────
 *
 * `js/tables.js` BASE_PX_PER_FRAME 1.25 at 60.606 Hz on TILE 8 is 9.47 tiles a
 * second, so a 50-row board crosses in 5.28 s. Read off the continuous scale
 * that is ~5.2% of size per second — a slow, even breath, and if that were what
 * happened it would be the lesson-3 trap in a new costume: fine in a still,
 * wrong at speed.
 *
 * IT IS NOT WHAT HAPPENS, AND THE SNAP IS WHY. `castSnapH` quantises the drawn
 * cell to a whole multiple of the 24 px atlas cell, so the drawn size is a STEP
 * function of the row: flat for tens of rows, then one instantaneous rung. The
 * rate is therefore 0%/s almost everywhere and a single-frame jump at a handful
 * of row boundaries. Which of those two things it is cannot be reasoned out —
 * it depends on where the rungs fall on each device — so it is walked.
 *
 * THE WALK IS THE REAL LOOP: `G.tick(s)` with `s.player.wantDir` set, the same
 * seam the keyboard writes to, so the player is stopped by real walls and moves
 * at the real speed. A probe that teleported the player one row per sample would
 * measure the row table, not the walk.
 *
 *   node output/extrude/swing.mjs [port]        (expects serve.mjs running)
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || '5188';
const CSS_W = 377;
const PHONES = [
  { id: 'pixel7', dpr: 2.625, label: 'Pixel 7        412x915 DPR 2.625' },
  { id: 'iphone14pro', dpr: 3, label: 'iPhone 14 Pro  393x852 DPR 3' },
];

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => window.SwoobahGame && window.SwoobahGame.COIN.ready(), { timeout: 15000 });

const out = await page.evaluate(({ CSS_W, PHONES }) => {
  const G = window.SwoobahGame, M = window.SwoobahMaze, V = G.VIEW, C = window.SwoobahCast;
  const T = V.TILE;
  const R = { phones: {} };

  /* The player's own blit, isolated by its atlas ROW (0), so a hunter standing
   * nearer cannot be mistaken for him. Returns the DEVICE height of the cell. */
  const proto = CanvasRenderingContext2D.prototype, origDraw = proto.drawImage;
  let sheetW = 0, cell = 0, figH = 0;

  const measureAtlas = () => new Promise((res) => {
    const i = new Image();
    i.onload = () => {
      cell = i.height / 6; sheetW = i.width;
      const c = document.createElement('canvas');
      c.width = i.width; c.height = i.height;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(i, 0, 0);
      const d = x.getImageData(0, 0, cell, cell).data;
      let y0 = cell, y1 = -1;
      for (let p = 0; p < cell * cell; p++) {
        if (d[p * 4 + 3] < 8) continue;
        const py = (p / cell) | 0;
        if (py < y0) y0 = py; if (py > y1) y1 = py;
      }
      figH = y1 - y0 + 1;
      res();
    };
    i.src = C.src;
  });

  return measureAtlas().then(() => {
    for (const ph of PHONES) {
      const devW = Math.round(CSS_W * ph.dpr);
      const cv = document.createElement('canvas');
      cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
      const x = cv.getContext('2d', { willReadFrequently: true });
      G.__setContextsForTest(x, cv);

      const rec = { dpr: ph.dpr, devW, walks: {}, byRow: [], byRowNoSnap: [] };

      /* ── (a) THE RUNG TABLE, snapped and unsnapped ─────────────────────── */
      const cellDevAt = (col, row) => {
        const seen = [];
        proto.drawImage = function (...a) {
          if (a.length === 9 && a[3] === cell && a[4] === cell && a[2] === 0 &&
              (a[0].naturalWidth || a[0].width) === sheetW) seen.push(a[8] * this.getTransform().d);
          return origDraw.apply(this, a);
        };
        V.CAM.zoom(1.62);
        const s = G.newGame();
        s.player.x = col * T + T / 2; s.player.y = row * T + T / 2; s.player.col = col; s.player.row = row;
        s.phase = 'play';
        x.clearRect(0, 0, cv.width, cv.height); G.render(s);
        x.clearRect(0, 0, cv.width, cv.height); G.render(s);
        proto.drawImage = origDraw;
        return seen.length ? Math.max(...seen) : 0;
      };
      const wasSnap = window.SwoobahCast && G.CAST ? G.CAST.snap() : true;
      for (let r = 1; r < M.H - 1; r++) rec.byRow.push(+(cellDevAt(12, r) * figH / cell / ph.dpr).toFixed(2));
      G.CAST.snap(false);
      for (let r = 1; r < M.H - 1; r++) rec.byRowNoSnap.push(+(cellDevAt(12, r) * figH / cell / ph.dpr).toFixed(3));
      G.CAST.snap(wasSnap);

      /* ── (b) THE WALK — the real loop, real speed, real walls ──────────── */
      /* STEERED, NOT HELD. Holding one direction in a maze walks into the first
       * wall and stops: 400 frames of `down` moved the player ZERO rows and the
       * trace said "0 rung changes", which is a true statement about a player
       * standing still. The plan is now a BFS route re-solved from wherever the
       * player actually is, so the input is what a player would press and the
       * WALK is the game's own — real speed, real walls, real cornering. */
      const grid0 = M.build();
      const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? true : M.isWall(grid0, c, r);
      const route = (c0, r0, target) => {
        const prev = new Map(), seenB = new Set([c0 + ',' + r0]);
        let q = [[c0, r0]];
        while (q.length) {
          const nq = [];
          for (const [c, r] of q) {
            if (target(c, r)) {
              const path = [];
              let k = c + ',' + r;
              while (k) { const [a, b] = k.split(',').map(Number); path.push([a, b]); k = prev.get(k); }
              return path.reverse();
            }
            for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
              const c2 = c + dc, r2 = r + dr, k2 = c2 + ',' + r2;
              if (isW(c2, r2) || seenB.has(k2)) continue;
              seenB.add(k2); prev.set(k2, c + ',' + r); nq.push([c2, r2]);
            }
          }
          q = nq;
        }
        return null;
      };
      const walk = (label, frames, target) => {
        V.CAM.zoom(1.62);
        const s = G.newGame();
        s.phase = 'play';
        const trace = [];
        const seen = [];
        proto.drawImage = function (...a) {
          if (a.length === 9 && a[3] === cell && a[4] === cell && a[2] === 0 &&
              (a[0].naturalWidth || a[0].width) === sheetW) seen.push(a[8] * this.getTransform().d);
          return origDraw.apply(this, a);
        };
        let path = null, want = 'up';
        for (let f = 0; f < frames; f++) {
          if (!path || !path.length || target(s.player.col, s.player.row)) {
            path = route(s.player.col, s.player.row, target) || [];
            path.shift();
          }
          while (path.length && path[0][0] === s.player.col && path[0][1] === s.player.row) path.shift();
          if (path.length) {
            const [tc, tr] = path[0];
            want = tc > s.player.col ? 'right' : tc < s.player.col ? 'left'
                 : tr > s.player.row ? 'down' : 'up';
          }
          s.player.wantDir = want;
          G.tick(s);
          seen.length = 0;
          x.clearRect(0, 0, cv.width, cv.height);
          G.render(s);
          const dh = seen.length ? Math.max(...seen) : 0;
          trace.push({ f, row: s.player.row, col: s.player.col,
                       fig: +(dh * figH / cell / ph.dpr).toFixed(3) });
        }
        proto.drawImage = origDraw;
        /* The steps: consecutive frames where the drawn figure changed size. */
        const steps = [];
        for (let i = 1; i < trace.length; i++) {
          if (Math.abs(trace[i].fig - trace[i - 1].fig) > 0.01) {
            steps.push({ f: trace[i].f, row: trace[i].row,
                         from: trace[i - 1].fig, to: trace[i].fig,
                         pct: +(100 * (trace[i].fig / trace[i - 1].fig - 1)).toFixed(1) });
          }
        }
        const rows = trace.map((t) => t.row);
        return { frames: trace.length, rowFrom: rows[0], rowTo: rows[rows.length - 1],
                 rowsCrossed: new Set(rows).size,
                 figMin: Math.min(...trace.map((t) => t.fig)), figMax: Math.max(...trace.map((t) => t.fig)),
                 steps, stepsPerSec: +(steps.length / (trace.length / 60.606)).toFixed(3),
                 seconds: +(trace.length / 60.606).toFixed(2) };
      };
      /* SPAWN TO THE FAR NORTH EDGE and back — the longest run on the DEPTH
       * axis, which is the axis the swing is on. */
      rec.walks.northRun = walk('north', 700, (c, r) => r <= 1);
      rec.walks.southRun = walk('south', 700, (c, r) => r >= M.H - 2);
      /* THE ADVERSARIAL WALK: pace back and forth across the nearest rung
       * boundary, so it is crossed as often as the loop allows. This is the
       * worst case for "does it pump", and it is the one a straight-line probe
       * can never produce (learning 13). The boundary is read off the rung table
       * above rather than assumed, so it follows the device. */
      const rungRows = [];
      for (let i = 1; i < rec.byRow.length; i++) if (Math.abs(rec.byRow[i] - rec.byRow[i - 1]) > 0.01) rungRows.push(i + 1);
      rec.rungRows = rungRows;
      if (rungRows.length) {
        const b = rungRows[rungRows.length - 1];
        let flip = false;
        rec.walks.pace = walk('pace', 700, (c, r) => {
          const hit = flip ? r >= b + 2 : r <= b - 2;
          if (hit) flip = !flip;
          return hit;
        });
      }

      R.phones[ph.id] = rec;
    }
    R.atlas = { cell, figH };
    return R;
  });
}, { CSS_W, PHONES });

await browser.close();
writeFileSync(join(HERE, 'swing.json'), JSON.stringify(out, null, 1));

const TILES_PER_SEC = 1.25 * 60.606 / 8;
console.log('\n  THE CAST SWING — measured off the renderer, at 377 CSS px\n');
console.log(`  walking speed ${TILES_PER_SEC.toFixed(2)} tiles/s (BASE_PX_PER_FRAME 1.25 @ 60.606 Hz, TILE 8)`);
console.log(`  a 50-row crossing therefore takes ${(50 / TILES_PER_SEC).toFixed(2)} s\n`);
for (const ph of PHONES) {
  const r = out.phones[ph.id];
  console.log(`  ${ph.label}`);
  const rungs = [];
  let cur = null;
  r.byRow.forEach((v, i) => {
    const row = i + 1;
    if (!cur || Math.abs(cur.v - v) > 0.01) { cur = { v, r0: row, r1: row }; rungs.push(cur); } else cur.r1 = row;
  });
  console.log('    DRAWN (snapped)    ' + rungs.map((k) => `rows ${k.r0}-${k.r1}: ${k.v.toFixed(2)} CSS`).join('  |  '));
  const ns = r.byRowNoSnap;
  console.log(`    IF UNSNAPPED       ${Math.min(...ns).toFixed(2)} .. ${Math.max(...ns).toFixed(2)} CSS ` +
              `(${(100 * (Math.max(...ns) / Math.min(...ns) - 1)).toFixed(1)}% span, continuous)`);
  console.log(`    THE FLOOR AS DRAWN ${Math.min(...r.byRow).toFixed(2)} CSS px, on rows ${rungs[0].r0}-${rungs[0].r1} ` +
              `(${(100 * (rungs[0].r1 - rungs[0].r0 + 1) / 48).toFixed(0)}% of the board)`);
  for (const [name, w] of Object.entries(r.walks)) {
    console.log(`    walk ${name.padEnd(10)} ${w.seconds}s · rows ${w.rowFrom}->${w.rowTo} (${w.rowsCrossed} distinct) · ` +
      `figure ${w.figMin.toFixed(2)}..${w.figMax.toFixed(2)} CSS · ` +
      `${w.steps.length} rung change${w.steps.length === 1 ? '' : 's'} = ${w.stepsPerSec}/s` +
      (w.steps.length ? '  [' + w.steps.map((s) => `row ${s.row}: ${s.from.toFixed(1)}->${s.to.toFixed(1)} ${s.pct > 0 ? '+' : ''}${s.pct}%`).join(' · ') + ']' : ''));
  }
  console.log('');
}
console.log('  numbers in output/extrude/swing.json\n');
