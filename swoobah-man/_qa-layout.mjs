/* LAYOUT BENCH — author, validate and SEE a candidate ruin topology before any
 * of it touches js/maze.js.
 *
 * WHY THIS EXISTS. Three separate lessons say do not hand-edit the real maze and
 * hope:
 *   • the shipped validator is BLIND to the hazard wide corridors introduce. Its
 *     dead-end walk only starts from a degree-1 tile — a 1-wide dead-end mouth.
 *     A 2-3 tile wide dead-end ROOM has no degree-1 tile anywhere in it, so it is
 *     never inspected and the board reports PASS with a trap in it. This bench
 *     carries a REGION-based dead-end check instead, and that check is the one
 *     that has to end up in maze.js.
 *   • "corridors are 2-3 wide" is a claim, and claims get measured here — the
 *     corridor-width histogram is what separates a real ruin from a lattice with
 *     ruin colours. The reference measures 1-tile walls / 2-3-tile corridors.
 *   • the gate-rush dot count and the median run MOVE with topology, and both are
 *     money-facing numbers that have to be re-derived rather than assumed.
 *
 * Usage:  node _qa-layout.mjs output/ruin/layout-draft.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const src = process.argv[2] || 'output/ruin/layout-draft.mjs';
const mod = await import(pathToFileURL(src).href);
const L = mod.default;
const { W, H, LAYOUT, TUNNEL_ROWS, GATE, SPAWN } = L;

const fail = [];
const ok = [];
const say = (cond, msg) => (cond ? ok : fail).push(msg);

// ── shape ────────────────────────────────────────────────────────────────────
say(LAYOUT.length === H, `${LAYOUT.length} rows, expected ${H}`);
LAYOUT.forEach((r, i) => say(r.length === W, `row ${i} is ${r.length} wide, expected ${W}`));

const key = (c, r) => r * W + c;
const WALLCH = '#~';                       // ~ is water: impassable, drawn as oasis
const walls = [], water = [], dots = [], power = [];
let dotCount = 0, openCount = 0;
for (let r = 0; r < H; r++) {
  for (let c = 0; c < W; c++) {
    const ch = LAYOUT[r][c];
    const i = key(c, r);
    walls[i] = WALLCH.includes(ch);
    water[i] = ch === '~';
    dots[i] = ch === '.';
    power[i] = ch === 'o';
    if (ch === '.' || ch === 'o') dotCount++;
    if (!walls[i]) openCount++;
  }
}

const isTun = (r) => TUNNEL_ROWS.includes(r);
const wrapCol = (c, r) => (!isTun(r) ? c : c < 0 ? W - 1 : c >= W ? 0 : c);
const isWall = (c, r) => {
  if (r < 0 || r >= H) return true;
  if (c < 0 || c >= W) return !isTun(r);
  return walls[key(c, r)];
};
const D = [[0, -1], [-1, 0], [0, 1], [1, 0]];
const nbrs = (c, r) => {
  const out = [];
  for (const [dc, dr] of D) {
    const nc = wrapCol(c + dc, r), nr = r + dr;
    if (nr < 0 || nr >= H) continue;
    if (isWall(nc, nr)) continue;
    out.push([nc, nr]);
  }
  return out;
};

// ── (a) connectivity from spawn ──────────────────────────────────────────────
const seen = new Set([key(SPAWN.col, SPAWN.row)]);
const stack = [[SPAWN.col, SPAWN.row]];
while (stack.length) {
  const [c, r] = stack.pop();
  for (const [nc, nr] of nbrs(c, r)) {
    const k = key(nc, nr);
    if (!seen.has(k)) { seen.add(k); stack.push([nc, nr]); }
  }
}
say(seen.size === openCount, `${openCount - seen.size} open tile(s) unreachable from spawn`);
say(!isWall(SPAWN.col, SPAWN.row), 'player spawn is a wall');
say(!isWall(GATE.col, GATE.row), 'GATE is a wall');
say(TUNNEL_ROWS.length >= 2, `only ${TUNNEL_ROWS.length} tunnel row(s), need >= 2`);
for (const r of TUNNEL_ROWS) {
  say(!isWall(0, r) && !isWall(W - 1, r), `tunnel row ${r} has a walled mouth`);
}

/* ── (b) THE DEAD-END CHECK, REGION FORM ─────────────────────────────────────
 * The shipped check walks from degree-1 tiles, which only exist in 1-wide
 * corridors. Here a dead end is a REGION property instead: remove any single
 * open tile that is an articulation point of the open graph and see whether the
 * piece that gets cut off is small. Equivalently and much cheaper: for every
 * open tile t, flood the open graph WITHOUT t from the gate; any tile that
 * becomes unreachable is behind a single choke point, and the set of them is a
 * pocket with exactly one way in. That pocket is a dead end whatever its width. */
function pockets() {
  const found = [];
  const openList = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (!walls[key(c, r)]) openList.push([c, r]);
  for (const [bc, br] of openList) {
    const block = key(bc, br);
    // flood from the gate, forbidden to pass through `block`
    const start = (GATE.col === bc && GATE.row === br) ? null : [GATE.col, GATE.row];
    if (!start) continue;
    const vis = new Set([key(start[0], start[1])]);
    const st = [start];
    while (st.length) {
      const [c, r] = st.pop();
      for (const [nc, nr] of nbrs(c, r)) {
        const k = key(nc, nr);
        if (k === block || vis.has(k)) continue;
        vis.add(k); st.push([nc, nr]);
      }
    }
    const cut = openCount - 1 - vis.size;
    if (cut > 0) found.push({ choke: [bc, br], size: cut });
  }
  return found;
}
const pk = pockets();
const worst = pk.reduce((a, b) => (b.size > (a?.size ?? -1) ? b : a), null);
say(!worst || worst.size <= 4,
  worst ? `dead-end pocket of ${worst.size} tiles behind the single choke point (${worst.choke[0]},${worst.choke[1]})` : '');

// ── (c) corridor width histogram — is this a ruin or a lattice? ──────────────
const runHist = { h: {}, v: {} };
for (let r = 0; r < H; r++) {
  let run = 0;
  for (let c = 0; c <= W; c++) {
    if (c < W && !walls[key(c, r)]) run++;
    else { if (run) runHist.h[run] = (runHist.h[run] || 0) + 1; run = 0; }
  }
}
for (let c = 0; c < W; c++) {
  let run = 0;
  for (let r = 0; r <= H; r++) {
    if (r < H && !walls[key(c, r)]) run++;
    else { if (run) runHist.v[run] = (runHist.v[run] || 0) + 1; run = 0; }
  }
}
/* The honest width metric is not the run length (a long corridor is one long
 * run) but the THICKNESS: for every open tile, how many open tiles lie in its
 * perpendicular span. Take the min of the two spans — that is how wide the
 * passage is at that tile. A 1-tile lattice scores 1 everywhere. */
const thick = {};
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
  if (walls[key(c, r)]) continue;
  let hw = 1, vw = 1;
  for (let x = c - 1; x >= 0 && !walls[key(x, r)]; x--) hw++;
  for (let x = c + 1; x < W && !walls[key(x, r)]; x++) hw++;
  for (let y = r - 1; y >= 0 && !walls[key(c, y)]; y--) vw++;
  for (let y = r + 1; y < H && !walls[key(c, y)]; y++) vw++;
  const t = Math.min(hw, vw);
  thick[t] = (thick[t] || 0) + 1;
}

// ── (d) the money-facing number: shortest spawn -> GATE route, counted in DOTS ─
function shortestDots() {
  // BFS over open tiles; cost is the number of DOTS eaten, so this is a 0-1 BFS
  const dist = new Map();
  const dq = [[SPAWN.col, SPAWN.row, 0]];
  dist.set(key(SPAWN.col, SPAWN.row), dots[key(SPAWN.col, SPAWN.row)] ? 1 : 0);
  let best = Infinity;
  // simple Dijkstra with a small priority list (board is tiny)
  const pq = [[dist.get(key(SPAWN.col, SPAWN.row)), SPAWN.col, SPAWN.row]];
  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [d, c, r] = pq.shift();
    if (d > (dist.get(key(c, r)) ?? Infinity)) continue;
    if (c === GATE.col && r === GATE.row) { best = d; break; }
    for (const [nc, nr] of nbrs(c, r)) {
      const k = key(nc, nr);
      const nd = d + (dots[k] || power[k] ? 1 : 0);
      if (nd < (dist.get(k) ?? Infinity)) { dist.set(k, nd); pq.push([nd, nc, nr]); }
    }
  }
  void dq;
  return best;
}
const rush = shortestDots();

// ── report ───────────────────────────────────────────────────────────────────
console.log(`\n  LAYOUT BENCH — ${src}\n  ${W} x ${H}   open ${openCount}   walls ${W * H - openCount}   dots ${dotCount}\n`);
console.log('  passage thickness (min of the two spans at each open tile)');
const tot = Object.values(thick).reduce((a, b) => a + b, 0);
for (const t of Object.keys(thick).map(Number).sort((a, b) => a - b)) {
  const n = thick[t], pct = (n / tot) * 100;
  console.log(`    ${String(t).padStart(2)} tile  ${String(n).padStart(4)}  ${pct.toFixed(1).padStart(5)}%  ${'#'.repeat(Math.round(pct / 2))}`);
}
console.log(`\n  shortest spawn -> GATE route: ${rush} dots`);
for (const [id, label] of [['low', 'STEADY'], ['medium', 'STANDARD'], ['high', 'STEEP'], ['extreme', 'SHEER']]) {
  const M = await import(pathToFileURL('js/math.js').href).then(() => globalThis.SwoobahMath);
  const mb = Number(M.multiplierBps(rush, id));
  console.log(`    ${label.padEnd(9)} pays ${(mb / 1e4).toFixed(3)}x   survives ${((9600 / mb) * 100).toFixed(1)}%`);
}

if (fail.filter(Boolean).length) {
  console.log('\n  FAIL');
  for (const f of fail.filter(Boolean)) console.log('    x ' + f);
} else {
  console.log('\n  ALL STRUCTURAL CHECKS PASS');
}

// ── render a top-down preview so the shape can be JUDGED, not imagined ───────
mkdirSync('output/ruin', { recursive: true });
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
const png = await p.evaluate((L2, W2, H2, gate, spawn, tun) => {
  const T = 18, c = document.createElement('canvas');
  c.width = W2 * T; c.height = H2 * T;
  const x = c.getContext('2d');
  x.fillStyle = '#e9c9a0'; x.fillRect(0, 0, c.width, c.height);      // sand
  for (let r = 0; r < H2; r++) for (let col = 0; col < W2; col++) {
    const ch = L2[r][col], px = col * T, py = r * T;
    if (ch === '#') {
      x.fillStyle = '#a8734c'; x.fillRect(px, py, T, T);
      x.fillStyle = '#c99367'; x.fillRect(px, py, T, T * 0.45);      // lit top band
    } else if (ch === '~') {
      x.fillStyle = '#3f9d94'; x.fillRect(px, py, T, T);
    } else if (ch === '.') {
      x.fillStyle = '#caa24a'; x.beginPath();
      x.arc(px + T / 2, py + T / 2, T * 0.16, 0, 7); x.fill();
    } else if (ch === 'o') {
      x.fillStyle = '#e8c25c'; x.beginPath();
      x.arc(px + T / 2, py + T / 2, T * 0.34, 0, 7); x.fill();
    }
  }
  for (const r of tun) {                                             // tunnel mouths
    x.strokeStyle = '#00f0ff'; x.lineWidth = 2;
    x.strokeRect(0.5, r * T + 0.5, c.width - 1, T - 1);
  }
  x.fillStyle = '#00f0ff'; x.fillRect(gate.col * T, gate.row * T, T, T);
  x.fillStyle = '#ff3ba7'; x.fillRect(spawn.col * T, spawn.row * T, T, T);
  x.font = 'bold 11px monospace'; x.fillStyle = '#000';
  x.fillText('GATE', gate.col * T - 8, gate.row * T - 3);
  x.fillText('SPAWN', spawn.col * T - 10, spawn.row * T + T + 10);
  return c.toDataURL('image/png');
}, LAYOUT, W, H, GATE, SPAWN, TUNNEL_ROWS);
writeFileSync('output/ruin/LAYOUT-PREVIEW.png', Buffer.from(png.split(',')[1], 'base64'));
await b.close();
console.log('\n  wrote output/ruin/LAYOUT-PREVIEW.png');
