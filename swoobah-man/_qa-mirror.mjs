/* _qa-mirror.mjs — DIAGNOSTIC ONLY (read-only).
 *
 * THE PLAYER-FACING SYMPTOM, in the real engine, with no seed and no RNG:
 * run into a wall, then press a direction that is OPEN. Does he move?
 *
 * Deterministic by construction — every fixture is DERIVED from the real 28x31
 * topology (a tile whose neighbour in heading H is a wall IS a wall-rest for a
 * mover heading H), so there is nothing to tune and nothing to seed.
 *
 * Reports three things, because the defect has three faces:
 *   1. STUCK      — he never moves at all (the reported bug)
 *   2. OFF-CENTRE — he moves but rides 3-4px off the new corridor's centreline
 *                   in an 8px corridor, with a 12px sprite
 *   3. STALE DIR  — p.dir still says the OLD heading, so the sprite faces the
 *                   wrong way and offsetAhead() aims the AMBUSHER/FLANKER at
 *                   a tile the player is not walking towards
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const load = (f) => { new Function(readFileSync(join(here, 'js', f), 'utf8')).call(globalThis) }
for (const f of ['tables.js', 'maze.js', 'entities.js']) load(f)

const M = globalThis.SwoobahMaze
const E = globalThis.SwoobahEntities
const T = globalThis.SwoobahTables
const TILE = E.TILE
const grid = M.build()
const line = (s) => console.log(s)

const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const PERP = { up: ['left', 'right'], down: ['left', 'right'], left: ['up', 'down'], right: ['up', 'down'] }
const open = (c, r) => (r >= 0 && r < M.H && !M.isWall(grid, M.wrapCol(c, r), r))

/** A player parked dead-centre on (col,row) heading `dir`. */
function at(col, row, dir) {
  return { x: E.centreOf(col), y: E.centreOf(row), col, row, dir, wantDir: null, acc: 0, cornerPx: 0, stall: 0 }
}
/** Run `n` engine pixels through the REAL updatePlayer, one per frame. */
function run(p, n) { for (let i = 0; i < n; i++) E.updatePlayer(p, grid, 1) }

/** Drive into the wall ahead, then press `want`. Returns what a player sees. */
function mirror(col, row, heading, want) {
  const p = at(col, row, heading)
  run(p, 12)                                   // lodge against the wall (<=4px of travel)
  const rest = { x: p.x, y: p.y, col: p.col, row: p.row }
  const restOff = heading === 'left' || heading === 'right' ? E.offCentre(p.x) : E.offCentre(p.y)
  p.wantDir = want
  run(p, 120)
  const moved = Math.abs(p.x - rest.x) + Math.abs(p.y - rest.y)
  // after turning to `want`, the corridor centreline is the OTHER axis
  const drift = want === 'left' || want === 'right' ? E.offCentre(p.y) : E.offCentre(p.x)
  return { rest, restOff, moved, dir: p.dir, drift, wantLeft: p.wantDir }
}

/** Every wall-rest position on the real board, for every heading. */
function everyRest() {
  const out = []
  for (let r = 0; r < M.H; r++) {
    for (let c = 0; c < M.W; c++) {
      if (M.isWall(grid, c, r)) continue
      for (const h of ['up', 'left', 'down', 'right']) {
        if (open(c + D[h][0], r + D[h][1])) continue        // not a wall-rest for this heading
        for (const w of PERP[h]) {
          if (!open(c + D[w][0], r + D[w][1])) continue     // the turn must be LEGAL
          out.push({ c, r, h, w })
        }
      }
    }
  }
  return out
}

line('')
line('SWOOBAH MAN — THE MIRROR: run into a wall, then press an OPEN direction.')
line('='.repeat(86))
line(`cornering window from tables.js: PRE ${T.CORNER_PRE_PX}px  POST ${T.CORNER_POST_PX}px   (unchanged, correct)`)
line('')

/* ── THE HEADLINE 8: four headings x both legal perpendiculars ─────────────
 * The tile for each heading is the first wall-rest on the board that offers
 * BOTH perpendicular turns, so the eight cases are a true mirror of each other
 * and nothing was cherry-picked. */
const all = everyRest()
const headline = []
for (const h of ['left', 'right', 'up', 'down']) {
  const both = all.filter((x) => x.h === h)
  const byTile = new Map()
  for (const x of both) byTile.set(`${x.c},${x.r}`, (byTile.get(`${x.c},${x.r}`) || 0) + 1)
  const tile = [...byTile.entries()].find(([, n]) => n === 2)
  const [c, r] = (tile ? tile[0] : `${both[0].c},${both[0].r}`).split(',').map(Number)
  for (const w of PERP[h]) if (open(c + D[w][0], r + D[w][1])) headline.push({ c, r, h, w })
}

line(`  ${'run'.padEnd(10)}${'then'.padEnd(8)}${'rest tile'.padEnd(14)}${'offCentre'.padEnd(11)}${'target'.padEnd(9)}${'moved'.padEnd(9)}${'p.dir'.padEnd(8)}${'centreline'.padEnd(12)}`)
line('  ' + '-'.repeat(82))
let stuck = 0, offc = 0, stale = 0
for (const { c, r, h, w } of headline) {
  const m = mirror(c, r, h, w)
  const bad = m.moved === 0 ? ' *** STUCK ***' : (m.drift !== 0 ? '  << off-centre' : (m.dir !== w ? '  << stale dir' : ''))
  if (m.moved === 0) stuck++
  else { if (m.drift !== 0) offc++; if (m.dir !== w) stale++ }
  line('  ' + `run ${h}`.padEnd(10) + `${w}`.padEnd(8) +
       `(${m.rest.col},${m.rest.row})`.padEnd(14) +
       String(m.restOff).padEnd(11) + 'OPEN'.padEnd(9) +
       `${m.moved}px`.padEnd(9) + String(m.dir).padEnd(8) +
       (m.drift === 0 ? 'centred' : `${m.drift > 0 ? '+' : ''}${m.drift}px`).padEnd(12) + bad)
}
line('')
line(`  headline: ${headline.length - stuck}/${headline.length} move · ${stuck} STUCK · ${offc} move but ride off-centre · ${stale} move but keep a stale p.dir`)
line('')

/* ── AND THE WHOLE BOARD, so this is not eight lucky tiles ────────────────── */
line('  every wall-rest position on the real 28x31 topology x every LEGAL turn:')
const tally = { n: 0, stuck: 0, off: 0, stale: 0, pending: 0 }
const worst = []
for (const { c, r, h, w } of all) {
  const m = mirror(c, r, h, w)
  tally.n++
  if (m.moved === 0) { tally.stuck++; if (worst.length < 6) worst.push(`(${c},${r}) ${h}->${w}`) }
  else {
    if (m.drift !== 0) tally.off++
    if (m.dir !== w) tally.stale++
    if (m.wantLeft) tally.pending++
  }
}
line(`    cases ${tally.n}`)
line(`    STUCK (no movement at all)              ${tally.stuck}  (${((tally.stuck / tally.n) * 100).toFixed(1)}%)`)
line(`    moved but OFF the corridor centreline   ${tally.off}  (${((tally.off / tally.n) * 100).toFixed(1)}%)`)
line(`    moved but p.dir never updated           ${tally.stale}`)
line(`    moved but wantDir still pending         ${tally.pending}`)
if (worst.length) line(`    e.g. ${worst.join(' · ')}`)
line('')
line('='.repeat(86))
process.exit(tally.stuck === 0 && tally.off === 0 && tally.stale === 0 ? 0 : 1)
