// _qa-bv13b-crop.mjs — diagnostic: crop the BALANCE label + stepper label
// regions out of the 390x844 screenshot so a human (me) can VIEW what the
// worst-column contrast number is actually measuring.
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { launch, wirePage, URL, ensureShots, SHOTS } from './_qa-bv-lib.mjs'

ensureShots()
const browser = await launch()
try {
  const page = await browser.newPage()
  wirePage(page)
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))
  const targets = await page.evaluate(`(() => {
    const g = (el, n) => { if (!el) return null; const r = el.getBoundingClientRect(); return { n, x: r.x, y: r.y, w: r.width, h: r.height } }
    const out = [g(document.querySelector('.vend-topstrip-ballabel'), 'ballabel')]
    document.querySelectorAll('.vend-stepper-label').forEach((el, i) => out.push(g(el, 'stepper' + i)))
    return out.filter(Boolean)
  })()`)
  const shotPath = path.join(SHOTS, 'crop-src.png')
  await page.screenshot({ path: shotPath })
  const png = PNG.sync.read(fs.readFileSync(shotPath))
  const dpr = png.width / 390
  for (const t of targets) {
    const pad = 6
    const x0 = Math.max(0, Math.round((t.x - pad) * dpr)), y0 = Math.max(0, Math.round((t.y - pad) * dpr))
    const w = Math.min(png.width - x0, Math.round((t.w + 2 * pad) * dpr)), h = Math.min(png.height - y0, Math.round((t.h + 2 * pad) * dpr))
    const scale = 4
    const out = new PNG({ width: w * scale, height: h * scale })
    for (let y = 0; y < h * scale; y++) for (let x = 0; x < w * scale; x++) {
      const si = (png.width * (y0 + Math.floor(y / scale)) + x0 + Math.floor(x / scale)) << 2
      const di = (out.width * y + x) << 2
      out.data[di] = png.data[si]; out.data[di + 1] = png.data[si + 1]; out.data[di + 2] = png.data[si + 2]; out.data[di + 3] = 255
    }
    const p = path.join(SHOTS, `crop-${t.n}.png`)
    fs.writeFileSync(p, PNG.sync.write(out))
    console.log(t.n, JSON.stringify(t), '->', p)
  }
} finally { await browser.close() }
