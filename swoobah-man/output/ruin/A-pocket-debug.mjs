import { pathToFileURL } from 'node:url';
const src = process.argv[2];
const mod = await import(pathToFileURL(src).href);
const { W, H, LAYOUT, TUNNEL_ROWS, GATE } = mod.default;
const key = (c, r) => r * W + c;
const WALLCH = '#~';
const walls = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) walls[key(c, r)] = WALLCH.includes(LAYOUT[r][c]);
const isTun = (r) => TUNNEL_ROWS.includes(r);
const wrapCol = (c, r) => (!isTun(r) ? c : c < 0 ? W - 1 : c >= W ? 0 : c);
const isWall = (c, r) => { if (r < 0 || r >= H) return true; if (c < 0 || c >= W) return !isTun(r); return walls[key(c, r)]; };
const D = [[0, -1], [-1, 0], [0, 1], [1, 0]];
const nbrs = (c, r) => { const out = []; for (const [dc, dr] of D) { const nc = wrapCol(c + dc, r), nr = r + dr; if (nr < 0 || nr >= H) continue; if (isWall(nc, nr)) continue; out.push([nc, nr]); } return out; };
const [bc, br] = process.argv[3].split(',').map(Number);
const block = key(bc, br);
const vis = new Set([key(GATE.col, GATE.row)]);
const st = [[GATE.col, GATE.row]];
while (st.length) { const [c, r] = st.pop(); for (const [nc, nr] of nbrs(c, r)) { const k = key(nc, nr); if (k === block || vis.has(k)) continue; vis.add(k); st.push([nc, nr]); } }
let openCount = 0; for (let i = 0; i < W * H; i++) if (!walls[i]) openCount++;
const cut = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { if (walls[key(c, r)]) continue; const k = key(c, r); if (k === block) continue; if (!vis.has(k)) cut.push([c, r]); }
console.log('open total', openCount, 'reachable (excl block)', vis.size, 'cut', cut.length);
console.log(cut);
