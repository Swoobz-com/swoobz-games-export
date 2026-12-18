// Tim's law 1 — "duidelijkheid waar je op drukt". Proves the pressed state is
// REAL: a genuine mouse-down (not a DOM dispatch) must move the cap and change
// its shadow, and it must come back on release. Screenshots the rest/pressed
// pair so the depression is visible, not asserted.
import puppeteer from 'puppeteer-core'
import { PNG } from 'pngjs'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-inkhw/press'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const pxdiff = (a, b) => {
  const A = PNG.sync.read(fs.readFileSync(a)); const B = PNG.sync.read(fs.readFileSync(b))
  if (A.width !== B.width || A.height !== B.height) return -1
  let n = 0
  for (let i = 0; i < A.data.length; i += 4) if (Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2])) > 8) n++
  return n
}
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })
  await page.goto('http://localhost:5294/', { waitUntil: 'networkidle2', timeout: 30000 })
  await sleep(3400)
  for (const [name, sel] of [['VEND cta', '.vend-cta'], ['CUTSCENE key', '.vend-controls > div > button'], ['plus key', '.vend-controls .vend-card:nth-of-type(5) button:last-of-type'], ['MEDIUM key', '.vend-controls .vend-card:nth-of-type(2) button:nth-of-type(2)'], ['keypad A', '.vend-key-row']]) {
    const el = await page.$(sel)
    if (!el) { console.log(`${name}: MISSING`); continue }
    const box = await el.boundingBox()
    const clip = { x: box.x - 6, y: box.y - 6, width: box.width + 12, height: box.height + 14 }
    await page.screenshot({ path: `${OUT}/${name.replace(/\W+/g, '_')}-rest.png`, clip })
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await sleep(420)
    const st = await page.evaluate((s) => { const e = document.querySelector(s); const cs = getComputedStyle(e); return { transform: cs.transform, top: +e.getBoundingClientRect().top.toFixed(2), shadow: cs.boxShadow.slice(0, 46) } }, sel)
    await page.screenshot({ path: `${OUT}/${name.replace(/\W+/g, '_')}-pressed.png`, clip })
    await page.mouse.up()
    await sleep(160)
    await page.screenshot({ path: `${OUT}/${name.replace(/\W+/g, '_')}-released.png`, clip })
    const dPress = pxdiff(`${OUT}/${name.replace(/\W+/g, '_')}-rest.png`, `${OUT}/${name.replace(/\W+/g, '_')}-pressed.png`)
    const dBack = pxdiff(`${OUT}/${name.replace(/\W+/g, '_')}-rest.png`, `${OUT}/${name.replace(/\W+/g, '_')}-released.png`)
    console.log(`${name.padEnd(11)} pressed transform=${st.transform} top=${st.top} shadow=${st.shadow}  changed px rest->pressed=${dPress}  rest->released=${dBack}  ${dPress > 200 ? 'VISIBLE PRESS' : 'NO VISIBLE PRESS (FAIL)'}`)
  }
  await page.close()
} finally { await browser.close() }
