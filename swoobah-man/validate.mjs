/* Swoobah Man — node-side gate. Runs the maze validator + hunter-AI unit checks
 * outside the browser, so a broken maze or a broken targeting rule fails before
 * anyone opens index.html.  Run:  node validate.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const load = (f) => {
  const src = readFileSync(join(here, 'js', f), 'utf8')
  // The game files are plain scripts (so index.html opens from file://).
  // Run them against globalThis, which is what they assign to.
  new Function(src).call(globalThis)
}

let failures = 0
const ok = (name, fn) => {
  try {
    const detail = fn()
    console.log(`  PASS  ${name}${detail ? ' — ' + detail : ''}`)
  } catch (e) {
    failures++
    console.log(`  FAIL  ${name} — ${e.message}`)
  }
}

console.log('\nSwoobah Man — validation gate\n')

console.log('tables.js')
ok('loads', () => { load('tables.js'); return 'FPS ' + globalThis.SwoobahTables.FPS.toFixed(5) })
ok('60.606 Hz frame time is 16.5 ms', () => {
  const ms = globalThis.SwoobahTables.FRAME_MS
  if (Math.abs(ms - 16.5) > 0.01) throw new Error(`frame is ${ms.toFixed(3)} ms`)
  return ms.toFixed(3) + ' ms'
})
ok('§7.3 second→frame conversions (7s=424, 20s=1212, 5s=303)', () => {
  const f = globalThis.SwoobahTables.frames
  if (f(7) !== 424) throw new Error(`7s = ${f(7)}f, expected 424`)
  if (f(20) !== 1212) throw new Error(`20s = ${f(20)}f, expected 1212`)
  if (f(5) !== 303) throw new Error(`5s = ${f(5)}f, expected 303`)
  return '424 / 1212 / 303'
})
ok('§7.2 speed table — layer 1 player is FASTER than hunters', () => {
  const s = globalThis.SwoobahTables.speedFor(1)
  if (!(s.player > s.hunter)) throw new Error(`player ${s.player} !> hunter ${s.hunter}`)
  return `${s.player}% vs ${s.hunter}%`
})
ok('§7.2 speed table — layer 21+ hunters are PERMANENTLY faster', () => {
  const s = globalThis.SwoobahTables.speedFor(21)
  if (!(s.hunter > s.player)) throw new Error(`hunter ${s.hunter} !> player ${s.player}`)
  const s99 = globalThis.SwoobahTables.speedFor(99)
  if (s99.player !== s.player) throw new Error('layer 99 did not clamp to the 21+ row')
  return `${s.hunter}% vs ${s.player}% — only cornering saves you`
})
ok('§7.2 tunnel slows hunters, never the player', () => {
  for (const row of globalThis.SwoobahTables.SPEED_ROWS) {
    if (row.tunnel >= row.hunter) throw new Error(`layer ${row.layer}: tunnel ${row.tunnel} !< hunter ${row.hunter}`)
  }
  return 'all 21 layers'
})
ok('§7.2 layer 17/19/20/21 have no Fragile state', () => {
  const t = globalThis.SwoobahTables
  for (const L of [17, 19, 20, 21]) {
    if (t.speedFor(L).fragileSec !== 0) throw new Error(`layer ${L} still has a fragile window`)
  }
  return 'power orb reverses but no longer frightens'
})

console.log('\nmaze.js')
ok('loads + self-validates (28x31, connectivity, dead ends, spawns)', () => {
  load('maze.js')
  const s = globalThis.SwoobahMaze.stats
  return `${s.open} open tiles · ${s.orbs} collectibles · ${s.tunnels} tunnels`
})
ok('§5.6 at least 2 tunnels', () => {
  const n = globalThis.SwoobahMaze.TUNNEL_ROWS.length
  if (n < 2) throw new Error(`only ${n}`)
  return 'rows ' + globalThis.SwoobahMaze.TUNNEL_ROWS.join(' + ')
})
ok('§2 topology differs from the protected layout', () => {
  const M = globalThis.SwoobahMaze
  if (M.TUNNEL_ROWS.length === 1) throw new Error('single mid-row tunnel is the protected arrangement')
  if (M.HUNTERS.length === 4) throw new Error('4 hunters is the protected roster size — ship 3 or 5')
  return `${M.HUNTERS.length} hunters, no ghost house, ${M.TUNNEL_ROWS.length} tunnels`
})
ok('tunnel wrap is symmetric', () => {
  const M = globalThis.SwoobahMaze
  const r = M.TUNNEL_ROWS[0]
  if (M.wrapCol(-1, r) !== M.W - 1) throw new Error('left wrap broken')
  if (M.wrapCol(M.W, r) !== 0) throw new Error('right wrap broken')
  if (M.wrapCol(-1, 5) !== -1) throw new Error('non-tunnel row must not wrap')
  return 'ok'
})

console.log('\nentities.js — §7.1 hunter AI')
ok('loads', () => { load('entities.js'); return 'ok' })
ok('§7.1 tie-break order is UP > LEFT > DOWN > RIGHT', () => {
  const order = globalThis.SwoobahEntities.DIR_ORDER.map((d) => d.name)
  const want = ['up', 'left', 'down', 'right']
  if (order.join(',') !== want.join(',')) throw new Error('got ' + order.join(','))
  return order.join(' > ')
})
ok('§7.1 offsetAhead keeps the UP+LEFT overflow quirk', () => {
  const E = globalThis.SwoobahEntities
  const up = E.offsetAhead({ col: 10, row: 10, dir: 'up' }, 4)
  if (up.col !== 6 || up.row !== 6) throw new Error(`up gave (${up.col},${up.row}), expected (6,6)`)
  const left = E.offsetAhead({ col: 10, row: 10, dir: 'left' }, 4)
  if (left.col !== 6 || left.row !== 10) throw new Error(`left gave (${left.col},${left.row})`)
  return 'UP overflows into -x, as the hardware did'
})
ok('§7.1 CHASER targets the player tile exactly', () => {
  const E = globalThis.SwoobahEntities
  const t = E.targetFor({ id: 'chaser' }, { col: 7, row: 20, dir: 'left' }, { col: 1, row: 1 })
  if (t.col !== 7 || t.row !== 20) throw new Error(`got (${t.col},${t.row})`)
  return '(7,20)'
})
ok('§7.1 AMBUSHER targets 4 tiles ahead', () => {
  const E = globalThis.SwoobahEntities
  const t = E.targetFor({ id: 'ambusher' }, { col: 7, row: 20, dir: 'right' }, { col: 1, row: 1 })
  if (t.col !== 11 || t.row !== 20) throw new Error(`got (${t.col},${t.row})`)
  return '(11,20)'
})
ok('§7.1 FLANKER reflects the chaser through a 2-ahead pivot', () => {
  const E = globalThis.SwoobahEntities
  // player (10,10) facing right → pivot (12,10); chaser at (4,10)
  // target = 2*pivot - chaser = (20,10)
  const t = E.targetFor({ id: 'flanker' }, { col: 10, row: 10, dir: 'right' }, { col: 4, row: 10 })
  if (t.col !== 20 || t.row !== 10) throw new Error(`got (${t.col},${t.row})`)
  return '(20,10)'
})
ok('§7.1 ERRATIC flips at distance 8', () => {
  const E = globalThis.SwoobahEntities
  const far = E.targetFor({ id: 'erratic', col: 1, row: 1, patrol: { col: 1, row: 33 } }, { col: 20, row: 20, dir: 'up' }, null)
  if (far.col !== 20 || far.row !== 20) throw new Error('far should chase the player')
  const near = E.targetFor({ id: 'erratic', col: 19, row: 20, patrol: { col: 1, row: 33 } }, { col: 20, row: 20, dir: 'up' }, null)
  if (near.col !== 1 || near.row !== 33) throw new Error('near should bolt for its patrol corner')
  return 'chases far, scatters near'
})
ok('§7.1 targets are NOT clamped to the maze', () => {
  const M = globalThis.SwoobahMaze
  let outside = 0
  for (const h of M.HUNTERS) {
    if (h.patrol.row < 0 || h.patrol.row >= M.H || h.patrol.col < 0 || h.patrol.col >= M.W) outside++
  }
  if (outside === 0) throw new Error('every patrol target is inside the maze — the loop behaviour will be wrong')
  return `${outside}/${M.HUNTERS.length} patrol targets sit outside the grid, as intended`
})
ok('§7.1 hunters never reverse voluntarily', () => {
  const E = globalThis.SwoobahEntities
  const M = globalThis.SwoobahMaze
  const grid = M.build()
  // Sitting on the row-5 avenue heading right, with the target directly BEHIND.
  const choice = E.chooseExit(grid, { col: 10, row: 5, dir: 'right', mode: 'stalk' }, { col: 1, row: 5 })
  if (choice === 'left') throw new Error('hunter reversed to reach the target')
  return `picked "${choice}" rather than turning around`
})
ok('§7.1 no-up tiles block UP in stalk, allow it while fragile', () => {
  const E = globalThis.SwoobahEntities
  const M = globalThis.SwoobahMaze
  const grid = M.build()
  const t = M.NO_UP_TILES[0]
  const legalStalk = E.legalExits(grid, t.col, t.row, 'right', 'stalk')
  const legalFragile = E.legalExits(grid, t.col, t.row, 'right', 'fragile')
  if (legalStalk.indexOf('up') !== -1) throw new Error('UP was allowed in stalk on a no-up tile')
  if (legalFragile.indexOf('up') === -1) throw new Error('UP must be allowed while fragile')
  return `(${t.col},${t.row})`
})

console.log('\nmath.js + round.js — money layer')
ok('math.js loads + self-checks the whole ladder', () => {
  load('math.js')
  const S = globalThis.SwoobahMath
  return `${S.PROFILE_ORDER.length} profiles · ship ladder ${S.capRung(S.DEFAULT_PROFILE)} rungs to 5000x`
})
ok('RTP identity holds at every rung of the ship profile', () => {
  const S = globalThis.SwoobahMath
  const id = S.DEFAULT_PROFILE
  for (let n = 0; n <= S.capRung(id); n++) {
    const { num, den } = S.survivalRational(n, id)
    if (num * S.multiplierBps(n, id) !== S.TARGET_RTP_BPS * den) throw new Error(`rung ${n}`)
  }
  return `${S.capRung(id) + 1} rungs, all exactly 96.000000% (full proof: node rtp.mjs)`
})
ok('round.js loads', () => { load('round.js'); return 'ok' })

console.log('\ngame.js — headless engine smoke (real loop, no canvas)')
ok('loads without a DOM (chassis absent → no-op UI)', () => { load('game.js'); return 'ok' })

const G = globalThis.SwoobahGame
const Maze = globalThis.SwoobahMaze
const DIRS4 = ['up', 'left', 'down', 'right']

/** Drive the real engine headlessly. `hunters:false` removes the hunters so a
 *  single uninterrupted life can exercise movement / collection / waves without
 *  death resets confounding the counters. */
/** Put a round live without the async PF commit — the engine gate tests the
 *  ENGINE; the ladder and RTP are proven separately in rtp.mjs. `survived` is
 *  set unreachably high so the Warden never interrupts a traversal measurement. */
function arm(s, survived = 1e9) {
  s.round.phase = { kind: 'active' }
  s.round.survived = survived
  s.round.rung = 0
  s.round.outcome = null
  s.warden = null
  s.idleFrames = 0
  s.phase = 'play'
}

function drive(ticks, opts = {}) {
  const s = G.newGame()
  if (opts.hunters === false) s.hunters = []
  arm(s, opts.survived)
  let rnd = opts.seed || 12345
  const next = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  let wallHits = 0, deaths = 0, maxWave = 0, eaten = 0, prevRemaining = s.grid.remaining
  let travelled = 0, px = s.player.x, py = s.player.y, still = 0, maxStill = 0
  for (let f = 0; f < ticks; f++) {
    if (f % (opts.inputEvery || 11) === 0) s.player.wantDir = DIRS4[Math.floor(next() * 4)]
    const before = s.phase
    G.tick(s)
    if (before === 'play' && s.phase === 'dying') deaths++
    // A run can legitimately END mid-measurement (walked onto the GATE, or the
    // idle timer forced a cash-out). Re-arm so the traversal keeps being sampled.
    if (s.phase === 'settled' || s.phase === 'idle' || s.phase === 'dying') arm(s, opts.survived)
    if (s.grid.remaining < prevRemaining) { eaten += prevRemaining - s.grid.remaining }
    prevRemaining = s.grid.remaining
    if (Maze.isWall(s.grid, s.player.col, s.player.row)) wallHits++
    for (const h of s.hunters) if (Maze.isWall(s.grid, h.col, h.row)) wallHits++
    if (s.waveIdx > maxWave) maxWave = s.waveIdx
    // Manhattan step, tunnel-wrap tolerant (a wrap jumps ~224px in one frame).
    const dx = Math.abs(s.player.x - px), dy = Math.abs(s.player.y - py)
    if (dx < 40 && dy < 40) travelled += dx + dy
    if (dx === 0 && dy === 0) { still++; if (still > maxStill) maxStill = still }
    else still = 0
    px = s.player.x; py = s.player.y
  }
  return { s, ticks, wallHits, deaths, maxWave, eaten, travelled, maxStill }
}

const chaos = drive(5500)                                   // full game, hunters live
const solo = drive(4000, { hunters: false, inputEvery: 7 }) // one uninterrupted life

ok('5500 ticks of random input against live hunters, nothing thrown', () =>
  `${chaos.ticks} ticks · ${chaos.deaths} deaths · ${chaos.eaten} orbs`)
ok('no entity ever occupies a wall tile', () => {
  const total = chaos.wallHits + solo.wallHits
  if (total > 0) throw new Error(`${total} wall occupancies`)
  return 'player + 5 hunters clean across both runs'
})
ok('hunters leave their dens', () => {
  const out = chaos.s.hunters.filter((h) => h.mode !== 'den').length
  if (out < 5) throw new Error(`only ${out}/5 released`)
  return 'all 5 released'
})
ok('player never STALLS (no permanent stick)', () => {
  /* Average speed is the wrong metric — it falls with input cadence, and
   * stopping dead against a wall is CORRECT arcade behaviour (you hold the
   * wall until a legal direction is given). A stall is being stuck with no way
   * out. Bound the longest motionless run instead: ~2 s is generous when the
   * harness only re-commands every 7-11 frames. */
  const LIMIT = 130
  for (const [name, r] of [['chaos', chaos], ['solo', solo]]) {
    if (r.maxStill > LIMIT) throw new Error(`${name}: motionless for ${r.maxStill} frames`)
  }
  return `longest motionless run — chaos ${chaos.maxStill}f · solo ${solo.maxStill}f (limit ${LIMIT}f) · ` +
         `speed ${(chaos.travelled / chaos.ticks).toFixed(2)}/${(solo.travelled / solo.ticks).toFixed(2)} px/frame`
})
ok('dots convert to rungs while a run is live', () => {
  if (chaos.eaten < 40) throw new Error(`only ${chaos.eaten} dots consumed`)
  return `${chaos.eaten} dots eaten across the chaos run`
})
ok('§7.2 cornering fires during normal play', () => {
  if (solo.s.player.cornerPx === 0) throw new Error('never cornered — the doubled-step path is dead')
  return `${solo.s.player.cornerPx} cornering pixels in 4000 frames`
})
ok('§7.1 wave scheduler advances patrol→stalk', () => {
  // Layer 1 phase 1 is 424 frames of Patrol, then 1212 of Stalk.
  if (solo.maxWave === 0) throw new Error('wave scheduler never advanced in 4000 frames')
  return `reached wave phase ${solo.maxWave} (${G.currentMode(solo.s)})`
})
ok('score stays a non-negative integer', () => {
  for (const r of [chaos, solo]) {
    if (!Number.isInteger(r.s.score) || r.s.score < 0) throw new Error(`score = ${r.s.score}`)
  }
  return `${chaos.s.score} / ${solo.s.score}`
})
/** BFS from the player's tile to the nearest remaining collectible; returns the
 *  first step direction. Used by the autopilot below — this walks the board with
 *  the REAL movement + collision code, so it proves physical reachability, not
 *  just graph connectivity. */
function stepToNearestOrb(s) {
  const W = Maze.W, H = Maze.H, N = W * H
  const start = s.player.row * W + s.player.col
  const prev = new Int32Array(N).fill(-1)
  const seen = new Uint8Array(N)
  const q = [start]
  seen[start] = 1
  const D = [[0, -1], [-1, 0], [0, 1], [1, 0]]
  let goal = -1
  for (let qi = 0; qi < q.length; qi++) {
    const cur = q[qi]
    const cc = cur % W, cr = (cur - cc) / W
    if (cur !== start && (s.grid.orbs[cur] || s.grid.power[cur])) { goal = cur; break }
    for (const [dx, dy] of D) {
      const nc = Maze.wrapCol(cc + dx, cr), nr = cr + dy
      if (nr < 0 || nr >= H) continue
      if (Maze.isWall(s.grid, nc, nr)) continue
      const k = nr * W + nc
      if (seen[k]) continue
      seen[k] = 1; prev[k] = cur; q.push(k)
    }
  }
  if (goal === -1) return null
  let cur = goal
  while (prev[cur] !== start && prev[cur] !== -1) cur = prev[cur]
  const cc = cur % W, cr = (cur - cc) / W
  if (cr < s.player.row) return 'up'
  if (cr > s.player.row) return 'down'
  if (cc === s.player.col) return null
  if (Math.abs(cc - s.player.col) > 1) return cc > s.player.col ? 'left' : 'right'  // tunnel wrap
  return cc > s.player.col ? 'right' : 'left'
}

ok('§5.6 every orb is physically reachable — autopilot clears the maze', () => {
  const s = G.newGame()
  s.hunters = []
  arm(s)
  let guard = 0, stuck = 0, lastRemaining = s.grid.remaining
  while (s.grid.remaining > 0 && guard < 300000) {
    const d = stepToNearestOrb(s)
    if (d) s.player.wantDir = d
    G.tick(s)
    if (s.phase !== 'play') arm(s)          // gate cash-out / idle cash-out ends a run
    guard++
    if (guard % 600 === 0) {
      if (s.grid.remaining === lastRemaining) { stuck++; if (stuck > 3) break }
      else stuck = 0
      lastRemaining = s.grid.remaining
    }
  }
  if (s.grid.remaining > 0) {
    throw new Error(`${s.grid.remaining}/${s.grid.orbCount} orbs unreachable after ${guard} frames`)
  }
  return `all ${s.grid.orbCount} collected in ${guard} frames (~${(guard / 60.6).toFixed(0)} s)`
})

console.log('\nrender path — headless canvas stub')
/* The draw code was never exercised by this gate: a typo in drawMaze/drawGate/
 * drawHud would sail through every other check and only show up as a frozen
 * canvas in a browser. Stub a 2D context, run real frames, and assert the
 * render both COMPLETES and actually paints. */
function stubCtx() {
  const calls = { fillRect: 0, fillText: 0, drawImage: 0, arc: 0, fill: 0, stroke: 0 }
  const noop = () => {}
  const ctx = new Proxy({}, {
    get(_, k) {
      if (k in calls) return (...a) => { calls[k]++; return undefined }
      if (k === 'canvas') return { width: 448, height: 576 }
      if (k === 'measureText') return () => ({ width: 10 })
      return typeof k === 'string' ? noop : undefined
    },
    set() { return true },
  })
  return { ctx, calls }
}

ok('render() completes and paints, idle + live + bust', () => {
  const G = globalThis.SwoobahGame
  const stub = stubCtx()
  const s = G.newGame()
  // hand the engine our stubbed contexts
  G.__setContextsForTest(stub.ctx, stub.ctx, { width: 448, height: 576 })
  G.render(s)                                   // idle
  arm(s)
  for (let i = 0; i < 400; i++) { s.player.wantDir = DIRS4[i % 4]; G.tick(s) }
  G.render(s)                                   // live run
  s.round.survived = 0; s.round.rung = 0
  G.tick(s)
  G.render(s)                                   // warden / settled
  if (stub.calls.fillRect < 100) throw new Error(`only ${stub.calls.fillRect} fillRect calls — maze mass is not painting`)
  if (stub.calls.drawImage < 3) throw new Error('backbuffer never blitted to screen')
  if (stub.calls.fillText < 3) throw new Error('no text painted (HUD / GATE plate missing)')
  return `${stub.calls.fillRect} fillRect · ${stub.calls.fillText} fillText · ${stub.calls.drawImage} blits`
})

/* §5.9 again: the death sequence is the most emotionally loaded frame in the
 * product and the largest block of pure draw code in it, and the check above
 * only ever renders its FIRST frame. A typo inside the sprite-pose loop would
 * sail through and only appear as a frozen canvas mid-death, in a browser, on
 * a bust. Walk a real Warden death and assert each of the four beats actually
 * paints its own shape — measured by how many rects each beat adds over the
 * static board, so this fails if the pose loop ever stops emitting pixels. */
ok('death sequence paints all four beats (prologue / seize / winding / rest)', () => {
  const G = globalThis.SwoobahGame
  const T = globalThis.SwoobahTables
  const s = G.newGame()
  s.hunters = []                                  // no stuns — keep the walk short
  arm(s, 3)                                       // the Warden is under dot 4
  let guard = 0
  while (s.phase === 'play' && guard < 20000) {
    const d = stepToNearestOrb(s)
    if (d) s.player.wantDir = d
    G.tick(s)
    guard++
  }
  if (s.phase !== 'dying') throw new Error(`never reached the Warden (phase ${s.phase})`)
  if (!s.warden) throw new Error('dying with no Warden recorded')

  const stub = stubCtx()
  G.__setContextsForTest(stub.ctx, stub.ctx, { width: 448, height: 576 })
  const total = T.TIMING.PRE_DEATH_PAUSE + T.TIMING.DEATH_ANIM_FRAMES
  const rectsAt = []
  for (let f = 0; f <= total; f++) {
    const before = stub.calls.fillRect
    G.render(s)
    rectsAt.push(stub.calls.fillRect - before)
    G.tick(s)
  }
  if (s.phase !== 'settled') throw new Error(`death did not resolve on time (phase ${s.phase} after ${total}f)`)

  const prologue = rectsAt[2]                     // vector avatar + the revealed dot
  const seize = rectsAt[7]                        // solid pixel silhouette
  const winding = rectsAt[12]                     // first sprite pose
  const rest = rectsAt[total - 5]                 // the Warden's dot alone
  if (seize - prologue < 100) throw new Error(`seize drew only ${seize - prologue} extra rects`)
  if (winding - prologue < 40) throw new Error(`winding drew only ${winding - prologue} extra rects`)
  if (rest > prologue + 10) throw new Error(`rest still drawing ${rest - prologue} extra rects — it never came to rest`)
  return `dot ${s.round.survived + 1} · +${seize - prologue} rects seized · +${winding - prologue} wound · +${rest - prologue} at rest`
})

console.log(failures === 0 ? '\nALL GREEN\n' : `\n${failures} FAILURE(S)\n`)
process.exit(failures === 0 ? 0 : 1)
