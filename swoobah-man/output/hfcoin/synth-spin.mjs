/* synth-spin.mjs — build the spin from TWO rendered frames, exactly.
 *
 * A flat disc rotating about its vertical axis projects to width = |cos(theta)|
 * at constant height. That is not an approximation of the rotation, it IS the
 * rotation — so scaling the rendered FACE-ON frame horizontally reproduces every
 * intermediate angle perfectly, and the generator only has to get two frames
 * right instead of six.
 *
 * Why this beats using the six rendered frames directly: the generator does not
 * space its own angles evenly. spin-31's widths came back 99/100/61/53/11/8
 * against the true curve's 100/95/81/59/31/0 — rms 0.124, which reads as a
 * stutter. Synthesised, the error is zero by construction.
 *
 * The back half of the turn is the SAME face mirrored, which is also exact: past
 * 90 degrees you are looking at the other side of the coin, so a struck S reads
 * reversed. Free, and correct.
 *
 * Near edge-on a scaled face is wrong — you would see a squashed S where there
 * should be a milled rim — so the two cells nearest 90 degrees use the RENDERED
 * edge-on frame instead.
 *
 *   node output/hfcoin/synth-spin.mjs [srcId]      default 31
 */
import { readFileSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const SRC = process.argv[2] || '31'
const CELLS = 10, CELL = 120
const EDGE_BELOW = 0.20          // |cos| under this -> use the rendered rim

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const page = await br.newPage()

const r = await page.evaluate(async (d, cells, cell, edgeBelow) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + d; await img.decode()
  const c = document.createElement('canvas')
  c.width = img.width; c.height = img.height
  const x = c.getContext('2d'); x.drawImage(img, 0, 0)
  const im = x.getImageData(0, 0, c.width, c.height), p = im.data
  for (let i = 0; i < p.length; i += 4) {
    const R = p[i], G = p[i + 1], B = p[i + 2]
    if (G > R * 1.25 && G > B * 1.25 && G > 60) p[i + 3] = 0
  }
  x.putImageData(im, 0, 0)

  const colHas = new Array(c.width).fill(false)
  for (let i = 0; i < p.length; i += 4) { if (p[i + 3] >= 96) colHas[(i / 4) % c.width] = true }
  const runs = []; let s = -1
  for (let X = 0; X <= c.width; X++) {
    if (X < c.width && colHas[X]) { if (s < 0) s = X }
    else if (s >= 0) { if (X - s >= 6) runs.push([s, X - 1]); s = -1 }
  }
  const box = ([x0, x1]) => {
    let y0 = 1e9, y1 = -1
    for (let Y = 0; Y < c.height; Y++) for (let X = x0; X <= x1; X++)
      if (p[(Y * c.width + X) * 4 + 3] >= 96) { if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; break }
    return { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
  }
  const face = box(runs[0])                 // widest = face on
  const edge = box(runs[runs.length - 1])   // narrowest = edge on

  const out = document.createElement('canvas')
  out.width = cell * cells; out.height = cell
  const o = out.getContext('2d')
  o.imageSmoothingQuality = 'high'

  /* the face fills the cell; every other width is a fraction of THAT */
  const scale = (cell * 0.94) / Math.max(face.w, face.h)
  const fw = face.w * scale, fh = face.h * scale
  const ew = Math.max(1.5, edge.w * scale * (fh / (edge.h * scale)))

  const widths = []
  for (let k = 0; k < cells; k++) {
    const th = (k / cells) * Math.PI * 2
    const cs = Math.cos(th)
    const a = Math.abs(cs)
    widths.push(+a.toFixed(3))
    const cx = k * cell + cell / 2, cy = cell / 2
    o.save()
    o.translate(cx, cy)
    if (cs < 0) o.scale(-1, 1)               // the far side of the coin: mirrored
    if (a < edgeBelow) {
      o.drawImage(c, edge.x0, edge.y0, edge.w, edge.h, -ew / 2, -fh / 2, ew, fh)
    } else {
      const w = fw * a
      o.drawImage(c, face.x0, face.y0, face.w, face.h, -w / 2, -fh / 2, w, fh)
    }
    o.restore()
  }
  return {
    face: { w: face.w, h: face.h, aspect: +(face.w / face.h).toFixed(3) },
    edge: { w: edge.w, h: edge.h },
    widths, png: out.toDataURL('image/png'),
  }
}, readFileSync(`output/hfcoin/spin-${SRC}.png`).toString('base64'), CELLS, CELL, EDGE_BELOW)

await br.close()
writeFileSync(`output/hfcoin/SHEET-${SRC}.png`, Buffer.from(r.png.split(',')[1], 'base64'))
console.log(`
SYNTHESISED SPIN from spin-${SRC}.png
  face frame   ${r.face.w} x ${r.face.h}  aspect ${r.face.aspect} ${r.face.aspect > 0.9 ? '(round)' : '(OVAL — the coin will not read)'}
  edge frame   ${r.edge.w} x ${r.edge.h}
  cell widths  ${r.widths.map((v) => (100 * v).toFixed(0)).join(' / ')}   (= |cos| at ${360 / CELLS} deg steps, exact)
  wrote        output/hfcoin/SHEET-${SRC}.png  (${CELLS} x ${CELL}px)
`)
