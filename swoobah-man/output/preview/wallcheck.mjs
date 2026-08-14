/* wallcheck.mjs — Tim asked whether the walls are too high now, and whether
 * things get hidden behind them. Answers both from the REAL running game.
 *
 * Two separate questions, and they have different answers:
 *   1  does the CAST ever get hidden behind stone?
 *   2  how much of the MONEY moves into the dimmer x-ray treatment?
 *
 * Restores js/game.js in a finally block — a crashed run must not leave the
 * wall height edited.
 */
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const SRC = 'js/game.js'
const BAK = 'output/preview/.game.bak'
const PORT = process.argv[2] || '5231'
copyFileSync(SRC, BAK)

let br
try {
  br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
  const p = await br.newPage()
  await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true })

  const rows = []
  for (const h of ['0.50', '0.85', '1.15', '1.53']) {
    writeFileSync(SRC, readFileSync(BAK, 'utf8')
      .replace(/var POV_WALL_TILES = [0-9.]+;/, `var POV_WALL_TILES = ${h};`))
    await p.goto(`http://127.0.0.1:${PORT}/?t=${Date.now()}`, { waitUntil: 'networkidle0' })
    await new Promise((r) => setTimeout(r, 1200))

    const m = await p.evaluate(() => {
      const G = window.SwoobahGame, V = G.VIEW, Mz = window.SwoobahMaze
      const st = G.newGame()
      G.render(st)
      const grid = st.grid
      let coins = 0, hidden = 0
      for (let r = 0; r < Mz.H; r++) {
        const ry = V.COIN_R * (V.povY(r + 1) - V.povY(r)) / V.TILE
        for (let c = 0; c < Mz.W; c++) {
          const k = Mz.key(c, r)
          if (!grid.orbs[k] && !grid.power[k]) continue
          coins++
          for (let q = r + 1; q < Mz.H; q++) {
            if (!Mz.isWall(grid, c, q)) continue
            if (V.povY(q) - V.WALL < V.cell(c, r).cy + ry) hidden++
            break
          }
        }
      }
      /* HOW MUCH OF THE CAST DOES STONE COVER? Answered by PIXELS, not by
       * reading the render order: draw the board with the player parked in an
       * east-west corridor that has stone directly south of it, then draw the
       * identical frame with the player removed, and diff. If stone covered the
       * player, the sprite's ink would shrink as the wall grows. */
      const cv = document.querySelector('canvas')
      const shot = () => {
        const c2 = document.createElement('canvas')
        c2.width = cv.width; c2.height = cv.height
        c2.getContext('2d').drawImage(cv, 0, 0)
        return c2.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
      }
      /* park the player on a tile with stone to its south */
      let spot = null
      for (let r = 2; r < Mz.H - 2 && !spot; r++) {
        for (let c = 1; c < Mz.W - 1; c++) {
          if (Mz.isWall(grid, c, r)) continue
          if (!Mz.isWall(grid, c, r + 1)) continue
          if (Mz.isWall(grid, c - 1, r) || Mz.isWall(grid, c + 1, r)) continue
          spot = { c, r }; break
        }
      }
      st.player.col = spot.c; st.player.row = spot.r
      st.player.x = spot.c * V.TILE; st.player.y = spot.r * V.TILE
      G.render(st); const withP = shot()
      const far = { col: 0, row: 0 }
      const keep = { c: st.player.col, r: st.player.row }
      st.player.col = -50; st.player.row = -50
      st.player.x = -400; st.player.y = -400
      G.render(st); const noP = shot()
      let ink = 0
      for (let i = 0; i < withP.length; i += 4) {
        if (Math.abs(withP[i] - noP[i]) + Math.abs(withP[i + 1] - noP[i + 1]) +
            Math.abs(withP[i + 2] - noP[i + 2]) > 24) ink++
      }
      return { coins, hidden, wall: V.WALL, playerInk: ink, spot: keep, far }
    })
    rows.push({ h, ...m })
    const el = await p.$('canvas')
    await el.screenshot({ path: `output/preview/REAL-${h}.png` })
  }

  const base = rows.find((r) => r.h === '0.50')
  console.log('\nTHE REAL GAME, Pixel 7, 412 CSS px at DPR 2.625 — same board, same state\n')
  console.log('wall   WALL px   coins x-rayed        player ink (device px)   vs 0.50')
  for (const r of rows) {
    console.log(
      r.h.padEnd(7),
      r.wall.toFixed(2).padStart(6),
      String(r.hidden).padStart(8) + ' of ' + r.coins + '  (' + (100 * r.hidden / r.coins).toFixed(1) + '%)',
      String(r.playerInk).padStart(14),
      '        ' + (100 * r.playerInk / base.playerInk).toFixed(1) + '%')
  }
  console.log('\nplayer parked at tile', JSON.stringify(rows[0].spot), '— an east-west corridor with stone directly SOUTH')
  console.log('shots -> output/preview/REAL-<h>.png')
} finally {
  copyFileSync(BAK, SRC)
  if (br) await br.close()
  console.log('\nrestored js/game.js')
}
