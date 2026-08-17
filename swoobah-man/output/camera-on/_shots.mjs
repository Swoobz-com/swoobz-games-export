/* THE PICTURES — camera ON at 1.62, the white-hot palette, the GATE beacon at
 * three distances, and the Warden's bolt.
 *
 * EVERY SHOT IS WRITTEN TWICE: `-ATSIZE` is 377 x 647, the CSS box a 393px
 * iPhone actually hands the eye, and `-DEVICE` is 1131 x 1942, the true backing
 * store. HANDOFF lesson 2 is absolute — judge on the ATSIZE files. The device
 * files exist so a detail can be looked at without re-shooting.
 *
 *   node output/camera-on/_shots.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = HERE;
const PORT = Number(process.argv[2] || 5414);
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
  headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport(PHONE);
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
}, { timeout: 20000 });
await new Promise((r) => setTimeout(r, 400));

const R = await page.evaluate(async () => {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze, T = window.SwoobahTables;
  const cv = document.querySelector('canvas');
  const S = G.state();
  S.paused = true;
  const box = cv.getBoundingClientRect();
  const shots = {}, notes = {};

  const D4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function routeToGate() {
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
    const path = []; let cur = [goal.col, goal.row];
    while (cur) { path.push(cur); const p = prev.get(key(cur[0], cur[1])); cur = p || null; }
    return path.reverse();
  }
  function arm() {
    S.round.phase = { kind: 'active' };
    S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
    S.warden = null; S.idleFrames = 0; S.phase = 'play'; S.paused = false;
  }
  function put(c, r, dir) {
    if (M.isWall(S.grid, c, r)) throw new Error('shots: tile ' + c + ',' + r + ' is a WALL');
    S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
    S.player.col = c; S.player.row = r; S.player.dir = dir || 'up'; S.player.wantDir = null;
    S.player.acc = 0; S.player.cornerPx = 0;
    S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0; S.idleFrames = 0;
    G.tick(S);
  }
  /** Stand the five hunters somewhere legal and near, so the frame is a GAME and
   *  not an empty corridor. Every tile is asserted open (HANDOFF lesson 4). */
  function castNear(c, r) {
    const spots = [];
    for (let rad = 2; rad <= 8 && spots.length < S.hunters.length; rad++) {
      for (let dr = -rad; dr <= rad && spots.length < S.hunters.length; dr++) {
        for (const dc of [-rad, rad, 0]) {
          const cc = c + dc, rr = r + dr;
          if (cc < 1 || cc >= V.COLS - 1 || rr < 1 || rr >= V.ROWS - 1) continue;
          if (M.isWall(S.grid, cc, rr)) continue;
          if (cc === c && rr === r) continue;
          if (spots.some((s2) => s2[0] === cc && s2[1] === rr)) continue;
          spots.push([cc, rr]);
          if (spots.length >= S.hunters.length) break;
        }
      }
    }
    S.hunters.forEach((h, i) => {
      const s2 = spots[i % spots.length];
      h.x = s2[0] * V.TILE + V.TILE / 2; h.y = s2[1] * V.TILE + V.TILE / 2;
      h.col = s2[0]; h.row = s2[1]; h.dir = 'up'; h.mode = 'stalk'; h.eaten = false;
    });
  }
  const grab = (name) => {
    shots[name + '-DEVICE'] = cv.toDataURL('image/png');
    const sm = document.createElement('canvas');
    sm.width = Math.round(box.width); sm.height = Math.round(box.height);
    const sx = sm.getContext('2d');
    sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
    sx.drawImage(cv, 0, 0, sm.width, sm.height);
    shots[name + '-ATSIZE'] = sm.toDataURL('image/png');
  };

  V.CAM.zoom(1.62);
  const path = routeToGate();

  /* 1 — THE BOARD, mid-run, cast on it */
  {
    const [c, r] = path[Math.floor(path.length * 0.55)];
    arm(); put(c, r); castNear(c, r); G.render(S);
    grab('01-BOARD-z1.62');
    notes.board = { col: c, row: r, beacon: !!G.gateBeacon(S) };
  }

  /* 2,3,4 — THE GATE BEACON at three distances. FAR is the spawn, MID is the
   * middle of the route, ARRIVED is the frame the arch itself is on screen. */
  const stops = [
    ['02-GATE-far', 0],
    ['03-GATE-mid', Math.floor(path.length * 0.55)],
  ];
  {
    /* ARRIVED = the first tile on the route from which the GATE tile projects
     * inside the canvas — i.e. where the beacon hands over to the arch. */
    let arrived = path.length - 1;
    for (let i = 0; i < path.length; i++) {
      arm(); put(path[i][0], path[i][1]);
      const cell = V.cell(M.GATE.col, M.GATE.row);
      if (cell.cx >= 0 && cell.cx <= V.W && cell.cy >= 0 && cell.cy <= V.H) { arrived = i; break; }
    }
    stops.push(['04-GATE-arrived', arrived]);
  }
  for (const [name, i] of stops) {
    const [c, r] = path[i];
    arm(); put(c, r); castNear(c, r); G.render(S);
    const b = G.gateBeacon(S);
    grab(name);
    notes[name] = { col: c, row: r, routeIdx: i,
                    beacon: b ? { x: +b.x.toFixed(1), y: +b.y.toFixed(1), r: +b.r.toFixed(1),
                                  a: +b.a.toFixed(3), dist: +b.dist.toFixed(1) } : null };
  }

  /* 5,6 — THE WARDEN'S BOLT: the frame it enters, and mid-flight. */
  {
    const [c, r] = path[Math.floor(path.length * 0.45)];
    arm(); put(c, r); castNear(c, r);
    const sp = G.pursuerSpawn(S.player.x, S.player.y);
    S.warden = { col: S.player.col, row: S.player.row, start: S.frame,
                 run: { x0: sp.x, y0: sp.y, x1: S.player.x, y1: S.player.y } };
    S.phase = 'dying';
    const en = G.boltDrawEntry(S.warden.run);
    for (const [name, e] of [['05-WARDEN-entry', G.DEATH.LOCK_AT + 3],
                             ['06-WARDEN-midflight', G.DEATH.LOCK_AT + Math.round(G.DEATH.RUN_F * 0.45)]]) {
      S.deathFrames = G.DEATH.TOTAL_F - e;
      G.render(S);
      grab(name);
    }
    notes.warden = {
      tile: [c, r], spawnBoard: [+sp.x.toFixed(1), +sp.y.toFixed(1)],
      spawnScreen: [+en.spawn.x.toFixed(1), +en.spawn.y.toFixed(1)],
      entryScreen: [+en.x.toFixed(1), +en.y.toFixed(1)],
      entryT: +en.t.toFixed(4), clipped: en.clipped,
      canvas: [V.W, +V.H.toFixed(1)],
    };
    S.warden = null; S.phase = 'play';
  }

  /* 7 — THE OFF SWITCH, for comparison at the same size */
  {
    V.CAM.zoom(1);
    const [c, r] = path[Math.floor(path.length * 0.55)];
    arm(); put(c, r); castNear(c, r); G.render(S);
    grab('07-CONTROL-z1.00-camera-off');
    V.CAM.zoom(1.62);
  }
  S.paused = true;
  return { shots, notes, css: [Math.round(box.width), Math.round(box.height)],
           dev: [cv.width, cv.height] };
});

mkdirSync(OUT, { recursive: true });
const written = [];
for (const [k, v] of Object.entries(R.shots)) {
  const p = join(OUT, k + '.png');
  writeFileSync(p, Buffer.from(v.split(',')[1], 'base64'));
  written.push(p);
}
/* and the WHOLE PAGE at phone size — the chassis is where retiring cyan costs
 * the most (the wordmark, the selected chip, the CTA and the focus ring all ran
 * on volt), and that cannot be judged on a canvas crop.
 *
 * UNPAUSED FIRST. The evaluate above leaves the engine paused, and drawOverlays
 * answers that with a PAUSED plate across the board — a render of the pause
 * banner is not a render of the game. */
await page.evaluate(() => {
  const G = window.SwoobahGame, S = G.state();
  S.round.phase = { kind: 'active' };
  S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
  S.warden = null; S.phase = 'play'; S.paused = false;
});
await new Promise((r) => setTimeout(r, 120));
{
  const p = join(OUT, '08-CHASSIS-full-ATSIZE.png');
  await page.screenshot({ path: p, captureBeyondViewport: false });
  written.push(p);
}
await browser.close(); server.close();

console.log();
console.log(`  camera-on renders — CSS ${R.css.join(' x ')} (judge on these) · device ${R.dev.join(' x ')}`);
console.log('  ' + JSON.stringify(R.notes, null, 2).split('\n').join('\n  '));
console.log();
for (const p of written.sort()) console.log('  ' + p);
console.log();
