// _qa-bv13c-contrast.mjs <w> <h> — final contrast measurement on RENDERED
// pixels: for each target label, glyph color = median of pixels near the
// computed text color (the actually-drawn strokes, subpixel AA excluded by
// the distance gate), backplate = the modal color of the label box. WCAG
// ratio between those two. All three tier rooms.
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { launch, wirePage, URL, ensureShots, SHOTS } from './_qa-bv-lib.mjs'

const W = Number(process.argv[2] ?? 390)
const H = Number(process.argv[3] ?? 844)
ensureShots()
let fails = 0
const fail = (s) => { fails++; console.log('FAIL · ' + s) }
const pass = (s) => console.log('PASS · ' + s)

const lin = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4) }
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const contrast = (a, b) => { const l1 = lum(a), l2 = lum(b); const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]; return (hi + 0.05) / (lo + 0.05) }
const parseRgb = (s) => { const m = s.match(/([\d.]+), ([\d.]+), ([\d.]+)/); return m ? [+m[1], +m[2], +m[3]] : [0, 0, 0] }

const browser = await launch()
try {
  const page = await browser.newPage()
  wirePage(page)
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1200))
  for (const tier of ['EASY', 'MEDIUM', 'HARD']) {
    const pt = await page.evaluate(`(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim().endsWith('${tier}')); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
    await page.touchscreen.tap(pt.x, pt.y)
    await new Promise((r) => setTimeout(r, 1100))
    const targets = await page.evaluate(`(() => {
      const g = (el, name) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { name, x: r.x, y: r.y, w: r.width, h: r.height, color: cs.color, text: el.textContent.trim() } }
      const out = [g(document.querySelector('.vend-topstrip-ballabel'), 'BALANCE label')]
      document.querySelectorAll('.vend-stepper-label').forEach((el, i) => out.push(g(el, 'stepper ' + i)))
      return out.filter(Boolean)
    })()`)
    const shot = path.join(SHOTS, `contrast-${tier}-${W}x${H}.png`)
    await page.screenshot({ path: shot })
    const png = PNG.sync.read(fs.readFileSync(shot))
    const dpr = png.width / W
    for (const t of targets) {
      const tc = parseRgb(t.color)
      const x0 = Math.max(0, Math.round(t.x * dpr)), x1 = Math.min(png.width, Math.round((t.x + t.w) * dpr))
      const y0 = Math.max(0, Math.round(t.y * dpr)), y1 = Math.min(png.height, Math.round((t.y + t.h) * dpr))
      const glyph = [], counts = new Map()
      for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
        const i = (png.width * py + px) << 2
        const p = [png.data[i], png.data[i + 1], png.data[i + 2]]
        const d = Math.hypot(p[0] - tc[0], p[1] - tc[1], p[2] - tc[2])
        if (d <= 110) glyph.push(p)
        const k = (p[0] >> 3) + ',' + (p[1] >> 3) + ',' + (p[2] >> 3)
        counts.set(k, (counts.get(k) || 0) + 1)
      }
      // modal 8-bit-bucketed color of the box = the backplate
      let modeK = null, modeN = 0
      for (const [k, n] of counts) if (n > modeN) { modeN = n; modeK = k }
      const bg = modeK.split(',').map((v) => (+v << 3) + 4)
      // rendered glyph color: median channel of glyph-classified pixels;
      // fall back to computed color composited over the backplate if the
      // text renders at partial opacity and nothing lands within the gate
      let gcol
      if (glyph.length >= 20) {
        const med = (ch) => { const a = glyph.map((p) => p[ch]).sort((x, y) => x - y); return a[Math.floor(a.length / 2)] }
        gcol = [med(0), med(1), med(2)]
      } else {
        const m = t.color.match(/rgba\([^)]+, ([\d.]+)\)/)
        const alpha = m ? +m[1] : 1
        gcol = tc.map((c, i) => Math.round(alpha * c + (1 - alpha) * bg[i]))
      }
      const ratio = contrast(gcol, bg)
      const frac = modeN / ((x1 - x0) * (y1 - y0))
      ;(ratio >= 4.5 ? pass : fail)(`${tier} · ${t.name} "${t.text.slice(0, 20)}": rendered glyph rgb(${gcol}) vs backplate rgb(${bg}) = ${ratio.toFixed(2)}:1 (backplate ${(frac * 100).toFixed(0)}% of box, ${glyph.length} glyph px)`)
    }
  }
} catch (e) {
  fail('EXCEPTION: ' + (e.stack || e.message))
} finally {
  await browser.close()
  console.log(fails === 0 ? `\nVERDICT contrast ${W}x${H}: PASS` : `\nVERDICT contrast ${W}x${H}: FAIL (${fails})`)
  process.exitCode = fails === 0 ? 0 : 1
}
