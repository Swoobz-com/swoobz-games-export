/* lift.mjs — HOW HIGH MUST A FLOATING COIN SIT SO NO WALL EVER COVERS IT?
 *
 * Tim's idea: make the dot a 3D ball that floats above the ground instead of a
 * flat ellipse lying on it, sized so the wall in front never hides it. If that
 * works, the whole x-ray branch retires — 190 of 509 coins stop needing a
 * dimmed treatment, and the coin carries its own contrast on any stone.
 *
 * The cost to weigh against it is AMBIGUITY: lift a coin far enough and it
 * stops looking like it belongs to its own corridor. A row is only about half a
 * tile tall on screen (POV_SQUASH 0.50) while the wall is 1.15 tiles, so the
 * lift is worth more than one row and the coin can drift over the row in front.
 * Both numbers are computed here; neither is guessed.
 *
 *   node output/target/lift.mjs [port]
 */
import puppeteer from 'puppeteer-core'

const PORT = process.argv[2] || '5231'
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const p = await br.newPage()
await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true })
await p.goto(`http://127.0.0.1:${PORT}/?t=${Date.now()}`, { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 1200))

const out = await p.evaluate(() => {
  const G = window.SwoobahGame, V = G.VIEW, Mz = window.SwoobahMaze
  const st = G.newGame(), grid = st.grid
  const rows = []
  let coins = 0, occluded = 0
  for (let r = 0; r < Mz.H; r++) {
    /* the coin's own on-screen half-height at this depth — povS cancels:
     *   ry = COIN_R * povS(r+.5) * rowSquash(r) = COIN_R * rowH / TILE  */
    const rowH = V.povY(r + 1) - V.povY(r)
    const ry = V.COIN_R * rowH / V.TILE
    for (let c = 0; c < Mz.W; c++) {
      const k = Mz.key(c, r)
      if (!grid.orbs[k] && !grid.power[k]) continue
      coins++
      const cy = V.cell(c, r).cy
      for (let q = r + 1; q < Mz.H; q++) {
        if (!Mz.isWall(grid, c, q)) continue
        const wallTop = V.povY(q) - V.WALL
        if (wallTop < cy + ry) {
          occluded++
          /* lift needed so the coin's BOTTOM clears the wall's TOP edge */
          rows.push({ c, r, need: (cy + ry) - wallTop, rowH, ry })
        }
        break
      }
    }
  }
  rows.sort((a, b) => b.need - a.need)
  const worst = rows[0]
  const need = rows.map((x) => x.need)
  const q = (f) => need[Math.min(need.length - 1, Math.floor(need.length * f))]
  /* AMBIGUITY: at the lift that clears everything, how many ROWS has the coin
   * risen through at its own depth? A value near or above 1 means the coin
   * floats over the corridor in front of its own. */
  const H = Mz.H
  const rowHeightAt = (r) => V.povY(r + 1) - V.povY(r)
  const amb = []
  for (const x of rows.slice(0, 40)) amb.push(worst.need / rowHeightAt(x.r))
  return {
    coins, occluded, WALL: V.WALL, TILE: V.TILE, scale: V.scale(),
    maxNeed: worst.need, worstAt: { c: worst.c, r: worst.r },
    p50: q(0.50), p90: q(0.90), p99: q(0.99),
    rowHFar: rowHeightAt(0), rowHNear: rowHeightAt(H - 2),
    ambWorst: worst.need / rowHeightAt(worst.r),
    ambNear: worst.need / rowHeightAt(H - 2),
    ambFar: worst.need / rowHeightAt(0),
  }
})
await br.close()

const px = (v) => v.toFixed(2).padStart(7)
console.log(`
THE FLOATING COIN — how high, measured off the real camera at wall ${(out.WALL / out.TILE).toFixed(2)} tiles
${'-'.repeat(76)}
  coins on the board              ${out.coins}
  coins a wall currently covers   ${out.occluded}  (${(100 * out.occluded / out.coins).toFixed(1)}%)
  wall extrusion                  ${px(out.WALL)} logical px  (constant with depth)
  row height, far end             ${px(out.rowHFar)} logical px
  row height, near end            ${px(out.rowHNear)} logical px

  LIFT NEEDED so no wall covers any coin
    median of the covered coins   ${px(out.p50)} logical px
    90th percentile               ${px(out.p90)} logical px
    99th percentile               ${px(out.p99)} logical px
    WORST CASE (clears every one) ${px(out.maxNeed)} logical px   at tile (${out.worstAt.c},${out.worstAt.r})
                                  = ${(out.maxNeed / out.TILE).toFixed(2)} tiles

  THE COST — how many ROWS the coin floats above its own tile at that lift
    at the near end                ${out.ambNear.toFixed(2)} rows
    at the far end                 ${out.ambFar.toFixed(2)} rows
${'-'.repeat(76)}
  A value at or above 1.00 means the coin visually sits over the corridor in
  FRONT of its own, and needs a ground anchor (a contact shadow under it) to say
  which tile it belongs to. Below 1.00 it stays inside its own row.
`)
