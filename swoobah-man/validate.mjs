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
/* The draw code was never exercised by this gate: a typo in drawBoard/drawGate/
 * drawCollectibles would sail through every other check and only show up as a
 * frozen canvas in a browser. Stub a 2D context, run real frames, and assert
 * the render both COMPLETES and actually paints.
 *
 * The stub now also records every fillStyle/strokeStyle assigned and every
 * transform set. That is what lets the assertions below survive the move from
 * a pixel backbuffer to a vector board: counting `fillRect` used to be a proxy
 * for "the maze mass painted", and the maze mass is no longer made of
 * fillRects. Recording the INK proves each layer of the board actually ran. */
function stubCtx(w = 448) {
  const calls = {
    fillRect: 0, fillText: 0, drawImage: 0, arc: 0, ellipse: 0, fill: 0, stroke: 0,
    clip: 0, clearRect: 0, roundRect: 0, rect: 0, save: 0, restore: 0,
  }
  const ink = new Set()
  const transforms = []
  const h = Math.round(w * 256 / 232)
  const noop = () => {}
  const grad = { addColorStop: (_, c) => ink.add(String(c)) }
  const ctx = new Proxy({}, {
    get(_, k) {
      if (k in calls) return () => { calls[k]++ }
      if (k === 'setTransform') return (...a) => { transforms.push(a) }
      if (k === 'createLinearGradient') return () => grad
      if (k === 'canvas') return { width: w, height: h }
      if (k === 'measureText') return () => ({ width: 10 })
      return typeof k === 'string' ? noop : undefined
    },
    set(_, k, v) {
      if (k === 'fillStyle' || k === 'strokeStyle' || k === 'shadowColor') ink.add(String(v))
      return true
    },
  })
  return { ctx, calls, ink, transforms, w, h }
}

/** Three real frames — idle, mid-run, and the Warden — through the real render. */
function threeFrames(stub) {
  const G = globalThis.SwoobahGame
  const s = G.newGame()
  G.__setContextsForTest(stub.ctx, { width: stub.w, height: stub.h })
  G.render(s)                                   // idle
  arm(s)
  for (let i = 0; i < 400; i++) { s.player.wantDir = DIRS4[i % 4]; G.tick(s) }
  G.render(s)                                   // live run
  s.round.survived = 0; s.round.rung = 0
  G.tick(s)
  G.render(s)                                   // warden / settled
  return s
}

ok('render() completes and paints, idle + live + bust', () => {
  /* WAS: `fillRect >= 100` (the maze mass was 600-odd 8x8 fillRects) and
   * `drawImage >= 3` (the 224x288 backbuffer reaching the screen). Neither
   * exists now — the board is compound paths and there is no backbuffer — so
   * both would have passed forever on an empty canvas. Replaced with counts of
   * the primitives the vector board is actually made of. */
  const stub = stubCtx()
  threeFrames(stub)
  const c = stub.calls
  if (c.fill < 3 * 6) throw new Error(`only ${c.fill} path fills over 3 frames — the board is not painting`)
  if (c.stroke < 3 * 3) throw new Error(`only ${c.stroke} strokes — the lit rim / coin slash / gate arch is missing`)
  if (c.roundRect < 3 * 500) throw new Error(`only ${c.roundRect} roundRects — the slab is not being traced per tile`)
  if (c.arc < 3 * 200) throw new Error(`only ${c.arc} arcs — the coins are not being drawn`)
  if (c.clearRect < 3) throw new Error('the transparent canvas is never cleared — frames will composite on top of each other')
  if (c.fillText < 3) throw new Error('no text painted (GATE plate / banner missing)')
  return `${c.fill} fills · ${c.stroke} strokes · ${c.roundRect} roundRects · ${c.arc} arcs · ${c.fillText} fillText`
})

ok('render() applies the DEVICE transform, so a DPR-3 phone gets a DPR-3 board', () => {
  /* This is the check that replaces "backbuffer blitted to screen", and it is a
   * stronger one. The classic failure of a vector canvas is drawing in logical
   * units into a backing store sized in device pixels: nothing throws, every
   * count above still passes, and the board renders into the top-left corner at
   * a third of its size on exactly the DPR-3 phones this change is for.
   * Assert the one scale factor that cannot be wrong. */
  /* A real Pixel 7 backing store: (412 CSS viewport - 16px bezel rail) x DPR 3.
   * Derived, not a magic number, so the fixture cannot drift out of meaning
   * the day the board's aspect changes again. */
  const stub = stubCtx((412 - 16) * 3)
  threeFrames(stub)
  const V = globalThis.SwoobahGame.VIEW
  const want = stub.w / V.W
  const tileDevicePx = want * V.TILE
  if (tileDevicePx < 30) {
    throw new Error(`a Pixel 7 would get a ${tileDevicePx.toFixed(1)}px tile — DPR is not reaching the board`)
  }
  const scales = stub.transforms.map((t) => t[0])
  if (!scales.some((v) => Math.abs(v - want) < 1e-9)) {
    throw new Error(`no setTransform at the device scale ${want.toFixed(4)} — saw ${JSON.stringify(scales.slice(0, 6))}`)
  }
  if (!scales.some((v) => v === 1)) throw new Error('the canvas is never cleared in device space')
  if (Math.abs(V.scale() - want) > 1e-9) throw new Error(`VIEW.scale() reports ${V.scale()}, not ${want}`)
  return `${stub.w}px backing store → setTransform(${want.toFixed(4)}) · tile = ${tileDevicePx.toFixed(2)} device px`
})

ok('every layer of the premium board actually paints its own ink', () => {
  /* The board is five stacked layers and any one of them can silently stop
   * painting — a loop that never enters, a colour that resolves to undefined,
   * a `continue` in the wrong place — without throwing and without changing a
   * single call count. Assert the INK: each layer's colour has to reach the
   * context at least once across three real frames. */
  const stub = stubCtx()
  threeFrames(stub)
  const P = globalThis.SwoobahGame.PAL
  const need = [
    ['the slab shadow / mouth', P.pit],
    ['the corridor floor', P.floor],
    ['the checker', P.floorLift],
    ['the block mass (thickness)', P.wallMass],
    ['the lit rim', P.wallLit],
    ['coin gold', P.orb],
    ['coin highlight', P.orbHi],
    ['coin shade', P.orbLo],
    ['the GATE (volt or its idle filament)', P.player],
  ]
  const missing = need.filter(([, hex]) => !stub.ink.has(hex)).map(([name]) => name)
  if (missing.length) throw new Error(`never painted: ${missing.join(' · ')}`)
  /* The BODY is the one layer that goes through a gradient rather than a flat
   * fillStyle, so it is asserted through the gradient's own stops. */
  const body = [...stub.ink].filter((v) => /^rgb\(/.test(v))
  if (body.length < 2) throw new Error('the block body gradient has fewer than two stops — the one light is gone')
  return `${need.length} layers + a ${body.length}-stop body gradient`
})

ok('THE CORNER RULE: rounded only where BOTH neighbours are empty', () => {
  /* This one predicate is what turns 600 identical 8x8 tiles into one
   * continuous slab with soft outer corners and clean inner junctions — the
   * whole reason the premium look works on a real topology. It is a pure
   * function, so gate it directly instead of inferring it from a pixel count.
   * Corner order is roundRect's: [tl, tr, br, bl]. */
  const G = globalThis.SwoobahGame, Mz = globalThis.SwoobahMaze
  const grid = Mz.build()
  const R = (c, r) => G.slabCorners(grid, c, r).map((v) => (v > 0 ? 1 : 0)).join('')
  const cases = [
    // the board's own top-left corner: off-board counts as OPEN, so it rounds
    ['outer corner (0,0)', 0, 0, '1000'],
    ['outer corner (27,0)', Mz.W - 1, 0, '0100'],
    ['outer corner (0,30)', 0, Mz.H - 1, '0001'],
    ['outer corner (27,30)', Mz.W - 1, Mz.H - 1, '0010'],
    // mid-run of the top border: neighbours left and right are wall → flat
    ['top border run (10,0)', 10, 0, '0000'],
  ]
  for (const [name, c, r, want] of cases) {
    if (!Mz.isWall(grid, c, r)) throw new Error(`${name} is not a wall — the fixture is wrong`)
    const got = R(c, r)
    if (got !== want) throw new Error(`${name}: corners ${got}, expected ${want}`)
  }
  /* And the rule holds everywhere: no wall tile may round a corner that faces
   * another wall, because that is exactly what would re-open the seams. */
  let rounded = 0, flat = 0
  for (let r = 0; r < Mz.H; r++) {
    for (let c = 0; c < Mz.W; c++) {
      if (!Mz.isWall(grid, c, r)) continue
      const k = G.slabCorners(grid, c, r)
      const nb = (cc, rr) => (cc < 0 || cc >= Mz.W || rr < 0 || rr >= Mz.H) ? false : Mz.isWall(grid, cc, rr)
      const u = nb(c, r - 1), d = nb(c, r + 1), l = nb(c - 1, r), rt = nb(c + 1, r)
      const want = [(!u && !l), (!u && !rt), (!d && !rt), (!d && !l)]
      for (let i = 0; i < 4; i++) {
        if ((k[i] > 0) !== want[i]) throw new Error(`(${c},${r}) corner ${i} is ${k[i]}, rule says ${want[i]}`)
        if (want[i]) rounded++; else flat++
      }
    }
  }
  if (rounded === 0) throw new Error('not one corner rounds — the slab is a grid of squares')
  if (flat === 0) throw new Error('every corner rounds — the slab is a bag of lozenges')
  return `${rounded} rounded / ${flat} flat across ${rounded + flat} corners of the real 28x31 topology`
})

/* §5.9 again: the death sequence is the most emotionally loaded frame in the
 * product and the largest block of pure draw code in it, and the check above
 * only ever renders its FIRST frame. A typo inside the sprite-pose loop would
 * sail through and only appear as a frozen canvas mid-death, in a browser, on
 * a bust. Walk a real Warden death and assert each of the five beats actually
 * paints its own shape — measured by how many rects each beat adds over the
 * static board, so this fails if the pose loop ever stops emitting pixels.
 *
 * IT NOW ALSO GATES BEAT 3, THE PURSUER, on three properties that are the whole
 * reason the chase is allowed to exist at all:
 *   • it takes the SAME number of frames every time, from any tile;
 *   • capture is arithmetic, not a race — the distance to the capture point
 *     falls monotonically to zero on a fixed frame and the player cannot move
 *     during it, so there is nothing to outrun;
 *   • the spawn point is on the board from EVERY open tile of the real
 *     topology, so the pursuer is on screen from the frame it exists.
 * These are asserted against the pure exported functions rather than inferred
 * from pixel counts, and they are in this check rather than a new one so the
 * gate's own check count does not move. */
ok('death sequence paints all five beats (reveal / run / seize / winding / rest)', () => {
  const G = globalThis.SwoobahGame
  const T = globalThis.SwoobahTables
  const Mz = globalThis.SwoobahMaze
  const D = G.DEATH

  /* THE TIMELINE COUPLING, first: the window is the old one PLUS the run and
   * nothing else, so no beat that existed before this change can have been
   * quietly shortened to pay for the new one. */
  const oldWindow = T.TIMING.PRE_DEATH_PAUSE + T.TIMING.DEATH_ANIM_FRAMES
  if (D.TOTAL_F !== oldWindow + D.RUN_F) {
    throw new Error(`dying window is ${D.TOTAL_F}f, not ${oldWindow} + ${D.RUN_F} — a beat was traded away`)
  }
  if (D.SEIZE_AT - D.LOCK_AT !== D.RUN_F) throw new Error('the run beat is not RUN_F frames long')
  if (D.TOTAL_F - D.REST_AT !== 52) throw new Error(`rest is ${D.TOTAL_F - D.REST_AT}f, was 52`)
  /* 5x the layer-1 player, which is what makes it unoutrunnable rather than
   * merely fast. Read off the real speed table, not off a remembered number. */
  const playerPxF = T.pxPerFrame(T.speedFor(1).player)
  if (Math.abs(D.PURSUER_PX_PER_F / playerPxF - 5) > 1e-9) {
    throw new Error(`pursuer is ${(D.PURSUER_PX_PER_F / playerPxF).toFixed(2)}x the player, not 5x`)
  }

  /* CONSTANT DURATION MEANS CONSTANT DISTANCE, and constant distance is only
   * honest if it FITS. Walk every open tile of the real 28x31 board and prove
   * the spawn point lands inside it — this is the assertion that fails loudly
   * if the maze ever changes shape, instead of the pursuer quietly spawning
   * off-screen and eating the first frames of its own beat. */
  const grid = Mz.build()
  let worstRoom = Infinity, worstTile = null, openTiles = 0
  for (let r = 0; r < Mz.H; r++) {
    for (let c = 0; c < Mz.W; c++) {
      if (Mz.isWall(grid, c, r)) continue
      openTiles++
      const px = c * G.VIEW.TILE + G.VIEW.TILE / 2, py = r * G.VIEW.TILE + G.VIEW.TILE / 2
      const sp = G.pursuerSpawn(px, py)
      if (sp.room < worstRoom) { worstRoom = sp.room; worstTile = [c, r] }
      if (sp.x < 0 || sp.x > G.VIEW.BOARD_W || sp.y < 0 || sp.y > G.VIEW.BOARD_H) {
        throw new Error(`from tile ${c},${r} the pursuer would spawn off the board at ` +
                        `${sp.x.toFixed(1)},${sp.y.toFixed(1)} — reach ${D.PURSUER_REACH} exceeds ${sp.room.toFixed(1)}px of room`)
      }
    }
  }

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

  /* CAPTURE IS GUARANTEED, proved on the pure position function rather than on
   * the render: the gap closes by exactly PURSUER_PX_PER_F every frame and is
   * zero on DEATH_SEIZE_AT. Driven from the REAL warden of the walk above. */
  const cap = { x: s.warden.run.x1, y: s.warden.run.y1 }
  let prevGap = Infinity
  for (let e = D.LOCK_AT; e <= D.SEIZE_AT; e++) {
    const p = G.pursuerAt(s.warden, e)
    if (!p) throw new Error(`no pursuer on frame ${e}, inside its own window`)
    const gap = Math.hypot(cap.x - p.x, cap.y - p.y)
    if (gap >= prevGap) throw new Error(`gap did not close on frame ${e}: ${gap.toFixed(2)} vs ${prevGap.toFixed(2)}`)
    const step = prevGap === Infinity ? D.PURSUER_PX_PER_F : prevGap - gap
    if (Math.abs(step - D.PURSUER_PX_PER_F) > 1e-6) {
      throw new Error(`frame ${e} closed ${step.toFixed(4)}px, not the constant ${D.PURSUER_PX_PER_F}`)
    }
    prevGap = gap
  }
  if (prevGap > 1e-9) throw new Error(`pursuer stopped ${prevGap.toFixed(3)}px short of the capture point`)
  if (G.pursuerAt(s.warden, D.LOCK_AT - 1)) throw new Error('the pursuer exists before it spawns')
  if (G.pursuerAt(s.warden, D.SEIZE_AT + 1)) throw new Error('the pursuer outlives the capture')

  const stub = stubCtx()
  G.__setContextsForTest(stub.ctx, { width: stub.w, height: stub.h })
  const total = D.TOTAL_F
  const rectsAt = [], fillsAt = []
  for (let f = 0; f <= total; f++) {
    const before = stub.calls.fillRect, beforeFill = stub.calls.fill
    G.render(s)
    rectsAt.push(stub.calls.fillRect - before)
    fillsAt.push(stub.calls.fill - beforeFill)
    /* THE PLAYER CANNOT RUN. Shove full-speed input into every frame of the
     * chase from all four directions: `tick()` accepts none of it in the dying
     * phase, so the capture point cannot move away from the bolt. */
    s.player.wantDir = DIRS4[f % 4]
    G.tick(s)
  }
  if (s.phase !== 'settled') throw new Error(`death did not resolve on time (phase ${s.phase} after ${total}f)`)
  if (s.player.x !== s.warden.run.x1 || s.player.y !== s.warden.run.y1) {
    throw new Error(`the player MOVED during the death (${s.player.x},${s.player.y} vs capture ` +
                    `${s.warden.run.x1},${s.warden.run.y1}) — the chase would be escapable`)
  }

  /* The pixel beats are still measured the same way — how many 1x1 rects each
   * beat adds over the static board — and every sample index is now DERIVED
   * from the exported timeline instead of being a hand-counted frame number, so
   * inserting a beat can no longer leave this check silently sampling the wrong
   * one. That was a real hazard: the old `seize = rectsAt[7]` would now be
   * pointing at the middle of the run.
   *
   * The thresholds are unchanged. `seize` still has to paint a solid 12x12
   * silhouette (>=100 pixels), `winding` still has to paint a whole sprite pose
   * and be smaller than the seize, and `rest` is still held to an ABSOLUTE
   * ceiling rather than "within 10 of the prologue".
   *
   * The one number that moved is what REST is allowed to contain, and it moved
   * for a stated reason rather than to make this pass: the GATE is barred from
   * the lock frame on, and its lintel is a single static fillRect that is still
   * there at rest. Rest is therefore 1 rect where it used to be 0. It is
   * STILLNESS, not emptiness, that this gate is protecting — the same rect on
   * every frame forever is a still life — so the ceiling stays at 2 and the
   * pixel-level stillness proof is `_qa-death.mjs`'s frame-to-frame diff, which
   * must be 0 changed pixels across the whole of rest. */
  const reveal = rectsAt[2]                        // vector avatar + the revealed coin
  const seize = rectsAt[D.SEIZE_AT + 1]            // solid pixel silhouette
  const winding = rectsAt[D.WIND_AT + 1]           // first sprite pose
  const rest = rectsAt[total - 5]                  // the Warden's coin + the shut gate
  if (seize - reveal < 100) throw new Error(`seize drew only ${seize - reveal} extra rects`)
  if (winding - reveal < 40) throw new Error(`winding drew only ${winding - reveal} extra rects`)
  if (winding >= seize) throw new Error(`winding (${winding}) is not smaller than the seize (${seize}) — the body is not winding down`)
  if (rest > reveal) throw new Error(`rest draws ${rest} rects vs ${reveal} in the reveal — it never came to rest`)
  if (rest > 2) throw new Error(`rest still emits ${rest} rects/frame — the settled board must be completely still`)

  /* BEAT 3 HAS TO REACH THE CANVAS. The bolt is a path, not a rect, so it is
   * invisible to the counter above — a typo inside drawPursuer() would leave
   * every assertion so far green and ship a chase with no pursuer in it. Count
   * the path fills instead: the board, the coins, the gate and the held avatar
   * are identical on both sample frames, so the delta IS the bolt and its
   * three-frame smear. */
  const fillsRun = fillsAt[D.LOCK_AT + 3], fillsReveal = fillsAt[2]
  if (fillsRun - fillsReveal < 4) {
    throw new Error(`the run frame adds only ${fillsRun - fillsReveal} path fills over the reveal — ` +
                    'the pursuer and its smear are not painting')
  }
  if (fillsAt[D.LOCK_AT] - fillsReveal < 1) throw new Error('nothing appears on the spawn frame')
  if (fillsAt[D.SEIZE_AT + 1] >= fillsRun) throw new Error('the pursuer is still painting after the capture')

  return `dot ${s.round.survived + 1} · ${total}f window (${D.RUN_F}f run @ ${D.PURSUER_PX_PER_F}px/f = ` +
         `${D.PURSUER_REACH}px, tightest ray ${worstRoom.toFixed(1)}px at tile ${worstTile} of ${openTiles} open) · ` +
         `reveal ${reveal} · run +${fillsRun - fillsReveal} fills · seize ${seize} · wound ${winding} · rest ${rest} rects/frame`
})

/* ── the chassis: couplings that used to be comments, and the ladder ────────
 *
 * ui.js is loaded LAST on purpose. game.js captured its `UI` reference at load
 * time (`root.SwoobahUI || {no-ops}`), so the engine above keeps its headless
 * no-op chassis and nothing here can reach into a DOM that does not exist.
 * `ladderModel()` is pure — no document, no timing, no colour — which is what
 * makes it checkable out here at all.
 */
console.log('\nchassis — styles.css / ui.js couplings')
const css = readFileSync(join(here, 'styles.css'), 'utf8')
const gameSrc = readFileSync(join(here, 'js', 'game.js'), 'utf8')
const uiSrc = readFileSync(join(here, 'js', 'ui.js'), 'utf8')

ok('§5.6 stage rail: --stage-pad-x in styles.css == STAGE_PAD in game.js', () => {
  const token = css.match(/--stage-pad-x:\s*(\d+)px/)
  const konst = gameSrc.match(/var STAGE_PAD = (\d+)/)
  if (!token) throw new Error('no --stage-pad-x token in styles.css')
  if (!konst) throw new Error('no STAGE_PAD constant in game.js')
  if (token[1] !== konst[1]) throw new Error(`css ${token[1]}px vs js ${konst[1]}`)
  if (!/#stage\s*\{[^}]*padding:[^;]*var\(--stage-pad-x\)/s.test(css)) {
    throw new Error('#stage does not consume --stage-pad-x')
  }
  // and the canvas sizing must MEASURE the rail, not assume it — the bezel
  // runs a narrower rail on a phone than on desktop, so one constant cannot be
  // right in both places any more.
  if (!/function stagePadX/.test(gameSrc) || !/stagePadX\(wrap\)/.test(gameSrc)) {
    throw new Error('resize() no longer measures the real stage padding')
  }
  return `${konst[1]}px desktop rail, measured at runtime for the mobile override`
})
ok('mote flight: .mote transition in styles.css == MOTE_FLY_MS in ui.js', () => {
  // NB: bounded non-greedy, not `[^}]*` — the .mote rule's own comment quotes
  // `#stage { padding }`, so a "anything but a brace" scan stops inside it.
  const cssMs = css.match(/\.mote\s*\{[\s\S]{0,900}?transition:\s*transform\s+(\d+)ms/)
  const jsMs = uiSrc.match(/var MOTE_FLY_MS = (\d+)/)
  if (!cssMs || !jsMs) throw new Error('could not read both durations')
  if (cssMs[1] !== jsMs[1]) throw new Error(`css ${cssMs[1]}ms vs js ${jsMs[1]}ms — the mote either vanishes mid-flight or hangs after arriving`)
  return `${jsMs[1]}ms, both sides`
})
ok('landing flash: rungLand in styles.css == LAND_FLASH_MS in ui.js', () => {
  const cssMs = css.match(/\.rung\.now\.land\s*\{\s*animation:\s*rungLand\s+(\d+)ms/)
  const jsMs = uiSrc.match(/var LAND_FLASH_MS = (\d+)/)
  if (!cssMs || !jsMs) throw new Error('could not read both durations')
  if (cssMs[1] !== jsMs[1]) throw new Error(`css ${cssMs[1]}ms vs js ${jsMs[1]}ms`)
  return `${jsMs[1]}ms, both sides`
})
ok('NO IDLE LOOP: not one infinite animation in the whole chassis', () => {
  /* The settled frame is completely still, and that stillness is the single
   * thing separating this build from decorative slop. It is also the first
   * thing a well-meaning agent breaks by adding "a bit of life", so it is a
   * gate now rather than a note in a review. */
  const hits = css.split('\n').map((l, i) => [i + 1, l])
    .filter(([, l]) => /\binfinite\b|alternate\s+infinite/.test(l))
  if (hits.length) throw new Error(`styles.css:${hits.map(([n]) => n).join(',')} declares an endless animation`)
  return 'no `infinite` anywhere in styles.css'
})

console.log('\nui.js — the rung ladder')
ok('loads headless (pure model, no DOM at load)', () => {
  load('ui.js')
  const U = globalThis.SwoobahUI
  return `${U.LADDER_ROWS} rows — ${U.LADDER_AHEAD} ahead, 1 holding, ${U.LADDER_PAST} passed`
})

/** A live round parked at a chosen rung. Everything else held identical. */
function atRung(rung) {
  const s = globalThis.SwoobahRound.makeState()
  s.phase = { kind: 'active' }
  s.rung = rung
  s.survived = 100000
  return s
}

ok('RG-C5 STRUCTURAL: rung 1 and rung 400 emit the same rows, different numerals', () => {
  const U = globalThis.SwoobahUI
  const a = U.ladderModel(atRung(1))
  const b = U.ladderModel(atRung(400))
  if (a.length !== U.LADDER_ROWS || b.length !== U.LADDER_ROWS) throw new Error('row count is not fixed')
  for (let i = 0; i < a.length; i++) {
    if (a[i].role !== b[i].role) throw new Error(`row ${i}: role ${a[i].role} vs ${b[i].role}`)
    if (a[i].tag !== b[i].tag) throw new Error(`row ${i}: tag "${a[i].tag}" vs "${b[i].tag}"`)
  }
  const now = a.findIndex((r) => r.role === 'now')
  if (a[now].x === b[now].x) throw new Error('the two rungs print the same multiplier — the test is not testing anything')
  return `roles ${a.map((r) => r.role).join('/')} identical · ${a[now].x} vs ${b[now].x}`
})
ok('the ladder never changes shape: idle, live, cap and bust are all the same rows', () => {
  /* ROLES, not labels. The label leaves with its numerals — after a bust the
   * run-up is blank and "+1 DOT" must not hang over an empty slot — but the
   * BOXES are the same five in the same order in every phase, which is the
   * property that keeps the card from reflowing and keeps RG-C5 provable. */
  const U = globalThis.SwoobahUI, R = globalThis.SwoobahRound, S = globalThis.SwoobahMath
  const shape = (m) => m.map((r) => r.role).join('|')
  const idle = R.makeState()
  const live = atRung(12)
  const cap = atRung(S.capRung(S.DEFAULT_PROFILE))
  const bust = R.makeState()
  bust.phase = { kind: 'settled' }
  bust.rung = 7
  bust.outcome = { won: false, rung: 7, multiplierBps: 0n, payoutLamports: 0n }
  const shapes = [idle, live, cap, bust].map((s) => shape(U.ladderModel(s)))
  if (new Set(shapes).size !== 1) throw new Error('shape drifts between phases: ' + shapes.join(' !== '))
  return shapes[0]
})
ok('nothing is printed ahead of a finished run (no manufactured near-miss)', () => {
  const U = globalThis.SwoobahUI, R = globalThis.SwoobahRound
  const bust = R.makeState()
  bust.phase = { kind: 'settled' }
  bust.rung = 7
  bust.outcome = { won: false, rung: 7, multiplierBps: 0n, payoutLamports: 0n }
  const ahead = U.ladderModel(bust).filter((r) => r.role === 'ahead' || r.role === 'next')
  const printed = ahead.filter((r) => r.x !== '' || r.v !== '')
  if (printed.length) throw new Error(`a settled ladder still advertises ${JSON.stringify(printed)}`)
  // and the same at the cap, where there is genuinely nothing above
  const capped = atRung(globalThis.SwoobahMath.capRung(globalThis.SwoobahMath.DEFAULT_PROFILE))
  const over = U.ladderModel(capped).filter((r) => (r.role === 'ahead' || r.role === 'next') && r.x !== '')
  if (over.length) throw new Error('rungs printed above the 5000x cap')
  return 'settled and capped ladders both print an empty run-up'
})
ok('the money column reads the ladder, not a literal', () => {
  /* The rung ABOVE you must be the selected profile's next rung — a hardcoded
   * "1.01x" is a stale value waiting to contradict the lit volatility chip,
   * which is the bug the old NEXT readout was written to avoid. */
  const U = globalThis.SwoobahUI, S = globalThis.SwoobahMath
  for (const p of S.PROFILE_ORDER) {
    const s = atRung(3)
    s.profile = p
    const next = U.ladderModel(s).find((r) => r.role === 'next')
    const want = S.formatMultiplier(S.multiplierBps(4, p))
    if (next.x !== want) throw new Error(`${p}: ladder says ${next.x}, ladder table says ${want}`)
  }
  return 'all 4 volatility profiles agree with SwoobahMath'
})

console.log(failures === 0 ? '\nALL GREEN\n' : `\n${failures} FAILURE(S)\n`)
process.exit(failures === 0 ? 0 : 1)
