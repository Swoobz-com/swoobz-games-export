/* _qa-stick6.mjs — DIAGNOSTIC ONLY (read-only).
 * Is validate.mjs's LIMIT = 130 a real bound, or does it just happen to sit
 * above the tail of one seed?  Re-runs validate.mjs's OWN drive() verbatim
 * across many seeds and reports the distribution of maxStill.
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
const line = (s) => console.log(s)

// ── verbatim from validate.mjs ──
function arm(s, survived = 1e9) {
  s.round.phase = { kind: 'active' }
  s.round.survived = survived; s.round.rung = 0; s.round.outcome = null
  s.warden = null; s.idleFrames = 0; s.phase = 'play'
}
function drive(ticks, opts = {}) {
  const s = G.newGame()
  if (opts.hunters === false) s.hunters = []
  arm(s, opts.survived)
  let rnd = opts.seed || 12345
  const next = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  let px = s.player.x, py = s.player.y, still = 0, maxStill = 0
  let stillTile = null, worstTile = null
  for (let f = 0; f < ticks; f++) {
    if (f % (opts.inputEvery || 11) === 0) s.player.wantDir = DIRS4[Math.floor(next() * 4)]
    G.tick(s)
    if (s.phase === 'settled' || s.phase === 'idle' || s.phase === 'dying') arm(s, opts.survived)
    const dx = Math.abs(s.player.x - px), dy = Math.abs(s.player.y - py)
    if (dx === 0 && dy === 0) {
      if (still === 0) stillTile = `(${s.player.col},${s.player.row}) dir=${s.player.dir}`
      still++
      if (still > maxStill) { maxStill = still; worstTile = stillTile }
    } else still = 0
    px = s.player.x; py = s.player.y
  }
  return { maxStill, worstTile }
}

line('')
line('SWOOBAH MAN — is the 130-frame limit a bound or seed luck?   (read-only)')
line('='.repeat(78))
line('')
line('validate.mjs asserts maxStill <= 130 on ONE seed (12345). Same harness,')
line('same code path, 60 other seeds:')
line('')
const LIMIT = 130
for (const cfg of [
  { name: 'chaos (hunters live, inputEvery 11, 5500f)', ticks: 5500, opts: {} },
  { name: 'solo  (no hunters, inputEvery 7, 4000f)   ', ticks: 4000, opts: { hunters: false, inputEvery: 7 } },
]) {
  const runs = []
  for (let i = 0; i < 60; i++) runs.push(drive(cfg.ticks, { ...cfg.opts, seed: 1000 + i * 7919 }))
  const vals = runs.map((r) => r.maxStill).sort((a, b) => a - b)
  const over = runs.filter((r) => r.maxStill > LIMIT)
  const q = (p) => vals[Math.min(vals.length - 1, Math.floor(p * vals.length))]
  line(`  ${cfg.name}`)
  line(`    maxStill  min ${vals[0]}  p50 ${q(0.5)}  p90 ${q(0.9)}  max ${vals[vals.length - 1]}`)
  line(`    seeds that BREACH the 130f limit: ${over.length}/60 (${((over.length / 60) * 100).toFixed(0)}%)`)
  if (over.length) {
    line(`    breaching runs: ` + over.slice(0, 8).map((r) => `${r.maxStill}f @ ${r.worstTile}`).join('  ·  '))
  }
  line('')
}

/* The same harness, but the bot only presses directions that are OPEN on
 * screen — which is what a human does. */
line('  same harness, but the bot only presses directions that are OPEN from its')
line('  tile (what a player can actually see), no hunters:')
{
  const M = Maze
  const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
  const runs = []
  for (let i = 0; i < 20; i++) {
    const s = G.newGame(); s.hunters = []; arm(s)
    let rnd = 500 + i * 7919
    const next = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
    let px = s.player.x, py = s.player.y, still = 0, maxStill = 0, stillTile = null, worstTile = null
    for (let f = 0; f < 4000; f++) {
      if (f % 7 === 0) {
        const p = s.player
        const opts = DIRS4.filter((d) => {
          const nc = M.wrapCol(p.col + D[d][0], p.row), nr = p.row + D[d][1]
          return nr >= 0 && nr < M.H && !M.isWall(s.grid, nc, nr)
        })
        if (opts.length) p.wantDir = opts[Math.floor(next() * opts.length) % opts.length]
      }
      G.tick(s)
      if (s.phase === 'settled' || s.phase === 'idle' || s.phase === 'dying') arm(s)
      const dx = Math.abs(s.player.x - px), dy = Math.abs(s.player.y - py)
      if (dx === 0 && dy === 0) {
        if (still === 0) stillTile = `(${s.player.col},${s.player.row}) dir=${s.player.dir}`
        still++; if (still > maxStill) { maxStill = still; worstTile = stillTile }
      } else still = 0
      px = s.player.x; py = s.player.y
    }
    runs.push({ maxStill, worstTile })
  }
  const vals = runs.map((r) => r.maxStill).sort((a, b) => a - b)
  const over = runs.filter((r) => r.maxStill > LIMIT)
  line(`    maxStill  min ${vals[0]}  p50 ${vals[10]}  max ${vals[vals.length - 1]}`)
  line(`    seeds that BREACH 130f: ${over.length}/20 (${((over.length / 20) * 100).toFixed(0)}%)`)
  for (const r of runs.slice(0, 12)) line(`      ${String(r.maxStill).padStart(5)}f @ ${r.worstTile}`)
}

line('')
line('='.repeat(78))
