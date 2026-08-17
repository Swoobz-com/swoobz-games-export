/* stamping.mjs — THE THREE QUESTIONS THAT GATE THE ATLAS: recess depth,
 * stamping (variants / flips / keying), and seams.
 *
 *   node output/atlas-cost/stamping.mjs
 *
 * Reads js/maze.js and js/game.js. Touches nothing. Companion to classes.mjs;
 * run that first for the class list this one reasons about.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')

globalThis.window = globalThis
new Function(readFileSync(join(ROOT, 'js', 'maze.js'), 'utf8'))()
const MZ = globalThis.SwoobahMaze
const grid = MZ.build(), BW = MZ.W, BH = MZ.H
const wall = (c, r) => (c < 0 || c >= BW || r < 0 || r >= BH) ? false : MZ.isWall(grid, c, r)

const G = readFileSync(join(ROOT, 'js', 'game.js'), 'utf8')
const num = (re, n) => { const m = re.exec(G); if (!m) throw new Error(n); return Number(m[1]) }
const TILE = num(/var TILE = (\d+(?:\.\d+)?)/, 'TILE')
const SQ = num(/var POV_SQUASH\s*=\s*([\d.]+);/, 'SQ')
const KX = num(/var POV_KX\s*=\s*([\d.]+);/, 'KX')
const M_FIT = 0.469          // from classes.mjs's bisection against the reference's 22.0%

const out = []
const say = (s = '') => { out.push(s); console.log(s) }
const f = (v, n = 2) => Number(v).toFixed(n)

/* ── 1. THE RECESS, IN THE RENDER'S OWN PROJECTION ────────────────────────── */
const TILT = Math.acos(SQ)                       // radians from straight down
const SPR_W = 96, SPR_H = 84
say('')
say('1. THE RECESS — what a modelled pool depth PROJECTS to in the sprite')
say(`   camera: orthographic, ${f(TILT * 180 / Math.PI, 2)} deg from straight down (acos of POV_SQUASH ${SQ})`)
say(`   ground foreshortens by cos = ${f(Math.cos(TILT), 3)}; a VERTICAL face by sin = ${f(Math.sin(TILT), 4)}`)
say(`   sprite ${SPR_W} x ${SPR_H} px covers one cell = ${TILE} x ${f(TILE * SQ, 2)} base px`)
say('')
say('   depth d   world     far-wall band on screen      as a fraction')
say('   (tiles)   (base px) (base px)   (sprite px)      of a tile')
for (const d of [0.06, 0.10, 0.12, 0.15, 0.20, 0.30, 0.50, 1.15]) {
  const band = d * TILE * Math.sin(TILT)                  // base px of screen height
  const sprPx = band * (SPR_H / (TILE * SQ))
  say(`   ${f(d, 2).padStart(6)}   ${f(d * TILE, 2).padStart(6)}    ${f(band, 3).padStart(6)}      ` +
      `${f(sprPx, 1).padStart(5)}          ${f(band / (TILE * SQ), 3).padStart(5)} tile-depth`)
}
/* the reference's own far-wall band: its FAR profile goes stone(2.29) -> lava
 * plateau(5.5) over t = 0..3, i.e. ~3 reference px, on a ~50 px cell whose
 * vertical is foreshortened the same way ours is */
const REF_CELL = 50, REF_BAND = 3
const refBandTiles = REF_BAND / (REF_CELL * SQ)
say('')
say(`   REFERENCE: the FAR profile crosses stone->lava plateau in ~${REF_BAND} px of a ~${REF_CELL} px cell`)
say(`   = ${f(refBandTiles, 4)} of a tile's projected depth = ${f(refBandTiles * SPR_H, 1)} px in a ${SPR_W}x${SPR_H} sprite`)
const dFit = refBandTiles * (TILE * SQ) / (TILE * Math.sin(TILT))
say(`   -> modelled depth that reproduces it: d = ${f(dFit, 3)} tiles = ${f(dFit * TILE, 2)} base px`)
say(`   and the depth at which the far wall would exceed the reference's WHOLE 0.14-tile`)
say(`   lip zone (i.e. read as a cliff): d = ${f(0.14 * (TILE * SQ) / (TILE * Math.sin(TILT)), 3)} tiles`)

/* ── 2a. MIRRORS ──────────────────────────────────────────────────────────── */
/* key order: N E S W NE SE SW NW */
const hmir = (k) => [k[0], k[3], k[2], k[1], k[7], k[6], k[5], k[4]].join('')
const vmir = (k) => [k[2], k[1], k[0], k[3], k[5], k[4], k[7], k[6]].join('')
const rot90 = (k) => [k[3], k[0], k[1], k[2], k[7], k[4], k[5], k[6]].join('')

const census = new Map()
const keyOf = (c, r) => {
  const N = wall(c, r - 1), E = wall(c + 1, r), S = wall(c, r + 1), W = wall(c - 1, r)
  return [N, E, S, W, N && E && wall(c + 1, r - 1), S && E && wall(c + 1, r + 1),
    S && W && wall(c - 1, r + 1), N && W && wall(c - 1, r - 1)].map((b) => b ? 1 : 0).join('')
}
for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
  if (!wall(c, r)) continue
  const k = keyOf(c, r)
  census.set(k, (census.get(k) || 0) + 1)
}
const KEYS = [...census.keys()].sort((a, b) => census.get(b) - census.get(a))

function pairUp (fn, label) {
  const seen = new Set(), pairs = [], self = []
  for (const k of KEYS) {
    if (seen.has(k)) continue
    const m = fn(k)
    if (m === k) { self.push(k); seen.add(k); continue }
    if (census.has(m)) { pairs.push([k, m]); seen.add(k); seen.add(m) }
    else { self.push(k); seen.add(k) }        // its mirror does not occur on this board
  }
  return { pairs, self, label }
}
const H = pairUp(hmir, 'horizontal')
const V = pairUp(vmir, 'vertical')
const R = pairUp(rot90, '90-degree')

say('')
say('2a. MIRRORS — how many DISTINCT RENDERS the 25 classes need')
for (const P of [H, V, R]) {
  say(`   ${P.label.padEnd(12)} ${P.pairs.length} mirror pairs + ${P.self.length} self-symmetric` +
      `  ->  ${P.pairs.length + P.self.length} renders instead of ${KEYS.length}` +
      `  (${f(100 * (1 - (P.pairs.length + P.self.length) / KEYS.length), 0)}% fewer)`)
}
say('   pairs under the HORIZONTAL mirror (the only one the lighting allows — see the plan):')
for (const [a, b] of H.pairs) say(`     ${a} (${census.get(a)})  <->  ${b} (${census.get(b)})`)
say('   self-symmetric under the horizontal mirror (a mirrored draw is a FREE extra variant):')
for (const k of H.self) say(`     ${k} (${census.get(k)})`)

/* ── 2b. ADJACENCY, PER CLASS ─────────────────────────────────────────────── */
const adjBy = new Map()
let adjTot = 0
for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const c2 = c + dx, r2 = r + dy
    if (c2 >= BW || r2 >= BH) continue
    const w1 = wall(c, r), w2 = wall(c2, r2)
    const a = w1 ? keyOf(c, r) : 'open', b = w2 ? keyOf(c2, r2) : 'open'
    if (a !== b) continue
    adjBy.set(a, (adjBy.get(a) || 0) + 1)
    adjTot++
  }
}
say('')
say('2b. SAME-CLASS ADJACENCY, PER CLASS — the denominator for "how many variants"')
say('   class            cells   same-class      selfsym?   twins at')
say('                            neighbour pairs            x1   x2   x4   x4+mirror')
const rows = [['open', 526, adjBy.get('open') || 0, false]]
for (const k of KEYS) rows.push([k, census.get(k), adjBy.get(k) || 0, H.self.includes(k)])
for (const [k, n, a, self] of rows) {
  if (a === 0) continue
  const eff = (v) => a / v
  say(`   ${String(k).padEnd(16)} ${String(n).padStart(4)}   ${String(a).padStart(6)}          ` +
      `${self ? 'yes' : ' - '}     ${f(eff(1), 0).padStart(4)} ${f(eff(2), 0).padStart(4)} ` +
      `${f(eff(4), 0).padStart(4)} ${f(eff(self ? 8 : 4), 0).padStart(6)}`)
}
say(`   TOTAL same-class neighbour pairs: ${adjTot} of ${2425}`)

/* the costed plan, with the mirror bonus folded in */
function plan (vBig, vMid, vSmall, vCause) {
  let stored = vCause, twins = (adjBy.get('open') || 0) / (vCause * 2)   // causeway is self-symmetric
  for (const k of KEYS) {
    const n = census.get(k)
    const v = n >= 30 ? vBig : n >= 10 ? vMid : vSmall
    stored += v
    const effective = H.self.includes(k) ? v * 2 : v
    twins += (adjBy.get(k) || 0) / effective
  }
  /* stored sprites, minus one half of every mirror PAIR (drawn flipped) */
  let saved = 0
  for (const [a, b] of H.pairs) {
    const nb = census.get(b)
    saved += nb >= 30 ? vBig : nb >= 10 ? vMid : vSmall
  }
  return { stored, shipped: stored - saved, twins }
}
say('')
say('2c. THE COSTED PLAN, WITH THE HORIZONTAL MIRROR FOLDED IN')
say('   plan                                sprites  shipped  identical neighbour pairs')
for (const [a, b, c, d] of [[1, 1, 1, 1], [2, 2, 1, 4], [4, 2, 1, 6], [4, 4, 2, 8]]) {
  const p = plan(a, b, c, d)
  say(`   n>=30 x${a} 10-29 x${b} n<10 x${c} cause x${String(d).padEnd(2)}     ${String(p.stored).padStart(3)}      ` +
      `${String(p.shipped).padStart(3)}      ${String(Math.round(p.twins)).padStart(4)} of ${adjTot}`)
}

/* ── 3. SEAMS ─────────────────────────────────────────────────────────────── */
/* Does the stone/lava boundary (the m level-set) ever CROSS a cell edge? If it
 * does not, every sprite's border pixels are pure material and a continuous
 * material layer makes seams structurally impossible. */
const SAMP = 129
function distOpen (px, py) {
  let best = Infinity
  const c0 = Math.floor(px), r0 = Math.floor(py)
  for (let rr = r0 - 2; rr <= r0 + 2; rr++) for (let cc = c0 - 2; cc <= c0 + 2; cc++) {
    if (wall(cc, rr)) continue
    const dx = Math.max(cc - px, 0, px - (cc + 1))
    const dy = Math.max(rr - py, 0, py - (rr + 1))
    const d = Math.sqrt(dx * dx + dy * dy)
    if (d < best) best = d
  }
  return best
}
let pureLava = 0, pureStone = 0, mixed = 0, mixedWallWall = 0, wallWall = 0
const mixedAt = []
for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const c2 = c + dx, r2 = r + dy
    if (c2 >= BW || r2 >= BH) continue
    const both = wall(c, r) && wall(c2, r2)
    if (both) wallWall++
    /* the shared edge: vertical at x=c+1 if dx, horizontal at y=r+1 if dy */
    let nLava = 0
    for (let i = 0; i < SAMP; i++) {
      const t = i / (SAMP - 1)
      const px = dx ? c + 1 : c + t, py = dx ? r + t : r + 1
      if (distOpen(px, py) >= M_FIT) nLava++
    }
    if (nLava === SAMP) pureLava++
    else if (nLava === 0) pureStone++
    else { mixed++; if (both) { mixedWallWall++; if (mixedAt.length < 6) mixedAt.push(`(${c},${r})-(${c2},${r2})`) } }
  }
}
say('')
say(`3. SEAMS — does the stone/lava boundary at m = ${M_FIT} ever cross a CELL EDGE?`)
say(`   of ${pureLava + pureStone + mixed} shared cell edges on the board (${wallWall} of them wall-wall):`)
say(`     ${pureStone} are pure STONE end to end`)
say(`     ${pureLava} are pure LAVA end to end`)
say(`     ${mixed} are MIXED — the boundary crosses them (${mixedWallWall} wall-wall)`)
say(`   e.g. ${mixedAt.join(' ')}`)
say(`   -> ${f(100 * (pureStone + pureLava) / (pureStone + pureLava + mixed), 1)}% of shared edges carry ONE material`)

/* option (c): render 2x2 blocks — how many distinct blocks does the board have?
 * A 2x2 block that renders correctly needs the 4x4 wall neighbourhood. */
function patch (c, r, n) {
  let s = ''
  for (let rr = r; rr < r + n; rr++) for (let cc = c; cc < c + n; cc++) s += wall(cc, rr) ? '1' : '0'
  return s
}
const b3 = new Set(), b4 = new Set(), b2class = new Set()
for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
  b3.add(patch(c - 1, r - 1, 3))
  if (c + 1 < BW && r + 1 < BH) {
    b4.add(patch(c - 1, r - 1, 4))
    b2class.add([keyOf(c, r), keyOf(c + 1, r), keyOf(c, r + 1), keyOf(c + 1, r + 1)].join('|'))
  }
}
say('')
say('   OPTION (c), COSTED HONESTLY — "render 2x2 neighbourhoods and cut":')
say(`     distinct 3x3 wall patterns on this board: ${b3.size}  (the per-cell render context)`)
say(`     distinct 4x4 wall patterns:               ${b4.size}  (the context a 2x2 block needs)`)
say(`     distinct 2x2 class tuples:                ${b2class.size}`)
const SPR = 96 * 84
say(`     a 2x2 block sprite is ${96 * 2}x${84 * 2}; ${b4.size} of them = ` +
    `${f(b4.size * SPR * 4 * 4 / 1048576)} MiB decoded`)

writeFileSync(join(HERE, 'STAMPING.txt'), out.join('\n') + '\n')
say('')
say('wrote output/atlas-cost/STAMPING.txt')
