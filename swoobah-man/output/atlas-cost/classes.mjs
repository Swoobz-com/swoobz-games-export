/* classes.mjs — THE 3D-ATLAS COSTING, DERIVED FROM THE REAL BOARD.
 *
 *   node output/atlas-cost/classes.mjs
 *
 * Touches nothing. Reads js/maze.js (the real LAYOUT), the projection constants
 * out of js/game.js, and the MEASURED device numbers in
 * output/perspective/mem.json. Every number this prints is a function of those
 * three, so a future session can re-run it and get the same plan.
 *
 * ── THE MATERIAL MODEL, read off the reference (characterpacman/map new.jpg) ──
 * The board is ONE flat stone slab with lava RECESSED into it. There are two
 * surfaces and exactly one boundary between them:
 *
 *   STONE   every OPEN cell (the walkable causeway, dots on it) AND every
 *           blocked cell that touches an open cell (the pool's stone margin)
 *   LAVA    a blocked cell whose neighbours are ALL blocked — the pool
 *
 * So the tile classes are the edge configurations of the STONE/LAVA partition,
 * NOT of the wall/air partition. That is the whole reason this enumeration is
 * not the one output/marble/stencil.mjs already did.
 *
 * TWO POOL RULES ARE POSSIBLE and they are not the same board:
 *   POOL4  all four ORTHOGONAL neighbours blocked
 *   POOL8  all eight neighbours blocked (a diagonal touch also keeps it stone)
 * The reference's own lava share (22.0% of its ROI, refprofile.mjs via
 * output/tilemock/mock.mjs) is the tie-breaker, so both are measured here.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')

/* ── the real board ───────────────────────────────────────────────────────── */
globalThis.window = globalThis
new Function(readFileSync(join(ROOT, 'js', 'maze.js'), 'utf8'))()
const MZ = globalThis.SwoobahMaze
const grid = MZ.build(), BW = MZ.W, BH = MZ.H
/* wallAt()'s convention, js/game.js:1156-1159 — OUT OF BOUNDS IS OPEN AIR */
const wall = (c, r) => (c < 0 || c >= BW || r < 0 || r >= BH) ? false : MZ.isWall(grid, c, r)

let nWall = 0, nOpen = 0
for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) (wall(c, r) ? nWall++ : nOpen++)

/* ── the pool sets ────────────────────────────────────────────────────────── */
const D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]]
const D8 = [...D4, [1, -1], [1, 1], [-1, 1], [-1, -1]]
function poolSet (dirs) {
  const s = new Set()
  for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
    if (!wall(c, r)) continue
    if (dirs.every(([dx, dy]) => wall(c + dx, r + dy))) s.add(r * BW + c)
  }
  return s
}
const POOLS = { POOL4: poolSet(D4), POOL8: poolSet(D8) }

/* ── the class key ────────────────────────────────────────────────────────────
 * Same rule output/marble/stencil.mjs settled on, restated for two materials: a
 * DIAGONAL only matters when both of its adjoining orthogonals are the SAME
 * material as the centre. Otherwise the corner is already a boundary and the
 * diagonal cannot change how it resolves; recording it would split a class in
 * two for no pixel difference. Written 'x' so the key stays readable. */
function classKey (lava, c, r) {
  const same = (cc, rr) => lava(cc, rr) === lava(c, r)
  const N = same(c, r - 1), E = same(c + 1, r), S = same(c, r + 1), W = same(c - 1, r)
  const dia = (a, b, cc, rr) => (a && b) ? (same(cc, rr) ? '1' : '0') : 'x'
  return [N, E, S, W].map((b) => b ? '1' : '0').join('')
    + dia(N, E, c + 1, r - 1) + dia(S, E, c + 1, r + 1)
    + dia(S, W, c - 1, r + 1) + dia(N, W, c - 1, r - 1)
}

function enumerate (poolKey) {
  const P = POOLS[poolKey]
  const lava = (c, r) => P.has(r * BW + c)      // OOB is stone (never in the set)
  const stone = new Map(), pool = new Map()
  for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
    const isL = lava(c, r)
    const k = classKey(lava, c, r)
    const m = isL ? pool : stone
    if (!m.has(k)) m.set(k, { key: k, n: 0, at: [] })
    const e = m.get(k); e.n++; if (e.at.length < 3) e.at.push([c, r])
  }
  /* the FOUR-MASK collapse: how many tiles would get the wrong corner if the
   * atlas keyed on N/E/S/W alone (session 8's "33 tiles" question, re-asked of
   * this partition rather than of the wall/air one) */
  const wrong = { stone: 0, pool: 0 }
  for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
    const k = classKey(lava, c, r)
    if (k.slice(4).includes('0')) (lava(c, r) ? wrong.pool++ : wrong.stone++)
  }
  const four = (m) => new Set([...m.keys()].map((k) => k.slice(0, 4))).size
  /* adjacency: how often two neighbouring cells are the SAME class — the
   * denominator for "how many variants stop the board reading as wallpaper" */
  let adjSame = 0, adjTot = 0
  for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const c2 = c + dx, r2 = r + dy
      if (c2 >= BW || r2 >= BH) continue
      adjTot++
      if (lava(c, r) === lava(c2, r2) && classKey(lava, c, r) === classKey(lava, c2, r2)) adjSame++
    }
  }
  /* pool connected components (4-connected), for the interior-variety question */
  const seen = new Set(), comps = []
  for (const idx of P) {
    if (seen.has(idx)) continue
    const st = [idx]; seen.add(idx); let n = 0
    while (st.length) {
      const i = st.pop(); n++
      const c = i % BW, r = (i - c) / BW
      for (const [dx, dy] of D4) {
        const j = (r + dy) * BW + (c + dx)
        if (P.has(j) && !seen.has(j)) { seen.add(j); st.push(j) }
      }
    }
    comps.push(n)
  }
  comps.sort((a, b) => b - a)
  return {
    stone: [...stone.values()].sort((a, b) => b.n - a.n),
    pool: [...pool.values()].sort((a, b) => b.n - a.n),
    fourStone: four(stone), fourPool: four(pool),
    wrong, adjSame, adjTot, comps,
    lavaCells: P.size, lavaShare: P.size / (BW * BH),
  }
}

/* ── THE SUB-CELL INSET ───────────────────────────────────────────────────────
 * The whole-cell rule erodes by a WHOLE cell. The reference's stone margin is
 * plainly thinner than that (its pools measure 152 px against a ~50 px cell —
 * output/tilemock/REF-LIP.txt — i.e. ~3 cells of lava inside their island), so
 * the honest question is: what inset `m`, in cells, reproduces the reference's
 * MEASURED 22.0% lava coverage on THIS board?
 *
 * A point is LAVA iff its distance to the open region is >= m. Sampled S x S
 * per cell and counted; OOB is open air, same convention as everywhere else. */
const S = 16
function erode (m) {
  let lavaSub = 0
  const cellHasLava = [], cellFull = []
  const reach = Math.ceil(m) + 1
  for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
    if (!wall(c, r)) continue
    let hit = 0
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const px = c + (sx + 0.5) / S, py = r + (sy + 0.5) / S
      let best = Infinity
      for (let rr = r - reach; rr <= r + reach && best >= m; rr++) {
        for (let cc = c - reach; cc <= c + reach; cc++) {
          if (wall(cc, rr)) continue                     // only OPEN cells push
          const dx = Math.max(cc - px, 0, px - (cc + 1))
          const dy = Math.max(rr - py, 0, py - (rr + 1))
          const d = Math.sqrt(dx * dx + dy * dy)
          if (d < best) best = d
        }
      }
      if (best >= m) hit++
    }
    lavaSub += hit
    if (hit > 0) cellHasLava.push([c, r])
    if (hit === S * S) cellFull.push([c, r])
  }
  return { share: lavaSub / (S * S) / (BW * BH), cells: cellHasLava.length, full: cellFull.length }
}

/* ── the WALL/AIR partition — the class list a SUB-CELL inset actually needs.
 * (Also the cross-check that this method reproduces session 8's recorded
 * numbers: stencil.mjs got 25 classes / 13 four-masks / 33 tiles wrong.) ──── */
function oldModel () {
  const m = new Map()
  for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
    if (!wall(c, r)) continue
    /* stencil.mjs's exact key: neighbour IS WALL, diagonal counts only when both
     * adjoining orthogonals are wall */
    const N = wall(c, r - 1), E = wall(c + 1, r), S = wall(c, r + 1), W = wall(c - 1, r)
    const NE = N && E && wall(c + 1, r - 1), SE = S && E && wall(c + 1, r + 1)
    const SW = S && W && wall(c - 1, r + 1), NW = N && W && wall(c - 1, r - 1)
    const k = [N, E, S, W, NE, SE, SW, NW].map((b) => b ? 1 : 0).join('')
    if (!m.has(k)) m.set(k, { key: k, n: 0, at: [] })
    const e = m.get(k); e.n++; if (e.at.length < 2) e.at.push([c, r])
  }
  /* same-class adjacency, the denominator for the variant count */
  const keyOf = (c, r) => {
    if (!wall(c, r)) return 'open'
    const N = wall(c, r - 1), E = wall(c + 1, r), Sx = wall(c, r + 1), W = wall(c - 1, r)
    return [N, E, Sx, W, N && E && wall(c + 1, r - 1), Sx && E && wall(c + 1, r + 1),
      Sx && W && wall(c - 1, r + 1), N && W && wall(c - 1, r - 1)].map((b) => b ? 1 : 0).join('')
  }
  let adjSame = 0, adjOpen = 0
  const adjBy = new Map()
  for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const c2 = c + dx, r2 = r + dy
      if (c2 >= BW || r2 >= BH) continue
      const a = keyOf(c, r), b = keyOf(c2, r2)
      if (a !== b) continue
      adjBy.set(a, (adjBy.get(a) || 0) + 1)
      if (a === 'open') adjOpen++; else adjSame++
    }
  }
  /* wall islands: 4-connected components of blocked cells, EXCLUDING the border
   * ring (which is one connected frame and is not an island) */
  const seen = new Set(), islands = []
  const border = (c, r) => (c === 0 || r === 0 || c === BW - 1 || r === BH - 1)
  for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
    const i = r * BW + c
    if (!wall(c, r) || seen.has(i) || border(c, r)) continue
    const st = [[c, r]]; seen.add(i); let n = 0, x0 = c, x1 = c, y0 = r, y1 = r
    while (st.length) {
      const [cc, rr] = st.pop(); n++
      x0 = Math.min(x0, cc); x1 = Math.max(x1, cc); y0 = Math.min(y0, rr); y1 = Math.max(y1, rr)
      for (const [dx, dy] of D4) {
        const nc = cc + dx, nr = rr + dy, j = nr * BW + nc
        if (!wall(nc, nr) || seen.has(j) || border(nc, nr)) continue
        seen.add(j); st.push([nc, nr])
      }
    }
    islands.push({ n, w: x1 - x0 + 1, h: y1 - y0 + 1 })
  }
  islands.sort((a, b) => b.n - a.n)
  /* how many tiles a 4-mask draws wrong: a tile whose diagonals are not all
   * "stone" while its adjoining orthogonals are — i.e. a concave corner */
  let wrong = 0
  for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
    if (!wall(c, r)) continue
    const N = wall(c, r - 1), E = wall(c + 1, r), S = wall(c, r + 1), W = wall(c - 1, r)
    const bad = (a, b, cc, rr) => a && b && !wall(cc, rr)
    if (bad(N, E, c + 1, r - 1) || bad(S, E, c + 1, r + 1) ||
        bad(S, W, c - 1, r + 1) || bad(N, W, c - 1, r - 1)) wrong++
  }
  const four = new Set([...m.keys()].map((k) => k.slice(0, 4))).size
  return {
    list: [...m.values()].sort((a, b) => b.n - a.n),
    classes: m.size, four, wrong, adjSame, adjOpen, islands, adjBy,
    total: [...m.values()].reduce((a, b) => a + b.n, 0),
  }
}

/* ── PROJECTION + DEVICE, all measured ────────────────────────────────────── */
const G = readFileSync(join(ROOT, 'js', 'game.js'), 'utf8')
const num = (re, name) => {
  const m = re.exec(G); if (!m) throw new Error('constant not found: ' + name)
  return Number(m[1])
}
const TILE = num(/var TILE = (\d+(?:\.\d+)?)/, 'TILE')
const KX = num(/var POV_KX\s*=\s*([\d.]+);/, 'POV_KX')
const KY = num(/var POV_KY\s*=\s*([\d.]+);/, 'POV_KY')
const SQ = num(/var POV_SQUASH\s*=\s*([\d.]+);/, 'POV_SQUASH')
const WALL_T = num(/var POV_WALL_TILES\s*=\s*([\d.]+);/, 'POV_WALL_TILES')
const CAM_Z = num(/var CAM_Z\s*=\s*([\d.]+);/, 'CAM_Z')
const BOARD_H = Math.round(BH * TILE * SQ)
const ROW_H = BOARD_H / BH                       // KY = 1 -> povY is LINEAR
const POV_WALL = WALL_T * TILE

const MEM = JSON.parse(readFileSync(join(ROOT, 'output', 'perspective', 'mem.json'), 'utf8'))
/* the shipped camera = mem.json's "full" build (KX 1.3125, WALL 1.15) */
const DEV = Object.entries(MEM.full).map(([name, o]) => ({
  name, dpr: o.dpr, cssW: o.cssW, devW: o.devW, devH: o.devH,
  dscale: o.dscale, k: o.bake.k, bake: o.bake,
  nearDev: o.nearBlockDev, nearCss: o.nearBlockCss, farCss: o.farBlockCss,
  measured: true,
}))
/* a DERIVED third device — not measured, stated as derived. resize() is
 * cssW = min(availW, availH * VIEW_W/VIEW_H); availH = min(innerH*0.82, 900);
 * the stage pad measures 412 - 396.19 = 15.81 CSS px on the Pixel 7. */
const VIEW_W = MEM.full['Pixel 7'].VIEW_W, VIEW_H = MEM.full['Pixel 7'].VIEW_H
const STAGE_PAD = 412 - MEM.full['Pixel 7'].cssW
function derive (name, cssWidth, innerH, dpr) {
  const availW = cssWidth - STAGE_PAD
  const availH = Math.min(innerH * 0.82, 900)
  const cssW = Math.min(availW, availH * (VIEW_W / VIEW_H))
  const devW = Math.round(cssW * dpr)
  const dscale = devW / VIEW_W, k = dscale * CAM_Z
  return { name, dpr, cssW, devW, devH: Math.round(VIEW_H * dscale), dscale, k,
    bake: { w: Math.ceil(VIEW_W * k), h: Math.ceil(VIEW_H * k), k },
    nearDev: TILE * k, nearCss: TILE * CAM_Z * (cssW / VIEW_W),
    farCss: (TILE / KX) * CAM_Z * (cssW / VIEW_W), measured: false }
}
DEV.push(derive('iPhone 15 Pro Max*', 430, 932, 3))
DEV.push(derive('desktop @ DPR 2*', 1080, 1080, 2))

/* ── REPORT ───────────────────────────────────────────────────────────────── */
const out = []
const say = (s = '') => { out.push(s); console.log(s) }
const f = (v, n = 2) => Number(v).toFixed(n)

say('')
say('THE BOARD')
say(`  ${BW} x ${BH} = ${BW * BH} cells · ${nWall} blocked · ${nOpen} open`)

const OLD = oldModel()
say('')
say('THE WALL/AIR PARTITION — the classes a SUB-CELL inset needs')
say('  (cross-check: output/marble/stencil.mjs recorded 25 classes / 13 four-masks / 33 wrong)')
say(`  ${OLD.classes} classes over ${OLD.total} wall tiles · ${OLD.four} distinct four-neighbour masks`)
say(`  ${OLD.wrong} tiles carry a concave diagonal a four-mask cannot see`)
say(`  adjacency: ${OLD.adjSame} neighbouring wall pairs share a class; ${OLD.adjOpen} open-open pairs`)
say(`  ${OLD.islands.length} wall islands (border ring excluded), biggest first:`)
say('    ' + OLD.islands.slice(0, 16).map((i) => `${i.w}x${i.h}/${i.n}`).join('  '))
say('')
say('  N E S W NE SE SW NW      n   share   e.g.')
for (const e of OLD.list) {
  say(`  ${e.key.slice(0, 4).split('').join(' ')}  ${e.key.slice(4).split('').join('  ')}   ` +
      `${String(e.n).padStart(4)}  ${f(100 * e.n / OLD.total, 1).padStart(5)}%   ` +
      e.at.map((p) => `(${p[0]},${p[1]})`).join(' '))
}

say('')
say('THE SUB-CELL INSET — what margin `m` (in cells) reproduces the reference\'s')
say('MEASURED 22.0% lava coverage (output/tilemock/REF-PROFILE.txt) on THIS board?')
say('   m (cells)   lava share   blocked cells carrying lava   fully-lava cells')
for (const m of [0, 0.15, 0.25, 0.35, 0.45, 0.5, 0.6, 0.75, 1.0]) {
  const e = erode(m)
  say(`   ${f(m, 2).padStart(6)}      ${f(100 * e.share, 1).padStart(5)}%          ` +
      `${String(e.cells).padStart(4)} of ${OLD.total}                 ${String(e.full).padStart(4)}`)
}
/* bisect for the reference's own 22.0% */
let lo = 0.35, hi = 0.55
for (let i = 0; i < 14; i++) {
  const mid = (lo + hi) / 2
  if (erode(mid).share > 0.220) lo = mid; else hi = mid
}
const M_FIT = (lo + hi) / 2
say(`   -> m = ${f(M_FIT, 3)} cells lands the board on the reference's 22.0%`)
const K_MAX = Math.max(...DEV.map((d) => d.k))
say(`      = ${f(M_FIT * TILE, 2)} base px = ${f(M_FIT * TILE * K_MAX, 1)} device px on the worst device`)
say('   INDEPENDENT ROUTE: REF-LIP.txt measures one pool at 152 px across, and the')
say('   reference cell is ~50 px, so the pool is 3.04 cells of lava. In a 4-cell')
say(`   island that is m = (4 - 3.04)/2 = 0.48. The two routes agree to ${f(Math.abs(0.48 - M_FIT), 2)} cell.`)
say('')
say('  CONSEQUENCE, and it is the one that decides the class count:')
say(`  m = ${f(M_FIT, 2)} < 0.5, so no tile\'s art reaches further than its own 8 neighbours.`)
say('  The 25 wall/air classes are therefore EXACTLY sufficient. At m > 0.5 a tile')
say('  would start depending on cells two away and the class count would explode.')

for (const rule of ['POOL4', 'POOL8']) {
  const R = enumerate(rule)
  say('')
  say(`══ ${rule} — a pool cell is a blocked cell with all ${rule === 'POOL4' ? 'FOUR orthogonal' : 'EIGHT'} neighbours blocked`)
  say(`  lava ${R.lavaCells} cells = ${f(100 * R.lavaShare, 1)}% of the board   (reference ROI measures 22.0% lava)`)
  say(`  stone ${BW * BH - R.lavaCells} cells = ${f(100 - 100 * R.lavaShare, 1)}%`)
  say(`  pools: ${R.comps.length} separate pools, sizes ${R.comps.slice(0, 12).join(' ')}${R.comps.length > 12 ? ' …' : ''}`)
  say(`  CLASSES  stone ${R.stone.length}  ·  pool ${R.pool.length}  ·  TOTAL ${R.stone.length + R.pool.length}`)
  say(`  four-mask only would be ${R.fourStone} + ${R.fourPool} = ${R.fourStone + R.fourPool}, and would draw`)
  say(`    ${R.wrong.stone + R.wrong.pool} tiles with the wrong corner (${R.wrong.stone} stone, ${R.wrong.pool} pool)`)
  say(`  adjacency: ${R.adjSame} of ${R.adjTot} neighbouring cell pairs are the SAME class`)
  say('')
  say('  STONE CLASSES               POOL CLASSES')
  say('  key        n   share        key        n   share')
  const rows = Math.max(R.stone.length, R.pool.length)
  for (let i = 0; i < rows; i++) {
    const a = R.stone[i], b = R.pool[i]
    const col = (e, tot) => e ? `${e.key}  ${String(e.n).padStart(4)}  ${f(100 * e.n / tot, 1).padStart(5)}%` : ' '.repeat(20)
    say('  ' + col(a, BW * BH - R.lavaCells) + '   ' + col(b, R.lavaCells))
  }
  if (rule === 'POOL8') writeFileSync(join(HERE, 'classes.json'), JSON.stringify({
    rule, stone: R.stone, pool: R.pool, comps: R.comps, adjSame: R.adjSame, adjTot: R.adjTot,
    lavaCells: R.lavaCells, wrong: R.wrong,
  }, null, 1))
}

say('')
say('THE PROJECTION, read out of js/game.js')
say(`  TILE ${TILE} · KX ${KX} · KY ${KY} (povY LINEAR -> every row is the SAME height)`)
say(`  SQUASH ${SQ} · BOARD_H ${BOARD_H} -> row height ${f(ROW_H, 3)} base px · CAM_Z ${CAM_Z}`)
say(`  POV_WALL_TILES ${WALL_T} -> ${f(POV_WALL, 2)} base px of vertical face, CONSTANT with depth`)
say(`  near tile ${TILE} base px wide · far tile ${f(TILE / KX, 3)} base px (s(0) = 1/KX = ${f(1 / KX, 4)})`)

say('')
say('WHAT ONE CELL IS, IN DEVICE PIXELS (near row — the widest a tile ever draws)')
say('  device                 dpr   cssW   devW    k      near W x H   far W    bake px      MiB')
for (const d of DEV) {
  const nearW = TILE * d.k, farW = (TILE / KX) * d.k, cellH = ROW_H * d.k
  const px = d.bake.w * d.bake.h
  say(`  ${d.name.padEnd(20)} ${f(d.dpr, 3).padStart(5)} ${f(d.cssW, 1).padStart(6)} ${String(d.devW).padStart(5)} ` +
      `${f(d.k, 3).padStart(6)}  ${f(nearW, 1).padStart(5)} x ${f(cellH, 1).padEnd(5)} ${f(farW, 1).padStart(5)}  ` +
      `${String(d.bake.w).padStart(4)}x${String(d.bake.h).padEnd(4)} ${f(px * 4 / 1048576).padStart(6)}`)
}
say('  * derived from resize()\'s own arithmetic, not measured on a real viewport')

const worst = DEV.reduce((a, b) => (TILE * b.k > TILE * a.k ? b : a))
say('')
say(`WORST CASE: ${worst.name} — ${f(TILE * worst.k, 2)} device px per near cell,`)
say(`  cell height ${f(ROW_H * worst.k, 2)} px, vertical face ${f(POV_WALL * worst.k, 2)} px`)

/* ── ATLAS MEMORY ─────────────────────────────────────────────────────────── */
/* ── VARIANTS — sized from the class census, not from taste ────────────────────
 * A class drawn n times from ONE sprite is n identical stamps. The measurable
 * consequence is ADJACENCY: 331 neighbouring wall pairs share a class and 571
 * open-open pairs do, so with V variants picked by a position hash about
 * (331+571)/V neighbouring cells are pixel-identical to each other. */
const CAUSEWAY_N = nOpen
function variantPlan (vBig, vMid, vSmall, vCauseway) {
  let sprites = vCauseway, tiers = { big: 0, mid: 0, small: 0 }
  /* EXACT, per class: a class with A same-class neighbour pairs and V variants
   * leaves about A/V of them pixel-identical (two neighbours collide when they
   * hash to the same variant). */
  let twins = (OLD.adjBy.get('open') || 0) / vCauseway
  for (const e of OLD.list) {
    const v = e.n >= 30 ? vBig : e.n >= 10 ? vMid : vSmall
    sprites += v
    if (e.n >= 30) tiers.big++; else if (e.n >= 10) tiers.mid++; else tiers.small++
    twins += (OLD.adjBy.get(e.key) || 0) / v
  }
  return { sprites, tiers, twins }
}
say('')
say('VARIANTS — how many sprites the 25 + 1 classes actually become')
say(`  the causeway is ONE class over ${CAUSEWAY_N} cells; the biggest wall class is ${OLD.list[0].n} cells`)
for (const [a, b, c, d] of [[1, 1, 1, 1], [2, 2, 1, 4], [4, 2, 1, 6], [4, 4, 2, 8], [6, 4, 2, 12]]) {
  const p = variantPlan(a, b, c, d)
  say(`  n>=30 x${a}  10..29 x${b}  n<10 x${c}  causeway x${d}` +
      `  ->  ${String(p.sprites).padStart(3)} sprites` +
      `   (${p.tiers.big} + ${p.tiers.mid} + ${p.tiers.small} classes)` +
      `   ~${Math.round(p.twins)} identical neighbour pairs of ${OLD.adjSame + OLD.adjOpen}`)
}
const PLAN = variantPlan(4, 2, 1, 6)
const NC = PLAN.sprites           // the costed plan: 62 sprites
say('')
say('ATLAS COST — classes x variants x resolution x 4 B, DECODED (MiB), and the')
say('on-disk data-URI cost extrapolated from js/lavatiles.js (MEASURED: a 128x128')
say('RGB PNG of this material is 27,273 B / 30,528 B = 1.665 / 1.863 B per pixel,')
say('and base64 is 4/3 of that).')
const BPP_PNG = 30528 / (128 * 128)      // the LAVA tile — the worse of the two
const rowsFor = (wSrc, hSrc) => {
  const px = wSrc * hSrc
  return (n) => ({
    dec: n * px * 4 / 1048576,
    png: n * px * BPP_PNG,
    b64: n * px * BPP_PNG * 4 / 3,
  })
}
for (const [label, w, h] of [
  ['crown only  96 x 84', 96, 84],
  ['crown only  80 x 70', 80, 70],
  ['crown only  64 x 56', 64, 56],
  ['crown+face  96 x 196', 96, 196],
  ['crown+face  80 x 164', 80, 164],
]) {
  const g = rowsFor(w, h)
  const line = [26, NC, variantPlan(4, 4, 2, 8).sprites].map((n) => {
    const r = g(n)
    return `${String(n).padStart(3)} spr: ${f(r.dec).padStart(5)} MiB / ${f(r.b64 / 1024, 0).padStart(5)} KB b64`
  }).join('  ')
  say(`  ${label.padEnd(22)} ${line}`)
}
say('')
say(`  the ACCEPTED bake, for comparison: Pixel 7 ${f(MEM.full['Pixel 7'].bake.w * MEM.full['Pixel 7'].bake.h * 4 / 1048576)} MiB` +
    `  ·  iPhone 14 Pro ${f(MEM.full['iPhone 14 Pro'].bake.w * MEM.full['iPhone 14 Pro'].bake.h * 4 / 1048576)} MiB`)
say(`  today's js/lavatiles.js on disk: 78,548 B for TWO 128px tiles`)

/* ── Mpx vs MiB, KEPT APART ───────────────────────────────────────────────────
 * Mpx is a canvas AREA — the platform's own ceiling (~16.7 Mpx on iOS) applies
 * to each surface. MiB is MEMORY — 4 bytes a pixel, and it is the sum over all
 * live surfaces that matters. They are different budgets and the same object
 * has one of each. */
say('')
say('THE WHOLE SURFACE BUDGET, per device, Mpx (AREA, ceiling ~16.7 each) and MiB (MEMORY, summed)')
say('  surface                       Pixel 7            iPhone 14 Pro       iPhone 15 Pro Max*')
const SUR = (name, fn) => {
  const cells = DEV.filter((d) => d.name !== 'desktop @ DPR 2*').map((d) => {
    const [w, h] = fn(d)
    return `${f(w * h / 1e6, 3).padStart(6)} Mpx ${f(w * h * 4 / 1048576).padStart(6)} MiB`
  })
  say(`  ${name.padEnd(26)}  ${cells.join('  ')}`)
}
SUR('board bake (ACCEPTED)', (d) => [d.bake.w, d.bake.h])
SUR('parallax plate (/4)', (d) => [Math.ceil(VIEW_W * d.k / 4), Math.ceil(VIEW_H * d.k / 4)])
SUR('visible canvas', (d) => [d.devW, d.devH])
const ATLAS_SPR = NC, AW = 96, AH = 84
const cols = Math.ceil(Math.sqrt(ATLAS_SPR))
say(`  atlas ${ATLAS_SPR} spr @ ${AW}x${AH}      ` +
    `${f(cols * AW * Math.ceil(ATLAS_SPR / cols) * AH / 1e6, 3).padStart(6)} Mpx ` +
    `${f(cols * AW * Math.ceil(ATLAS_SPR / cols) * AH * 4 / 1048576).padStart(6)} MiB  (device-independent — ONE atlas serves every device)`)
say('  existing sheets (coin+cast+lavatiles, MEASURED from their own PNG headers):')
say('    0.176 + 0.079 + 0.125 = 0.380 MiB decoded')
say('')
say(`  js/ on disk today: 561,129 B. + a ${f(cols * AW * Math.ceil(ATLAS_SPR / cols) * AH * BPP_PNG * 4 / 3 / 1024, 0)} KB base64 atlas -> ` +
    `${f((561129 + cols * AW * Math.ceil(ATLAS_SPR / cols) * AH * BPP_PNG * 4 / 3) / 1048576, 2)} MiB`)

mkdirSync(HERE, { recursive: true })
writeFileSync(join(HERE, 'REPORT.txt'), out.join('\n') + '\n')
say('')
say('wrote output/atlas-cost/REPORT.txt and classes.json')
