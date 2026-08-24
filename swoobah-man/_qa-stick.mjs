/* _qa-stick.mjs — DIAGNOSTIC ONLY (read-only, edits nothing).
 *
 * Player-reported defect: "the character doesn't fit well in the map / gets
 * stuck sometimes."  This harness answers three questions with numbers:
 *
 *   A. Is there a state in which the player is MOTIONLESS and a legal, requested
 *      turn does nothing?  (exhaustive scan of the real maze, every pixel)
 *   B. Does human-style input reach those states, and how often?
 *   C. Does the player ever travel OFF the corridor centreline (the "doesn't fit"
 *      half of the report), and does p.dir go stale while it does?
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const load = (f) => { new Function(readFileSync(join(here, 'js', f), 'utf8')).call(globalThis) }
for (const f of ['tables.js', 'maze.js', 'entities.js', 'math.js', 'round.js', 'game.js']) load(f)

const M = globalThis.SwoobahMaze
const E = globalThis.SwoobahEntities
const T = globalThis.SwoobahTables
const G = globalThis.SwoobahGame
const TILE = 8
const DIRS4 = ['up', 'left', 'down', 'right']
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' }
const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const grid0 = M.build()
const openTile = (c, r) => !M.isWall(grid0, M.wrapCol(c, r), r)

const line = (s) => console.log(s)
line('')
line('SWOOBAH MAN — stick / fit diagnostic   (read-only)')
line('='.repeat(78))

/* ─────────────────────────────────────────────────────────────────────────
 * A. EXHAUSTIVE FROZEN-STATE SCAN
 *
 * updatePlayer() is a pure function of (x, y, dir, wantDir, grid) — stall aside.
 * So if one pixel-step changes NOTHING (x, y, dir, wantDir all identical), the
 * state is a fixed point: the player is motionless FOREVER until fresh input.
 * Scan every pixel of every open tile, in every heading, for every requested
 * turn, and keep the ones where the requested turn leads to an OPEN tile —
 * i.e. the player asked for a move the maze allows and got nothing.
 * ──────────────────────────────────────────────────────────────────────── */
function stepOnce(x, y, dir, wantDir) {
  const p = { x, y, col: E.tileOf(x), row: E.tileOf(y), dir, wantDir, acc: 0, cornerPx: 0, stall: 0 }
  E.updatePlayer(p, grid0, 1)
  return p
}
function frozen(x, y, dir, wantDir) {
  const p = stepOnce(x, y, dir, wantDir)
  return p.x === x && p.y === y && p.dir === dir && p.wantDir === wantDir
}

let scanned = 0
const badStates = []          // frozen although the requested turn is legal
const okStates = []           // frozen and the requested turn really is a wall
for (let r = 0; r < M.H; r++) {
  for (let c = 0; c < M.W; c++) {
    if (!openTile(c, r)) continue
    for (let ox = 0; ox < TILE; ox++) {
      for (let oy = 0; oy < TILE; oy++) {
        const x = c * TILE + ox, y = r * TILE + oy
        for (const dir of DIRS4) {
          for (const wantDir of DIRS4) {
            if (wantDir === dir) continue
            scanned++
            if (!frozen(x, y, dir, wantDir)) continue
            const nc = M.wrapCol(c + D[wantDir][0], r), nr = r + D[wantDir][1]
            const legal = nr >= 0 && nr < M.H && !M.isWall(grid0, nc, nr)
            ;(legal ? badStates : okStates).push({ c, r, ox, oy, dir, wantDir })
          }
        }
      }
    }
  }
}
line('')
line('A. EXHAUSTIVE FIXED-POINT SCAN  (every pixel x every heading x every turn)')
line(`   states scanned ............ ${scanned.toLocaleString()}`)
line(`   frozen, turn IS a wall .... ${okStates.length.toLocaleString()}   (correct arcade behaviour)`)
line(`   frozen, turn is LEGAL ..... ${badStates.length.toLocaleString()}   <-- input dead-ends`)

// Which (dir, wantDir) pairs produce the dead-ends, and at which sub-pixel offset?
const byPair = new Map()
for (const b of badStates) {
  const along = (b.dir === 'left' || b.dir === 'right') ? (b.ox - 4) : (b.oy - 4)
  const k = `${b.dir.padEnd(5)} + press ${b.wantDir.padEnd(5)}`
  if (!byPair.has(k)) byPair.set(k, { n: 0, offs: new Set(), tiles: new Set() })
  const e = byPair.get(k); e.n++; e.offs.add(along); e.tiles.add(`${b.c},${b.r}`)
}
line('')
line('   dead-end states by (heading + requested turn):')
for (const [k, e] of [...byPair.entries()].sort((a, b) => b[1].n - a[1].n)) {
  line(`     ${k}  n=${String(e.n).padStart(5)}  tiles=${String(e.tiles.size).padStart(3)}  ` +
       `offCentre along heading = {${[...e.offs].sort((a, b) => a - b).join(',')}}`)
}

/* The sub-set that a player actually RESTS in: travelling down the corridor
 * centreline and blocked by the wall ahead. This is the canonical "I ran into a
 * wall and pressed the other way" state — the one a human hits constantly. */
line('')
line('   B-side: canonical REST states (on the centreline, blocked by the wall ahead)')
const restBad = [], restOk = []
for (let r = 0; r < M.H; r++) {
  for (let c = 0; c < M.W; c++) {
    if (!openTile(c, r)) continue
    for (const dir of DIRS4) {
      const ac = M.wrapCol(c + D[dir][0], r), ar = r + D[dir][1]
      const blocked = ar < 0 || ar >= M.H || M.isWall(grid0, ac, ar)
      if (!blocked) continue
      // resting pixel: centred on the perpendicular axis, one px short of the wall
      const x = dir === 'left' ? c * TILE : dir === 'right' ? c * TILE + 7 : c * TILE + 4
      const y = dir === 'up' ? r * TILE : dir === 'down' ? r * TILE + 7 : r * TILE + 4
      for (const wantDir of DIRS4) {
        if (wantDir === dir || wantDir === OPP[dir]) continue
        const nc = M.wrapCol(c + D[wantDir][0], r), nr = r + D[wantDir][1]
        if (nr < 0 || nr >= M.H || M.isWall(grid0, nc, nr)) continue   // turn really is a wall
        ;(frozen(x, y, dir, wantDir) ? restBad : restOk).push({ c, r, dir, wantDir })
      }
    }
  }
}
line(`     legal perpendicular turns from a wall-rest: ${restBad.length + restOk.length}`)
line(`       turn WORKS ....... ${restOk.length}`)
line(`       turn DOES NOTHING  ${restBad.length}   <-- the stick`)
const restByDir = {}
for (const b of restBad) restByDir[b.dir] = (restByDir[b.dir] || 0) + 1
const okByDir = {}
for (const b of restOk) okByDir[b.dir] = (okByDir[b.dir] || 0) + 1
for (const d of DIRS4) {
  line(`       heading ${d.padEnd(5)}: ${String(restBad.filter(b => b.dir === d).length).padStart(3)} dead / ` +
       `${String(restOk.filter(b => b.dir === d).length).padStart(3)} working`)
}
if (restBad.length) {
  const tiles = [...new Set(restBad.map(b => `(${b.c},${b.r})`))]
  line(`     distinct dead-end tiles: ${tiles.length}`)
  line(`     first 20: ${tiles.slice(0, 20).join(' ')}`)
  line('     sample rows:')
  for (const b of restBad.slice(0, 8)) {
    line(`       at tile (${b.c},${b.r}) heading ${b.dir} into a wall, press ${b.wantDir} ` +
         `(tile ${b.wantDir} is OPEN) -> player does not move`)
  }
}

/* ─────────────────────────────────────────────────────────────────────────
 * B. HUMAN-STYLE SESSIONS through the REAL engine tick.
 * ──────────────────────────────────────────────────────────────────────── */
function arm(s, survived = 1e9) {
  s.round.phase = { kind: 'active' }
  s.round.survived = survived; s.round.rung = 0; s.round.outcome = null
  s.warden = null; s.idleFrames = 0; s.phase = 'play'
}
function legalTurns(s, p) {
  return DIRS4.filter((d) => {
    const nc = M.wrapCol(p.col + D[d][0], p.row), nr = p.row + D[d][1]
    return nr >= 0 && nr < M.H && !M.isWall(s.grid, nc, nr)
  })
}
function nearestDotDir(s, p, opts) {
  // A human chases dots: pick the legal exit whose tile is nearest an uneaten dot.
  const turns = legalTurns(s, p).filter((d) => d !== OPP[p.dir] || opts.allowReverse)
  if (!turns.length) return legalTurns(s, p)[0] || p.dir
  let best = turns[0], bestD = Infinity
  for (const d of turns) {
    const nc = M.wrapCol(p.col + D[d][0], p.row), nr = p.row + D[d][1]
    let dd = Infinity
    for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
      const i = M.key(c, r)
      if (!s.grid.orbs[i] && !s.grid.power[i]) continue
      const m = Math.abs(c - nc) + Math.abs(r - nr)
      if (m < dd) dd = m
    }
    if (dd < bestD) { bestD = dd; best = d }
  }
  return best
}

/* THE HUMAN MODEL.  A person does not re-press a key every 7 frames at random.
 * They hold a heading, and press a NEW heading when they reach a junction they
 * want to take or when they have run into a wall. `panicAfter` is how long they
 * tolerate being motionless before hammering another key — a real player takes
 * ~10-25 frames (0.2-0.4 s) to notice and react. */
function humanSession(opts = {}) {
  const s = G.newGame()
  if (opts.hunters === false) s.hunters = []
  arm(s)
  let rnd = opts.seed || 1
  const next = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const p = s.player
  const panicAfter = opts.panicAfter == null ? 18 : opts.panicAfter
  let px = p.x, py = p.y, still = 0, maxStill = 0, worst = null
  const events = []          // motionless runs > 20f
  let ev = null
  let offCentreFrames = 0, maxDrift = 0, staleDirFrames = 0, driftTiles = new Map()
  let lastX = p.x, lastY = p.y

  for (let f = 0; f < (opts.ticks || 6000); f++) {
    // ── the human's finger ──
    const atCentreish = ((p.x % TILE) === 4 && (p.y % TILE) === 4)
    if (still >= panicAfter) {
      // stuck: they mash a direction that LOOKS open from where they stand
      const turns = legalTurns(s, p).filter((d) => d !== p.wantDir)
      if (turns.length) p.wantDir = turns[Math.floor(next() * turns.length) % turns.length]
    } else if (atCentreish && next() < (opts.turnRate == null ? 0.22 : opts.turnRate)) {
      p.wantDir = nearestDotDir(s, p, { allowReverse: next() < 0.08 })
    }

    const beforePhase = s.phase
    G.tick(s)
    if (s.phase === 'settled' || s.phase === 'idle' || s.phase === 'dying') arm(s)

    // ── instrumentation ──
    const dx = Math.abs(p.x - px), dy = Math.abs(p.y - py)
    const moved = !(dx === 0 && dy === 0)
    const hunterAdj = s.hunters.some((h) => Math.abs(h.col - p.col) + Math.abs(h.row - p.row) <= 1)
    if (!moved) {
      still++
      if (still > maxStill) { maxStill = still }
      if (still === 21) {
        ev = { startFrame: f, col: p.col, row: p.row, ox: p.x % TILE, oy: p.y % TILE,
               dir: p.dir, wantDir: p.wantDir, stun: s.stunFrames, stall: p.stall,
               hunterAdj, len: 0,
               turnLegal: p.wantDir ? legalTurns(s, p).includes(p.wantDir) : null }
      }
      if (ev) ev.len = still
    } else {
      if (ev) { events.push(ev); ev = null }
      still = 0
    }
    // corridor-centreline drift: which axis is the player travelling on?
    const horiz = (p.x !== lastX), vert = (p.y !== lastY)
    if (horiz && !vert) {
      const drift = Math.abs((p.y % TILE) - 4)
      if (drift > 0) { offCentreFrames++; driftTiles.set(`${p.col},${p.row}`, Math.max(driftTiles.get(`${p.col},${p.row}`) || 0, drift)) }
      if (drift > maxDrift) maxDrift = drift
      if (p.dir !== 'left' && p.dir !== 'right') staleDirFrames++
    } else if (vert && !horiz) {
      const drift = Math.abs((p.x % TILE) - 4)
      if (drift > 0) { offCentreFrames++; driftTiles.set(`${p.col},${p.row}`, Math.max(driftTiles.get(`${p.col},${p.row}`) || 0, drift)) }
      if (drift > maxDrift) maxDrift = drift
      if (p.dir !== 'up' && p.dir !== 'down') staleDirFrames++
    }
    lastX = p.x; lastY = p.y
    px = p.x; py = p.y
  }
  if (ev) events.push(ev)
  return { s, maxStill, events, offCentreFrames, maxDrift, staleDirFrames, driftTiles,
           ticks: opts.ticks || 6000 }
}

line('')
line('B. HUMAN-STYLE SESSIONS through the real engine tick()')
line('   (holds a heading, turns at junctions toward dots, reacts to being stuck')
line('    after 18 frames = 0.3 s — a random-input bot is exactly what is in question)')
const sessions = []
for (let i = 1; i <= 8; i++) {
  sessions.push(humanSession({ seed: i * 7919, ticks: 6000, hunters: i % 2 === 1 }))
}
line('')
line('   ses  hunters  maxStill  runs>20f  longest run detail')
let allEvents = []
sessions.forEach((r, i) => {
  const worst = r.events.slice().sort((a, b) => b.len - a.len)[0]
  allEvents = allEvents.concat(r.events.map((e) => ({ ...e, ses: i + 1 })))
  const d = worst
    ? `${String(worst.len).padStart(4)}f @ (${worst.col},${worst.row}) dir=${worst.dir} want=${worst.wantDir} ` +
      `stun=${worst.stun} legalTurn=${worst.turnLegal} hunterAdj=${worst.hunterAdj}`
    : '—'
  line(`   ${String(i + 1).padStart(3)}  ${String(!!(i % 2 === 0)).padEnd(7)}  ${String(r.maxStill).padStart(8)}  ` +
       `${String(r.events.length).padStart(8)}  ${d}`)
})

line('')
line('   every motionless run > 20 frames, all 8 sessions, worst 25:')
line('     len  tile        dir    want   stun stall hAdj turnLegal')
for (const e of allEvents.sort((a, b) => b.len - a.len).slice(0, 25)) {
  line(`   ${String(e.len).padStart(5)}f  (${String(e.col).padStart(2)},${String(e.row).padStart(2)})   ` +
       `${String(e.dir).padEnd(6)} ${String(e.wantDir).padEnd(6)} ${String(e.stun).padStart(4)} ` +
       `${String(e.stall).padStart(5)} ${String(e.hunterAdj).padEnd(5)} ${e.turnLegal}`)
}
// repeats: same tile showing up across independent sessions
const tileHits = new Map()
for (const e of allEvents) {
  const k = `(${e.col},${e.row}) dir=${e.dir}`
  if (!tileHits.has(k)) tileHits.set(k, { n: 0, ses: new Set(), max: 0 })
  const t = tileHits.get(k); t.n++; t.ses.add(e.ses); t.max = Math.max(t.max, e.len)
}
line('')
line('   REPEATS — same (tile, heading) across independent sessions:')
for (const [k, t] of [...tileHits.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 15)) {
  line(`     ${k.padEnd(26)} hits=${String(t.n).padStart(3)}  sessions=${t.ses.size}/8  longest=${t.max}f`)
}
const stunExplained = allEvents.filter((e) => e.stun > 0).length
line('')
line(`   runs>20f explained by the designed stun (stunFrames>0 at onset): ` +
     `${stunExplained} / ${allEvents.length}`)
line(`   runs>20f where the HELD direction was a LEGAL open tile: ` +
     `${allEvents.filter((e) => e.turnLegal === true).length} / ${allEvents.length}`)

/* ─────────────────────────────────────────────────────────────────────────
 * C. THE "DOESN'T FIT" HALF — off-centreline travel.
 * ──────────────────────────────────────────────────────────────────────── */
line('')
line('C. CORRIDOR-CENTRELINE DRIFT (the "does not fit in the map" half)')
line('   ses  frames off-centre  % of moving frames  max drift px  stale-dir frames')
sessions.forEach((r, i) => {
  line(`   ${String(i + 1).padStart(3)}  ${String(r.offCentreFrames).padStart(17)}  ` +
       `${String(((r.offCentreFrames / r.ticks) * 100).toFixed(1) + '%').padStart(18)}  ` +
       `${String(r.maxDrift).padStart(12)}  ${String(r.staleDirFrames).padStart(16)}`)
})

/* ─────────────────────────────────────────────────────────────────────────
 * D. TARGETED REPRODUCTIONS — deterministic, no RNG.
 * ──────────────────────────────────────────────────────────────────────── */
line('')
line('D. DETERMINISTIC REPRODUCTIONS (no RNG, no hunters)')

function repro(label, startCol, startRow, holdDir, thenPress, framesHold, framesPress) {
  const s = G.newGame(); s.hunters = []; arm(s)
  const p = s.player
  p.x = E.centreOf(startCol); p.y = E.centreOf(startRow)
  p.col = startCol; p.row = startRow; p.dir = holdDir; p.wantDir = holdDir
  for (let f = 0; f < framesHold; f++) G.tick(s)
  const restX = p.x, restY = p.y, restCol = p.col, restRow = p.row
  p.wantDir = thenPress
  let movedAt = -1
  for (let f = 0; f < framesPress; f++) {
    const bx = p.x, by = p.y
    G.tick(s)
    if ((p.x !== bx || p.y !== by) && movedAt < 0) movedAt = f
  }
  const nc = M.wrapCol(restCol + D[thenPress][0], restRow), nr = restRow + D[thenPress][1]
  const legal = !M.isWall(s.grid, nc, nr)
  line(`   ${label}`)
  line(`     rest at tile (${restCol},${restRow})  px=(${restX},${restY})  ` +
       `offCentre=(${restX % TILE - 4},${restY % TILE - 4})  dir=${p.dir}`)
  line(`     tile ${thenPress} of rest tile is ${legal ? 'OPEN' : 'WALL'};  ` +
       `after pressing ${thenPress} for ${framesPress}f: ` +
       (movedAt < 0 ? `*** NEVER MOVED ***  (x,y unchanged, wantDir still ${p.wantDir})`
                    : `moved on frame ${movedAt}`))
  return movedAt
}

repro('R1  run LEFT into the west wall of avenue row 5, then press UP',
      10, 5, 'left', 'up', 200, 240)
repro('R2  run LEFT into the west wall of avenue row 5, then press DOWN',
      10, 5, 'left', 'down', 200, 240)
repro('R3  run RIGHT into the east wall of avenue row 5, then press UP  (control)',
      10, 5, 'right', 'up', 200, 240)
repro('R4  run UP into the north wall of column 1, then press RIGHT',
      1, 10, 'up', 'right', 300, 240)
repro('R5  run DOWN into the south wall of column 1, then press RIGHT  (control)',
      1, 20, 'down', 'right', 300, 240)
repro('R6  run LEFT into the west wall of avenue row 25, then press UP',
      13, 25, 'left', 'up', 200, 240)
repro('R7  run UP into the top of the maze at col 13 (the GATE column), press LEFT',
      13, 5, 'up', 'left', 300, 240)
repro('R8  run LEFT along TUNNEL row 9 (wraps — should never block)',
      13, 9, 'left', 'up', 400, 240)

/* E. the same rest states, but pressing every direction in turn — what a
 *    frustrated player actually does. */
line('')
line('E. FROM A LEFT-WALL REST, WHICH KEYS DO ANYTHING?')
{
  const s = G.newGame(); s.hunters = []; arm(s)
  const p = s.player
  p.x = E.centreOf(10); p.y = E.centreOf(5); p.col = 10; p.row = 5; p.dir = 'left'; p.wantDir = 'left'
  for (let f = 0; f < 200; f++) G.tick(s)
  const bx = p.x, by = p.y, bcol = p.col, brow = p.row
  line(`   resting at (${bcol},${brow}) px=(${bx},${by}) dir=${p.dir}`)
  for (const key of DIRS4) {
    const s2 = G.newGame(); s2.hunters = []; arm(s2)
    const q = s2.player
    q.x = bx; q.y = by; q.col = bcol; q.row = brow; q.dir = 'left'; q.wantDir = key
    let moved = false
    for (let f = 0; f < 120; f++) { const ax = q.x, ay = q.y; G.tick(s2); if (q.x !== ax || q.y !== ay) { moved = true; break } }
    const nc = M.wrapCol(bcol + D[key][0], brow), nr = brow + D[key][1]
    const openN = !M.isWall(s2.grid, nc, nr)
    line(`     press ${key.padEnd(6)} tile is ${openN ? 'OPEN' : 'WALL'}  ->  ${moved ? 'moves' : 'NOTHING HAPPENS'}`)
  }
}

/* F. TUNNEL + GATE spot checks. */
line('')
line('F. TUNNEL ROWS + GATE')
for (const row of M.TUNNEL_ROWS) {
  const s = G.newGame(); s.hunters = []; arm(s)
  const p = s.player
  p.x = E.centreOf(13); p.y = E.centreOf(row); p.col = 13; p.row = row; p.dir = 'left'; p.wantDir = 'left'
  let wraps = 0, lastCol = p.col, stuckFrames = 0, maxStuck = 0, lastX = p.x
  for (let f = 0; f < 2000; f++) {
    G.tick(s)
    if (p.x === lastX) { stuckFrames++; if (stuckFrames > maxStuck) maxStuck = stuckFrames } else stuckFrames = 0
    if (p.col > lastCol + 5) wraps++
    lastCol = p.col; lastX = p.x
  }
  line(`   tunnel row ${row}: 2000 frames holding LEFT -> ${wraps} wraps, longest motionless ${maxStuck}f`)
}
{
  const s = G.newGame(); s.hunters = []; arm(s)
  const p = s.player
  const gate = M.GATE
  line(`   GATE tile (${gate.col},${gate.row}) is ${M.isWall(s.grid, gate.col, gate.row) ? 'a WALL' : 'open'}; ` +
       `neighbours: ` + DIRS4.map((d) => `${d}=${M.isWall(s.grid, M.wrapCol(gate.col + D[d][0], gate.row), gate.row + D[d][1]) ? 'wall' : 'open'}`).join(' '))
}

line('')
line('='.repeat(78))
