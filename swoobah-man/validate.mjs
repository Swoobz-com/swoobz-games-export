/* Swoobah Man — node-side gate. Runs the maze validator + hunter-AI unit checks
 * outside the browser, so a broken maze or a broken targeting rule fails before
 * anyone opens index.html.  Run:  node validate.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
/* STATIC, not a dynamic import inside a check. `ok()` calls its function and
 * inspects the RETURN VALUE — it does not await — so an `async` check hands it
 * a Promise, which is truthy, never throws, and prints "[object Promise]" as
 * its evidence. It passes unconditionally no matter what it asserts. That was
 * written here and caught by reading the output rather than the colour; the
 * rule is simply that no check in this file may be async. */
import { makePac } from './output/ruin/gen-pac.mjs'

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
/* The title used to read "(28x31, ...)" — a board size baked into a check NAME,
 * which then printed "28x31" over a 25x50 board and was believed. The size is
 * reported from the maze itself in the message below; a literal in a title is
 * documentation that nothing verifies. */
ok('loads + self-validates (dimensions, connectivity, dead ends, spawns)', () => {
  load('maze.js')
  const s = globalThis.SwoobahMaze.stats
  return `${s.open} open tiles · ${s.orbs} collectibles · ${s.tunnels} tunnels`
})

ok('the LAYOUT is still exactly what the generator produces', () => {
  /* THE PIN. `js/maze.js`'s LAYOUT is machine-transcribed from
   * `makePac(25, 50)` at the default seed, and its own comment says not to
   * hand-edit a glyph of it. That instruction needs an enforcer: 50 rows of 25
   * characters is precisely the kind of block where a one-character "tidy-up"
   * survives every structural check — connectivity, degree, symmetry and the
   * dot count all tolerate moving a single wall — and then the board no longer
   * matches the audit (`_qa-pacaudit.mjs`) that certified it, nor the eleven
   * hand-authored den and no-up coordinates that are pinned to this exact
   * output.
   *
   * Compared row by row so a failure names the row and the column rather than
   * saying "they differ". */
  const M2 = globalThis.SwoobahMaze
  const gen = makePac(M2.W, M2.H)
  if (gen.LAYOUT.length !== M2.LAYOUT.length) {
    throw new Error(`maze.js has ${M2.LAYOUT.length} rows, the generator makes ${gen.LAYOUT.length}`)
  }
  for (let r = 0; r < gen.LAYOUT.length; r++) {
    if (gen.LAYOUT[r] === M2.LAYOUT[r]) continue
    let c = 0
    while (c < gen.LAYOUT[r].length && gen.LAYOUT[r][c] === M2.LAYOUT[r][c]) c++
    throw new Error(`row ${r} differs from the generator at col ${c}: maze.js has ` +
      `'${M2.LAYOUT[r][c]}', makePac(${M2.W},${M2.H}) makes '${gen.LAYOUT[r][c]}' — ` +
      'the board was hand-edited, or the generator changed under it')
  }
  return `${gen.LAYOUT.length} rows byte-identical to makePac(${M2.W}, ${M2.H}) at the default seed`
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

/* ── THE TUNNEL MOUTH — ONE CONSTANT, TWO FILES (learning 35, still unpinned) ─
 *
 * `js/maze.js` says so itself at the declaration: "THE TUNNEL MOUTH, and it is
 * ONE constant living in TWO files". `MOUTH` in `js/maze.js` feeds `isTunnel()`,
 * which decides which tiles run at tunnel SPEED; `MOUTH` in
 * `output/ruin/gen-pac.mjs` decides which tiles carry no DOT. Both were a bare
 * literal 5 written twice and agreeing by luck, and both are now 4 — agreeing by
 * luck again, because nothing compares them. Move one without the other and you
 * get ground where a hunter is slow but there is nothing to collect, or dots
 * eaten at tunnel speed. Neither file EXPORTS the constant (gen-pac's comment
 * claims "MOUTH IS EXPORTED" and it is not — it is a local `const` inside
 * `makePac`), so both sides are derived from BEHAVIOUR rather than read:
 *
 *   site A  `js/maze.js`               — how many columns `isTunnel()` claims
 *   site B  `output/ruin/gen-pac.mjs`  — how many columns `makePac()` leaves bare
 *
 * and then the CONSEQUENCE the two of them are supposed to produce together is
 * asserted on the shipped board: on a tunnel row, a tile runs at tunnel speed if
 * and only if it carries nothing. That second half is what names the offending
 * tiles when the two numbers are close but not equal. */
ok('THE TUNNEL MOUTH: js/maze.js and gen-pac.mjs still agree on one constant', () => {
  const M = globalThis.SwoobahMaze
  const gen = makePac(M.W, M.H)
  let speedMouth = null, dotMouth = null
  for (const row of M.TUNNEL_ROWS) {
    // site A — the SPEED half, read off isTunnel() itself
    let l = 0; while (l < M.W && M.isTunnel(l, row)) l++
    let r = 0; while (r < M.W && M.isTunnel(M.W - 1 - r, row)) r++
    if (l !== r) throw new Error(`js/maze.js isTunnel() is asymmetric on row ${row}: ${l} columns at the west mouth, ${r} at the east`)
    if (speedMouth === null) speedMouth = l
    else if (speedMouth !== l) throw new Error(`isTunnel() gives mouth ${speedMouth} on one tunnel row and ${l} on row ${row}`)
    // site B — the DOT half, read off what the generator actually leaves bare
    const g = gen.LAYOUT[row]
    let gl = 0; while (gl < M.W && g[gl] === ' ') gl++
    let gr = 0; while (gr < M.W && g[M.W - 1 - gr] === ' ') gr++
    if (gl !== gr) throw new Error(`gen-pac.mjs leaves ${gl} bare columns at the west mouth of row ${row} and ${gr} at the east`)
    if (dotMouth === null) dotMouth = gl
    else if (dotMouth !== gl) throw new Error(`gen-pac.mjs gives mouth ${dotMouth} on one tunnel row and ${gl} on row ${row}`)
  }
  if (!(speedMouth >= 1)) throw new Error(`the mouth is ${speedMouth} columns wide — the tunnel has no mouth at all`)
  if (speedMouth !== dotMouth) {
    throw new Error(`the two halves disagree: js/maze.js isTunnel() runs ${speedMouth} column(s) at each ` +
      `mouth (MOUTH ${speedMouth}, js/maze.js:129) but output/ruin/gen-pac.mjs makePac() leaves ` +
      `${dotMouth} bare (MOUTH ${dotMouth}, gen-pac.mjs:383) — one file was changed without the other`)
  }
  /* THE CONSEQUENCE, on the board that actually ships: slow ⟺ bare. */
  const grid = M.build()
  const dotsInMouth = [], bareOutside = []
  for (const row of M.TUNNEL_ROWS) {
    for (let c = 0; c < M.W; c++) {
      if (M.isWall(grid, c, row)) continue
      const i = M.key(c, row)
      const carries = grid.orbs[i] || grid.power[i]
      const slow = M.isTunnel(c, row)
      if (slow && carries) dotsInMouth.push(`${c},${row}`)
      if (!slow && !carries) bareOutside.push(`${c},${row}`)
    }
  }
  if (dotsInMouth.length) {
    throw new Error(`${dotsInMouth.length} collectible(s) sit INSIDE the tunnel mouth (${dotsInMouth.join(' ')}) — ` +
      `they would be eaten at tunnel speed. isTunnel() (js/maze.js:129) says mouth ${speedMouth}; ` +
      `the board was dotted at gen-pac.mjs:383's mouth ${dotMouth}`)
  }
  if (bareOutside.length) {
    throw new Error(`${bareOutside.length} tile(s) OUTSIDE the mouth carry nothing (${bareOutside.join(' ')}) — ` +
      `full-speed ground with no money on it. isTunnel() (js/maze.js:129) says mouth ${speedMouth}; ` +
      `the board was dotted at gen-pac.mjs:383's mouth ${dotMouth}`)
  }
  return `MOUTH ${speedMouth} on both sides — js/maze.js isTunnel() and gen-pac.mjs makePac() agree, and on ` +
         `rows ${M.TUNNEL_ROWS.join(' + ')} every tile that runs slow is bare and every tile that carries a ` +
         `collectible runs at full speed (0 offenders)`
})

/* ── THE ELROY THRESHOLDS — the one §7.2 column a board change voids ─────────
 *
 * This is a tables.js↔maze.js COUPLING, so it lives here rather than in the
 * tables.js block: it cannot run before `load('maze.js')` above.
 *
 * `elroy1At` / `elroy2At` are ABSOLUTE ORB COUNTS. Every other number in
 * SPEED_ROWS is a percentage of a speed and survives any board; these two are
 * counts and mean nothing without the board they were written for. `js/tables.js`
 * states the invariant in its own comment — each threshold "fires at the same
 * FRACTION of the run it always did" — and nothing enforced it: substituting a
 * different board left all 42 of them unrescaled, slid the whole permanent-chase
 * switch later into every run, and measured 60 PASS / 0 FAIL (HANDOFF 35).
 *
 * THE CURRENT COUNT IS ASKED OF `js/maze.js`, NEVER QUOTED. maze.js self-reports
 * `stats.orbs` off its own LAYOUT, so the denominator is re-derived on every run
 * and the number 509 appears nowhere in this check. HANDOFF 36 is that a count
 * copied out of a document was wrong by 64 and poisoned every ratio built on it.
 *
 * THE REFERENCE PAIR IS RE-DERIVED FROM CODE TOO, not from a comment. The two
 * legacy tables and the 308 below are `js/tables.js` and `js/maze.js` AS THEY
 * STOOD AT `24a3898^` — the commit before the 25x50 rebuild — read back out of
 * git and EXECUTED, not transcribed: that maze reports `{open:328, orbs:308}`
 * from its own build(). 308 is also the only integer denominator between 200 and
 * 800 for which `round(legacy * orbs / D)` reproduces all 42 shipped values, so
 * the reference pair is pinned by the shipped table itself and not by anyone's
 * memory of it. */
ok('§7.2 every elroy threshold still fires at its canonical FRACTION of the board', () => {
  const rows = globalThis.SwoobahTables.SPEED_ROWS
  const orbs = globalThis.SwoobahMaze.stats.orbs      // asked of the board, never quoted
  const LEGACY_ORBS = 308                             // the 28x31 board these counts were authored on
  const LEGACY_1 = [20, 30, 40, 40, 40, 50, 50, 50, 60, 60, 60, 80, 80, 80, 100, 100, 100, 100, 120, 120, 120]
  const LEGACY_2 = [10, 15, 20, 20, 20, 25, 25, 25, 30, 30, 30, 40, 40, 40, 50, 50, 50, 50, 60, 60, 60]
  if (rows.length !== LEGACY_1.length) {
    throw new Error(`SPEED_ROWS has ${rows.length} layers, the reference table has ${LEGACY_1.length} — ` +
      'a layer was added or dropped and the reference fractions no longer line up row for row')
  }
  for (let i = 0; i < rows.length; i++) {
    const pairs = [['elroy1At', LEGACY_1[i]], ['elroy2At', LEGACY_2[i]]]
    for (let j = 0; j < pairs.length; j++) {
      const col = pairs[j][0], legacy = pairs[j][1]
      const got = rows[i][col]
      const want = Math.round(legacy * orbs / LEGACY_ORBS)
      if (got !== want) {
        throw new Error(`layer ${rows[i].layer} ${col} is ${got}, which is ${(100 * got / orbs).toFixed(3)}% of ` +
          `the ${orbs}-collectible board maze.js reports — but it has always fired at ` +
          `${(100 * legacy / LEGACY_ORBS).toFixed(3)}% (${legacy} of ${LEGACY_ORBS}). At ${orbs} orbs that same ` +
          `fraction is ${want}. Either the board moved and the table was not rescaled, or this number was edited`)
      }
      if (!(got < orbs)) {
        throw new Error(`layer ${rows[i].layer} ${col} is ${got} on a ${orbs}-collectible board — it would be ` +
          'true from the first frame, so the chaser is elroy at spawn')
      }
    }
  }
  return `${2 * rows.length} thresholds over ${rows.length} layers, every one at its reference fraction of the ` +
         `${orbs} collectibles maze.js reports — layer 1 switches to permanent chase with ` +
         `${(100 * rows[0].elroy1At / orbs).toFixed(3)}% of the board left (${rows[0].elroy1At} orbs), the same ` +
         `fraction as ${LEGACY_1[0]}/${LEGACY_ORBS} = ${(100 * LEGACY_1[0] / LEGACY_ORBS).toFixed(3)}%`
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
ok('§7.1 ERRATIC flips at distance 9, and the 9 is PINNED', () => {
  /* THIS CHECK USED TO PIN NOTHING, and the name said otherwise.
   *
   * It sampled exactly two points: a hunter 19 tiles away diagonally (dist2
   * 722, must chase) and one 1 tile away (dist2 1, must scatter). Every
   * threshold from 2 to 721 satisfies both. Measured by mutation: `dist2 >= 4`
   * (2 tiles), `>= 121` (11 tiles) and `>= 400` (20 tiles) each left the whole
   * suite at 60 PASS / ALL GREEN. A check that names a constant in its title
   * and cannot tell a 2-tile radius from a 20-tile one is decoration, and this
   * one matters now: the flip radius is one of the absolute tile constants
   * that has to be re-decided when the board changes shape.
   *
   * The fix is not a tighter pair of magic points — it is to stop sampling and
   * DERIVE the threshold. Sweep every integer offset, find the smallest
   * squared distance at which the erratic chases, and assert THAT. The number
   * this prints is the implementation's real behaviour, so it cannot drift
   * without the gate naming the new value. */
  const E = globalThis.SwoobahEntities
  const patrol = { col: 1, row: 33 }, player = { col: 20, row: 20, dir: 'up' }
  let minChase = Infinity, maxScatter = -1
  for (let dc = 0; dc <= 12; dc++) {
    for (let dr = 0; dr <= 12; dr++) {
      const d2 = dc * dc + dr * dr
      const t = E.targetFor({ id: 'erratic', col: player.col - dc, row: player.row - dr, patrol }, player, null)
      const chasing = (t.col === player.col && t.row === player.row)
      const scattering = (t.col === patrol.col && t.row === patrol.row)
      if (!chasing && !scattering) throw new Error(`erratic at dist2 ${d2} targeted neither the player nor its patrol corner`)
      if (chasing) minChase = Math.min(minChase, d2)
      else maxScatter = Math.max(maxScatter, d2)
    }
  }
  if (maxScatter >= minChase) throw new Error(`the flip is not monotonic — scatters at dist2 ${maxScatter} but chases at ${minChase}`)
  if (minChase !== 81) {
    /* The sweep reaches dist2 288 (12,12). A radius beyond that never chases
     * inside it, and `Infinity tiles` is a confusing thing to read at 2am. */
    const where = Number.isFinite(minChase)
      ? `dist2 ${minChase} (${Math.sqrt(minChase).toFixed(2)} tiles)`
      : 'no distance at all within the swept 12x12 offsets (radius is over 16.97 tiles)'
    throw new Error(`ERRATIC flips at ${where}, not the 81 (9 tiles) this check is named for — ` +
                    'if the radius was re-tuned for a new board, re-measure this number, do not delete it')
  }
  return `chases from dist2 ${minChase} (9.00 tiles), scatters up to ${maxScatter} — swept 169 offsets`
})
ok('§7.1 targets are NOT clamped to the maze', () => {
  const M = globalThis.SwoobahMaze
  /* EVERY patrol target, not "at least one".
   *
   * This counted how many were outside and passed on `outside > 0`, reporting
   * "3/5 patrol targets sit outside the grid, AS INTENDED" — the words "as
   * intended" printed over two hunters that were wrong. That is precisely the
   * failure this whole board change invites: the old board is 31 rows, so a
   * patrol row of 33 is outside it; the new one is 50 rows, so the same
   * literal copied across lands INSIDE the maze and that hunter's scatter
   * silently stops looping. Measured: 2 of 5 wrong left the suite ALL GREEN.
   *
   * The unclamped overflow is what produces the characteristic looping, so it
   * is a per-hunter property, and each one is now named when it fails. */
  const inside = M.HUNTERS.filter((h) =>
    h.patrol.row >= 0 && h.patrol.row < M.H && h.patrol.col >= 0 && h.patrol.col < M.W)
  if (inside.length) {
    throw new Error(`${inside.length} of ${M.HUNTERS.length} patrol targets sit INSIDE the ${M.W}x${M.H} maze — ` +
      inside.map((h) => `${h.id} (${h.patrol.col},${h.patrol.row})`).join(', ') +
      ' — an unclamped target is what makes scatter loop, so these hunters will not loop')
  }
  return `all ${M.HUNTERS.length} patrol targets sit outside the ${M.W}x${M.H} grid, as intended`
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
ok('§7.2 THE MIRROR: a wall stop can be turned out of, in ALL FOUR headings', () => {
  /* THE ONE GESTURE NO OTHER CHECK IN THIS FILE MAKES: run into a wall, and
   * THEN press a direction that is open. That is what a human does and it was
   * broken — deterministically, for half the game — while everything here
   * stayed green.
   *
   * WHY THE REST OF THE GATE WAS BLIND. Every other driver re-issues its
   * direction every frame (the BFS autopilot) or every 7-11 frames (the RNG
   * runs). A BFS bot turns at a junction while still SHORT of the tile centre,
   * inside the PRE window, which was never broken — it never comes to rest
   * against a wall at all, and its frame count did not move by one frame across
   * this fix. An RNG bot escapes because one key in four is the reversal, which
   * is always legal, so its stalls are geometric with a mean of ~4 re-commands
   * and the stall check's 130f limit sat INSIDE that tail rather than above it.
   * Neither instrument can see the defect. This one is built from the gesture.
   *
   * WHAT WAS WRONG, so the next person does not reintroduce it:
   *   1. the PRE/POST window was selected from the SIGN of offCentre() rather
   *      than from the direction of travel. offCentre() returns -4..+3, so its
   *      sign only means "before the centre" for a mover heading +x/+y; for a
   *      LEFT or UP mover PRE and POST are silently swapped. The single offset
   *      a 3px PRE window cannot reach, -4, is exactly where a left/up mover
   *      comes to rest when a wall stops it (x%8===0), while right/down stop on
   *      +3, which POST=4 covers. Hence "it only happens sometimes".
   *   2. the turn committed only on landing exactly on offset 0, which an axis
   *      pinned against a wall never reaches, so the heading stayed stale and
   *      he rode 3-4px off the new corridor's centreline.
   *
   * DERIVED AND UNSEEDED: every wall stop on the real 28x31 topology (a tile
   * whose neighbour in heading H is a wall IS where an H-mover stops) crossed
   * with every LEGAL perpendicular turn out of it. Nothing to tune, no RNG.
   * Pre-fix, exactly half of them — the 584 whose heading is left or up — moved
   * the player 0px, for ever. */
  const E = globalThis.SwoobahEntities
  const Mz = globalThis.SwoobahMaze
  const grid = Mz.build()
  const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
  const PERP = { up: ['left', 'right'], down: ['left', 'right'], left: ['up', 'down'], right: ['up', 'down'] }
  const isOpen = (c, r) => r >= 0 && r < Mz.H && !Mz.isWall(grid, Mz.wrapCol(c, r), r)
  const stuck = [], stale = [], drifted = []
  let cases = 0
  for (let r = 0; r < Mz.H; r++) {
    for (let c = 0; c < Mz.W; c++) {
      if (Mz.isWall(grid, c, r)) continue
      for (const h of ['up', 'left', 'down', 'right']) {
        if (isOpen(c + STEP[h][0], r + STEP[h][1])) continue        // not a wall stop for this heading
        for (const w of PERP[h]) {
          if (!isOpen(c + STEP[w][0], r + STEP[w][1])) continue     // the turn has to be LEGAL
          cases++
          const p = { x: E.centreOf(c), y: E.centreOf(r), col: c, row: r,
                      dir: h, wantDir: null, acc: 0, cornerPx: 0, stall: 0 }
          for (let i = 0; i < 12; i++) E.updatePlayer(p, grid, 1)   // drive into the wall and stop
          const rx = p.x, ry = p.y
          p.wantDir = w                                             // now press the OPEN direction
          for (let i = 0; i < 24; i++) E.updatePlayer(p, grid, 1)
          const moved = Math.abs(p.x - rx) + Math.abs(p.y - ry)
          // after turning, the corridor he is now walking is centred on the OTHER axis
          const drift = (w === 'left' || w === 'right') ? E.offCentre(p.y) : E.offCentre(p.x)
          const at = `(${c},${r}) ${h}->${w}`
          if (moved === 0) stuck.push(at)
          else {
            if (p.dir !== w) stale.push(at)
            if (drift !== 0) drifted.push(`${at} ${drift > 0 ? '+' : ''}${drift}px`)
          }
        }
      }
    }
  }
  if (cases < 500) throw new Error(`only ${cases} wall stops found — the sweep is not covering the board`)
  const some = (a) => a.slice(0, 4).join(' · ') + (a.length > 4 ? ` … +${a.length - 4} more` : '')
  if (stuck.length) throw new Error(
    `${stuck.length}/${cases} LEGAL turns out of a wall stop moved him 0px — he is stuck for ever: ${some(stuck)}`)
  if (stale.length) throw new Error(
    `${stale.length}/${cases} turns left p.dir on the OLD heading — the sprite faces the wrong way and ` +
    `offsetAhead() aims the ambusher and flanker off a direction he is not walking: ${some(stale)}`)
  if (drifted.length) throw new Error(
    `${drifted.length}/${cases} turns left him off the new corridor's centreline — a 12px sprite ` +
    `hugging the wall of an 8px corridor: ${some(drifted)}`)
  return `${cases} wall stops x legal turns, all 4 headings — every one moves, commits its heading, and lands centred`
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

console.log('\ncoinsheet.js — the coin, as a sprite sheet')
/** A PNG's own IHDR, read from the data URI. Nothing decodes the image — the
 *  first 24 bytes of a PNG are the signature, one chunk length, `IHDR`, and the
 *  width and height as big-endian u32. That is enough to hold the module's
 *  MANIFEST (CELL, CELLS) against the picture it actually carries. */
const pngSize = (uri) => {
  const b = Buffer.from(String(uri).split(',')[1] || '', 'base64')
  if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG data URI')
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
}
/* A HEADLESS `Image`, and it is what lets this gate see the coin at all.
 *
 * game.js makes its two Image objects at load and gates the sprite path on the
 * browser's own `complete && naturalWidth`. In bare node there is no Image
 * constructor, so every `_qa-*` probe gets no sheet and paints the procedural
 * coin — which is correct for them and useless here: a gate that only ever
 * exercises the fallback cannot check the thing that ships.
 *
 * So the stub reports the sheet's REAL dimensions (read out of the PNG above,
 * not asserted) and — this is the part that matters — its `complete` flag is
 * WRITABLE. `coinSheetDecoded(false)` puts the renderer back on the fallback
 * mid-process, which is how the fallback gets checked in the state it actually
 * runs in (every page load, until the data URI has decoded) rather than assumed
 * to work because the code is still there. */
const MADE_IMAGES = []
class StubImage {
  constructor () {
    this.complete = false; this.naturalWidth = 0; this.naturalHeight = 0; this._src = ''
    MADE_IMAGES.push(this)
  }
  get src () { return this._src }
  set src (v) {
    this._src = v
    const d = pngSize(v)
    this.complete = true; this.naturalWidth = d.w; this.naturalHeight = d.h
  }
}
globalThis.Image = StubImage
/** Put every Image the game made into the decoded / not-yet-decoded state. */
const coinSheetDecoded = (on) => {
  for (const im of MADE_IMAGES) {
    im.complete = !!on
    im.naturalWidth = on ? pngSize(im._src).w : 0
  }
}
ok('loads, and its MANIFEST matches the PNG it carries', () => {
  load('coinsheet.js')
  const S = globalThis.SwoobahCoinSheet
  if (!S) throw new Error('coinsheet.js did not define SwoobahCoinSheet')
  /* The module DECLARES a cell size and a cell count and the renderer slices on
   * those two numbers alone. If the picture underneath is a different shape the
   * board draws a fraction of a coin, or a coin and a sliver of the next one,
   * and nothing throws — the slice is just arithmetic. Both sheets are held
   * against their own IHDR, and against each other: the dead sheet is the live
   * one remapped, so any difference in geometry means it was regenerated rather
   * than derived and the lock would read as the coins being swapped out. */
  const live = pngSize(S.live), dead = pngSize(S.dead)
  for (const [name, d] of [['live', live], ['dead', dead]]) {
    if (d.w !== S.CELL * S.CELLS || d.h !== S.CELL) {
      throw new Error(`the ${name} sheet is ${d.w}x${d.h}, but the manifest says ` +
                      `${S.CELLS} cells of ${S.CELL} (${S.CELL * S.CELLS}x${S.CELL})`)
    }
  }
  if (live.w !== dead.w || live.h !== dead.h) {
    throw new Error(`live ${live.w}x${live.h} and dead ${dead.w}x${dead.h} are different shapes — ` +
                    'the dead sheet must be the live one remapped, not a second render')
  }
  return `${S.CELLS} cells of ${S.CELL}px · live ${(S.live.length / 1024).toFixed(0)} KB · ` +
         `dead ${(S.dead.length / 1024).toFixed(0)} KB · data URI (a linked PNG would taint the canvas)`
})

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
ok('player never STALLS — across MANY seeds, and for a bot that presses like a human', () => {
  /* THE CHECK ABOVE IS PINNED TO ONE SEED (12345) AND THAT MADE IT DECORATIVE.
   * It reported `solo 119f (limit 130f)` and went green while the movement bug
   * below it was live. Run the identical harness on 30 other seeds and it
   * breached 130f on 8 of them; the limit was not a bound, it was where one
   * seed happened to land. Two sweeps replace that, and NEITHER relaxes the
   * existing one — it is untouched above.
   *
   * SWEEP 1 keeps the same harness and the same 130f limit (no new number) and
   * simply stops trusting a single seed.
   *
   * SWEEP 2 is the one that matters, and it exists because RANDOM INPUT MASKS
   * THIS CLASS OF BUG: one key in four is the reversal, which is always legal,
   * so a random bot always escapes within a few re-commands and its stalls are
   * geometric with the 130f limit sitting inside the tail. A bot that presses
   * only directions that are OPEN from its tile — which is what a player with
   * eyes does — has no such escape hatch. Pre-fix its median motionless run was
   * 3245 frames, about 54 SECONDS of a dead d-pad, and its max was 3946.
   *
   * WHERE THE LIMITS COME FROM, measured, with the headroom stated:
   *   SWEEP 1  limit 130f, unchanged. Measured max across these 30 seeds: 49f.
   *            Headroom 2.7x. Pre-fix: 189f, and 8/30 seeds over the limit.
   *   SWEEP 2  limit 30f. The only legitimate stillness available to a bot that
   *            never presses into a wall is a sub-1px frame at 90% speed, the
   *            1f/3f eat stall, and coasting into a dead end between commands
   *            (<= 7f) — call it ~11f worst case. Measured max: 3f. Headroom
   *            10x on the measurement, ~3x on the reasoning, and 108x below the
   *            pre-fix median. It is nowhere near either boundary.
   * Fixed seed sets, so this is reproducible and cannot drift. */
  const SWEEP1_LIMIT = 130          // deliberately the same number as the check above
  const SWEEP2_LIMIT = 30
  const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
  /** `openOnly` = press only directions that are OPEN from the current tile. */
  const longestStill = (seed, openOnly) => {
    const s = G.newGame()
    s.hunters = []                                   // isolate movement from stun/knockback
    arm(s)
    let rnd = seed
    const next = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
    let px = s.player.x, py = s.player.y, still = 0, maxStill = 0, at = null, worst = null
    for (let f = 0; f < 4000; f++) {
      if (f % 7 === 0) {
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
        still++
        if (still > maxStill) { maxStill = still; worst = at }
      } else still = 0
      px = s.player.x; py = s.player.y
    }
    return { maxStill, worst }
  }
  const sweep = (label, seeds, openOnly, limit) => {
    const runs = seeds.map((sd) => longestStill(sd, openOnly))
    const v = runs.map((r) => r.maxStill).sort((a, b) => a - b)
    const over = runs.filter((r) => r.maxStill > limit)
    if (over.length) {
      const w = over.reduce((a, b) => (b.maxStill > a.maxStill ? b : a))
      throw new Error(`${label}: ${over.length}/${seeds.length} seeds motionless past ${limit}f ` +
                      `(worst ${w.maxStill}f at ${w.worst})`)
    }
    return `${label} max ${v[v.length - 1]}f / ${limit}f over ${seeds.length} seeds`
  }
  const A = Array.from({ length: 30 }, (_, i) => 1000 + i * 7919)
  const B = Array.from({ length: 30 }, (_, i) => 500 + i * 7919)
  return sweep('random input', A, false, SWEEP1_LIMIT) + ' · ' +
         sweep('presses only OPEN directions', B, true, SWEEP2_LIMIT)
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
 * fillRects. Recording the INK proves each layer of the board actually ran.
 *
 * ── AND, FOR CAST C, IT RECORDS THE CELLS THEMSELVES (opt-in) ───────────────
 *
 * A call COUNT cannot see the cast. Mirroring a hunter, rotating the light ramp
 * with the heading and letting the player chew at rest all move ink BETWEEN
 * cells without changing how many cells there are — a round-2 verifier proved
 * exactly that by mutating each of them and watching this gate stay green. So
 * `stubCtx(w, true)` additionally records, per fillRect: its origin, its size,
 * the fillStyle in force, the globalAlpha in force, and the effective x-scale
 * of the CTM. The last two are what make the protected FRAGILE presentation
 * (translucent + shrunk) checkable at all, since both live entirely in context
 * state and never touch a draw call's arguments.
 *
 * Recording is OFF by default and every pre-existing caller leaves it off: the
 * death check renders 187 frames at ~533 rects each and has no use for them. */
function stubCtx(w = 448, record = false) {
  /* `moveTo`/`lineTo`/`arcTo` joined the tally with the camera: the board's
   * geometry is no longer expressible as roundRects (a converging quad is not a
   * rect and four radii cannot say so), so the primitive that proves the stone
   * is being traced per tile is now the polygon edge. */
  const calls = {
    fillRect: 0, fillText: 0, drawImage: 0, arc: 0, ellipse: 0, fill: 0, stroke: 0,
    clip: 0, clearRect: 0, roundRect: 0, rect: 0, save: 0, restore: 0,
    moveTo: 0, lineTo: 0, arcTo: 0,
  }
  const ink = new Set()
  const transforms = []
  const rects = []
  const ellipses = []
  const images = []
  const h = Math.round(w * 256 / 232)
  const noop = () => {}
  const grad = { addColorStop: (_, c) => ink.add(String(c)) }
  /* The context state a fillRect is drawn UNDER. `scale` tracks only the x
   * factor of the CTM, which is all this board ever has: setTransform() sets it
   * (render() does that once per frame), scale() multiplies it (the fragile
   * shrink), and save/restore stack it exactly as a real 2D context does. */
  let fillStyle = '', alpha = 1, scale = 1
  const stack = []
  const ctx = new Proxy({}, {
    get(_, k) {
      if (k === 'fillRect') {
        return (x, y, rw, rh) => {
          calls.fillRect++
          if (record) rects.push({ x, y, w: rw, h: rh, ink: fillStyle, a: alpha, s: scale })
        }
      }
      /* ELLIPSE CENTRES, always recorded — a coin is an ellipse and the only
       * proof that a PARTICULAR coin reached the screen is that an ellipse was
       * traced at its projected centre. A bare `ellipse` COUNT cannot say that:
       * the never-occlude split draws 2 ellipses for a coin in open air and 1
       * for a coin behind stone, so any single total is satisfiable by drawing
       * the wrong subset twice. */
      if (k === 'ellipse') {
        return (x, y, rx, ry) => { calls.ellipse++; ellipses.push({ x, y, rx, ry, a: alpha }) }
      }
      /* DRAWIMAGE SOURCE + DESTINATION RECTS, always recorded, for exactly the
       * reason the ellipse centres are: the coin is a SPRITE now, and the only
       * proof that a PARTICULAR coin reached the screen is that a blit landed
       * on its projected centre. A `drawImage` COUNT is even weaker here than
       * the ellipse count was — every coin costs exactly one call whichever
       * branch it takes, so the total is identical whether the never-occlude
       * split works or every coin is drawn twice in open air and the x-rayed
       * half is skipped.
       *
       * The SOURCE rect is recorded too, and it carries the spin: which of the
       * sheet's ten cells the whole board is turned to is `sx / CELL`, and that
       * is the only place the animation is visible at all to a recording stub.
       *
       * All three drawImage arities are normalised to one shape. The 3-arg form
       * is the board cache's own blit (`drawImage(cv, 0, 0)`), which never runs
       * headlessly but must not throw if it ever does. */
      if (k === 'drawImage') {
        return (im, a, b, c, d, e, f, g, h) => {
          calls.drawImage++
          const nine = h !== undefined
          images.push({
            sx: nine ? a : 0, sy: nine ? b : 0, sw: nine ? c : 0, sh: nine ? d : 0,
            x: nine ? e : a, y: nine ? f : b,
            w: nine ? g : (c === undefined ? 0 : c), h: nine ? h : (d === undefined ? 0 : d),
            a: alpha,
          })
        }
      }
      if (k === 'save') return () => { calls.save++; stack.push([fillStyle, alpha, scale]) }
      if (k === 'restore') return () => {
        calls.restore++
        const p = stack.pop()
        if (p) { fillStyle = p[0]; alpha = p[1]; scale = p[2] }
      }
      if (k === 'scale') return (sx) => { scale *= sx }
      if (k in calls) return () => { calls[k]++ }
      if (k === 'setTransform') return (...a) => { transforms.push(a); scale = a[0] }
      if (k === 'createLinearGradient') return () => grad
      if (k === 'canvas') return { width: w, height: h }
      if (k === 'measureText') return () => ({ width: 10 })
      return typeof k === 'string' ? noop : undefined
    },
    set(_, k, v) {
      if (k === 'fillStyle') fillStyle = String(v)
      if (k === 'globalAlpha') alpha = v
      if (k === 'fillStyle' || k === 'strokeStyle' || k === 'shadowColor') ink.add(String(v))
      return true
    },
  })
  return { ctx, calls, ink, transforms, rects, ellipses, images, w, h }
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
   * the primitives the vector board is actually made of.
   *
   * ── AND RE-MEASURED AGAIN FOR THE CAMERA ──────────────────────────────────
   *
   * `roundRect >= 3*500` and `arc >= 3*200` were the previous pair, and BOTH
   * primitives have gone out of the board — not been reduced, gone. A wall tile
   * is a converging quad, which no rect-plus-four-radii can express; a coin lies
   * flat on a foreshortened ground, which no circle can. Lowering the two
   * numbers would have been the exact move HANDOFF §5 forbids, so they are
   * replaced by the primitives that now carry the same claim — and this time
   * both thresholds are DERIVED FROM THE REAL TOPOLOGY rather than picked, so
   * they follow a maze that changes shape instead of quietly going slack:
   *
   *   the stone   >= 3 lineTo per wall tile — one trapezoid each, which is the
   *               fewest edges a four-point quad can be drawn with — and
   *               ISOLATED by rendering the identical state twice, once on the
   *               real grid and once on a grid with every wall cleared. The
   *               delta is the stone and nothing else: the floor, the coins, the
   *               cast and the gate are identical in both. A plain total would
   *               have been mostly floor checker and would have stayed green
   *               with the whole wall pass deleted.
   *   the money   >= 2 ellipses per coin on a full board (its seat and its
   *               face), measured on ONE idle frame, where every coin is still
   *               there — the three-frame total includes eaten ones and would
   *               have had to be a guess. */
  const stub = stubCtx()
  threeFrames(stub)
  const c = stub.calls
  if (c.fill < 3 * 6) throw new Error(`only ${c.fill} path fills over 3 frames — the board is not painting`)
  if (c.stroke < 3 * 3) throw new Error(`only ${c.stroke} strokes — the lit rim / coin slash / gate arch is missing`)
  if (c.clearRect < 3) throw new Error('the transparent canvas is never cleared — frames will composite on top of each other')
  if (c.fillText < 3) throw new Error('no text painted (GATE plate / banner missing)')

  const G = globalThis.SwoobahGame, Mz = globalThis.SwoobahMaze
  const grid = Mz.build()
  let walls = 0, coins = 0
  for (let r = 0; r < Mz.H; r++) {
    for (let cc = 0; cc < Mz.W; cc++) {
      if (Mz.isWall(grid, cc, r)) walls++
      const k = Mz.key(cc, r)
      if (grid.orbs[k] || grid.power[k]) coins++
    }
  }
  /* Returns the whole stub, not just its tallies — the coin check below needs
   * WHERE each ellipse was traced, not how many there were. */
  const frame = (s) => {
    const st = stubCtx()
    G.__setContextsForTest(st.ctx, { width: st.w, height: st.h })
    G.render(s)
    return st
  }
  const withStone = frame(G.newGame()).calls
  const shot = frame(G.newGame())
  const bare = G.newGame()
  for (let i = 0; i < bare.grid.walls.length; i++) bare.grid.walls[i] = false
  const stone = withStone.lineTo - frame(bare).calls.lineTo
  if (stone < 3 * walls) {
    throw new Error(`the ${walls} wall tiles account for ${stone} lineTo — under the ${3 * walls} one ` +
                    'trapezoid each would take, so the stone is not being traced per tile')
  }
  /* THE MONEY CHECK IS POSITIONAL, AND IT IS NOW A BLIT.
   *
   * It WAS `ellipse >= 2 * coins` — a seat and a face each. That number went
   * red the moment the never-occlude split landed (470 for 308 coins), and the
   * tempting move was to lower it to match. That is exactly the move HANDOFF
   * §5 forbids, and here it would also have been WRONG rather than merely
   * slack: under the split a coin in open air draws 2 ellipses and a coin
   * behind stone draws 1, so NO single total distinguishes "every coin was
   * drawn" from "half of them were drawn twice". The count could not express
   * the claim, so the claim was asserted directly instead.
   *
   * ── AND RE-INSTRUMENTED FOR THE SPRITE ────────────────────────────────────
   *
   * The coin is a bitmap now (js/coinsheet.js), so there are no coin ellipses
   * at all and BOTH of the derivations that used to live here are dead: the
   * positional lookup had nothing to look up, and `xray = 2*coins - ellipses`
   * had nothing to subtract. Deleting them was not an option and neither was
   * relaxing them, so the PROPERTIES are kept verbatim and only the INSTRUMENT
   * changed — `stubCtx` records drawImage destination rects exactly the way it
   * records ellipse centres, and the same two claims are re-derived off those:
   *
   *   (a) EVERY COIN ON THE BOARD MUST HAVE A BLIT AT ITS OWN PROJECTED CENTRE.
   *       Both branches blit the same square centred on `cell(col,row).cx/cy`;
   *       only the alpha differs. Skip the x-ray batch and specific coins
   *       vanish from the set and are NAMED, exactly as before.
   *   (b) the blit is SQUARE and, for an orb, the coin's own on-screen size —
   *       `2 * COIN_R * povS(row+0.5)`, re-derived here from exported
   *       primitives. This is what stops "every coin drawn at one fixed rect"
   *       from satisfying (a) by accident; a count never could.
   *
   * The centres are re-derived from the MAZE LAYOUT and the EXPORTED CAMERA —
   * `Mz.build()` plus `G.VIEW.cell()` — never from the renderer's own
   * occlusion table. A gate that asked the renderer which coins it had decided
   * to hide would be marking its own homework (learning 29). */
  const CN = G.COIN
  if (!CN.ready()) throw new Error('the coin sheet never decoded in the gate — every assertion below ' +
                                   'would be measuring the procedural fallback instead of what ships')
  const ikey = (x, y) => `${x.toFixed(2)},${y.toFixed(2)}`
  const blitAt = new Map()
  for (const im of shot.images) blitAt.set(ikey(im.x + im.w / 2, im.y + im.h / 2), im)
  const missing = [], misSized = [], offSheet = []
  /* The SPLIT is real, and both halves are populated. A board where every coin
   * took the same branch would satisfy (a) above while proving nothing about
   * the x-ray path. Under the sprite the two branches differ in exactly one
   * recorded thing — the globalAlpha in force when the blit went out — so that
   * is what separates them, and `COIN.XRAY_A` is read from the engine rather
   * than written here as 0.62. */
  let xray = 0
  for (let r = 0; r < Mz.H; r++) {
    for (let cc = 0; cc < Mz.W; cc++) {
      const k = Mz.key(cc, r)
      if (!grid.orbs[k] && !grid.power[k]) continue
      const cell = G.VIEW.cell(cc, r)
      const im = blitAt.get(ikey(cell.cx, cell.cy))
      if (!im) { missing.push(`(${cc},${r})`); continue }
      if (Math.abs(im.w - im.h) > 1e-9) misSized.push(`(${cc},${r}) ${im.w.toFixed(2)}x${im.h.toFixed(2)}`)
      else if (grid.orbs[k]) {
        const want = CN.R * G.VIEW.povS(r + 0.5) * 2
        if (Math.abs(im.w - want) > 1e-9) {
          misSized.push(`(${cc},${r}) ${im.w.toFixed(3)} want ${want.toFixed(3)}`)
        }
      }
      /* and it came out of the SHEET — a whole cell of it, off the top row */
      if (im.sy !== 0 || im.sw !== CN.CELL || im.sh !== CN.CELL || im.sx % CN.CELL !== 0 ||
          im.sx / CN.CELL >= CN.CELLS) {
        offSheet.push(`(${cc},${r}) src ${im.sx},${im.sy} ${im.sw}x${im.sh}`)
      }
      if (im.a !== 1) xray++
    }
  }
  if (missing.length) {
    throw new Error(`${missing.length} of ${coins} coins never reached the screen — nothing was drawn at ` +
                    `their projected centres: ${missing.slice(0, 8).join(' ')}` +
                    (missing.length > 8 ? ` …and ${missing.length - 8} more` : '') +
                    ' — the NEVER-OCCLUDE rule is not holding')
  }
  if (misSized.length) {
    throw new Error(`${misSized.length} coins were blitted at the wrong rect — the sprite is square and an ` +
                    `orb's side is 2 * COIN_R * povS(row+0.5): ${misSized.slice(0, 6).join(' · ')}`)
  }
  if (offSheet.length) {
    throw new Error(`${offSheet.length} coins were not blitted from a whole cell of the ${CN.CELLS}x${CN.CELL} ` +
                    `sheet: ${offSheet.slice(0, 6).join(' · ')}`)
  }
  /* THE CONTROL, and it is the same one the ellipse era needed: prove the blits
   * counted above belong to the COIN LAYER and not to something else that draws
   * images. Render the identical state with every coin removed — not one blit
   * may land on any coin's projected centre. Without it, a renderer that
   * blitted a sprite over the whole board would satisfy every assertion here.
   * (A derived count that agrees with a direct one only because two errors
   * cancelled is the exact shape of learning 29.) */
  const coinless = G.newGame()
  for (let i = 0; i < coinless.grid.orbs.length; i++) { coinless.grid.orbs[i] = false; coinless.grid.power[i] = false }
  const ghosts = frame(coinless).images.filter((im) => blitAt.has(ikey(im.x + im.w / 2, im.y + im.h / 2)))
  if (ghosts.length) {
    throw new Error(`${ghosts.length} images still land on coin centres with every coin removed — the blits ` +
                    'counted above are not the coin layer')
  }
  if (xray <= 0) throw new Error(`no coin took the x-ray branch (all ${coins} blitted at full alpha) — ` +
                                 'either every coin is in open air, or the split is not wired')
  if (xray >= coins) throw new Error(`all ${coins} coins took the x-ray branch — the open-air path is not being drawn`)
  /* AND IT IS CROSS-CHECKED against a second, independent derivation of the
   * SAME number: which coins have stone in front of them, worked out here from
   * the maze LAYOUT and the exported camera (`VIEW.povY`, `VIEW.WALL`) without
   * calling into the renderer at all. Only the NEAREST stone south of a tile
   * needs testing — povY grows with depth, so its top edge is the highest on
   * screen of any wall behind it.
   *
   * Two numbers that must agree is the whole point. The first attempt at the
   * arithmetic above was 6 out and looked entirely plausible on its own. */
  /* A COIN IS NOT A POINT, and testing it as one is what made this check
   * disagree with the renderer by 8 the day the wall grew from 0.50 to 1.15
   * tiles. Stone covers a coin as soon as it reaches the coin's BOTTOM edge, so
   * the coin's own on-screen half-height belongs in the comparison. Derived
   * here from exported primitives rather than copied from the renderer — the
   * width magnification cancels out of it exactly:
   *
   *   ry = COIN_R * povS(r+0.5) * rowSquash(r)
   *      = COIN_R * povS(r+0.5) * (povY(r+1) - povY(r)) / (TILE * povS(r+0.5))
   *      = COIN_R * (povY(r+1) - povY(r)) / TILE
   *
   * so this stays an independent derivation of WHICH coins are hidden and does
   * not call behindStone(). The tolerance is 0: two correct derivations of the
   * same set agree exactly, and the +/-2 that used to sit here was absorbing
   * precisely this defect. */
  let expectHidden = 0
  for (let r = 0; r < Mz.H; r++) {
    const ry = G.VIEW.COIN_R * (G.VIEW.povY(r + 1) - G.VIEW.povY(r)) / G.VIEW.TILE
    for (let cc = 0; cc < Mz.W; cc++) {
      const k = Mz.key(cc, r)
      if (!grid.orbs[k] && !grid.power[k]) continue
      for (let q = r + 1; q < Mz.H; q++) {
        if (!Mz.isWall(grid, cc, q)) continue
        if (G.VIEW.povY(q) - G.VIEW.WALL < G.VIEW.cell(cc, r).cy + ry) expectHidden++
        break
      }
    }
  }
  if (xray !== expectHidden) {
    throw new Error(`the renderer x-rayed ${xray} coins but the LAYOUT + camera say ${expectHidden} have stone ` +
                    'in front of them — one of the two is measuring the wrong thing, so neither can be trusted')
  }
  return `${c.fill} fills · ${c.stroke} strokes · ${stone} lineTo of stone (${walls} wall tiles) · ` +
         `all ${coins} coins blitted from the sheet at their projected centres, ${xray} of them x-rayed ` +
         `behind stone at alpha ${CN.XRAY_A} · ${c.fillText} fillText`
})

ok('THE SPIN: one board-wide cell off the frame counter, and off nothing else (RG-C5)', () => {
  /* WHAT AN ANIMATED COIN CAN GO WRONG AS, and why a count sees none of it.
   * Every coin costs exactly one drawImage whatever cell it is turned to, so
   * the call totals are identical for a board that spins, a board frozen on one
   * frame, a board where each coin carries its own phase offset, and a board
   * whose spin speeds up as the multiplier climbs. Only the SOURCE RECT tells
   * them apart, which is why stubCtx records it.
   *
   * The last of those four is the reason this check exists at all. RG-C5 is
   * structural: nothing about how the game moves may be keyed on how much money
   * is on the line. A coin that spun faster at 50x than at 1.01x would be a
   * reward signal riding on the animation, and it would be invisible to every
   * other check in this file. So the money is DRIVEN — same frame counter, four
   * wildly different rounds — and the cell must not move.
   *
   * Every constant is read from the engine (`G.COIN`), never written here: a
   * gate that hardcodes 6 keeps passing the day someone sets COIN_SPIN_F to 1. */
  const G = globalThis.SwoobahGame, Mz = globalThis.SwoobahMaze
  const CN = G.COIN
  const grid = Mz.build()
  const centres = new Set()
  for (let r = 0; r < Mz.H; r++) {
    for (let cc = 0; cc < Mz.W; cc++) {
      const k = Mz.key(cc, r)
      if (grid.orbs[k] || grid.power[k]) centres.add(`${G.VIEW.cell(cc, r).cx.toFixed(2)},${G.VIEW.cell(cc, r).cy.toFixed(2)}`)
    }
  }
  /** The set of sheet cells the COIN LAYER used in one real frame. */
  const cellsIn = (s) => {
    const st = stubCtx()
    G.__setContextsForTest(st.ctx, { width: st.w, height: st.h })
    G.render(s)
    const seen = new Set()
    for (const im of st.images) {
      if (centres.has(`${(im.x + im.w / 2).toFixed(2)},${(im.y + im.h / 2).toFixed(2)}`)) seen.add(im.sx / CN.CELL)
    }
    return seen
  }
  /* 1. THE BOARD SPINS IN SYNC. One cell per frame, for all 509 coins. */
  const live = G.newGame()
  const walk = []
  for (let f = 0; f < CN.CELLS * CN.SPIN_F; f++) {
    live.frame = f
    const seen = cellsIn(live)
    if (seen.size !== 1) {
      throw new Error(`frame ${f} painted the coins from ${seen.size} different sheet cells ` +
                      `(${[...seen].join(',')}) — the board must spin as ONE object, not 509`)
    }
    walk.push([...seen][0])
  }
  /* 2. AND IT ACTUALLY TURNS, through every cell the sheet has, on the declared
   *    period. `floor(frame / SPIN_F) % CELLS` is the claim; a frozen index and
   *    a wrong period both land here. */
  const wrong = walk.findIndex((v, f) => v !== Math.floor(f / CN.SPIN_F) % CN.CELLS)
  if (wrong >= 0) {
    throw new Error(`frame ${wrong} is on sheet cell ${walk[wrong]}, not the ` +
                    `${Math.floor(wrong / CN.SPIN_F) % CN.CELLS} that floor(frame/${CN.SPIN_F}) % ${CN.CELLS} asks for`)
  }
  if (new Set(walk).size !== CN.CELLS) {
    throw new Error(`the spin only ever reaches ${new Set(walk).size} of the sheet's ${CN.CELLS} cells over a ` +
                    'whole period — part of the turn is never drawn')
  }
  /* 3. RG-C5. Same frame, four rounds that could not differ more in money. */
  const RD = globalThis.SwoobahRound
  const money = [
    ['idle, no round', () => {}],
    ['rung 0 at the minimum wager', (s) => { arm(s, 1e9); s.round.rung = 0; s.round.wagerLamports = RD.MIN_WAGER }],
    ['rung 400 at 100x the wager', (s) => { arm(s, 1e9); s.round.rung = 400; s.round.wagerLamports = RD.MIN_WAGER * 100n }],
    ['one dot from the Warden', (s) => { arm(s, 1); s.round.rung = 220 }],
  ]
  const F = CN.SPIN_F * 3 + 1                      // a frame that is mid-cell, not on a boundary
  const at = money.map(([name, set]) => {
    const s = G.newGame(); set(s); s.frame = F
    const seen = cellsIn(s)
    if (seen.size !== 1) throw new Error(`${name}: ${seen.size} cells in one frame`)
    return [name, [...seen][0]]
  })
  const spread = new Set(at.map((a) => a[1]))
  if (spread.size !== 1) {
    throw new Error('the spin is keyed on the MONEY: at frame ' + F + ' — ' +
                    at.map(([n, v]) => `${n} -> cell ${v}`).join(' · ') + ' (RG-C5)')
  }
  /* 4. AND IT COMES TO REST. A resolved board is a still life (PROTECT #6) —
   *    509 coins going on turning after the round is over is the largest idle
   *    loop this board could possibly have. */
  const rest = G.newGame()
  rest.phase = 'settled'
  rest.round.phase = { kind: 'settled' }
  for (let f = 0; f < CN.CELLS * CN.SPIN_F; f++) {
    rest.frame = f
    const seen = cellsIn(rest)
    if (seen.size !== 1 || [...seen][0] !== CN.REST_CELL) {
      throw new Error(`a SETTLED board is on sheet cell ${[...seen].join(',')} at frame ${f}, not the ` +
                      `resting ${CN.REST_CELL} — the coins go on spinning after the round is over`)
    }
  }
  return `${CN.CELLS} cells x ${CN.SPIN_F}f = one turn every ${CN.CELLS * CN.SPIN_F} frames ` +
         `(${(CN.CELLS * CN.SPIN_F / 60.606).toFixed(2)}s) · one cell per frame for all ${centres.size} coins · ` +
         `identical across ${money.length} rounds · rests on cell ${CN.REST_CELL}`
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

ok('the STATUS BANNER belongs to the SCREEN, not the board — swept over the whole Z ladder', () => {
  /* WHY THIS EXISTS. The banner plate is where READY, THE WARDEN, BUST and the
   * banked amount are printed — the player's only feedback for how a run ended.
   * Its vertical anchor was written as the bare literal `21 * TILE`, which
   * silently encoded a 31-row board into the render path: on a board of another
   * height it lands off the visible area or over the stonework, and the player
   * loses that feedback with nothing thrown.
   *
   * It was made derived (the lower tunnel row, which is what its own comment
   * always said it sat on). That change was mutation-tested and the gate did NOT
   * see it: forcing the anchor to row 4 left validate.mjs at 59 PASS, ALL GREEN.
   * A green gate across that diff proved nothing, which is exactly HANDOFF #11.
   * So the gate learns to look here.
   *
   * ── RETARGETED FOR THE LIVE CAMERA, 17 Aug — AND WIDENED, NOT WEAKENED ──────
   *
   * WHAT WENT RED AND WHY IT WAS RIGHT TO. The old third assertion read
   *
   *     |(box.y0 + 9) - povY(lower + 0.5)| <= 1e-9
   *
   * i.e. "the plate is anchored on the PROJECTED mid-depth of the lower tunnel
   * row". Under a live camera `povY` carries camX/camY, so that sentence now
   * says "the plate MOVES WITH THE BOARD" — and the plate was deliberately
   * screen-anchored at 0d63c89, because pinned to absolute row 33 of 50 it is
   * off screen at exactly the two moments it fires (READY at spawn row 48, BUST
   * wherever you died). The check was asserting the defect. It reported
   * 232.3 vs 161.3 at CAM_Z 1.62 and that reading was correct.
   *
   * THE HONEST RETARGET IS NOT "drop it". Tim's own proposal was "the plate lies
   * wholly inside the CANVAS and clear of the GATE" — and he named the problem
   * with it in the same breath: the two assertions either side ALREADY say that,
   * so restating it would delete a check and call the deletion a retarget. So
   * this check now asserts THREE things, and the first is the old sentence:
   *
   *   1  THE TOPOLOGY COUPLING, unchanged, evaluated at CAM_Z 1 — the one camera
   *      state in which screen space and board space agree BY CONSTRUCTION
   *      (`CAM_Z === 1` is a skipped branch, not a multiply by one). Re-anchor
   *      the plate to the wrong row and this still fails exactly as it did.
   *   2  IT DOES NOT MOVE. The plate's box is bit-identical at every rung of the
   *      Z ladder and from every open tile the player can stand on — 2104
   *      camera states. THIS IS THE PROPERTY THE OLD FORM COULD NOT EXPRESS, and
   *      it is what "screen-anchored" actually means. Revert `bannerY()` to
   *      `povCY(BANNER_ROW)` and 1 still passes while this goes red on the first
   *      rung above 1.
   *   3  CONTAINMENT AND GATE CLEARANCE, at every one of those 2104 states
   *      rather than at the single one the old check looked at. The GATE moves
   *      with the camera while the plate does not, so "clear of the GATE" is a
   *      claim about the whole ladder or it is not a claim at all.
   *
   * Net: one assertion evaluated once became three assertions evaluated 2104
   * times, and the sentence that broke is still in there — measured where it is
   * still true, and joined by the reason it stopped being true everywhere else. */
  const G = globalThis.SwoobahGame
  const V = G.VIEW
  const Mz = globalThis.SwoobahMaze
  const z0 = V.CAM.zoom()
  const top = V.PAD !== undefined ? V.PAD : 1
  const lower = Mz.TUNNEL_ROWS[Mz.TUNNEL_ROWS.length - 1]
  const s = G.newGame()
  const open = []
  for (let r = 0; r < Mz.H; r++) for (let c = 0; c < Mz.W; c++) if (!Mz.isWall(s.grid, c, r)) open.push([c, r])
  /* Put him on a tile and let the REAL camera answer. `zoom()` clears camReady,
   * so the tick that follows CUTS onto him — i.e. every sample is a camera
   * position the player can actually produce, not an interpolation of one. */
  const put = (z, c, r) => {
    V.CAM.zoom(z)
    s.phase = 'idle'
    s.player.x = c * V.TILE + V.TILE / 2; s.player.y = r * V.TILE + V.TILE / 2
    s.player.col = c; s.player.row = r
    G.tick(s)
  }
  try {
    // 1 — THE TOPOLOGY COUPLING, where screen and board agree by construction
    put(1, open[0][0], open[0][1])
    const want = V.povY(lower + 0.5)
    const anchor = V.banner(2).y0 + 9
    if (Math.abs(anchor - want) > 1e-9) {
      throw new Error(`at CAM_Z 1 the banner anchors at ${anchor.toFixed(1)}, not the projected mid-depth ` +
                      `of the lower tunnel row ${lower} (${want.toFixed(1)}) — a FLAT anchor lands at ` +
                      `${(top + lower * V.TILE + 4).toFixed(1)}`)
    }
    // 2 + 3 — it does not move, and it stays legal, from every camera position
    const ref = V.banner(2)
    const LADDER = [1, 1.25, 1.62, 1.92]
    let n = 0, worstGate = Infinity
    for (const z of LADDER) {
      for (const [c, r] of open) {
        put(z, c, r)
        n++
        const b = V.banner(2)
        if (b.x0 !== ref.x0 || b.x1 !== ref.x1 || b.y0 !== ref.y0 || b.y1 !== ref.y1) {
          throw new Error(`the plate MOVED with the camera: at CAM_Z ${z} from tile ${c},${r} it is ` +
                          `y ${b.y0.toFixed(3)}..${b.y1.toFixed(3)} x ${b.x0.toFixed(3)}..${b.x1.toFixed(3)}, ` +
                          `against ${ref.y0.toFixed(3)}..${ref.y1.toFixed(3)} / ${ref.x0.toFixed(3)}..${ref.x1.toFixed(3)} ` +
                          '— it is anchored to the BOARD, and the board scrolls')
        }
        if (b.y0 < top || b.y1 > V.H - top) {
          throw new Error(`banner box y ${b.y0.toFixed(1)}..${b.y1.toFixed(1)} escapes the canvas ` +
                          `${top}..${(V.H - top).toFixed(1)} at CAM_Z ${z}`)
        }
        if (b.x0 < 0 || b.x1 > V.W) {
          throw new Error(`banner box x ${b.x0.toFixed(1)}..${b.x1.toFixed(1)} escapes the canvas width ${V.W}`)
        }
        /* The whole extruded height of the gate's own wall, not just its
         * footprint: the arch stands POV_WALL above the row it is cut into. */
        const gy0 = V.povY(Mz.GATE.row) - V.WALL, gy1 = V.povY(Mz.GATE.row + 1)
        if (gy1 >= b.y0 - V.TILE && gy0 <= b.y1) {
          throw new Error(`the banner plate covers the GATE at CAM_Z ${z} from tile ${c},${r} ` +
                          `(gate y ${gy0.toFixed(1)}..${gy1.toFixed(1)}, plate ${b.y0.toFixed(1)}..${b.y1.toFixed(1)})`)
        }
        if (gy1 < b.y0) worstGate = Math.min(worstGate, b.y0 - V.TILE - gy1)
      }
    }
    return `plate y ${ref.y0.toFixed(1)}..${ref.y1.toFixed(1)} — BIT-IDENTICAL across ${n} camera states ` +
           `(${LADDER.length} zooms x ${open.length} open tiles), inside 0..${V.H} at every one, ` +
           `anchored at CAM_Z 1 on tunnel row ${lower} (flat would be ${(top + lower * V.TILE + 4).toFixed(1)}), ` +
           `nearest the GATE ever comes is ${worstGate.toFixed(1)}px clear`
  } finally {
    V.CAM.zoom(z0)
  }
})

ok('every layer of the premium board actually paints its own ink', () => {
  /* The board is five stacked layers and any one of them can silently stop
   * painting — a loop that never enters, a colour that resolves to undefined,
   * a `continue` in the wrong place — without throwing and without changing a
   * single call count. Assert the INK: each layer's colour has to reach the
   * context at least once across three real frames.
   *
   * ── AND THE COIN'S THREE INKS MOVED, SO THIS CHECK FOLLOWED THEM ──────────
   *
   * Gold, highlight and shade are in the sprite sheet's pixels now, and a
   * bitmap sets no fillStyle. Dropping the three rows would have been the exact
   * move HANDOFF §5 forbids — so they are asserted where they still live: the
   * PROCEDURAL FALLBACK, which is what the board paints on every single load
   * until the data URI has finished decoding. That is not dead code and it is
   * not a hypothetical, it is the first frames of every session, and this is
   * the only check that runs it. `coinSheetDecoded(false)` puts the renderer
   * back in that state; three more real frames go through it. */
  const stub = stubCtx()
  threeFrames(stub)
  coinSheetDecoded(false)
  const fb = stubCtx()
  threeFrames(fb)
  coinSheetDecoded(true)
  if (!globalThis.SwoobahGame.COIN.ready()) throw new Error('the coin sheet did not come back — every check after this one is measuring the fallback')
  const P = globalThis.SwoobahGame.PAL
  const need = [
    ['the slab shadow / mouth', P.pit, stub],
    ['the corridor floor', P.floor, stub],
    ['the checker', P.floorLift, stub],
    ['the block mass (thickness)', P.wallMass, stub],
    ['the lit rim', P.wallLit, stub],
    ['coin gold (fallback)', P.orb, fb],
    ['coin highlight (fallback)', P.orbHi, fb],
    ['coin shade (fallback)', P.orbLo, fb],
    ['the GATE (volt or its idle filament)', P.player, stub],
  ]
  const missing = need.filter(([, hex, from]) => !from.ink.has(hex)).map(([name]) => name)
  if (missing.length) throw new Error(`never painted: ${missing.join(' · ')}`)
  /* The BODY is the one layer that goes through a gradient rather than a flat
   * fillStyle, so it is asserted through the gradient's own stops. */
  const body = [...stub.ink].filter((v) => /^rgb\(/.test(v))
  if (body.length < 2) throw new Error('the block body gradient has fewer than two stops — the one light is gone')
  return `${need.length} layers + a ${body.length}-stop body gradient`
})

/* HOW MUCH OF ITS OWN RUN THE BOLT HAS TO BE VISIBLE FOR, as a fraction of the
 * 46 frames. NOT 100%: `boltEntry` deliberately starts the drawn bolt one
 * PURSUER_LEN OUTSIDE the rim so the head is fully off frame on the spawn frame
 * and SLIDES in, rather than appearing already half on screen — which would be
 * the same pop, one frame earlier. That costs the first frame or two of a
 * 46-frame run wherever the ray is short on screen. 0.85 is a floor with room
 * in it; the check reports the real worst case, which is what a future change
 * would move. */
const MIN_BOLT_SEEN = 0.85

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
 *     topology, and the DRAWN bolt is on the canvas for the whole of its run
 *     from every one of them — which is what "on screen from the frame it
 *     exists" has to mean once the view stopped showing the whole board.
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
   * off-screen and eating the first frames of its own beat.
   *
   * IT IS BOARD_PX_H, NOT BOARD_H, and the difference is the whole reason this
   * check had to be restated for the camera. `pursuerSpawn` runs in BOARD px —
   * the space the player stands in, 224 x 248 — while `VIEW.BOARD_H` is now the
   * projected DEPTH that 248 becomes on screen, 124. Measuring a board-space ray
   * against a screen-space height fails every southbound spawn on a board that
   * is perfectly fine. And containment in board space is the stronger claim
   * anyway: the projection maps the whole board into the view, so a point inside
   * the board is on screen by construction. */
  const grid = Mz.build()
  let worstRoom = Infinity, worstTile = null, openTiles = 0
  let worstSeen = Infinity, worstSeenTile = null, spawnOnCanvas = 0
  /* THE CAMERA HAS TO BE ON HIM, and this is not a detail — the first version of
   * this loop measured every tile through whatever camera position the PREVIOUS
   * check had left behind, and reported 31.9% visible from tile 1,1. The bolt is
   * drawn relative to a view, so the view has to be the one that tile produces:
   * `zoom()` clears camReady, so the tick that follows CUTS the camera onto him.
   * That is also the BEST case (perfectly centred), which is the right way round
   * for a floor — anything failing here fails at every camera position. */
  const zShip = G.VIEW.CAM.zoom()
  const camS = G.newGame()
  camS.phase = 'idle'
  const onTile = (c, r, px, py) => {
    G.VIEW.CAM.zoom(zShip)
    camS.player.x = px; camS.player.y = py; camS.player.col = c; camS.player.row = r
    G.tick(camS)
  }
  for (let r = 0; r < Mz.H; r++) {
    for (let c = 0; c < Mz.W; c++) {
      if (Mz.isWall(grid, c, r)) continue
      openTiles++
      const px = c * G.VIEW.TILE + G.VIEW.TILE / 2, py = r * G.VIEW.TILE + G.VIEW.TILE / 2
      onTile(c, r, px, py)
      const sp = G.pursuerSpawn(px, py)
      if (sp.room < worstRoom) { worstRoom = sp.room; worstTile = [c, r] }
      if (sp.x < 0 || sp.x > G.VIEW.BOARD_W || sp.y < 0 || sp.y > G.VIEW.BOARD_PX_H) {
        throw new Error(`from tile ${c},${r} the pursuer would spawn off the board at ` +
                        `${sp.x.toFixed(1)},${sp.y.toFixed(1)} — reach ${D.PURSUER_REACH} exceeds ${sp.room.toFixed(1)}px of room`)
      }
      /* ── RETARGETED FOR THE LIVE CAMERA, 17 Aug ───────────────────────────
       *
       * IT USED TO READ: `VIEW.point(spawn)` lands inside the canvas, from every
       * open tile. Its own comment named the premise — "on screen from the frame
       * it exists" — and that premise was a property of a view that showed the
       * WHOLE BOARD. At CAM_Z 1.62 the window holds 15.6 x 31 of a 25 x 50 board,
       * so a point 230 board px away is off the canvas from 93.7% of tiles. The
       * check went red and it was RIGHT to: the beat really was dying.
       *
       * BUT THE ASSERTION IT SHOULD HAVE BEEN MAKING ALL ALONG IS ABOUT THE
       * DRAWN BOLT, NOT ABOUT THE SPAWN POINT. What the beat sells is "something
       * erupts from far away and crosses the board at you". The spawn's screen
       * position was a PROXY for that, and it was a good proxy exactly while the
       * whole board was on screen. So the retarget asserts the thing itself, and
       * it is four claims where there was one — three of which the old form
       * could not have made at any zoom:
       *
       *   a  THE PRESENTATION DOES NOT LIE ABOUT WHERE IT CAME FROM. The drawn
       *      entry point lies ON the true ray from the real spawn to the capture
       *      point (perpendicular offset zero to 1e-9), and never beyond the
       *      spawn — no invented runway. This is the assertion that stops "make
       *      the bolt read again" from quietly becoming "move the spawn".
       *   b  THE HEADING IS THE TRUE HEADING, to 1e-9. A bolt entering on the
       *      right line but pointing somewhere else reads as skidding.
       *   c  IT IS ACTUALLY ON SCREEN, for at least MIN_BOLT_SEEN of its frames,
       *      from EVERY open tile — measured by walking the DRAWN path frame by
       *      frame. That is the property that died, and the only one that can
       *      say it came back.
       *   d  THE OFF SWITCH. At CAM_Z 1 the drawn entry IS the projected spawn,
       *      to 0 ulp, from all 526 tiles — so the mechanism is provably inert
       *      on the framing the old assertion was written for, and that old
       *      assertion is re-run there verbatim rather than deleted.
       *
       * NOTE WHAT IS NOT ASSERTED HERE AND MUST NEVER BE: anything about
       * `pursuerSpawn`'s OUTPUT changing with the camera. It cannot — it takes
       * (px, py) and nothing else — and the containment assertion above still
       * proves the real spawn fits on the real board, unzoomed and untouched. */
      const scr = G.VIEW.point(sp.x, sp.y)
      const run = { x0: sp.x, y0: sp.y, x1: px, y1: py }
      const en = G.boltDrawEntry(run)
      const vx = en.capture.x - en.spawn.x, vy = en.capture.y - en.spawn.y
      const wx = en.x - en.spawn.x, wy = en.y - en.spawn.y
      const vlen = Math.hypot(vx, vy) || 1
      const off = Math.abs(vx * wy - vy * wx) / vlen
      if (off > 1e-9) {
        throw new Error(`from tile ${c},${r} the drawn bolt enters ${off.toFixed(6)}px OFF the true ray ` +
                        'from the real spawn — the presentation is lying about where it came from')
      }
      if (en.t < -1e-12 || en.t > 1 + 1e-12) {
        throw new Error(`from tile ${c},${r} the drawn entry is at t ${en.t} — outside the real ray`)
      }
      if (Math.abs(en.ux - vx / vlen) > 1e-9 || Math.abs(en.uy - vy / vlen) > 1e-9) {
        throw new Error(`from tile ${c},${r} the drawn heading (${en.ux.toFixed(6)},${en.uy.toFixed(6)}) is not ` +
                        `the projected heading (${(vx / vlen).toFixed(6)},${(vy / vlen).toFixed(6)})`)
      }
      const w = { run }
      let seen = 0
      for (let k = D.LOCK_AT; k <= D.SEIZE_AT; k++) {
        const q = G.pursuerAt(w, k)
        const hx = en.x + (en.capture.x - en.x) * q.t, hy = en.y + (en.capture.y - en.y) * q.t
        if (hx >= 0 && hx <= G.VIEW.W && hy >= 0 && hy <= G.VIEW.H) seen++
      }
      const frac = seen / (D.SEIZE_AT - D.LOCK_AT + 1)
      if (frac < worstSeen) { worstSeen = frac; worstSeenTile = `${c},${r}` }
      /* THE OFF SWITCH. At CAM_Z 1 the mapping is a SKIPPED branch, so neither
       * of these two reads the camera's position at all and no cut is needed. */
      G.VIEW.CAM.zoom(1)
      const scr1 = G.VIEW.point(sp.x, sp.y)
      const en1 = G.boltDrawEntry(run)
      G.VIEW.CAM.zoom(zShip)
      if (scr1.x < 0 || scr1.x > G.VIEW.W || scr1.y < 0 || scr1.y > G.VIEW.H) {
        throw new Error(`from tile ${c},${r} the spawn point projects off the canvas AT CAM_Z 1 at ` +
                        `${scr1.x.toFixed(1)},${scr1.y.toFixed(1)} of ${G.VIEW.W}x${G.VIEW.H}`)
      }
      if (en1.clipped || en1.x !== scr1.x || en1.y !== scr1.y) {
        throw new Error(`from tile ${c},${r} the drawn entry at CAM_Z 1 is ${en1.x},${en1.y}, not the projected ` +
                        `spawn ${scr1.x},${scr1.y} — the entry mechanism is not inert on the off switch`)
      }
      if (scr.x >= 0 && scr.x <= G.VIEW.W && scr.y >= 0 && scr.y <= G.VIEW.H) spawnOnCanvas++
    }
  }
  if (worstSeen < MIN_BOLT_SEEN) {
    throw new Error(`from tile ${worstSeenTile} the DRAWN bolt is on the canvas for only ` +
                    `${(100 * worstSeen).toFixed(1)}% of its ${D.RUN_F} frames (floor ` +
                    `${(100 * MIN_BOLT_SEEN).toFixed(0)}%) — the run beat is being spent off screen`)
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
   * WHAT REST IS ALLOWED TO CONTAIN moved once, for a stated reason rather than
   * to make this pass: the GATE is barred from the lock frame on, and its lintel
   * is a static fillRect that is still there at rest. It is STILLNESS, not
   * emptiness, that this gate protects — the same rect on every frame forever is
   * a still life — so the ceiling is 2 and the pixel-level stillness proof is
   * `_qa-death.mjs`'s frame-to-frame diff, which must be 0 changed pixels.
   *
   * ── WHY THE SEIZE AND WINDING ASSERTIONS CHANGED FORM (cast C) ────────────
   *
   * They used to read `seize - reveal < 100` and `winding - reveal < 40`. The
   * SUBTRAHEND was `reveal`, which samples the LIVING player — and that only
   * ever meant anything while the living player was a vector path: it painted
   * exactly ONE fillRect (its intake slot), so `- reveal` was subtracting an
   * incidental constant and the two assertions were ABSOLUTE in disguise,
   * effectively `seize >= 102` and `winding >= 42`.
   *
   * The living player is now the same pixel grid as the seize (cast C), so it
   * paints its own 132 rects and the differential collapses — measured, not
   * predicted: reveal 2 -> 133, so `seize - reveal` goes 132 -> 1 and
   * `winding - reveal` goes 96 -> -35. Keeping the old FORM would fail on a
   * correct build; keeping the form and lowering the NUMBER is the exact move
   * HANDOFF §5 forbids. So the subtrahend moves to `rest`, which is the static
   * board ALONE (no avatar, no pose) and is itself pinned at <= 2 by the check
   * two lines below — a bounded subtrahend, where `reveal` was an unbounded one.
   *
   *   old effective bound      new bound          measured
   *   seize   >= 102     ->    >= 130 + board     132   STRICTER
   *   winding >=  42     ->    >=  60 + board      96   STRICTER
   *
   * `rest > reveal` is DROPPED because it is now vacuous, not because it was
   * inconvenient: reveal is 133 and the `rest > 2` ceiling on the next line is
   * 66x tighter, so nothing that passes 2 could ever have failed 133.
   *
   * THREE ASSERTIONS ARE ADDED, and they are the point of the change. game.js
   * said "the seize lands on the silhouette he was still wearing" in a comment;
   * with a pixel living body that is now checkable, so it is checked. The seize
   * must paint EXACTLY the player's occupancy, and the living body must paint
   * the same silhouette (it differs by the gate's own 1-rect lintel, which is
   * absent before the lock frame and present after it — hence the <= 2 band). */
  const reveal = rectsAt[2]                        // the LIVING body + the board
  const seize = rectsAt[D.SEIZE_AT + 1]            // solid pixel silhouette + the board
  const winding = rectsAt[D.WIND_AT + 1]           // first sprite pose + the board
  const rest = rectsAt[total - 5]                  // the board, alone
  const body = G.CAST.AVATAR_PX                    // lit cells in the player's silhouette
  if (rest > 2) throw new Error(`rest still emits ${rest} rects/frame — the settled board must be completely still`)
  if (seize - rest < 130) throw new Error(`seize painted ${seize - rest} body rects — not a solid 12x12 silhouette`)
  if (winding - rest < 60) throw new Error(`winding painted ${winding - rest} rects — not a whole sprite pose`)
  if (winding >= seize) throw new Error(`winding (${winding}) is not smaller than the seize (${seize}) — the body is not winding down`)
  if (seize - rest !== body) throw new Error(
    `the seize painted ${seize - rest} rects but the player's body is ${body} cells — it is seizing a ` +
    'silhouette he was never wearing (drawAvatarPixels must clip to PLAYER_MASK; if the BOARD changed ' +
    'what it paints at rest vs at the seize, re-derive this rather than widening it)')
  if (reveal < body) throw new Error(`the living body painted only ${reveal} rects — it is not the ${body}-cell pixel pose`)
  if (seize - reveal < 0 || seize - reveal > 2) throw new Error(
    `the seize adds ${seize - reveal} rects over the living body — the two are not the same silhouette`)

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
         `the DRAWN bolt is on canvas for >= ${(100 * worstSeen).toFixed(1)}% of the run from every tile ` +
         `(worst ${worstSeenTile}; the SPAWN point itself is on canvas from only ` +
         `${(100 * spawnOnCanvas / openTiles).toFixed(1)}% of them, and is exact at CAM_Z 1) · ` +
         `living ${reveal} · run +${fillsRun - fillsReveal} fills · seize ${seize} · wound ${winding} · ` +
         `rest ${rest} rects/frame · seize == body == ${body} cells`
})

/* ── WHAT `PURSUER_REACH` MEANS, NOT MERELY THAT IT FITS ─────────────────────
 *
 * The check above proves the spawn point lands ON the board from every open
 * tile. That is containment, and containment is a CEILING: it fires when the
 * reach is too big and says nothing at all when it is too small. `game.js` names
 * the resulting hazard by name — "WAS 37 (610 ms), AND 37 STILL PASSED — that is
 * exactly why this moved" — a constant that keeps passing while meaning
 * something different is HANDOFF 35's whole complaint, and PURSUER_REACH was the
 * one still unpinned. So the meaning is derived the way the ERRATIC radius was:
 * by SWEEPING, and asserting the swept number.
 *
 * WHAT IS SWEPT. `pursuerSpawn` returns `room`, the length of the ray it chose
 * (the distance to the farthest board corner from that tile). Walking all 526
 * open tiles gives 526 rays; the reach is judged as a FRACTION of them, which is
 * a bound relative to something measured in the same run rather than an absolute
 * px literal — it survives a change of TILE, of board size and of aspect.
 *
 * CALIBRATION, against the measured defect and the measured fix rather than a
 * guess. Both numbers below were measured on this board by re-running the sweep
 * with DEATH_RUN_F at its old value:
 *
 *                                  tightest ray      mean ray
 *   DEATH_RUN_F 37 (reach 185)       78.83%           56.60%   <- the defect
 *   DEATH_RUN_F 46 (reach 230)       98.01%           70.37%   <- shipped
 *   floor asserted here              90%              63%
 *
 * and 98.92% is the reading the same constant had on the old 224x248 board, so
 * the shipped 98.01% is a restoration rather than a new claim. Both floors sit
 * roughly halfway between the defect and the fix with room on either side.
 *
 * TWO FRACTIONS, NOT ONE, because they fail differently: the tightest-ray
 * utilisation is a single worst tile and moves only when that tile's ray moves,
 * while the mean moves when the board's SHAPE changes even if the tightest ray
 * happens to be preserved. A board swap that kept one honest would have to keep
 * both. The ceiling (<= 1) is restated here so this check is two-sided on its
 * own and not only via its neighbour. */
ok('§5.9 what PURSUER_REACH MEANS on this board — swept over every open tile', () => {
  const G = globalThis.SwoobahGame
  const Mz = globalThis.SwoobahMaze
  const V = G.VIEW, D = G.DEATH
  const grid = Mz.build()
  let tightest = Infinity, tightestTile = null, widest = -1, widestTile = null, sum = 0, open = 0
  for (let r = 0; r < Mz.H; r++) {
    for (let c = 0; c < Mz.W; c++) {
      if (Mz.isWall(grid, c, r)) continue
      open++
      const sp = G.pursuerSpawn(c * V.TILE + V.TILE / 2, r * V.TILE + V.TILE / 2)
      sum += D.PURSUER_REACH / sp.room
      if (sp.room < tightest) { tightest = sp.room; tightestTile = `${c},${r}` }
      if (sp.room > widest) { widest = sp.room; widestTile = `${c},${r}` }
    }
  }
  if (!open) throw new Error('no open tiles to sweep')
  const util = D.PURSUER_REACH / tightest
  const mean = sum / open
  const diag = Math.hypot(V.BOARD_W, V.BOARD_PX_H)
  if (util > 1) {
    throw new Error(`reach ${D.PURSUER_REACH}px is ${(100 * util).toFixed(2)}% of the tightest of ${open} rays ` +
      `(${tightest.toFixed(2)}px at tile ${tightestTile}) — it does not fit and the bolt spawns off the board`)
  }
  if (util < 0.90) {
    throw new Error(`reach ${D.PURSUER_REACH}px crosses only ${(100 * util).toFixed(2)}% of the tightest of ` +
      `${open} rays (${tightest.toFixed(2)}px at tile ${tightestTile}); shipped is 98.01% and the measured ` +
      'defect (DEATH_RUN_F 37, reach 185) was 78.83%. The bolt no longer comes from the far edge — it ' +
      'materialises inside the board. Fix DEATH_RUN_F, do not lower this floor')
  }
  if (mean < 0.63) {
    throw new Error(`reach ${D.PURSUER_REACH}px averages only ${(100 * mean).toFixed(2)}% of the ${open} rays ` +
      `available (widest ${widest.toFixed(2)}px at tile ${widestTile}); shipped is 70.37% and the measured ` +
      'defect (reach 185) was 56.60% — the board grew away from the constant, or the constant shrank')
  }
  return `reach ${D.PURSUER_REACH}px (${D.RUN_F}f @ ${D.PURSUER_PX_PER_F}px/f) = ${(100 * util).toFixed(2)}% of the ` +
         `tightest of ${open} rays (${tightest.toFixed(2)}px at tile ${tightestTile}), ${(100 * mean).toFixed(2)}% ` +
         `of the mean ray, ${(100 * D.PURSUER_REACH / V.BOARD_PX_H).toFixed(2)}% of the board's ` +
         `${V.BOARD_PX_H}px height and ${(100 * D.PURSUER_REACH / diag).toFixed(2)}% of its ${diag.toFixed(0)}px diagonal`
})

/* ── CAST C, UNDER THE SAME LAMP AS THE DEATH ───────────────────────────────
 *
 * §5.9 a third time, and this time it was an adversarial review that found it
 * rather than a frozen canvas. Everything above binds the PLAYER'S DEATH PATH.
 * A round-2 verifier copied this tree and ran the real gate against eight
 * mutations, each of which destroys a property the cast is supposed to have:
 *
 *   1  blank all five hunter grids          5  let the player chew at rest
 *   2  invert `mirror` (all face backwards) 6  collapse the cast to one colour
 *   3  eaten visors paint nothing           7  PX_BLEED = 0
 *   4  fragile drawn opaque and unshrunk    8  rotate the light ramp with heading
 *
 * ALL EIGHT LEFT THIS GATE ALL GREEN. 400 of the 533 fillRects in a normal
 * frame — every hunter, every eaten visor, every fragile state — had no
 * executable coverage at all, and PROTECT #6 ("the rest state cannot drift into
 * an idle loop", game.js) was a sentence in a comment.
 *
 * ── WHY A COUNT IS NOT ENOUGH, AND WHAT REPLACED IT ────────────────────────
 * Mutations 2, 5 and 8 do not change how many cells are painted: mirroring,
 * chewing and rotating all move INK BETWEEN CELLS. So the stub records each
 * cell (origin, size, ink, alpha, effective CTM scale) and these checks assert
 * on the cells, not on the total.
 *
 * ── WHERE EVERY BOUND COMES FROM ───────────────────────────────────────────
 * Two kinds of assertion, deliberately paired, because neither works alone:
 *
 *   DERIVED + EXACT — the render must reproduce the authored grid in G.CAST,
 *   cell for cell, ink for ink. Never brittle: redraw a sprite and the
 *   expectation redraws with it. Cannot catch a DELETION, because blanking the
 *   art blanks the expectation too.
 *
 *   ABSOLUTE, ON THE ART ITSELF — a hunter has mass, a hunter has a visor, the
 *   ramp has range, the seam guard is on. These are the ones that catch the
 *   deletions, so each is stated with its headroom: loose enough that a
 *   legitimate redraw survives, tight enough that a blanked one does not.
 *
 * A count band around today's 533 was considered and rejected as the primary
 * form: it passes for exactly one sprite set, so the first legitimate art edit
 * either fails it or teaches the next agent to widen it. The derived difference
 * below is strictly stronger AND cannot rot — it says "the frame contains
 * exactly the cast that is authored", whatever the cast becomes. */
console.log('\nrender path — CAST C (the pixel cast)')

const CAST = G.CAST
const HUNTER_IDS = ['chaser', 'ambusher', 'flanker', 'erratic', 'stalker']
/* game.js INK_CODE, as roles into CAST_PAL. Must stay in step with it; the
 * first check below proves the render agrees, so a divergence fails loudly. */
const INK_ROLE = { '#': 'body', '+': 'light', '-': 'shade', o: 'dark' }
const litOf = (g) => g.join('').split('').filter((c) => c !== '.').length
const coalOf = (g) => g.join('').split('').filter((c) => c === 'o').length

/* THE ABSOLUTE FLOORS. Each is a property of the ART, with today's measured
 * value and the headroom stated, so the next person can see at a glance whether
 * their edit is near one.
 *
 *  MIN_HUNTER_CELLS 40 of the 196 cells in a 14x14 box = 20.4%. Below about a
 *      fifth of its box a sprite is a speck, not a silhouette, at the shipped
 *      1.75 device px per cell. Measured today: 68 (stalker, the leanest) to 100
 *      (flanker). Headroom 1.7x — a sprite can lose a third of its mass in a
 *      redraw and still pass; a blanked grid (0) cannot.
 *  MIN_VISOR_CELLS 2. The eaten state IS the visor and nothing else, and a
 *      1-cell visor is a speck at this size. Measured: 4 / 4 / 6 / 8 / 8.
 *      Headroom 2x on the smallest.
 *  MAX_VISOR_SHARE 0.25. A sprite that is mostly coal has no visor, it has a
 *      hole. Measured worst 8/68 = 11.8% (stalker). Headroom 2.1x.
 *  MIN_RAMP_STEP 0.05 relative luminance between adjacent hunters. This is the
 *      one number that keeps five hunters apart when a one-tile corridor crops
 *      them to blobs. Measured smallest step 0.112. Headroom 2.2x — the ramp can
 *      be compressed by half and still pass; collapsed (step 0) it cannot.
 *  MIN_FLOOR_CONTRAST 4.5:1 of every body over the corridor floor. WCAG's own
 *      text threshold, quotable rather than invented. game.js promises 6.0:1;
 *      measured 6.02 (stalker) to 15.33 (chaser). Headroom 1.34x on the worst.
 *  MAX_PX_BLEED 0.25 of a cell. The guard has to be a HAIR: at a quarter cell
 *      the overlap is ~1.3 device px at DPR 3 and the ramp turns to mush.
 *      Measured 0.06. Headroom 4.2x above, and the > 0 test below is the one
 *      that catches the guard being switched off.
 *  FRAGILE_ALPHA / FRAGILE_SHRINK are bands, not equalities, because 0.5 and
 *      0.72 are art direction and may legitimately be tuned. What is PROTECTED
 *      is that the state is translucent and shrunk at all, so the bands sit
 *      either side of today's values with room to tune and stop well short of
 *      opaque (1.0) and unshrunk (1.0), which is the mutation. */
const MIN_HUNTER_CELLS = 40
const MIN_VISOR_CELLS = 2
const MAX_VISOR_SHARE = 0.25
const MIN_RAMP_STEP = 0.05
const MIN_FLOOR_CONTRAST = 4.5
const MAX_PX_BLEED = 0.25
const FRAGILE_ALPHA = [0.2, 0.85]
const FRAGILE_SHRINK = [0.45, 0.92]
const STILL_FRAMES = 48        // ~3 periods of the chew (|sin(f/5)|, period 15.7f)

/** A recording stub, wired into the real renderer. */
function castStub() {
  const stub = stubCtx(448, true)
  G.__setContextsForTest(stub.ctx, { width: stub.w, height: stub.h })
  return stub
}
/** ONE real render of `s`: the cells it emitted, the blits it emitted, and the
 *  call deltas.
 *
 *  THE BLITS JOINED IT WITH THE SPRITE COIN. A frame signature made of call
 *  counts and fillRects cannot see a spinning coin at all — the count is one
 *  drawImage per coin whichever cell of the sheet it is turned to — so PROTECT
 *  #6 would have gone on reporting a byte-identical settled board while 509
 *  coins turned on it. */
function frameOf(stub, s) {
  const at = stub.rects.length
  const atI = stub.images.length
  const before = { ...stub.calls }
  G.render(s)
  const calls = {}
  for (const k of Object.keys(stub.calls)) calls[k] = stub.calls[k] - before[k]
  return { rects: stub.rects.slice(at), images: stub.images.slice(atI), calls }
}
const rkey = (r) => `${r.x},${r.y},${r.w},${r.h},${r.ink},${r.a},${r.s}`
const bkey = (b) => `${b.sx},${b.sy},${b.sw},${b.sh},${b.x},${b.y},${b.w},${b.h},${b.a}`

/** The cells ONE sprite added to an otherwise identical frame.
 *
 *  Everything else in the two frames is the same state object rendered twice
 *  with only `s.hunters` swapped, so the sprite must appear as a clean
 *  contiguous INSERTION between an identical head and an identical tail — and
 *  this refuses to return anything if it is not. That refusal is the point:
 *  §0's first learning is that a comparison which reports a difference is
 *  worthless until the identical case is shown to report none. */
function spriteRects(bare, full) {
  let p = 0
  while (p < bare.length && p < full.length && rkey(bare[p]) === rkey(full[p])) p++
  let sfx = 0
  while (sfx < bare.length - p && sfx < full.length - p &&
         rkey(bare[bare.length - 1 - sfx]) === rkey(full[full.length - 1 - sfx])) sfx++
  if (p + sfx !== bare.length) {
    throw new Error(`the sprite is not a clean insertion (${p} leading + ${sfx} trailing of ` +
                    `${bare.length} bare cells matched) — the rest of the frame moved too, so ` +
                    'this delta would be measuring something else')
  }
  return full.slice(p, full.length - sfx)
}

/** The cells an authored grid SHOULD paint, as `"x,y" -> ink`, in game.js's own
 *  drawArt() geometry: origin at the grid centre, `mirror` flipping x. */
function authoredCells(rows, pal, mirror, onlyRole) {
  const n = rows.length, half = n / 2, out = new Map()
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const role = INK_ROLE[rows[y].charAt(x)]
      if (!role) continue
      if (onlyRole && role !== onlyRole) continue
      out.set(`${(mirror ? n - 1 - x : x) - half},${y - half}`, pal[role])
    }
  }
  return out
}
/** Exact cell-for-cell, ink-for-ink comparison. Also proves no two cells share
 *  an origin, which is the half of the old drawArt comment that IS true. */
function sameCells(want, got, what) {
  const have = new Map()
  for (const r of got) {
    const k = `${r.x},${r.y}`
    if (have.has(k)) throw new Error(`${what}: two cells share the origin ${k} — cell origins must be unique`)
    have.set(k, r.ink)
  }
  const missing = [], wrong = [], extra = []
  for (const [k, v] of want) {
    if (!have.has(k)) missing.push(k)
    else if (have.get(k) !== v) wrong.push(`${k} is ${have.get(k)}, art says ${v}`)
  }
  for (const k of have.keys()) if (!want.has(k)) extra.push(k)
  if (missing.length || wrong.length || extra.length) {
    throw new Error(`${what}: ${missing.length} cells missing${missing.length ? ' (' + missing.slice(0, 4).join(' ') + ')' : ''}, ` +
                    `${wrong.length} mis-inked${wrong.length ? ' (' + wrong.slice(0, 3).join('; ') + ')' : ''}, ` +
                    `${extra.length} unexpected${extra.length ? ' (' + extra.slice(0, 4).join(' ') + ')' : ''}`)
  }
}
/** WCAG relative luminance + contrast ratio, on the palette's own hex. */
function lum(hex) {
  const ch = (i) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * ch(0) + 0.7152 * ch(1) + 0.0722 * ch(2)
}
const contrast = (a, b) => {
  const x = lum(a), y = lum(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** A frame with no hunters in it, and a frame with exactly `list` in it —
 *  the SAME state object both times, so nothing else can differ. */
function withHunters(stub, s, list) {
  const all = s.hunters
  s.hunters = []
  const bare = frameOf(stub, s)
  s.hunters = list
  const full = frameOf(stub, s)
  s.hunters = all
  return { bare, full }
}

ok('CAST C is ON the board: a frame is the board + the player + all five hunters, exactly', () => {
  /* MUTATION 1 (blank all five grids) lands here twice: the derived equality
   * sees the render stop matching the art only if the art still HAS mass, so
   * the absolute floor below is what actually catches a blanked grid. */
  const stub = castStub()
  const s = G.newGame()
  /* THE CONTROL FIRST. Two renders of the identical state must be
   * byte-identical, or every delta measured in this section is noise. */
  const a = frameOf(stub, s), b = frameOf(stub, s)
  if (a.rects.length !== b.rects.length || a.rects.some((r, i) => rkey(r) !== rkey(b.rects[i]))) {
    throw new Error('two renders of the SAME state differ — the instrument is drifting, ' +
                    'every cell delta below would be measuring the harness')
  }
  const { bare, full } = withHunters(stub, s, s.hunters)
  const drawn = full.rects.length - bare.rects.length
  const art = HUNTER_IDS.map((id) => litOf(CAST.hunters[id]))
  const authoredTotal = art.reduce((n, v) => n + v, 0)
  if (drawn !== authoredTotal) {
    throw new Error(`the five hunters painted ${drawn} cells, their grids hold ${authoredTotal} ` +
                    `(${HUNTER_IDS.map((id, i) => id + ' ' + art[i]).join(', ')}) — the board is not ` +
                    'drawing the cast that is authored')
  }
  /* THE PLAYER, and the board's own static furniture, in the same breath: a
   * bare frame is his 132 cells plus whatever fillRects the board itself owns.
   * Measured today that is exactly ONE (the GATE's lintel). The ceiling of 4
   * leaves room for a couple more static plates while staying 33x tighter than
   * the player's own body, so it cannot hide a player who stopped painting. */
  const furniture = bare.rects.length - CAST.AVATAR_PX
  if (furniture < 0 || furniture > 4) {
    throw new Error(`a hunterless frame is ${bare.rects.length} cells against a ${CAST.AVATAR_PX}-cell ` +
                    `player, i.e. ${furniture} of board furniture — the player is not painting his body`)
  }
  /* ABSOLUTE: the art has to BE something. See MIN_HUNTER_CELLS above. */
  for (const id of HUNTER_IDS) {
    const g = CAST.hunters[id]
    if (g.length !== 14 || g.some((row) => row.length !== 14)) {
      throw new Error(`${id} is not a 14x14 grid — drawHunters() passes a literal 14 to drawArt()`)
    }
    if (litOf(g) < MIN_HUNTER_CELLS) {
      throw new Error(`${id} has only ${litOf(g)} lit cells of 196 — under ${MIN_HUNTER_CELLS} ` +
                      '(20% of its box) it is a speck at 1.75 device px per cell, not a silhouette')
    }
  }
  return `${full.rects.length} cells = ${furniture} board + ${CAST.AVATAR_PX} player + ${authoredTotal} hunters ` +
         `(${art.join('/')}), and every one of them authored`
})

ok('every hunter paints its OWN grid, and MIRRORS to face left', () => {
  /* MUTATION 2 (invert `mirror`) lands here. A left-facing render is compared
   * against the mirrored art and a right-facing one against the art as drawn,
   * cell for cell — so swapping them, or dropping the mirror, or mirroring
   * everything, all fail with the offending cells named. */
  const stub = castStub()
  const s = G.newGame()
  const out = []
  for (const id of HUNTER_IDS) {
    const h = s.hunters.find((x) => x.id === id)
    const pal = CAST.palette[id]
    const seen = {}
    for (const dir of ['right', 'left']) {
      h.dir = dir
      const { bare, full } = withHunters(stub, s, [h])
      const cells = spriteRects(bare.rects, full.rects)
      seen[dir] = cells
      sameCells(authoredCells(CAST.hunters[id], pal, dir === 'left'), cells, `${id} facing ${dir}`)
    }
    /* THE CONTROL. If a grid were horizontally symmetric the two assertions
     * above would both pass with the mirror inverted, and this check would be
     * quietly worthless for that hunter. */
    const key = (rs) => rs.map((r) => `${r.x},${r.y},${r.ink}`).sort().join(';')
    if (key(seen.right) === key(seen.left)) {
      throw new Error(`${id} paints identically facing left and right — its grid is horizontally ` +
                      'symmetric, so nothing here can see a broken mirror')
    }
    out.push(`${id} ${seen.right.length}`)
  }
  return out.join(' · ') + ' cells, each == its own grid, and each visibly mirrored'
})

ok('EATEN paints that hunter\'s own visor, in its own body value, and nothing else', () => {
  /* MUTATION 3 (eaten visors paint nothing) lands here on the derived equality;
   * a blanked grid lands on MIN_VISOR_CELLS. */
  const stub = castStub()
  const s = G.newGame()
  const out = []
  for (const id of HUNTER_IDS) {
    const g = CAST.hunters[id]
    const coal = coalOf(g)
    if (coal < MIN_VISOR_CELLS) throw new Error(`${id} has ${coal} coal cells — it has no visor to show when eaten`)
    if (coal / litOf(g) > MAX_VISOR_SHARE) {
      throw new Error(`${id} is ${(100 * coal / litOf(g)).toFixed(0)}% coal — that is a hole, not a visor`)
    }
    const h = s.hunters.find((x) => x.id === id)
    h.dir = 'right'
    h.eaten = false
    const alive = withHunters(stub, s, [h])
    const live = spriteRects(alive.bare.rects, alive.full.rects)
    h.eaten = true
    const { bare, full } = withHunters(stub, s, [h])
    const cells = spriteRects(bare.rects, full.rects)
    h.eaten = false
    /* The visor cells of ITS OWN grid, painted in ITS OWN body value — which is
     * the whole point of the state (coal on the corridor floor is 1.08:1, i.e.
     * invisible), and is a null-ink pass away from being five identical bars. */
    const want = new Map()
    for (const [k] of authoredCells(g, CAST.palette[id], false, 'dark')) want.set(k, CAST.palette[id].body)
    sameCells(want, cells, `${id} eaten`)
    if (cells.length >= live.length) throw new Error(`${id} eaten paints ${cells.length} cells vs ${live.length} alive — the body did not go`)
    /* AND NO CONTACT SHADOW. An eaten hunter is a pair of eyes hurrying home;
     * standing it on the same ellipse a live one stands on would put it back on
     * the board as an object. */
    if (full.calls.ellipse !== bare.calls.ellipse) {
      throw new Error(`${id} eaten still draws ${full.calls.ellipse - bare.calls.ellipse} contact shadow(s) — it reads as a live hunter`)
    }
    out.push(`${id} ${cells.length}`)
  }
  return out.join('/') + ' visor cells, each its own, each in its own body value, none with a shadow'
})

ok('FRAGILE stays translucent + shrunk, with its warning ring', () => {
  /* MUTATION 4 (opaque + unshrunk) lands here. Both properties live purely in
   * context state — globalAlpha and the CTM — so they are invisible to every
   * call count in this file and were completely unguarded. */
  const stub = castStub()
  const s = G.newGame()
  const h = s.hunters.find((x) => x.id === 'chaser')
  h.dir = 'right'
  h.mode = 'scatter'
  const norm = withHunters(stub, s, [h])
  const normCells = spriteRects(norm.bare.rects, norm.full.rects)
  if (!normCells.length) throw new Error('a normal hunter paints no cells at all — there is no sprite here to make fragile')
  const normScale = normCells[0].s
  if (normCells.some((r) => r.a !== 1)) throw new Error('a NORMAL hunter is already translucent — the control is broken')

  const out = []
  h.mode = 'fragile'
  /* BOTH branches: the tightening warning ring while it is warning, and the
   * steady ring after. The presentation must hold in both. */
  for (const [label, frames] of [['warning', 0], ['post-warning', 1e6]]) {
    s.fragileFrames = frames
    const { bare, full } = withHunters(stub, s, [h])
    const cells = spriteRects(bare.rects, full.rects)
    if (cells.length !== normCells.length) {
      throw new Error(`fragile paints ${cells.length} cells vs ${normCells.length} normal — the fragile ` +
                      'presentation must be applied by the CONTEXT, not by a second sprite')
    }
    const alphas = [...new Set(cells.map((r) => r.a))]
    if (alphas.length !== 1 || alphas[0] < FRAGILE_ALPHA[0] || alphas[0] > FRAGILE_ALPHA[1]) {
      throw new Error(`fragile (${label}) body alpha is ${JSON.stringify(alphas)} — must be one value in ` +
                      `[${FRAGILE_ALPHA}]; alpha 1 is the protected translucency removed`)
    }
    const shrink = cells[0].s / normScale
    if (cells.some((r) => r.s !== cells[0].s)) throw new Error('the fragile sprite is not drawn at ONE scale')
    if (shrink < FRAGILE_SHRINK[0] || shrink > FRAGILE_SHRINK[1]) {
      throw new Error(`fragile (${label}) is drawn at ${shrink.toFixed(3)}x the normal scale — must be in ` +
                      `[${FRAGILE_SHRINK}]; 1.0 is the protected shrink removed`)
    }
    // the tightening warning ring: one more arc and one more stroke than normal
    const arcs = full.calls.arc - bare.calls.arc, strokes = full.calls.stroke - bare.calls.stroke
    if (arcs < 1 || strokes < 1) {
      throw new Error(`fragile (${label}) adds ${arcs} arc / ${strokes} stroke over a plain frame — the warning ring is gone`)
    }
    out.push(`${label} alpha ${alphas[0]} · ${shrink.toFixed(2)}x · ring +${arcs} arc/+${strokes} stroke`)
  }
  h.mode = 'scatter'
  return out.join(' | ')
})

ok('PROTECT #6: a settled board is byte-identical on every frame — nothing chews at rest', () => {
  /* MUTATION 5 (a real idle loop: the player chews at rest) lands here, and it
   * is the invariant game.js calls "not negotiable" and the one a well-meaning
   * agent adding "a bit of life" breaks first. It is INVISIBLE to a count: the
   * chew swaps a 3-cell intake aperture for a 2-cell one, which re-inks four
   * cells and moves nothing, so every fillRect total is identical either way.
   * Compare the whole frame — call vector AND every cell's ink — across three
   * periods of the chew, driving the ONE input the animation reads (s.frame).
   *
   * THE CONTROL IS THE OTHER HALF OF THIS CHECK. The same walk at phase `idle`,
   * where he IS meant to chew, must produce more than one distinct frame. If it
   * does not, this harness cannot see motion at all and the stillness result
   * above means nothing. That is §0's first learning, applied. */
  const stub = castStub()
  /* THE BLITS ARE IN THE SIGNATURE, and they had to be: the coin is a sprite
   * and its spin lives entirely in a drawImage SOURCE rect, which no call count
   * and no fillRect can see. Without this segment a field of 509 coins could
   * turn on a settled board and this check would call it byte-identical. */
  const sig = (f) => JSON.stringify(f.calls) + '|' + f.rects.map(rkey).join(';') +
                     '|' + f.images.map(bkey).join(';')
  const walk = (s) => {
    const seen = new Set()
    for (let f = 0; f < STILL_FRAMES; f++) { s.frame = f; seen.add(sig(frameOf(stub, s))) }
    return seen
  }
  const rest = G.newGame()
  rest.phase = 'settled'
  rest.round.phase = { kind: 'settled' }
  const still = walk(rest)
  const live = walk(G.newGame())                      // phase 'idle' — he chews
  if (live.size < 2) {
    throw new Error(`the LIVING board is also identical on all ${STILL_FRAMES} frames — this harness ` +
                    'cannot see the chew, so it cannot prove the settled board is still either')
  }
  if (still.size !== 1) {
    throw new Error(`a settled board produced ${still.size} distinct frames over ${STILL_FRAMES} — something ` +
                    'on a resolved board is a function of the frame counter. That is an idle loop.')
  }
  /* The CELL count is read out of the rects segment alone — the signature has
   * three segments now and counting `;` across all of them would inflate this
   * by 509 coin blits, which is exactly how a "still because it is empty" guard
   * goes quietly slack. */
  const parts = [...still][0].split('|')
  const n = parts[1].split(';').length
  const blits = parts[2] ? parts[2].split(';').length : 0
  if (n < CAST.AVATAR_PX) throw new Error(`the settled board is still, but only ${n} cells — it is still because it is empty`)
  if (blits < 1) throw new Error('the settled board emitted no blits at all — the coins are not on it, so their ' +
                                 'stillness is not being proved either')
  return `${STILL_FRAMES} frames, 1 distinct settled frame of ${n} cells + ${blits} coin blits · ` +
         `control: ${live.size} distinct while live`
})

ok('the VALUE RAMP: five hunters separable on luminance alone', () => {
  /* MUTATION 6 (the whole cast in one colour) lands here. The cast has no five
   * free hues — gold is money, volt is the player, blood is the Warden — so
   * value IS the identity system, and this is the §9 colour-blind rule made
   * executable rather than asserted in a comment. */
  const P = CAST.palette
  const ramp = HUNTER_IDS.map((id) => [id, P[id].body, lum(P[id].body)])
  if (new Set(ramp.map((r) => r[1].toLowerCase())).size !== HUNTER_IDS.length) {
    throw new Error('two hunters share a body colour: ' + ramp.map((r) => r[0] + ' ' + r[1]).join(' '))
  }
  for (let i = 1; i < ramp.length; i++) {
    const step = ramp[i - 1][2] - ramp[i][2]
    if (step < MIN_RAMP_STEP) {
      throw new Error(`${ramp[i - 1][0]} -> ${ramp[i][0]} is a ${step.toFixed(3)} luminance step ` +
                      `(min ${MIN_RAMP_STEP}) — a corridor that crops both to a blob cannot tell them apart`)
    }
  }
  for (const [id, hex] of ramp) {
    const c = contrast(hex, G.PAL.floor)
    if (c < MIN_FLOOR_CONTRAST) throw new Error(`${id} body is ${c.toFixed(2)}:1 on the corridor floor, under ${MIN_FLOOR_CONTRAST}:1`)
  }
  /* The player is NOT on the ramp and must never join it: volt is the one
   * colour that says "this is you". */
  if (ramp.some((r) => r[1].toLowerCase() === P.player.body.toLowerCase())) {
    throw new Error('a hunter is wearing the player\'s volt')
  }
  /* And the ramp has to REACH THE CANVAS: a palette that is beautiful in the
   * source and never assigned is the same defect one indirection later. */
  const stub = castStub()
  frameOf(stub, G.newGame())
  const missing = ramp.filter((r) => !stub.ink.has(r[1])).map((r) => r[0])
  if (missing.length) throw new Error(`never painted: ${missing.join(' ')}`)
  return ramp.map((r) => `${r[0]} ${r[2].toFixed(2)}`).join(' > ') +
         ` · min step ${Math.min(...ramp.slice(1).map((r, i) => ramp[i][2] - r[2])).toFixed(3)}` +
         ` · worst floor contrast ${Math.min(...ramp.map((r) => contrast(r[1], G.PAL.floor))).toFixed(2)}:1`
})

ok('the SEAM GUARD is on: every cast cell is one size, and that size is its ROW\'s', () => {
  /* MUTATION 7 (PX_BLEED = 0) lands here. Logical cells land at a FRACTIONAL
   * device scale (5.2566 px on a DPR-3 Pixel 7), so two exactly-abutting rects
   * leave an anti-aliased hairline and the sprite reads as mesh rather than
   * silhouette. Read the real constant, so this cannot become a 1.06 that keeps
   * passing after someone turns the guard off.
   *
   * ── RESTATED FOR THE CAMERA: A CELL IS NO LONGER ONE SIZE BOARD-WIDE ──────
   *
   * It used to assert the literal `r.w === 1 + B` on every cell of every sprite,
   * which was the whole truth while every sprite was drawn at one size. Sprites
   * now take the size of the ROW THEY STAND IN — `povS(row + 0.5)`, 0.762 at the
   * far edge to 1.000 at the near one — so the old form is false on a correct
   * build, and simply deleting it would have left the seam guard unguarded.
   *
   * The property that survives the camera, and is strictly stronger, is:
   *
   *     every cell WITHIN ONE SPRITE is the same size, and that size is
   *     (1 + PX_BLEED) * povSCast(row + 0.5)
   *
   * — i.e. the guard is still on, the sprite is not sheared, and it is standing
   * on the board rather than floating at a fixed size over it. It is measured
   * through the CTM the cell was drawn under (`r.s`), because that is where the
   * row scale lives: the fillRect arguments never change, which is exactly why
   * this check was blind to the scaling until it was told to look at the
   * transform.
   *
   * ── IT IS `povSCast`, NOT `povS`, AND THAT IS THE WHOLE OF THE 17 AUG FIX ──
   *
   * `povS` pins s(ROWS) = 1 — the NEAR row — because the near row is the widest
   * and therefore binds VIEW_W. The CAST is normalised to the MIDDLE row
   * instead, because pinning the near end put the whole middle of the board just
   * under a snap boundary and cost the figure a whole rung (30.0 -> 24.0 CSS px
   * on a 393px iPhone). This check was written before that second scale existed
   * and re-derived the sprite's size from `povS`, so it failed all six cast
   * members by exactly 1.15625 — the factor between the two anchors, and nothing
   * else. The factor lived in the renderer and nowhere else; that is what the
   * guard was actually reporting.
   *
   * THE FIX WAS MADE IN THE RENDERER, NOT HERE. `standOn` no longer multiplies
   * by anything: the normalisation moved into `povSCast(u)`, one definition in
   * the projection layer, and THAT FUNCTION is what game.js exports and what
   * this line calls. The gate and the renderer cannot disagree because they are
   * running the same code. Nothing was loosened: the tolerance is still 1e-9,
   * and a sheared sprite, a sprite drawn at another row's size, a sprite pinned
   * to a fixed size and PX_BLEED turned off all still land here.
   *
   * THE ONE THING A SHARED FUNCTION CANNOT CHECK is whether that function is
   * still DERIVED rather than tuned — so that is pinned separately, against the
   * projection: the cast must be drawn at unit scale at the anchor row, which is
   * what "normalised at the anchor" MEANS, and the cast-to-board ratio must be
   * one CONSTANT across the board rather than a second curve. */
  const B = CAST.PX_BLEED
  const V = G.VIEW
  if (!(B > 0)) throw new Error(`PX_BLEED is ${B} — the seam guard is off and every sprite will show hairlines between its cells`)
  if (B > MAX_PX_BLEED) throw new Error(`PX_BLEED is ${B} of a cell — over ${MAX_PX_BLEED} the overlap fattens the sprite instead of sealing it`)
  const ROWS = globalThis.SwoobahMaze.H
  if (typeof V.povSCast !== 'function') {
    throw new Error('VIEW.povSCast is not exported — the cast\'s scale is not a named function, so it is being applied at a call site and this check cannot see it')
  }
  const anchor = V.S_ANCHOR_ROW
  if (anchor !== ROWS / 2) throw new Error(`the cast anchor is row ${anchor}, not the middle of the world (${ROWS / 2})`)
  /* povS and povSCast both carry CAM_Z, so unit scale at the anchor IS the zoom. */
  const z = V.CAM.zoom()
  if (Math.abs(V.povSCast(anchor) - z) > 1e-12) {
    throw new Error(`the cast draws at ${(V.povSCast(anchor) / z).toFixed(6)}x at the anchor row ${anchor}, not 1.0 — ` +
                    'its scale is no longer NORMALISED there, it is tuned')
  }
  /* And it must be a pure SCALAR on the board's own scale — one constant at
   * every depth. A second curve would pass the anchor test and shear the cast
   * against the board everywhere else. */
  const kAt = (u) => V.povSCast(u) / V.povS(u)
  const K = kAt(anchor)
  for (const u of [0, 7.5, 12, ROWS / 2, 31, 42.5, ROWS]) {
    if (Math.abs(kAt(u) - K) > 1e-12) {
      throw new Error(`the cast-to-board scale is ${kAt(u).toFixed(9)} at depth ${u} but ${K.toFixed(9)} at the anchor — ` +
                      'it is a curve, not the one normalisation constant it is supposed to be')
    }
  }
  const stub = castStub()
  const s = G.newGame()
  const bad = []
  const seen = []
  const check = (cells, what, row) => {
    const want = (1 + B) * V.povSCast(row + 0.5)
    let first = null
    for (const r of cells) {
      const w = r.w * r.s / V.scale(), h = r.h * r.s / V.scale()
      if (first === null) first = w
      if (Math.abs(w - first) > 1e-9 || Math.abs(h - first) > 1e-9) {
        bad.push(`${what} ${r.x},${r.y} is ${w.toFixed(4)}x${h.toFixed(4)} where its own sprite is ${first.toFixed(4)}`)
        break
      }
      if (Math.abs(w - want) > 1e-9) {
        bad.push(`${what} on row ${row} draws ${w.toFixed(4)} logical px, not ${want.toFixed(4)} = ` +
                 `(1 + ${B}) x povSCast(${row + 0.5}) — the sprite is not the size of the row it stands in`)
        break
      }
    }
    if (first !== null) seen.push(`${what} r${row} ${first.toFixed(3)}`)
  }
  /* HUNTERLESS, and that is new. `filter(w <= 2)` used to be labelled "player"
   * and quietly caught every sprite in the frame — harmless while all six were
   * drawn at one size, and wrong the moment size became a function of the row:
   * the first small rect in a frame belongs to whichever sprite stands furthest
   * north, which is a hunter. Drop them, and what is left is his. */
  const roster = s.hunters
  s.hunters = []
  const bare = frameOf(stub, s)
  s.hunters = roster
  check(bare.rects.filter((r) => r.w <= 2), 'player', s.player.row)
  for (const id of HUNTER_IDS) {
    const h = s.hunters.find((x) => x.id === id)
    const { bare: b, full } = withHunters(stub, s, [h])
    check(spriteRects(b.rects, full.rects), id, h.row)
  }
  if (bad.length) throw new Error(bad.join(' · '))
  return `PX_BLEED ${B} · povSCast = povS x ${K.toFixed(5)}, unit at anchor row ${anchor}, ONE definition ` +
         `in the renderer (this line calls it) — ${seen.join(' · ')} logical px, ` +
         `each one cell of (1 + ${B}) x its own row's povSCast`
})

ok('THE LIGHT IS THE BOARD\'S: the player\'s ramp does not turn with his heading', () => {
  /* MUTATION 8 (rotate the light ramp with the heading) lands here, and it is
   * the one mutation that is completely invisible to every other check in this
   * file: the player's occupancy is exactly 4-fold symmetric (0 of 144 cells
   * differ under a 90-degree rotation), so rotating his whole grid changes
   * nothing about how many cells paint or where — only WHICH INK each cell
   * gets. The board's light is fixed from above; a '+' rim that turned with the
   * sprite would light him from the side the moment he walked up.
   *
   * Asserted at phase `settled`, where the aperture is frozen at the authored
   * depth, so the expectation is exact rather than a function of the chew. */
  const stub = castStub()
  const s = G.newGame()
  s.hunters = []
  s.phase = 'settled'
  const P = CAST.palette.player, slot = CAST.slot
  const body = authoredCells(CAST.player, P, false)
  const coalSets = new Map()
  for (const dir of ['right', 'left', 'up', 'down']) {
    s.player.dir = dir
    const cells = frameOf(stub, s).rects.filter((r) => r.w <= 2)
    /* THE SLOT, mapped to this heading exactly as playerArt() maps it — the
     * only part of him that is allowed to turn. */
    const wantCoal = new Set()
    for (let y = slot.y0; y <= slot.y1; y++) {
      for (let x = slot.x1 - slot.depth + 1; x <= slot.x1; x++) {
        const [gx, gy] = dir === 'left' ? [11 - x, y]
                       : dir === 'up' ? [y, 11 - x]
                       : dir === 'down' ? [11 - y, x]
                       : [x, y]
        wantCoal.add(`${gx - 6},${gy - 6}`)
      }
    }
    const want = new Map(body)
    for (const k of wantCoal) want.set(k, P.dark)
    sameCells(want, cells, `the player facing ${dir}`)
    coalSets.set(dir, [...wantCoal].sort().join(' '))
  }
  /* THE CONTROL: the slot MUST move, or the heading is invisible and the
   * assertion above would pass on a sprite that never turns at all. */
  if (new Set(coalSets.values()).size !== 4) {
    throw new Error('the intake slot lands on the same cells for two headings — he does not visibly turn')
  }
  return `4 headings · ${body.size} body cells world-anchored to PLAYER_BODY_ART, ` +
         `only the ${slot.depth}x${slot.y1 - slot.y0 + 1} slot turns`
})

ok('COAL NEVER TOUCHES AIR: no hunter\'s visor sits on a silhouette edge', () => {
  /* This was a claim in a comment ("Coal is used ONLY inside a body — a coal
   * outer edge would dissolve into the dark floor and eat the silhouette") and
   * the round-2 review found it false for the flanker: (10,2) and (10,11) each
   * had a transparent neighbour, so on floor #081a23, where coal #0D0F15 sits at
   * 1.08:1, two silhouette-edge cells dissolved. The art is fixed; the claim is
   * a check now, so the next sprite cannot re-introduce it.
   *
   * THE PLAYER IS THE STATED EXCEPTION and is not in scope here: his coal is an
   * APERTURE cut in from the leading edge — deliberately open to air on one side
   * because that opening is the gesture — and it is pinned cell-for-cell to
   * PLAYER_SLOT by the check above. Off-grid counts as air. */
  let coal = 0
  const exposed = []
  for (const id of HUNTER_IDS) {
    const g = CAST.hunters[id], n = g.length
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (g[y].charAt(x) !== 'o') continue
        coal++
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy
          const c = (nx < 0 || nx >= n || ny < 0 || ny >= n) ? '.' : g[ny].charAt(nx)
          if (c === '.') exposed.push(`${id} (${x},${y}) open to ${dx ? (dx > 0 ? 'the right' : 'the left') : (dy > 0 ? 'below' : 'above')}`)
        }
      }
    }
  }
  if (exposed.length) {
    throw new Error(`${exposed.length} coal cell(s) on the silhouette edge, which dissolve on the ` +
                    `corridor floor: ${exposed.join(' · ')}`)
  }
  return `all ${coal} coal cells across the five hunters are enclosed by body`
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
