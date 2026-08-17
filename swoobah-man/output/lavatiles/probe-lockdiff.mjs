/* probe-lockdiff.mjs — WHERE the "gate is barred" check's pixels are.
 *
 * `_qa-followcam.mjs`'s lock check does not read `gateBeacon()`. It renders the
 * frame with `round.phase.kind` 'active' and again with 'bet-entry', counts the
 * device pixels that differ, and calls > 2000 "the light is LIT". Turning the
 * lava tiles on takes that count over 2000 at and after the lock frame, where
 * the beacon is provably not drawn (drawGateGlow returns on runLocked).
 *
 * So: same frame, same states, TEX on and off — and report WHERE the differing
 * pixels are, not just how many. A count cannot tell you whether the light came
 * back on or whether something else in the frame started responding to a state
 * it always responded to.
 *
 *   node output/lavatiles/probe-lockdiff.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5373);
const PHONE = { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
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
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport(PHONE);
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && g.VIEW.TEX && g.VIEW.TEX.ready());
}, { timeout: 20000 });

const R = await page.evaluate(() => {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze, T = window.SwoobahTables;
  const cv = document.querySelector('canvas');
  const px = cv.getContext('2d');
  const S = G.state();
  S.paused = true;
  const Z = V.CAM.zoom();

  /* transcribed from _qa-followcam.mjs */
  const D4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const routeToGate = () => {
    const key = (c, r) => r * V.COLS + c;
    const start = M.PLAYER_SPAWN, goal = M.GATE;
    const prev = new Map([[key(start.col, start.row), null]]);
    const q = [[start.col, start.row]];
    while (q.length) {
      const [c, r] = q.shift();
      if (c === goal.col && r === goal.row) break;
      for (const d of Object.keys(D4)) {
        const nc = M.wrapCol(c + D4[d][0], r), nr = r + D4[d][1];
        if (nr < 0 || nr >= V.ROWS || M.isWall(S.grid, nc, nr) || prev.has(key(nc, nr))) continue;
        prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
      }
    }
    let cur = key(goal.col, goal.row);
    if (!prev.has(cur)) return [];
    const path = [];
    while (cur !== null) { path.push([cur % V.COLS, Math.floor(cur / V.COLS)]);
      const p = prev.get(cur); cur = p ? key(p[0], p[1]) : null; }
    return path.reverse();
  };
  const arm = () => { S.round.phase = { kind: 'active' }; S.round.survived = 1e9;
    S.round.rung = 0; S.round.outcome = null; S.warden = null; S.idleFrames = 0; S.phase = 'play'; };
  const put = (c, r) => { S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
    S.player.col = c; S.player.row = r; S.player.wantDir = null;
    S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0; S.idleFrames = 0; G.tick(S); };

  V.CAM.zoom(Z);
  const path = routeToGate();
  let hot = null;
  for (const [c, r] of path) {
    V.CAM.zoom(Z); arm(); put(c, r);
    const b = G.gateBeacon(S);
    if (b && (!hot || b.a > hot.a)) hot = { col: c, row: r, a: b.a };
  }

  const run = (tex, e) => {
    V.TEX.on(tex);
    V.CAM.zoom(Z); arm(); put(hot.col, hot.row);
    const sp = G.pursuerSpawn(S.player.x, S.player.y);
    S.warden = { col: S.player.col, row: S.player.row, start: S.frame,
                 run: { x0: sp.x, y0: sp.y, x1: S.player.x, y1: S.player.y } };
    S.phase = 'dying';
    S.deathFrames = G.DEATH.TOTAL_F - e;
    const beaconDrawn = !!G.gateBeacon(S);
    S.paused = false; G.render(S); S.paused = true;
    const a = px.getImageData(0, 0, cv.width, cv.height).data;
    const keep = S.round.phase;
    S.round.phase = { kind: 'bet-entry' };
    S.paused = false; G.render(S); S.paused = true;
    const b = px.getImageData(0, 0, cv.width, cv.height).data;
    S.round.phase = keep;
    let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, peak = 0;
    const band = V.banner(2), k = V.scale();
    let inBanner = 0, outBanner = 0;
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
      const i = (y * cv.width + x) * 4;
      const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      if (!d) continue;
      n++; if (d > peak) peak = d;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      const ly = y / k;
      (ly >= band.y0 - 8 && ly <= band.y1 + 8) ? inBanner++ : outBanner++;
    }
    return { tex, e, n, peak, beaconDrawn, box: [x0, y0, x1, y1],
             inBanner, outBanner,
             bannerBox: [Math.round(band.y0 * k), Math.round(band.y1 * k)],
             canvas: [cv.width, cv.height] };
  };

  const L = G.DEATH.LOCK_AT;
  const rows = [];
  for (const tex of [false, true]) for (const e of [L - 1, L, L + 12]) rows.push(run(tex, e));

  /* ── AND THE COIN THE BEACON COSTS THE MOST ─────────────────────────────
   * followcam reports "worst loss of separation 7.67% at tile 13,4" and gates at
   * 5%. That is a RATIO of two renders of the same board, so the texture cancels
   * out of it — unless the texture changed the coin's own local background,
   * which is exactly what a textured causeway does and a flat one cannot. So
   * read the two ingredients directly: the coin's face, and the ring of surface
   * around it, with the beacon and without. */
  const coinAt = (tex, wantC, wantR) => {
    V.TEX.on(tex);
    V.CAM.zoom(Z); arm(); put(hot.col, hot.row);
    S.frame = 0;
    const k = V.scale();
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const sample = (kind) => {
      S.round.phase = { kind: kind };
      S.phase = 'play';
      S.paused = false; G.render(S); S.paused = true;
      const d = px.getImageData(0, 0, cv.width, cv.height).data;
      const at = (x, y) => {
        const ix = Math.round(x), iy = Math.round(y);
        if (ix < 0 || iy < 0 || ix >= cv.width || iy >= cv.height) return null;
        const i = (iy * cv.width + ix) * 4;
        return 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
      };
      const rad = V.COIN_R * V.povS(0) * k;
      const cell = V.cell(wantC, wantR);
      const cx = cell.cx * k, cy = cell.cy * k;
      const face = [], ring = [];
      for (let dy = -rad; dy <= rad; dy += 1) for (let dx = -rad; dx <= rad; dx += 1) {
        if (dx * dx + dy * dy > rad * rad * 0.81) continue;
        const v = at(cx + dx, cy + dy); if (v !== null) face.push(v);
      }
      for (let a = 0; a < 24; a++) {
        const th = a * Math.PI / 12;
        const v = at(cx + rad * 1.95 * Math.cos(th), cy + rad * 1.95 * Math.sin(th));
        if (v !== null) ring.push(v);
      }
      face.sort((x, y) => x - y); ring.sort((x, y) => x - y);
      const litV = face[Math.floor(face.length * 0.85)];
      const bg = ring[Math.floor(ring.length / 2)];
      return { lit: +litV.toFixed(5), bg: +bg.toFixed(5),
               ringSpread: +(ring[ring.length - 1] - ring[0]).toFixed(5),
               sep: +((Math.max(litV, bg) + 0.05) / (Math.min(litV, bg) + 0.05)).toFixed(4) };
    };
    const on = sample('active'), off = sample('bet-entry');
    return { tex, on, off, drop: +(100 * (1 - on.sep / off.sep)).toFixed(2) };
  };
  const coin = [coinAt(false, 13, 4), coinAt(true, 13, 4)];

  V.TEX.on(true);
  return { hot, L, rows, coin };
});

await browser.close();
server.close();

console.log(`hottest beacon tile ${R.hot.col},${R.hot.row} (alpha ${R.hot.a.toFixed(3)}) · DEATH.LOCK_AT ${R.L}`);
console.log('the followcam lock check calls n > 2000 "LIT"\n');
console.log('  TEX   death-e   beacon?  differing px   peak   bbox (device px)            in banner / outside');
for (const r of R.rows) {
  console.log(`  ${String(r.tex).padEnd(6)}${String(r.e).padEnd(9)}${String(r.beaconDrawn).padEnd(9)}` +
    `${String(r.n).padEnd(15)}${String(r.peak).padEnd(7)}` +
    `${JSON.stringify(r.box).padEnd(27)}${r.inBanner} / ${r.outBanner}`);
}
console.log(`\ncanvas ${R.rows[0].canvas.join('x')} · the banner plate spans device y ${R.rows[0].bannerBox.join('..')}`);

console.log('\nTHE COIN THE BEACON COSTS THE MOST — tile 13,4, the tile followcam names');
console.log('  TEX     beacon   coin face L   ring (surface) L   ring spread   sep      loss');
for (const c of R.coin) {
  for (const [nm, v] of [['on', c.on], ['off', c.off]]) {
    console.log(`  ${String(c.tex).padEnd(8)}${nm.padEnd(9)}${String(v.lit).padEnd(14)}${String(v.bg).padEnd(19)}` +
      `${String(v.ringSpread).padEnd(14)}${String(v.sep).padEnd(9)}${nm === 'on' ? c.drop + '%' : ''}`);
  }
}
