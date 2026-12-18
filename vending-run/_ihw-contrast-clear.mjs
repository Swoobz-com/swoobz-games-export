// Re-measure CLEAR on its VISIBLE FACE only. The button box is the 44px hit
// extender (background:none) with the painted cap on a ::before inset 9px, so
// an element screenshot of the button is 39% dark rail and the modal-colour
// heuristic reads the RAIL as the background. Clipping to the cap measures the
// contrast a player actually sees.
import puppeteer from 'puppeteer-core'
import { PNG } from 'pngjs'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const lum = (r, g, b) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4) }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.goto('http://localhost:5294/', { waitUntil: 'networkidle2', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 3600))
  await page.evaluate(() => { document.querySelector('.vend-key-clear').disabled = false })
  const clip = await page.evaluate(() => { const b = document.querySelector('.vend-key-clear').getBoundingClientRect(); return { x: b.x + 2, y: b.y + 10, width: b.width - 4, height: b.height - 20 } })
  const f = 'shots-inkhw/contrast/portrait-CLEAR_face_enabled.png'
  await page.screenshot({ path: f, clip })
  const P = PNG.sync.read(fs.readFileSync(f))
  const bins = new Map(); const px = []
  for (let i = 0; i < P.data.length; i += 4) {
    const r = P.data[i], g = P.data[i + 1], b = P.data[i + 2]
    bins.set(`${r >> 3},${g >> 3},${b >> 3}`, (bins.get(`${r >> 3},${g >> 3},${b >> 3}`) || 0) + 1)
    px.push({ r, g, b, L: lum(r, g, b) })
  }
  const [mk] = [...bins.entries()].sort((a, b) => b[1] - a[1])[0]
  const [mr, mg, mb] = mk.split(',').map((n) => (Number(n) << 3) + 4)
  px.sort((a, b) => a.L - b.L)
  const fg = px[Math.floor(px.length * 0.02)]
  const bgL = lum(mr, mg, mb)
  const [h, l] = bgL > fg.L ? [bgL, fg.L] : [fg.L, bgL]
  console.log(`CLEAR cap clip ${JSON.stringify(clip)}`)
  console.log(`  fg rgb(${fg.r},${fg.g},${fg.b})  bg rgb(${mr},${mg},${mb})  ratio ${((h + 0.05) / (l + 0.05)).toFixed(2)}:1`)
  await page.close()
} finally { await browser.close() }
