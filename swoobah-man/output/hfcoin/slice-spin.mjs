/* slice-spin.mjs — turn a generated rotation STRIP into a game-ready sprite sheet.
 *
 * The generator returns six coins in a row on a green plate, at slightly
 * different sizes and baselines. A sprite sheet needs them normalised: same
 * cell, same centre, same height, or the coin jitters as it spins.
 *
 *   node output/hfcoin/slice-spin.mjs
 *
 * Output per design: SHEET-<id>.png — a horizontal sheet of TEN cells.
 * Ten and not six because a coin spinning about its vertical axis goes
 * face -> edge -> face, so the six rendered frames are half a turn; the cycle
 * is completed by playing frames 5..2 back again. A ping-pong is exact for a
 * coin whose two faces match and near enough for one whose face is a mark.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const IDS = [21, 22, 23, 24]
const CELL = { w: 120, h: 120 }   // generous; the sprite is scaled down at draw time

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const page = await br.newPage()
const report = []

for (const id of IDS) {
  const raw = readFileSync(`output/hfcoin/spin-${id}.png`).toString('base64')
  const r = await page.evaluate(async (d, cell) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + d; await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width; c.height = img.height
    const x = c.getContext('2d'); x.drawImage(img, 0, 0)
    const im = x.getImageData(0, 0, c.width, c.height), p = im.data
    /* key on HUE — several strips carry a darkened green from a soft shadow, and
     * a distance-to-one-hex key leaves that behind as a grey smear */
    for (let i = 0; i < p.length; i += 4) {
      const R = p[i], G = p[i + 1], B = p[i + 2]
      if (G > R * 1.25 && G > B * 1.25 && G > 60) p[i + 3] = 0
    }
    x.putImageData(im, 0, 0)

    /* find frame boundaries: columns with no surviving ink separate the coins */
    const colHas = new Array(c.width).fill(false)
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 96) continue
      colHas[(i / 4) % c.width] = true
    }
    const runs = []
    let s = -1
    for (let X = 0; X <= c.width; X++) {
      if (X < c.width && colHas[X]) { if (s < 0) s = X }
      else if (s >= 0) { if (X - s >= 6) runs.push([s, X - 1]); s = -1 }
    }
    /* per run, find its vertical extent and centre */
    const frames = []
    for (const [x0, x1] of runs) {
      let y0 = 1e9, y1 = -1
      for (let Y = 0; Y < c.height; Y++) {
        for (let X = x0; X <= x1; X++) {
          if (p[(Y * c.width + X) * 4 + 3] >= 96) { if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; break }
        }
      }
      if (y1 < 0) continue
      frames.push({ x0, x1, y0, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 })
    }
    if (!frames.length) return { error: 'no frames found' }

    /* NORMALISE ON HEIGHT, not on width. A spinning coin's width is the whole
     * point — it must change. Its height must NOT. Scale every frame so its
     * height matches the tallest, and centre it in the cell. */
    const maxH = Math.max(...frames.map((f) => f.h))
    const sheetN = frames.length + Math.max(0, frames.length - 2)
    const out = document.createElement('canvas')
    out.width = cell.w * sheetN; out.height = cell.h
    const o = out.getContext('2d')
    o.imageSmoothingQuality = 'high'
    const order = [...frames.keys(), ...[...frames.keys()].slice(1, -1).reverse()]
    order.forEach((fi, slot) => {
      const f = frames[fi]
      const sc = (cell.h * 0.92) / maxH
      const dw = f.w * sc, dh = f.h * sc
      o.drawImage(c, f.x0, f.y0, f.w, f.h,
        slot * cell.w + (cell.w - dw) / 2, (cell.h - dh) / 2, dw, dh)
    })
    return {
      frames: frames.length, cells: sheetN, maxH,
      widths: frames.map((f) => f.w), heights: frames.map((f) => f.h),
      png: out.toDataURL('image/png'),
    }
  }, raw, CELL)

  if (r.error) { console.log(`spin-${id}: ${r.error}`); continue }
  writeFileSync(`output/hfcoin/SHEET-${id}.png`,
    Buffer.from(r.png.split(',')[1], 'base64'))
  const wr = Math.min(...r.widths) / Math.max(...r.widths)
  report.push({ id, ...r, wr })
  console.log(`spin-${id}: ${r.frames} frames -> ${r.cells} cells · widths ${r.widths.join('/')} ` +
    `· narrowest is ${(100 * wr).toFixed(0)}% of widest ${wr < 0.35 ? '(good spin)' : '(WEAK — barely turns)'}`)
}
await br.close()
console.log('\nsheets -> output/hfcoin/SHEET-<id>.png  (cell ' + CELL.w + 'x' + CELL.h + ')')
