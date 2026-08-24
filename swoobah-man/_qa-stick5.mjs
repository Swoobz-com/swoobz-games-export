/* _qa-stick5.mjs — DIAGNOSTIC ONLY (read-only).
 * Corrected press-timing sweep (the round is DISARMED so the GATE / idle
 * cash-out cannot masquerade as a stall) + honest drift measurement.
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
const line = (s) => console.log(s)

function fresh() {
  const s = G.newGame(); s.hunters = []
  s.round.phase = { kind: 'none' }          // GATE + idle cash-out both need 'active'
  s.warden = null; s.idleFrames = 0; s.phase = 'play'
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
line('SWOOBAH MAN — corrected press-timing sweep   (read-only)')
line('='.repeat(78))
line('')
line('Sub-pixel phase = (x%8) for a horizontal run, (y%8) for a vertical run,')
line('measured the frame the turn key is pressed while inside the junction tile.')
line('A tile is 8 px; the player covers it in 8 frames at layer-1 speed (132 ms).')

function sweep(label, fromCol, fromRow, runDir, junCol, junRow, turnKey) {
  line('')
  line(`  ${label}`)
  const vertical = (runDir === 'up' || runDir === 'down')
  let frozen = 0, carried = 0, clean = 0
  for (let phase = 0; phase < 8; phase++) {
    const s = fresh(); const p = place(s, fromCol, fromRow, runDir)
    let pressed = false, guard = 0
    while (!pressed && guard++ < 4000) {
      G.tick(s)
      const ph = vertical ? (p.y % 8) : (p.x % 8)
      if (p.col === junCol && p.row === junRow && ph === phase) { p.wantDir = turnKey; pressed = true }
    }
    if (!pressed) { line(`    phase ${phase}: never reached`); continue }
    let leftAt = -1, exitCol = 0, exitRow = 0
    for (let f = 0; f < 180; f++) {
      G.tick(s)
      if (p.col !== junCol || p.row !== junRow) { leftAt = f; exitCol = p.col; exitRow = p.row; break }
    }
    const perp = vertical ? Math.abs((p.x % 8) - 4) : Math.abs((p.y % 8) - 4)
    let verdict
    if (leftAt < 0) { verdict = '*** FROZEN — never left the junction tile in 3 s ***'; frozen++ }
    else {
      const dc = exitCol - junCol, dr = exitRow - junRow
      const wentTurn = (D[turnKey][0] === Math.sign(dc) && D[turnKey][1] === Math.sign(dr))
      if (wentTurn) { verdict = `turned, left after ${leftAt}f -> (${exitCol},${exitRow}) dir=${p.dir}` +
                                 (p.dir === turnKey ? '' : '  [p.dir NEVER COMMITTED]'); clean++ }
      else { verdict = `TURN IGNORED — carried straight on to (${exitCol},${exitRow}), ` +
                       `${perp}px off the corridor centreline`; carried++ }
    }
    line(`    phase ${phase}: ${verdict}`)
  }
  line(`    >>> clean ${clean}/8   turn ignored ${carried}/8   FROZEN ${frozen}/8`)
  return { clean, carried, frozen }
}

line('')
line('A. TURN AT A MID-CORRIDOR JUNCTION (the player keeps running past it)')
sweep('A1  running RIGHT along row 5, turn UP at the col-12 junction', 6, 5, 'right', 12, 5, 'up')
sweep('A2  running LEFT  along row 5, turn UP at the col-12 junction', 20, 5, 'left', 12, 5, 'up')
sweep('A3  running DOWN  column 12, turn RIGHT at the row-5 junction', 12, 2, 'down', 12, 5, 'right')
sweep('A4  running UP    column 12, turn RIGHT at the row-5 junction', 12, 8, 'up', 12, 5, 'right')

line('')
line('B. TURN AT A DEAD END (run into the wall, then turn — the commonest input')
line('   in any maze game)')
sweep('B1  running LEFT into the west wall of row 5, then UP', 10, 5, 'left', 1, 5, 'up')
sweep('B2  running LEFT into the west wall of row 5, then DOWN', 10, 5, 'left', 1, 5, 'down')
sweep('B3  running RIGHT into the east wall of row 5, then UP   (CONTROL)', 10, 5, 'right', 26, 5, 'up')
sweep('B4  running UP into the top wall of column 1, then RIGHT', 1, 8, 'up', 1, 1, 'right')
sweep('B5  running DOWN into the bottom wall of column 1, then RIGHT (CONTROL)', 1, 22, 'down', 1, 29, 'right')
sweep('B6  running UP into the top wall of column 12, then LEFT', 12, 8, 'up', 12, 1, 'left')
sweep('B7  running LEFT into the west wall of row 13, then UP', 8, 13, 'left', 1, 13, 'up')
sweep('B8  running UP into the monolith at column 9 row 13, then LEFT', 9, 16, 'up', 9, 13, 'left')

/* ── drift with a HUMAN press cadence (uniformly random moment, not the centre) */
line('')
line('C. OFF-CENTRELINE DRIFT WITH REALISTIC (uniformly random) PRESS TIMING')
{
  const openN = (c, r, d) => {
    const nc = M.wrapCol(c + D[d][0], r), nr = r + D[d][1]
    return nr >= 0 && nr < M.H && !M.isWall(globalThis.__g, nc, nr)
  }
  let rnd = 20260811
  const next = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const rows = []
  for (let trial = 0; trial < 6; trial++) {
    const s = fresh(); globalThis.__g = s.grid
    const p = place(s, 13, 25, 'left')
    let total = 0, off = 0, maxOff = 0, stale = 0, lx = p.x, ly = p.y, sinceTurn = 0
    for (let f = 0; f < 5000; f++) {
      sinceTurn++
      if (sinceTurn > 14 && next() < 0.10) {                 // a press every ~24 frames, at a random moment
        const opts = ['up', 'left', 'down', 'right'].filter((d) => openN(p.col, p.row, d))
        if (opts.length) { p.wantDir = opts[Math.floor(next() * opts.length) % opts.length]; sinceTurn = 0 }
      }
      G.tick(s); total++
      const mh = p.x !== lx, mv = p.y !== ly
      if (mh && !mv) {
        const o = Math.abs((p.y % 8) - 4); if (o) off++; if (o > maxOff) maxOff = o
        if (p.dir !== 'left' && p.dir !== 'right') stale++
      } else if (mv && !mh) {
        const o = Math.abs((p.x % 8) - 4); if (o) off++; if (o > maxOff) maxOff = o
        if (p.dir !== 'up' && p.dir !== 'down') stale++
      }
      lx = p.x; ly = p.y
    }
    rows.push({ trial, total, off, pct: ((off / total) * 100).toFixed(1), maxOff, stale })
  }
  line('   trial  frames  off-centreline  %      maxOff  stale-p.dir frames')
  for (const r of rows) {
    line(`   ${String(r.trial).padStart(5)}  ${String(r.total).padStart(6)}  ${String(r.off).padStart(14)}  ` +
         `${String(r.pct).padStart(5)}  ${String(r.maxOff).padStart(6)}  ${String(r.stale).padStart(18)}`)
  }
}

line('')
line('='.repeat(78))
