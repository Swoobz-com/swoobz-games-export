/* POVOCCLUDE — how much of the board can you still SEE?
 *
 * The camera extrudes every wall a CONSTANT POV_WALL (14 logical px) up the
 * screen while a row of ground is only povY(r+1) - povY(r) tall — 3.23 px at the
 * far edge, 4.77 px at the near one. So a wall covers three-and-a-half rows of
 * whatever is behind it, and the thing behind it is the corridor.
 *
 * That is not a rendering defect — it is the arithmetic of the lock (POV_SQUASH
 * 0.50 with a 1.75-tile wall), and the painter's algorithm is drawing it
 * correctly. It is a PLAYABILITY question, and it wants a number rather than an
 * impression, because "does the maze still read" is exactly the kind of judgment
 * three passing boards got wrong this month.
 *
 * Two measurements, both on the real 28x31 topology and the real projection:
 *   FLOOR    what fraction of each open tile's own screen band survives the
 *            walls standing between it and the camera (same column, further
 *            south — the only things that can cover it).
 *   SPRITE   the same question for a 12-px-tall body standing on that tile,
 *            which is what decides whether you can see yourself.
 *
 * Usage: node _qa-povocclude.mjs
 */
import { readFileSync } from 'node:fs'

const load = (f) => { new Function(readFileSync('js/' + f, 'utf8')).call(globalThis) }
for (const f of ['tables.js', 'maze.js', 'entities.js', 'math.js', 'round.js', 'game.js']) load(f)

const G = globalThis.SwoobahGame, M = globalThis.SwoobahMaze
const V = G.VIEW, grid = M.build()
const { ROWS, COLS, WALL } = V
const py = (u) => V.povY(u)

/** The screen band [y0,y1] a wall at row r paints over, in its own column. */
const wallBand = (r) => [py(r) - WALL, py(r + 1)]

/** How much of [a0,a1] survives every wall band in `bands`. */
function survives(a0, a1, bands) {
  const span = a1 - a0
  if (span <= 0) return 0
  let covered = 0, cur = null
  const sorted = bands.map(([b0, b1]) => [Math.max(b0, a0), Math.min(b1, a1)])
    .filter(([b0, b1]) => b1 > b0).sort((x, y) => x[0] - y[0])
  for (const [b0, b1] of sorted) {
    if (!cur) { cur = [b0, b1]; continue }
    if (b0 <= cur[1]) cur[1] = Math.max(cur[1], b1)
    else { covered += cur[1] - cur[0]; cur = [b0, b1] }
  }
  if (cur) covered += cur[1] - cur[0]
  return (span - covered) / span
}

let floorSeen = 0, floorHid = 0, open = 0
let bodySeen = 0, bodyHid = 0
const worstRows = []
for (let r = 0; r < ROWS; r++) {
  let rowFloor = 0, rowBody = 0, rowN = 0
  for (let c = 0; c < COLS; c++) {
    if (M.isWall(grid, c, r)) continue
    open++; rowN++
    const bands = []
    for (let k = r + 1; k < ROWS; k++) if (M.isWall(grid, c, k)) bands.push(wallBand(k))
    const f = survives(py(r), py(r + 1), bands)
    /* a sprite stands ON the tile centre and reaches 6 logical px up from it,
     * scaled by its row — the same povS the renderer uses */
    const cy = V.povY(r + 0.5), h = 6 * V.povS(r + 0.5)
    const b = survives(cy - h, cy + h, bands)
    floorSeen += f; floorHid += 1 - f; rowFloor += f
    bodySeen += b; bodyHid += 1 - b; rowBody += b
  }
  if (rowN) worstRows.push([r, rowFloor / rowN, rowBody / rowN])
}

const pct = (v) => (v * 100).toFixed(1) + '%'
console.log()
console.log('  POVOCCLUDE — the real 28x31 board under the measured camera')
console.log('  ' + '─'.repeat(70))
console.log(`  wall extrusion   ${WALL} px, CONSTANT with depth`)
console.log(`  row height       ${(py(1) - py(0)).toFixed(2)} px far -> ${(py(ROWS) - py(ROWS - 1)).toFixed(2)} px near`)
console.log(`  so one wall covers ${(WALL / (py(1) - py(0))).toFixed(1)} rows at the far edge, ` +
            `${(WALL / (py(ROWS) - py(ROWS - 1))).toFixed(1)} at the near one`)
console.log()
console.log(`  ${open} open tiles`)
console.log(`  FLOOR  visible ${pct(floorSeen / open)}  ·  hidden ${pct(floorHid / open)}`)
console.log(`  BODY   visible ${pct(bodySeen / open)}  ·  hidden ${pct(bodyHid / open)}   (a 12px sprite on that tile)`)
console.log()
const fully = worstRows.filter(([, f]) => f < 0.02).length
console.log(`  rows whose floor is >98% hidden: ${fully} of ${worstRows.length}`)
console.log('  row   floor   body')
for (const [r, f, b] of worstRows) {
  console.log(`   ${String(r).padStart(2)}   ${pct(f).padStart(6)}  ${pct(b).padStart(6)}`)
}
console.log()
