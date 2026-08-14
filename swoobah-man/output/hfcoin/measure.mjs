/* measure.mjs — do the generated coins survive being 15 px wide, and do they
 * carry the near-black the stone demands?
 *
 * The bake-off's finding: the registry gold #f0b542 and Tim's sandbrick crown
 * are the SAME VALUE (1.05:1), so no all-gold shape can be seen on that stone.
 * A coin legible on both surfaces must carry gold AND near-black on its face.
 * That is the gate every one of these has to pass, and it is checked at the
 * size the coin actually ships, not at 1024.
 *
 * Grounds, both derived from measurements already taken this session:
 *   sandbrick wall top  L 0.493   (back-solved from orb #f0b542 measuring 1.05:1)
 *   corridor floor      L 0.064
 *
 *   node output/hfcoin/measure.mjs
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const STONE = 0.493, FLOOR = 0.064
const NEAR = { w: 15, h: 9 }      // device px at the near row
const FAR = { w: 11, h: 6 }

const LBL = {
  1: 'standing, square hole', 2: 'standing ring, round hole', 3: 'flat, struck emblem',
  4: 'chip, inset disc', 5: 'ring / torus', 6: 'octagonal medal', 8: 'standing coin, S struck',
}

const files = readdirSync('output/hfcoin').filter((f) => /^hf-\d+\.png$/.test(f))
  .sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0])

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] })
const page = await br.newPage()
const rows = []

for (const f of files) {
  const id = +f.match(/\d+/)[0]
  const raw = readFileSync('output/hfcoin/' + f).toString('base64')
  const r = await page.evaluate(async (d, near, far) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + d; await img.decode()
    const lum = (r, g, b) => {
      const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    /* KEY THE GREEN. These came back on a flat chroma plate, but several carry a
     * cast shadow the prompt asked not to have — a darkened GREEN, still green
     * in hue. So key on hue rather than on distance to one hex, or the shadow
     * survives as a grey smear and poisons every luminance figure below. */
    const src = document.createElement('canvas')
    src.width = img.width; src.height = img.height
    const sx = src.getContext('2d'); sx.drawImage(img, 0, 0)
    const px = sx.getImageData(0, 0, src.width, src.height)
    const p = px.data
    for (let i = 0; i < p.length; i += 4) {
      const R = p[i], G = p[i + 1], B = p[i + 2]
      if (G > R * 1.25 && G > B * 1.25 && G > 60) { p[i + 3] = 0 }
    }
    sx.putImageData(px, 0, 0)
    /* tight-crop to the surviving ink */
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 128) continue
      const k = i / 4, X = k % src.width, Y = (k / src.width) | 0
      if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y
    }
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1
    const out = {}
    for (const [name, box] of [['near', near], ['far', far]]) {
      /* downsample to the real shipped size, the only size that matters */
      const c = document.createElement('canvas')
      c.width = box.w; c.height = box.h
      const x = c.getContext('2d')
      x.imageSmoothingQuality = 'high'
      x.drawImage(src, x0, y0, cw, ch, 0, 0, box.w, box.h)
      const q = x.getImageData(0, 0, box.w, box.h).data
      const ink = []
      for (let i = 0; i < q.length; i += 4) {
        if (q[i + 3] < 120) continue
        ink.push(lum(q[i], q[i + 1], q[i + 2]))
      }
      ink.sort((a, b) => a - b)
      const pct = (t) => ink.length ? ink[Math.min(ink.length - 1, Math.floor(ink.length * t))] : 0
      out[name] = { n: ink.length, p05: pct(0.05), p50: pct(0.50), p95: pct(0.95) }
    }
    return { w: cw, h: ch, aspect: cw / ch, ...out }
  }, raw, NEAR, FAR)
  rows.push({ id, ...r })
}
await br.close()

const C = (a, b) => { const hi = Math.max(a, b), lo = Math.min(a, b); return (hi + 0.05) / (lo + 0.05) }
const f2 = (v) => v.toFixed(2).padStart(5)

let txt = `
THE GENERATED COINS, JUDGED AT SHIPPED SIZE (15 x 9 device px near)
${'='.repeat(94)}
The gate, from the bake-off: the registry gold and Tim's sandbrick crown are the
SAME VALUE, so a coin must carry NEAR-BLACK on its own face to be seen on stone.
Ground truth: sandbrick wall top L ${STONE} · corridor floor L ${FLOOR} · floor 3:1.

id  design                       ink lum p05/p50/p95   darkest vs STONE   brightest vs FLOOR   VERDICT
${'-'.repeat(94)}
`
for (const r of rows) {
  const n = r.near
  const vsStone = C(n.p05, STONE)
  const vsFloor = C(n.p95, FLOOR)
  const pass = vsStone >= 3 && vsFloor >= 3
  txt += `${String(r.id).padEnd(3)} ${(LBL[r.id] || '').padEnd(28)} `
    + `${n.p05.toFixed(3)}/${n.p50.toFixed(3)}/${n.p95.toFixed(3)}   `
    + `${f2(vsStone)} : 1        ${f2(vsFloor)} : 1      ${pass ? 'PASS' : 'FAIL'}\n`
}
txt += `${'-'.repeat(94)}
Read: "darkest vs STONE" is the coin's own dark ink against the wall top it is
drawn over — this is the number the bake-off proved is the whole game. "brightest
vs FLOOR" is its gold against the dark corridor. A coin needs BOTH.
`
console.log(txt)
writeFileSync('output/hfcoin/MEASURE.txt', txt)
