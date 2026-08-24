/* _qa-feel.mjs — DIAGNOSTIC ONLY (read-only).
 *   node _qa-feel.mjs [path/to/entities.js]
 *
 * Answers the two questions the cornering fix has to answer for a PLAYER:
 *   A. is REVERSING still legal at any time, from every wall stop? (hard rule)
 *   B. does the CORNER CUT still pay? — the doubled displacement is the only
 *      thing that saves you from layer-21 hunters, which are permanently faster.
 * Measured per legal turn offset, so a change in the PRE half would show up.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const entPath = process.argv[2] || join(here, 'js', 'entities.js')
const load = (p) => { new Function(readFileSync(p, 'utf8')).call(globalThis) }
load(join(here, 'js', 'tables.js'))
load(join(here, 'js', 'maze.js'))
load(entPath)

const M = globalThis.SwoobahMaze
const E = globalThis.SwoobahEntities
const grid = M.build()
const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const PERP = { up: ['left', 'right'], down: ['left', 'right'], left: ['up', 'down'], right: ['up', 'down'] }
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' }
const isOpen = (c, r) => r >= 0 && r < M.H && !M.isWall(grid, M.wrapCol(c, r), r)
const mk = (c, r, dir) => ({ x: E.centreOf(c), y: E.centreOf(r), col: c, row: r, dir, wantDir: null, acc: 0, cornerPx: 0, stall: 0 })
const step = (p, n) => { for (let i = 0; i < n; i++) E.updatePlayer(p, grid, 1) }

console.log(`\nentities.js under test: ${entPath}`)

// ── A. REVERSAL, from every wall stop on the board ────────────────────────────
let revCases = 0, revStuck = 0
for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
  if (M.isWall(grid, c, r)) continue
  for (const h of ['up', 'left', 'down', 'right']) {
    if (isOpen(c + STEP[h][0], r + STEP[h][1])) continue          // not a wall stop
    if (!isOpen(c + STEP[OPP[h]][0], r + STEP[OPP[h]][1])) continue
    revCases++
    const p = mk(c, r, h); step(p, 12)
    const x0 = p.x, y0 = p.y
    p.wantDir = OPP[h]; step(p, 20)
    if (Math.abs(p.x - x0) + Math.abs(p.y - y0) === 0) revStuck++
  }
}
console.log(`\n  A. REVERSAL is legal at any time`)
console.log(`     ${revCases} wall stops with an open reverse — ${revCases - revStuck} reverse, ${revStuck} stuck`)

// ── B. THE CORNER CUT: displacement through a corner, per turn offset ────────
/* A clean 4-way junction, approached along a corridor. Issue the turn when the
 * player is `k` px from the tile centre and count TOTAL displacement over a
 * fixed frame budget. More displacement than a straight run == the cut paid. */
let junction = null
for (let r = 1; r < M.H - 1 && !junction; r++) {
  for (let c = 1; c < M.W - 1 && !junction; c++) {
    if (M.isWall(grid, c, r)) continue
    const n = ['up', 'down', 'left', 'right'].filter((d) => isOpen(c + STEP[d][0], r + STEP[d][1]))
    if (n.length === 4) junction = { c, r }
  }
}
console.log(`\n  B. THE CORNER CUT at the 4-way junction (${junction.c},${junction.r}), 40-frame budget`)
console.log(`     turn issued k px BEFORE the centre (k<0 = already past it)`)
console.log(`     ${'heading'.padEnd(9)}${'turn'.padEnd(8)}` + [4, 3, 2, 1, 0, -1, -2, -3, -4].map((k) => String(k).padStart(5)).join(''))
for (const h of ['right', 'left', 'down', 'up']) {
  const w = PERP[h][0]
  const row = []
  for (const k of [4, 3, 2, 1, 0, -1, -2, -3, -4]) {
    // start far enough back that the player reaches offset k on a whole pixel
    const back = 8 + Math.max(0, k)
    const d = E.DIRS[h]
    const p = mk(junction.c - d.dx * 2, junction.r - d.dy * 2, h)
    step(p, 16 - k)                                    // walk up to k px short of the centre
    const off = (h === 'left' || h === 'right') ? E.offCentre(p.x) : E.offCentre(p.y)
    const want = -k * (h === 'left' || h === 'up' ? -1 : 1)
    if (off !== want) { row.push('   ..'); continue }  // that offset is not reachable here
    const x0 = p.x, y0 = p.y
    p.wantDir = w
    step(p, 40)
    row.push(String(Math.abs(p.x - x0) + Math.abs(p.y - y0)).padStart(5))
    void back
  }
  // the control: same 40 frames, no turn at all
  const d = E.DIRS[h]
  const s = mk(junction.c - d.dx * 2, junction.r - d.dy * 2, h)
  step(s, 16)
  const sx = s.x, sy = s.y
  step(s, 40)
  const straight = Math.abs(s.x - sx) + Math.abs(s.y - sy)
  console.log(`     ${h.padEnd(9)}${w.padEnd(8)}` + row.join('') + `   | straight ${straight}`)
}
console.log('')
