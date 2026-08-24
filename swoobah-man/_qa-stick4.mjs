/* _qa-stick4.mjs — DIAGNOSTIC ONLY (read-only).
 * 1. The PRESS-TIMING window: at a real junction, how many of the 8 sub-pixel
 *    phases give a clean turn and how many freeze the player?  ("sometimes")
 * 2. The escape recipe: what input sequence actually frees a class-B freeze?
 * 3. A per-frame trace of the off-centreline drift during ordinary play.
 * Everything runs through the REAL engine tick().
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
const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const DIRS4 = ['up', 'left', 'down', 'right']
const line = (s) => console.log(s)

function fresh() {
  const s = G.newGame(); s.hunters = []
  s.round.phase = { kind: 'active' }; s.round.survived = 1e9; s.round.rung = 0
  s.round.outcome = null; s.warden = null; s.idleFrames = 0; s.phase = 'play'
  // strip every dot so eat-stalls cannot confound the frame arithmetic
  for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false }
  s.grid.remaining = 999
  return s
}
function place(s, col, row, dir) {
  const p = s.player
  p.x = E.centreOf(col); p.y = E.centreOf(row); p.col = col; p.row = row
  p.dir = dir; p.wantDir = dir; p.acc = 0; p.stall = 0
  return p
}

line('')
line('SWOOBAH MAN — press-timing + escape recipe + drift trace   (read-only)')
line('='.repeat(78))

/* ── 1. PRESS-TIMING WINDOW ──────────────────────────────────────────────
 * Run at the junction, press the turn key when the player's leading-edge
 * offset inside the junction tile is `phase`, and see what happens. */
function timingSweep(label, fromCol, fromRow, runDir, junCol, junRow, turnKey) {
  line('')
  line(`   ${label}`)
  line(`     run ${runDir} from (${fromCol},${fromRow}) to the junction at (${junCol},${junRow}), then press ${turnKey}`)
  const vertical = (runDir === 'up' || runDir === 'down')
  const results = []
  for (let phase = 0; phase < 8; phase++) {
    const s = fresh(); const p = place(s, fromCol, fromRow, runDir)
    // advance until the player is inside the junction tile at the wanted phase
    let pressed = false, guard = 0
    while (!pressed && guard++ < 4000) {
      G.tick(s)
      const inTile = (p.col === junCol && p.row === junRow)
      const ph = vertical ? (p.y % 8) : (p.x % 8)
      if (inTile && ph === phase) { p.wantDir = turnKey; pressed = true }
      if (guard > 3990) break
    }
    if (!pressed) { results.push({ phase, out: 'never reached' }); continue }
    // let it play out
    let stillFrames = 0, maxStill = 0
    let lx = p.x, ly = p.y
    for (let f = 0; f < 400; f++) {
      G.tick(s)
      if (p.x === lx && p.y === ly) { stillFrames++; if (stillFrames > maxStill) maxStill = stillFrames }
      else stillFrames = 0
      lx = p.x; ly = p.y
    }
    const committed = (p.dir === turnKey)
    const perp = vertical ? Math.abs((p.x % 8) - 4) : Math.abs((p.y % 8) - 4)
    results.push({ phase, out: maxStill >= 200 ? 'FROZEN' : (committed ? 'clean turn' : 'turned but dir NEVER committed'),
                   maxStill, endTile: `(${p.col},${p.row})`, dir: p.dir, perp })
  }
  const frozen = results.filter((r) => r.out === 'FROZEN').length
  for (const r of results) {
    line(`       press at sub-pixel phase ${r.phase}: ${String(r.out).padEnd(30)} ` +
         `${r.endTile || ''} dir=${r.dir || ''} longestStill=${r.maxStill ?? ''}f`)
  }
  line(`     >>> ${frozen} of 8 press timings leave the player FROZEN`)
  return frozen
}

line('')
line('1. PRESS-TIMING WINDOW AT REAL JUNCTIONS')
timingSweep('J1  up column 1 into the top avenue, turn RIGHT', 1, 8, 'up', 1, 1, 'right')
timingSweep('J2  up column 12 into the top avenue, turn LEFT', 12, 8, 'up', 12, 1, 'left')
timingSweep('J3  left along row 5 into the west wall, turn UP', 10, 5, 'left', 1, 5, 'up')
timingSweep('J4  right along row 5 into the east wall, turn UP  (CONTROL)', 10, 5, 'right', 26, 5, 'up')
timingSweep('J5  down column 1 into the bottom avenue, turn RIGHT (CONTROL)', 1, 22, 'down', 1, 29, 'right')

/* ── 2. THE ESCAPE RECIPE ────────────────────────────────────────────── */
line('')
line('2. ESCAPE RECIPE FROM A FROZEN STATE')
{
  // reproduce the (2,1) freeze: run up column 1, press RIGHT one pixel late
  const s = fresh(); const p = place(s, 1, 8, 'up')
  let guard = 0
  while (guard++ < 4000) { G.tick(s); if (p.col === 1 && p.row === 1 && (p.y % 8) === 4) { p.wantDir = 'right'; break } }
  for (let f = 0; f < 60; f++) G.tick(s)
  line(`   frozen at tile (${p.col},${p.row}) px(${p.x},${p.y}) offCentre(${p.x % 8 - 4},${p.y % 8 - 4}) ` +
       `dir=${p.dir} wantDir=${p.wantDir}`)
  line(`   on-screen exits: ${DIRS4.filter((d) => !M.isWall(s.grid, M.wrapCol(p.col + D[d][0], p.row), p.row + D[d][1])).join(', ')}`)
  const probe = (keys, frames) => {
    const s2 = fresh(); const q = s2.player
    q.x = p.x; q.y = p.y; q.col = p.col; q.row = p.row; q.dir = p.dir; q.wantDir = p.wantDir; q.acc = 0
    const c0 = q.col, r0 = q.row
    for (const [k, n] of keys) { q.wantDir = k; for (let f = 0; f < n; f++) G.tick(s2) }
    return `${q.col},${q.row} px(${q.x},${q.y}) dir=${q.dir}  ${(q.col !== c0 || q.row !== r0) ? 'ESCAPED' : 'still in the same tile'}`
  }
  line(`   press LEFT  and hold 300f  -> ${probe([['left', 300]])}`)
  line(`   press RIGHT and hold 300f  -> ${probe([['right', 300]])}`)
  line(`   press UP    and hold 300f  -> ${probe([['up', 300]])}`)
  line(`   press DOWN  and hold 300f  -> ${probe([['down', 300]])}   (DOWN is a WALL on screen)`)
  line(`   press DOWN 10f, then LEFT  -> ${probe([['down', 10], ['left', 300]])}`)
  line(`   press DOWN 10f, then RIGHT -> ${probe([['down', 10], ['right', 300]])}`)
  line('   => the ONLY escape is a two-key sequence starting with the key that points INTO THE WALL.')
}

/* ── 3. DRIFT TRACE ──────────────────────────────────────────────────── */
line('')
line('3. OFF-CENTRELINE DRIFT DURING ORDINARY PLAY')
{
  // A plain lap: down the west avenue, along the bottom, up the east side.
  const legs = [['left', 1, 5], ['down', 1, 29], ['right', 26, 29], ['up', 26, 1], ['left', 1, 1]]
  const s = fresh(); const p = place(s, 13, 5, 'left')
  let offFrames = 0, total = 0, maxOff = 0, staleDir = 0
  const samples = []
  for (const [dir, tc, tr] of legs) {
    p.wantDir = dir
    let guard = 0, lx = p.x, ly = p.y
    while (guard++ < 900) {
      G.tick(s); total++
      const movedH = p.x !== lx, movedV = p.y !== ly
      if (movedH && !movedV) {
        const off = Math.abs((p.y % 8) - 4); if (off) offFrames++; if (off > maxOff) maxOff = off
        if (p.dir !== 'left' && p.dir !== 'right') staleDir++
        if (samples.length < 24 && off >= 3) samples.push(`f${total} tile(${p.col},${p.row}) moving H, ${off}px off centreline, p.dir=${p.dir}`)
      } else if (movedV && !movedH) {
        const off = Math.abs((p.x % 8) - 4); if (off) offFrames++; if (off > maxOff) maxOff = off
        if (p.dir !== 'up' && p.dir !== 'down') staleDir++
        if (samples.length < 24 && off >= 3) samples.push(`f${total} tile(${p.col},${p.row}) moving V, ${off}px off centreline, p.dir=${p.dir}`)
      }
      lx = p.x; ly = p.y
      if (p.col === tc && p.row === tr) break
    }
  }
  line(`   ${total} frames of a plain lap of the outer avenue`)
  line(`   frames off the corridor centreline: ${offFrames} (${((offFrames / total) * 100).toFixed(1)}%)  max ${maxOff}px`)
  line(`   frames where p.dir did not match the axis actually being travelled: ${staleDir}`)
  for (const sm of samples.slice(0, 12)) line(`     ${sm}`)
}

/* ── 4. STALE p.dir: what else reads it ──────────────────────────────── */
line('')
line('4. WHAT A STALE p.dir COSTS (hunter targeting reads player.dir)')
{
  const T = globalThis.SwoobahTables
  const a = E.targetFor({ id: 'ambusher' }, { col: 13, row: 1, dir: 'up' }, { col: 1, row: 1 })
  const b = E.targetFor({ id: 'ambusher' }, { col: 13, row: 1, dir: 'right' }, { col: 1, row: 1 })
  line(`   AMBUSHER target with the player at (13,1) travelling RIGHT:`)
  line(`     if p.dir is correctly 'right' -> (${b.col},${b.row})`)
  line(`     if p.dir is stale   'up'      -> (${a.col},${a.row})   [${Math.abs(a.col - b.col) + Math.abs(a.row - b.row)} tiles wrong]`)
}

line('')
line('='.repeat(78))
