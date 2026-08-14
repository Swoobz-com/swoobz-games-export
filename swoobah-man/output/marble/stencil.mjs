/* stencil.mjs — AUTHOR THE WALL-PIECE STENCIL ATLAS that Tim's material-swap
 * prompt consumes.
 *
 *   node output/marble/stencil.mjs test     4 representative modules  (validate the loop)
 *   node output/marble/stencil.mjs full     all 25 classes, batched into sheets
 *
 * ── WHY A STENCIL ────────────────────────────────────────────────────────────
 * Tim's prompt is a MATERIAL SWAP over an input sheet, not a generator of
 * shapes: "every isolated CYAN top face is the crown of one wall module, every
 * isolated ROYAL BLUE side face is the HEIGHT of that same module, every BLACK
 * pixel becomes #00FF00". The geometry therefore comes from the INPUT. Authoring
 * the input is how we get the 25 classes the board actually needs instead of the
 * 18 rib assemblies the drop contains.
 *
 * ── THE ONE DESIGN DECISION, AND WHY ─────────────────────────────────────────
 * Each module is the TARGET TILE **plus its stone neighbours**, not the tile
 * alone. An isolated square would come back bevelled on all four edges, and a
 * 3x6 island built from those reads as a stack of sugar cubes — the exact defect
 * measured in output/marble/PICTURE-2-detail.png panel B. Drawing the
 * neighbourhood puts the bevel on the true outer silhouette only; the centre
 * tile is then CROPPED out of the generated result, and its stone-facing edges
 * are flat because in the stencil they were interior.
 *
 * ── PROJECTION ───────────────────────────────────────────────────────────────
 * The crown is a PLAN VIEW (square, top-down). The engine applies the camera:
 * povCell() scales each tile by its row, which reproduces the 60deg pitch
 * exactly (measured — see the feasibility report). The SIDE FACE is drawn as a
 * separate band below every south-facing edge because the engine draws it at a
 * CONSTANT screen height while the crown foreshortens with depth; baking them
 * into one sprite is what forces an 83% face-height error at the near row.
 *
 * Wall height 1.15 tiles = the value drawn in Tim's own template
 * (input/template how dimenson work.png). Shipped today is 0.50; the kit as
 * dropped implies 1.53. 1.15 is the defensible default and the HANDOFF records
 * wall height as a FREE choice since the never-occlude rule landed.
 */

import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const MODE = (process.argv[2] || 'test').toLowerCase()

/* ── THE CLASSES, re-derived from the real board, never from a doc ─────────── */
globalThis.window = globalThis
new Function(readFileSync('js/maze.js', 'utf8'))()
const MZ = globalThis.SwoobahMaze
const grid = MZ.build(), BW = MZ.W, BH = MZ.H
/* wallAt()'s convention: OUT OF BOUNDS IS OPEN AIR (js/game.js:1156-1159) */
const wall = (c, r) => (c < 0 || c >= BW || r < 0 || r >= BH) ? false : MZ.isWall(grid, c, r)

const classes = new Map()
for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) {
  if (!wall(c, r)) continue
  const N = wall(c, r - 1), E = wall(c + 1, r), S = wall(c, r + 1), W = wall(c - 1, r)
  /* a diagonal counts ONLY when both its adjoining orthogonals are stone —
   * otherwise it is not a concave corner, it is just a separate island */
  const NE = N && E && wall(c + 1, r - 1), SE = S && E && wall(c + 1, r + 1)
  const SW = S && W && wall(c - 1, r + 1), NW = N && W && wall(c - 1, r - 1)
  const key = [N, E, S, W, NE, SE, SW, NW].map((b) => b ? 1 : 0).join('')
  if (!classes.has(key)) classes.set(key, { N, E, S, W, NE, SE, SW, NW, n: 0, key })
  classes.get(key).n++
}
const ALL = [...classes.values()].sort((a, b) => b.n - a.n)
if (ALL.reduce((a, k) => a + k.n, 0) !== 724) throw new Error('class enumeration lost tiles')

/* the four the test sheet proves: a straight (2 flat edges), a tee, a full
 * cross with every diagonal stone (all edges flat — the interior case), and a
 * concave variant (the case a 4-neighbour set draws wrong) */
const TEST = ['10100000', '01010000', '11111111', '11100100']
  .map((k) => { const f = ALL.find((x) => x.key === k); if (!f) throw new Error('test class absent from board: ' + k); return f })

/* ── GEOMETRY ─────────────────────────────────────────────────────────────── */
const TILE = 110                  // px per tile in the stencil (plan view, square)
const WALL_H = Math.round(TILE * 1.15)
const GAP = 90                    // black gutter between modules — "the black gaps stay empty"
const PAD = 70
const CYAN = '#5FD8F0'            // crown stencil  — "cyan / light blue TOP FACE"
const BLUE = '#4954C8'            // side stencil   — "royal / periwinkle BLUE SIDE FACE"
const BEVEL = Math.round(TILE * 0.17)

/* the module's footprint in tile coords, centre at (0,0) */
function footprint (k) {
  const f = [[0, 0]]
  if (k.N) f.push([0, -1]); if (k.S) f.push([0, 1])
  if (k.W) f.push([-1, 0]); if (k.E) f.push([1, 0])
  if (k.NE) f.push([1, -1]); if (k.SE) f.push([1, 1])
  if (k.SW) f.push([-1, 1]); if (k.NW) f.push([-1, -1])
  return f
}

function moduleSVG (k) {
  const f = footprint(k)
  const xs = f.map((p) => p[0]), ys = f.map((p) => p[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const cols = x1 - x0 + 1, rows = y1 - y0 + 1
  const w = cols * TILE, h = rows * TILE + WALL_H
  const has = (cx, cy) => f.some((p) => p[0] === cx && p[1] === cy)
  const px = (cx) => (cx - x0) * TILE, py = (cy) => (cy - y0) * TILE

  let s = ''
  /* SIDE FACES first, so the crown paints over their top edge and the two read
   * as one volume rather than a card standing behind a card. Only a tile whose
   * SOUTH neighbour is absent shows a face — the same rule drawWallRow uses, so
   * a run of stone shows one face along its bottom, not one per tile. */
  for (const [cx, cy] of f) {
    if (has(cx, cy + 1)) continue
    s += `<rect x="${px(cx)}" y="${py(cy) + TILE}" width="${TILE}" height="${WALL_H}" fill="${BLUE}"/>`
  }
  /* THE CROWN as ONE union path, so the silhouette is continuous and only its
   * OUTER convex corners carry the bevel. Per-tile rects would re-introduce the
   * seam this whole exercise exists to remove. */
  s += '<g fill="' + CYAN + '">'
  for (const [cx, cy] of f) s += `<rect x="${px(cx)}" y="${py(cy)}" width="${TILE}" height="${TILE}"/>`
  s += '</g>'
  /* round only CONVEX outer corners: a corner is convex when both of its edges
   * face air. (This is the predicate the retired slabCorners() computed.) */
  let marks = ''
  for (const [cx, cy] of f) {
    const up = has(cx, cy - 1), dn = has(cx, cy + 1), lf = has(cx - 1, cy), rt = has(cx + 1, cy)
    const X = px(cx), Y = py(cy), T = TILE, B = BEVEL
    const knock = (mx, my, sx, sy) => {
      /* carve the square corner back to a quarter-round by painting black */
      marks += `<path d="M ${mx} ${my} l ${sx * B} 0 a ${B} ${B} 0 0 ${sx * sy > 0 ? 0 : 1} ${-sx * B} ${sy * B} z" fill="#000000"/>`
    }
    if (!up && !lf) knock(X, Y, 1, 1)
    if (!up && !rt) knock(X + T, Y, -1, 1)
    if (!dn && !rt) knock(X + T, Y + T, -1, -1)
    if (!dn && !lf) knock(X, Y + T, 1, -1)
  }
  return { w, h, body: s + marks, cols, rows, cx: -x0, cy: -y0 }
}

/* ── LAY THE SHEET OUT ──────────────────────────────────────────────────────
 * ONE SHEET, packed — not a uniform grid across several sheets.
 *
 * The reason is material consistency, and it is the kind of defect that only
 * shows up on the assembled board: a generator run twice does not return the
 * same stone twice. Split the 25 modules over three sheets and the board wears
 * three subtly different marbles in patches. A shelf pack fits all of them on
 * one plate, so the whole board is cut from a single generation.
 *
 * Shelf packing rather than a grid because the modules differ 3x in area — the
 * commonest class is a 1x3 bar and the interior class is 3x3, and a uniform
 * grid sized for the largest wastes most of the plate on black. */
function sheet (keys, title) {
  const mods = keys.map(moduleSVG)
  const order = mods.map((m, i) => i).sort((a, b) => mods[b].h - mods[a].h)
  const MAXW = 2200
  const shelves = []
  let cur = { y: PAD, h: 0, x: PAD, items: [] }
  for (const i of order) {
    const m = mods[i]
    if (cur.items.length && cur.x + m.w + PAD > MAXW) {
      shelves.push(cur)
      cur = { y: cur.y + cur.h + GAP, h: 0, x: PAD, items: [] }
    }
    cur.items.push({ i, x: cur.x, y: cur.y })
    cur.x += m.w + GAP
    if (m.h > cur.h) cur.h = m.h
  }
  shelves.push(cur)
  const placed = []
  for (const s of shelves) for (const it of s.items) placed[it.i] = it
  const W = Math.max(...placed.map((p, i) => p.x + mods[i].w)) + PAD
  const H = Math.max(...placed.map((p, i) => p.y + mods[i].h)) + PAD
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">`
    + `<rect width="${W}" height="${H}" fill="#000000"/>`
  const map = []
  mods.forEach((m, i) => {
    const gx = placed[i].x, gy = placed[i].y
    svg += `<g transform="translate(${gx},${gy})">${m.body}</g>`
    map.push({
      key: keys[i].key, n: keys[i].n, index: i,
      module: { x: gx, y: gy, w: m.w, h: m.h },
      /* WHERE THE CENTRE TILE IS — this is what the crop step needs, and it is
       * recorded rather than re-derived so the crop cannot drift from the draw */
      centreCrown: { x: gx + m.cx * TILE, y: gy + m.cy * TILE, w: TILE, h: TILE },
      centreFace: keys[i].S ? null
        : { x: gx + m.cx * TILE, y: gy + m.cy * TILE + TILE, w: TILE, h: WALL_H },
    })
  })
  svg += '</svg>'
  return { svg, W, H, map, title }
}

/* ONE plate for the whole set — see the note on the packer. */
const BATCHES = MODE === 'test' ? [[TEST, 'TEST']] : [[ALL, 'ALL']]

mkdirSync('output/marble/stencil', { recursive: true })
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const page = await br.newPage()
const index = []
for (const [keys, name] of BATCHES) {
  const s = sheet(keys, name)
  writeFileSync(`output/marble/stencil/STENCIL-${name}.svg`, s.svg)
  await page.setViewport({ width: s.W, height: s.H, deviceScaleFactor: 1 })
  await page.setContent(`<body style="margin:0">${s.svg}</body>`)
  await new Promise((r) => setTimeout(r, 400))
  await page.screenshot({ path: `output/marble/stencil/STENCIL-${name}.png` })
  index.push({ sheet: name, size: [s.W, s.H], tile: TILE, wallH: WALL_H, modules: s.map })
  console.log(`STENCIL-${name}.png  ${s.W} x ${s.H}  ${keys.length} modules  ` +
    `${keys.reduce((a, k) => a + k.n, 0)} board tiles covered`)
}
await br.close()
writeFileSync('output/marble/stencil/CROPS.json', JSON.stringify(index, null, 2))
console.log(`\ntile ${TILE}px  ·  wall ${WALL_H}px (1.15 tiles)  ·  ${ALL.length} classes total`)
console.log('crop map -> output/marble/stencil/CROPS.json')
