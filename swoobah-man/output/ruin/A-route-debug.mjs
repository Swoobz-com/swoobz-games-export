import { pathToFileURL } from 'node:url';
const src = process.argv[2];
const mod = await import(pathToFileURL(src).href);
const { W, H, LAYOUT, TUNNEL_ROWS, GATE, SPAWN } = mod.default;
const key = (c, r) => r * W + c;
const WALLCH = '#~';
const walls = [], dots = [], power = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
  const ch = LAYOUT[r][c]; const i = key(c, r);
  walls[i] = WALLCH.includes(ch); dots[i] = ch === '.'; power[i] = ch === 'o';
}
const isTun = (r) => TUNNEL_ROWS.includes(r);
const wrapCol = (c, r) => (!isTun(r) ? c : c < 0 ? W - 1 : c >= W ? 0 : c);
const isWall = (c, r) => { if (r < 0 || r >= H) return true; if (c < 0 || c >= W) return !isTun(r); return walls[key(c, r)]; };
const D = [[0, -1], [-1, 0], [0, 1], [1, 0]];
const nbrs = (c, r) => { const out = []; for (const [dc, dr] of D) { const nc = wrapCol(c + dc, r), nr = r + dr; if (nr < 0 || nr >= H) continue; if (isWall(nc, nr)) continue; out.push([nc, nr]); } return out; };
const dist = new Map(); const prev = new Map();
const startK = key(SPAWN.col, SPAWN.row);
dist.set(startK, dots[startK] ? 1 : 0);
const pq = [[dist.get(startK), SPAWN.col, SPAWN.row]];
while (pq.length) {
  pq.sort((a, b) => a[0] - b[0]);
  const [d, c, r] = pq.shift();
  if (d > (dist.get(key(c, r)) ?? Infinity)) continue;
  if (c === GATE.col && r === GATE.row) break;
  for (const [nc, nr] of nbrs(c, r)) {
    const k = key(nc, nr);
    const nd = d + (dots[k] || power[k] ? 1 : 0);
    if (nd < (dist.get(k) ?? Infinity)) { dist.set(k, nd); prev.set(k, [c, r]); pq.push([nd, nc, nr]); }
  }
}
let cur = [GATE.col, GATE.row]; const path = [cur];
while (!(cur[0] === SPAWN.col && cur[1] === SPAWN.row)) {
  const p = prev.get(key(cur[0], cur[1]));
  if (!p) { console.log('no path found back'); break; }
  path.push(p); cur = p;
}
path.reverse();
console.log('path length (tiles):', path.length, 'dot cost:', dist.get(key(GATE.col, GATE.row)));
console.log(path.map(([c, r]) => `(${c},${r})${dots[key(c,r)] ? '*' : ''}`).join(' -> '));
