/* _qa-stick3.mjs — DIAGNOSTIC ONLY (read-only).
 *
 * Classifies every REACHABLE frozen state by what a player can perceive:
 *   class A  the turn is dead, but some key that points at an OPEN tile frees you
 *            (you must back off first — an annoyance, and a wrong-feeling one)
 *   class B  every key that points at an OPEN tile is dead; the ONLY key that
 *            frees you points INTO A WALL, so nothing on screen tells you to
 *            press it. From the player's chair this is a freeze.
 * Also measures the off-centreline drift ("doesn't fit the map").
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const load = (f) => { new Function(readFileSync(join(here, 'js', f), 'utf8')).call(globalThis) }
for (const f of ['tables.js', 'maze.js', 'entities.js', 'math.js', 'round.js', 'game.js']) load(f)

const M = globalThis.SwoobahMaze
const E = globalThis.SwoobahEntities
const G = globalThis.SwoobahGame
const TILE = 8, W = M.W * TILE, H = M.H * TILE
const grid = M.build()
const DIRS4 = ['up', 'left', 'down', 'right']
const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const DI = { up: 0, left: 1, down: 2, right: 3 }
const WANT = [null, 'up', 'left', 'down', 'right']
const line = (s) => console.log(s)

const step = (x, y, dir, want) => {
  const p = { x, y, col: E.tileOf(x), row: E.tileOf(y), dir, wantDir: want, acc: 0, cornerPx: 0, stall: 0 }
  E.updatePlayer(p, grid, 1)
  return p
}
const openN = (col, row, d) => {
  const nc = M.wrapCol(col + D[d][0], row), nr = row + D[d][1]
  return nr >= 0 && nr < M.H && !M.isWall(grid, nc, nr)
}

line('')
line('SWOOBAH MAN — perceivable-freeze classification   (read-only)')
line('='.repeat(78))

/* ── reachability BFS (exact at layer 1: 1 px/frame) ── */
const N = W * H * 4 * 5
const idx = (x, y, d, w) => ((y * W + x) * 4 + d) * 5 + w
const seen = new Uint8Array(N), parent = new Int32Array(N).fill(-1), via = new Int8Array(N).fill(-1)
const decode = (i) => {
  const w = i % 5, r1 = (i - w) / 5, d = r1 % 4, r2 = (r1 - d) / 4, x = r2 % W, y = (r2 - x) / W
  return { x, y, dir: DIRS4[d], want: WANT[w] }
}
const s0 = G.newGame().player
const start = idx(s0.x, s0.y, DI[s0.dir], 0)
const queue = new Int32Array(N); let qh = 0, qt = 0
seen[start] = 1; queue[qt++] = start
while (qh < qt) {
  const cur = queue[qh++], st = decode(cur)
  for (let wi = 0; wi < 5; wi++) {
    const want = wi === 0 ? st.want : WANT[wi]
    const p = step(st.x, st.y, st.dir, want)
    const ni = idx(p.x, p.y, DI[p.dir], WANT.indexOf(p.wantDir == null ? null : p.wantDir))
    if (seen[ni]) continue
    seen[ni] = 1; parent[ni] = cur; via[ni] = wi; queue[qt++] = ni
  }
}

/* ── escape test: press key K once and hold; does the player LEAVE the tile? ── */
function escapesTile(x, y, dir, key, frames = 200) {
  const p = { x, y, col: E.tileOf(x), row: E.tileOf(y), dir, wantDir: key, acc: 0, cornerPx: 0, stall: 0 }
  const c0 = p.col, r0 = p.row
  for (let f = 0; f < frames; f++) {
    E.updatePlayer(p, grid, 1)
    if (p.col !== c0 || p.row !== r0) return true
  }
  return false
}

/* ── classify every reachable state that is motionless this frame ── */
let frozenReach = 0
const classA = [], classB = []
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const col = E.tileOf(x), row = E.tileOf(y)
    if (M.isWall(grid, col, row)) continue
    for (const dir of DIRS4) {
      // a state is "resting" if holding the current heading moves nothing
      const held = step(x, y, dir, null)
      if (held.x !== x || held.y !== y) continue
      let anyReach = false
      for (let w = 0; w < 5; w++) if (seen[idx(x, y, DI[dir], w)]) { anyReach = true; break }
      if (!anyReach) continue
      frozenReach++
      const visible = DIRS4.filter((d) => openN(col, row, d))            // keys a player can SEE are open
      const worksVisible = visible.filter((d) => escapesTile(x, y, dir, d))
      const worksAny = DIRS4.filter((d) => escapesTile(x, y, dir, d))
      const rec = { x, y, col, row, dir, visible, worksVisible, worksAny,
                    off: [x % 8 - 4, y % 8 - 4] }
      if (worksVisible.length === 0) classB.push(rec)
      else if (worksVisible.length < visible.length) classA.push(rec)
    }
  }
}
line('')
line('REACHABLE RESTING STATES (holding the current heading moves nothing)')
line(`   total ................................. ${frozenReach}`)
line(`   class A — some visible exit is DEAD ... ${classA.length}`)
line(`   class B — EVERY visible exit is dead .. ${classB.length}   <-- a player sees a freeze`)

const groupTiles = (arr) => {
  const m = new Map()
  for (const r of arr) {
    const k = `(${r.col},${r.row})`
    if (!m.has(k)) m.set(k, [])
    m.get(k).push(r)
  }
  return m
}
const aT = groupTiles(classA), bT = groupTiles(classB)
line(`   class A distinct tiles: ${aT.size}   class B distinct tiles: ${bT.size}`)

line('')
line('CLASS B — every on-screen exit is dead (first 40 states)')
line('   tile      heading  offCentre   visible exits      only key that frees you')
for (const r of classB.slice(0, 40)) {
  line(`   (${String(r.col).padStart(2)},${String(r.row).padStart(2)})   ${r.dir.padEnd(7)} ` +
       `(${String(r.off[0]).padStart(2)},${String(r.off[1]).padStart(2)})     ` +
       `${r.visible.join('/').padEnd(18)} ${r.worksAny.join('/') || 'NONE'}`)
}
line('')
line('CLASS B tiles (unique):')
line('   ' + [...bT.keys()].join(' '))

line('')
line('CLASS A — the requested turn is dead, backing off is the only way (first 24)')
line('   tile      heading  offCentre   visible exits      dead exits          works')
for (const r of classA.slice(0, 24)) {
  const dead = r.visible.filter((d) => !r.worksVisible.includes(d))
  line(`   (${String(r.col).padStart(2)},${String(r.row).padStart(2)})   ${r.dir.padEnd(7)} ` +
       `(${String(r.off[0]).padStart(2)},${String(r.off[1]).padStart(2)})     ` +
       `${r.visible.join('/').padEnd(18)} ${dead.join('/').padEnd(19)} ${r.worksVisible.join('/')}`)
}
line('')
line(`CLASS A tiles (unique, ${aT.size}):`)
line('   ' + [...aT.keys()].join(' '))

/* ── shortest route from spawn into a class-B state, replayed through tick() ── */
if (classB.length) {
  let best = -1, bestLen = Infinity
  for (const r of classB) {
    for (let w = 0; w < 5; w++) {
      const i = idx(r.x, r.y, DI[r.dir], w)
      if (!seen[i]) continue
      let n = 0, c = i
      while (parent[c] >= 0) { n++; c = parent[c] }
      if (n < bestLen) { bestLen = n; best = i }
    }
  }
  const path = []
  let c = best
  while (parent[c] >= 0) { path.push(via[c]); c = parent[c] }
  path.reverse()
  const st = decode(best)
  line('')
  line('SHORTEST ROUTE FROM SPAWN INTO A CLASS-B FREEZE')
  line(`   target px(${st.x},${st.y}) tile(${E.tileOf(st.x)},${E.tileOf(st.y)}) heading ${st.dir}`)
  line(`   ${path.length} frames (${(path.length / 60.6).toFixed(1)} s), ` +
       `${path.filter((v) => v !== 0).length} key presses`)
  const presses = []
  path.forEach((wi, f) => { if (wi !== 0) presses.push(`f${f}:${WANT[wi]}`) })
  line(`   presses: ${presses.join(' ')}`)
  // replay through the REAL engine
  const s = G.newGame(); s.hunters = []
  s.round.phase = { kind: 'active' }; s.round.survived = 1e9; s.round.rung = 0
  s.round.outcome = null; s.warden = null; s.idleFrames = 0; s.phase = 'play'
  const p = s.player
  for (const wi of path) { if (wi !== 0) p.wantDir = WANT[wi]; G.tick(s) }
  line(`   replay -> px(${p.x},${p.y}) tile(${p.col},${p.row}) dir=${p.dir} want=${p.wantDir}`)
  const vis = DIRS4.filter((d) => openN(p.col, p.row, d))
  line(`   on-screen exits from that tile: ${vis.join(', ')}`)
  for (const k of vis) {
    const s2 = G.newGame(); s2.hunters = []
    s2.round.phase = { kind: 'active' }; s2.round.survived = 1e9; s2.round.rung = 0
    s2.round.outcome = null; s2.warden = null; s2.idleFrames = 0; s2.phase = 'play'
    const q = s2.player
    q.x = p.x; q.y = p.y; q.col = p.col; q.row = p.row; q.dir = p.dir; q.wantDir = k
    let moved = false
    for (let f = 0; f < 300; f++) { const bx = q.x, by = q.y; G.tick(s2); if (q.x !== bx || q.y !== by) { moved = true; break } }
    line(`     press ${k.padEnd(6)} for 300f -> ${moved ? 'moves' : 'NOTHING'}`)
  }
}

/* ── the "doesn't fit" half: reachable off-centreline positions ── */
line('')
line('OFF-CENTRELINE POSITIONS THE PLAYER CAN REACH (the "does not fit" half)')
const driftHist = new Map()
let reachablePos = new Set()
for (let i = 0; i < N; i++) {
  if (!seen[i]) continue
  const st = decode(i)
  reachablePos.add(st.y * W + st.x)
}
let corridorOff = 0, worst = 0
const worstTiles = new Map()
for (const key of reachablePos) {
  const x = key % W, y = (key - x) / W
  const col = E.tileOf(x), row = E.tileOf(y)
  const horizCorridor = openN(col, row, 'left') || openN(col, row, 'right')
  const vertCorridor = openN(col, row, 'up') || openN(col, row, 'down')
  // in a purely horizontal corridor the player should sit on y == row*8+4
  if (horizCorridor && !vertCorridor) {
    const d = Math.abs((y % 8) - 4)
    if (d > 0) { corridorOff++; if (d > worst) worst = d
      worstTiles.set(`(${col},${row})`, Math.max(worstTiles.get(`(${col},${row})`) || 0, d)) }
    driftHist.set(d, (driftHist.get(d) || 0) + 1)
  } else if (vertCorridor && !horizCorridor) {
    const d = Math.abs((x % 8) - 4)
    if (d > 0) { corridorOff++; if (d > worst) worst = d
      worstTiles.set(`(${col},${row})`, Math.max(worstTiles.get(`(${col},${row})`) || 0, d)) }
    driftHist.set(d, (driftHist.get(d) || 0) + 1)
  }
}
line(`   reachable pixel positions: ${reachablePos.size}`)
line(`   positions inside a 1-wide DEAD-STRAIGHT corridor that are off its centreline: ${corridorOff}`)
line(`   worst perpendicular offset: ${worst} px  (corridor is ${TILE} px wide; the sprite is 12 px)`)
line(`   offset histogram (0 = on the centreline): ` +
     [...driftHist.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}px:${v}`).join('  '))
line(`   worst tiles: ` + [...worstTiles.entries()].filter(([, v]) => v >= 3).slice(0, 20).map(([k, v]) => `${k}=${v}px`).join(' '))

line('')
line('='.repeat(78))
