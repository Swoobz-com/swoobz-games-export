/* make-final.mjs — the shipped pair for the chosen coin.
 *
 * LIVE  = SHEET-21, the generated spin, sliced and normalised.
 * DEAD  = derived FROM the live sheet in code, not generated separately.
 *
 * Derived and not generated for a reason that matters: the lock signal is a
 * COLOUR change on the SAME object. Generate the dead coin as its own render
 * and its geometry drifts, so the field going grey would read as the coins
 * being swapped out rather than dying. Mapping each pixel's luminance onto the
 * shipped dead ramp keeps every silhouette, every frame width and every
 * highlight exactly where the live sheet put them.
 *
 * The ramp is the game's own: orbDeadLo #2a333c -> orbDead #4d5a66 -> orbDeadHi
 * #63717e (js/game.js). "The field stops wearing money's hue" — the rule the
 * HANDOFF calls the largest signal this game has.
 *
 *   node output/hfcoin/make-final.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const SRC = 'output/hfcoin/SHEET-31.png'
const RAMP = ['#2a333c', '#4d5a66', '#63717e']
const STONE = 0.493, FLOOR = 0.064
const NEAR = { w: 15, h: 15 }

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const page = await br.newPage()

const r = await page.evaluate(async (d, ramp, near) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + d; await img.decode()
  const c = document.createElement('canvas')
  c.width = img.width; c.height = img.height
  const x = c.getContext('2d'); x.drawImage(img, 0, 0)
  const im = x.getImageData(0, 0, c.width, c.height), p = im.data
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
  const L = (R, G, B) => 0.2126 * lin(R) + 0.7152 * lin(G) + 0.0722 * lin(B)

  /* the live sheet's own luminance range, so the mapping uses the whole ramp
   * rather than compressing into the middle of it */
  let lo = 1, hi = 0
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 24) continue
    const v = L(p[i], p[i + 1], p[i + 2])
    if (v < lo) lo = v; if (v > hi) hi = v
  }
  const out = new Uint8ClampedArray(p)
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 8) continue
    const t = Math.max(0, Math.min(1, (L(p[i], p[i + 1], p[i + 2]) - lo) / (hi - lo)))
    /* piecewise through the three ramp stops */
    const seg = t < 0.5 ? 0 : 1, u = t < 0.5 ? t * 2 : (t - 0.5) * 2
    for (let k = 0; k < 3; k++) {
      out[i + k] = ramp[seg][k] + (ramp[seg + 1][k] - ramp[seg][k]) * u
    }
  }
  const dc = document.createElement('canvas')
  dc.width = c.width; dc.height = c.height
  dc.getContext('2d').putImageData(new ImageData(out, c.width, c.height), 0, 0)

  /* measure BOTH at shipped size, on the widest frame (cell 0) */
  const meas = (canvas) => {
    const t = document.createElement('canvas')
    t.width = near.w; t.height = near.h
    const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'
    tx.drawImage(canvas, 0, 0, canvas.height, canvas.height, 0, 0, near.w, near.h)
    const q = tx.getImageData(0, 0, near.w, near.h).data
    const ink = []
    for (let i = 0; i < q.length; i += 4) { if (q[i + 3] > 120) ink.push(L(q[i], q[i + 1], q[i + 2])) }
    ink.sort((a, b) => a - b)
    const pc = (f) => ink[Math.min(ink.length - 1, Math.floor(ink.length * f))]
    return { n: ink.length, p05: pc(0.05), p50: pc(0.5), p95: pc(0.95) }
  }
  return { w: c.width, h: c.height, lo, hi, live: meas(c), dead: meas(dc), deadPng: dc.toDataURL('image/png') }
}, readFileSync(SRC).toString('base64'), RAMP.map(hex), NEAR)

await br.close()
writeFileSync('output/hfcoin/SHEET-31-DEAD.png', Buffer.from(r.deadPng.split(',')[1], 'base64'))

const C = (a, b) => { const h = Math.max(a, b), l = Math.min(a, b); return ((h + 0.05) / (l + 0.05)) }
console.log(`
THE SHIPPED PAIR — coin with the S, spin-21
${'='.repeat(70)}
  sheet            ${r.w} x ${r.h} px, 10 cells
  live luminance   ${r.lo.toFixed(3)} .. ${r.hi.toFixed(3)}

  at 15 px, widest frame          darkest   median   brightest
  LIVE   gold                      ${r.live.p05.toFixed(3)}    ${r.live.p50.toFixed(3)}    ${r.live.p95.toFixed(3)}
  DEAD   slate                     ${r.dead.p05.toFixed(3)}    ${r.dead.p50.toFixed(3)}    ${r.dead.p95.toFixed(3)}

  LIVE vs sandstone (dark ink)   ${C(r.live.p05, STONE).toFixed(2)} : 1
  LIVE vs floor  (bright ink)    ${C(r.live.p95, FLOOR).toFixed(2)} : 1
  DEAD vs floor  (bright ink)    ${C(r.dead.p95, FLOOR).toFixed(2)} : 1

  THE LOCK SIGNAL — live vs dead, the thing a player must SEE happen
    median separation            ${C(r.live.p50, r.dead.p50).toFixed(2)} : 1   (repo floor 3:1)
${'='.repeat(70)}
  wrote output/hfcoin/SHEET-31-DEAD.png
`)
