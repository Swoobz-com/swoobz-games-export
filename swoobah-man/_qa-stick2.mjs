/* _qa-stick2.mjs — DIAGNOSTIC ONLY (read-only).
 *
 * Severity question: the frozen states found by _qa-stick.mjs — are they
 * "press the reverse key and you're free" annoyances, or HARD LOCKS from which
 * no key input can ever free the player?  And are the hard locks REACHABLE from
 * the real spawn by a sequence a human could actually produce?
 *
 * At layer 1 the player moves EXACTLY 1 px/frame (80% x 1.25 = 1.0), so a
 * one-pixel-per-step search with the input free to change each step is the
 * EXACT reachable set, not an approximation.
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
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' }
const DI = { up: 0, left: 1, down: 2, right: 3 }
const WANT = [null, 'up', 'left', 'down', 'right']

const line = (s) => console.log(s)
line('')
line('SWOOBAH MAN — hard-lock + reachability   (read-only)')
line('='.repeat(78))

const step = (x, y, dir, want) => {
  const p = { x, y, col: E.tileOf(x), row: E.tileOf(y), dir, wantDir: want, acc: 0, cornerPx: 0, stall: 0 }
  E.updatePlayer(p, grid, 1)
  return p
}

/* ── 1. HARD LOCKS ────────────────────────────────────────────────────────
 * dir can only be flipped to its OPPOSITE (reversal is the one direction change
 * that needs no movement). So from (x,y,dir) the player can reach headings
 * {dir, OPP[dir]} without moving. A hard lock is a position+axis where none of
 * those headings, under any key, produces a single pixel of movement. */
const hardLocks = []
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    if (M.isWall(grid, E.tileOf(x), E.tileOf(y))) continue
    for (const dir of DIRS4) {
      let free = false
      for (const d of [dir, OPP[dir]]) {
        for (const w of WANT) {
          const p = step(x, y, d, w)
          if (p.x !== x || p.y !== y) { free = true; break }
        }
        if (free) break
      }
      if (!free) hardLocks.push({ x, y, dir })
    }
  }
}
const hlKey = new Set(hardLocks.map((h) => `${h.x},${h.y},${h.dir}`))
line('')
line('1. HARD LOCKS — positions where NO key produces movement, ever')
line(`   (x,y,dir) hard-lock states: ${hardLocks.length}`)
const hlTiles = new Map()
for (const h of hardLocks) {
  const k = `(${E.tileOf(h.x)},${E.tileOf(h.y)})`
  if (!hlTiles.has(k)) hlTiles.set(k, new Set())
  hlTiles.get(k).add(`${h.dir}/${OPP[h.dir]} axis @ off(${h.x % 8 - 4},${h.y % 8 - 4})`)
}
line(`   distinct tiles containing a hard lock: ${hlTiles.size}`)
for (const [k, v] of [...hlTiles.entries()].slice(0, 30)) line(`     ${k}  ${[...v].join(' | ')}`)

/* ── 2. EXACT REACHABILITY BFS FROM SPAWN ───────────────────────────────── */
const N = W * H * 4 * 5
const idx = (x, y, d, w) => ((y * W + x) * 4 + d) * 5 + w
const seen = new Uint8Array(N)
const parent = new Int32Array(N).fill(-1)
const via = new Int8Array(N).fill(-1)

const s0 = G.newGame().player
const start = idx(s0.x, s0.y, DI[s0.dir], 0)
seen[start] = 1
let queue = new Int32Array(N), qh = 0, qt = 0
queue[qt++] = start
const decode = (i) => {
  const w = i % 5, r1 = (i - w) / 5
  const d = r1 % 4, r2 = (r1 - d) / 4
  const x = r2 % W, y = (r2 - x) / W
  return { x, y, dir: DIRS4[d], want: WANT[w] }
}
let reachedHardLock = -1
while (qh < qt) {
  const cur = queue[qh++]
  const st = decode(cur)
  if (reachedHardLock < 0 && hlKey.has(`${st.x},${st.y},${st.dir}`)) reachedHardLock = cur
  for (let wi = 0; wi < 5; wi++) {
    const want = wi === 0 ? st.want : WANT[wi]       // 0 = press nothing (hold)
    const p = step(st.x, st.y, st.dir, want)
    const ni = idx(p.x, p.y, DI[p.dir], WANT.indexOf(p.wantDir === undefined ? null : p.wantDir))
    if (seen[ni]) continue
    seen[ni] = 1; parent[ni] = cur; via[ni] = wi
    queue[qt++] = ni
  }
}
let reachableStates = 0
for (let i = 0; i < N; i++) if (seen[i]) reachableStates++
line('')
line('2. EXACT REACHABILITY FROM SPAWN (1 px/frame == layer-1 player speed)')
line(`   reachable (x,y,dir,wantDir) states: ${reachableStates.toLocaleString()} of ${N.toLocaleString()}`)
const reachableHL = hardLocks.filter((h) => {
  for (let w = 0; w < 5; w++) if (seen[idx(h.x, h.y, DI[h.dir], w)]) return true
  return false
})
line(`   HARD LOCKS REACHABLE FROM SPAWN: ${reachableHL.length} of ${hardLocks.length}`)
for (const h of reachableHL.slice(0, 20)) {
  line(`     px(${h.x},${h.y}) tile(${E.tileOf(h.x)},${E.tileOf(h.y)}) heading ${h.dir} ` +
       `offCentre(${h.x % 8 - 4},${h.y % 8 - 4})`)
}

/* ── 3. SHORTEST INPUT SEQUENCE TO A HARD LOCK, then REPLAY it through the
 *      REAL engine tick() to prove it is not an artefact of the search. ─── */
if (reachedHardLock >= 0) {
  const path = []
  let cur = reachedHardLock
  while (parent[cur] >= 0) { path.push(via[cur]); cur = parent[cur] }
  path.reverse()
  const st = decode(reachedHardLock)
  line('')
  line('3. SHORTEST ROUTE FROM SPAWN INTO A HARD LOCK')
  line(`   target: px(${st.x},${st.y}) tile(${E.tileOf(st.x)},${E.tileOf(st.y)}) heading ${st.dir}`)
  line(`   frames from spawn: ${path.length}  (${(path.length / 60.6).toFixed(1)} s of play)`)
  // compress into human key presses
  const presses = []
  path.forEach((wi, f) => { if (wi !== 0) presses.push(`f${f}:${WANT[wi]}`) })
  line(`   key presses (${presses.length} total): ${presses.slice(0, 40).join(' ')}${presses.length > 40 ? ' …' : ''}`)

  // REPLAY through the real tick()
  const s = G.newGame(); s.hunters = []
  s.round.phase = { kind: 'active' }; s.round.survived = 1e9; s.round.rung = 0
  s.round.outcome = null; s.warden = null; s.idleFrames = 0; s.phase = 'play'
  const p = s.player
  for (const wi of path) { if (wi !== 0) p.wantDir = WANT[wi]; G.tick(s) }
  line(`   replay landed at px(${p.x},${p.y}) tile(${p.col},${p.row}) dir=${p.dir} want=${p.wantDir}`)
  // now hammer every key for 10 s and see if anything ever moves
  let moved = 0
  for (let f = 0; f < 600; f++) {
    p.wantDir = DIRS4[f % 4]
    const bx = p.x, by = p.y
    G.tick(s)
    if (p.x !== bx || p.y !== by) moved++
  }
  line(`   then 600 frames (10 s) cycling ALL FOUR keys: player moved on ${moved} frames`)
  line(`   -> ${moved === 0 ? '*** HARD LOCK CONFIRMED: the run is unrecoverable ***' : 'escapable'}`)
  line(`   idle timer: round auto-cash-out fires at ${Math.round(30 * 60.60606)} frames (30 s) of not eating`)
}

/* ── 4. THE PLAIN-ENGLISH REPRO a human can follow ────────────────────── */
line('')
line('4. PLAIN REPRO — hold one direction, then one key press')
function plain(label, col, row, hold, holdFrames, press, pressFrames) {
  const s = G.newGame(); s.hunters = []
  s.round.phase = { kind: 'active' }; s.round.survived = 1e9; s.round.rung = 0
  s.round.outcome = null; s.warden = null; s.idleFrames = 0; s.phase = 'play'
  const p = s.player
  p.x = E.centreOf(col); p.y = E.centreOf(row); p.col = col; p.row = row
  p.dir = hold; p.wantDir = hold
  for (let f = 0; f < holdFrames; f++) G.tick(s)
  const rest = { x: p.x, y: p.y, col: p.col, row: p.row }
  p.wantDir = press
  let firstMove = -1
  for (let f = 0; f < pressFrames; f++) { const bx = p.x, by = p.y; G.tick(s); if ((p.x !== bx || p.y !== by) && firstMove < 0) firstMove = f }
  // then try every other key
  const escapes = []
  for (const k of DIRS4) {
    const s2 = G.newGame(); s2.hunters = []
    s2.round.phase = { kind: 'active' }; s2.round.survived = 1e9; s2.round.rung = 0
    s2.round.outcome = null; s2.warden = null; s2.idleFrames = 0; s2.phase = 'play'
    const q = s2.player
    q.x = rest.x; q.y = rest.y; q.col = rest.col; q.row = rest.row; q.dir = hold; q.wantDir = k
    let m = false
    for (let f = 0; f < 90; f++) { const bx = q.x, by = q.y; G.tick(s2); if (q.x !== bx || q.y !== by) { m = true; break } }
    if (m) escapes.push(k)
  }
  line(`   ${label}`)
  line(`     came to rest at tile (${rest.col},${rest.row}) px(${rest.x},${rest.y}) heading ${hold}`)
  line(`     press ${press}: ${firstMove < 0 ? 'NOTHING for ' + pressFrames + ' frames' : 'moved on frame ' + firstMove}`)
  line(`     keys that DO free the player: ${escapes.length ? escapes.join(', ') : '*** NONE — HARD LOCK ***'}`)
}
plain('P1  hold LEFT along row 5 to the west wall, then press UP', 10, 5, 'left', 250, 'up', 240)
plain('P2  hold UP along column 1 to the top avenue, then press RIGHT', 1, 10, 'up', 300, 'right', 240)
plain('P3  hold UP along column 12 into row 1, then press LEFT', 12, 5, 'up', 300, 'left', 240)
plain('P4  hold UP along column 26 into row 1, then press LEFT', 26, 5, 'up', 300, 'left', 240)
plain('P5  hold LEFT along row 13 to the west wall, then press UP', 8, 13, 'left', 300, 'up', 240)
plain('P6  hold UP along column 5 into row 5, then press LEFT', 5, 8, 'up', 300, 'left', 240)

line('')
line('='.repeat(78))
