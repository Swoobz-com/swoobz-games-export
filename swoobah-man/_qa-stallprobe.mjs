/* _qa-stallprobe.mjs — DIAGNOSTIC ONLY (read-only).
 * Sets the numbers the new validate.mjs stall gates use, so they are DERIVED
 * with stated headroom rather than picked to pass. Prints the full distribution
 * of maxStill for both harnesses over the exact fixed seed sets the gate uses.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const load = (f) => { new Function(readFileSync(join(here, 'js', f), 'utf8')).call(globalThis) }
for (const f of ['tables.js', 'maze.js', 'entities.js', 'math.js', 'round.js', 'game.js']) load(f)

const G = globalThis.SwoobahGame
const Maze = globalThis.SwoobahMaze
const DIRS4 = ['up', 'left', 'down', 'right']
const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

function arm(s) {
  s.round.phase = { kind: 'active' }
  s.round.survived = 1e9; s.round.rung = 0; s.round.outcome = null
  s.warden = null; s.idleFrames = 0; s.phase = 'play'
}
/** `openOnly`: press only directions that are OPEN from the current tile —
 *  which is what a human with eyes does. */
function drive(ticks, seed, inputEvery, openOnly) {
  const s = G.newGame(); s.hunters = []; arm(s)
  let rnd = seed
  const next = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  let px = s.player.x, py = s.player.y, still = 0, maxStill = 0, at = null, worst = null
  for (let f = 0; f < ticks; f++) {
    if (f % inputEvery === 0) {
      if (openOnly) {
        const p = s.player
        const opts = DIRS4.filter((d) => {
          const nc = Maze.wrapCol(p.col + STEP[d][0], p.row), nr = p.row + STEP[d][1]
          return nr >= 0 && nr < Maze.H && !Maze.isWall(s.grid, nc, nr)
        })
        if (opts.length) p.wantDir = opts[Math.floor(next() * opts.length) % opts.length]
      } else s.player.wantDir = DIRS4[Math.floor(next() * 4)]
    }
    G.tick(s)
    if (s.phase === 'settled' || s.phase === 'idle' || s.phase === 'dying') arm(s)
    const dx = Math.abs(s.player.x - px), dy = Math.abs(s.player.y - py)
    if (dx === 0 && dy === 0) {
      if (still === 0) at = `(${s.player.col},${s.player.row}) dir=${s.player.dir}`
      still++; if (still > maxStill) { maxStill = still; worst = at }
    } else still = 0
    px = s.player.x; py = s.player.y
  }
  return { maxStill, worst }
}

const report = (label, seeds, ticks, every, openOnly) => {
  const runs = seeds.map((sd) => drive(ticks, sd, every, openOnly))
  const v = runs.map((r) => r.maxStill).sort((a, b) => a - b)
  const q = (p) => v[Math.min(v.length - 1, Math.floor(p * v.length))]
  console.log(`  ${label}`)
  console.log(`    n=${v.length}  min ${v[0]}  p50 ${q(0.5)}  p90 ${q(0.9)}  MAX ${v[v.length - 1]}`)
  console.log(`    worst: ${runs.reduce((a, b) => (b.maxStill > a.maxStill ? b : a)).worst}`)
  return v[v.length - 1]
}

const SOLO_SEEDS = Array.from({ length: 30 }, (_, i) => 1000 + i * 7919)
const OPEN_SEEDS = Array.from({ length: 30 }, (_, i) => 500 + i * 7919)

console.log('\nmaxStill distributions on the CURRENT tree\n')
const a = report('solo   random input, no hunters, inputEvery 7, 4000f', SOLO_SEEDS, 4000, 7, false)
const b = report('player only presses OPEN directions, no hunters, 4000f', OPEN_SEEDS, 4000, 7, true)
console.log(`\n  -> solo max ${a}   open-direction max ${b}\n`)
