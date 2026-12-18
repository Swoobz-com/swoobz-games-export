// Tim's law 1 — the pressed state is REAL and non-destructive to measure.
// Each control gets a FRESH page (a released press is a real click and would
// arm a vend / flip a toggle, which is what corrupted the first version of
// this probe), and the mouse is moved OFF the control before release so no
// click ever fires.
import puppeteer from 'puppeteer-core'
import { PNG } from 'pngjs'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-inkhw/press'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const pxdiff = (a, b) => {
  const A = PNG.sync.read(fs.readFileSync(a)); const B = PNG.sync.read(fs.readFileSync(b))
  let n = 0
  for (let i = 0; i < A.data.length; i += 4) if (Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2])) > 8) n++
  return n
}
const CONTROLS = [
  ['VEND cta', '.vend-cta'],
  ['CUTSCENE key', '.vend-controls > div > button'],
  ['plus key', '.vend-controls .vend-card:nth-of-type(5) button:last-of-type'],
  ['MEDIUM key', '.vend-controls .vend-card:nth-of-type(2) button:nth-of-type(2)'],
  ['keypad A', '.vend-key-row'],
  ['help key', '.vend-card-id button'],
]
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  for (const [name, sel] of CONTROLS) {
    const page = await browser.newPage()
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })
    await page.goto('http://localhost:5294/', { waitUntil: 'networkidle2', timeout: 30000 })
    await sleep(3400)
    const el = await page.$(sel)
    if (!el) { console.log(`${name}: MISSING (${sel})`); await page.close(); continue }
    const box = await el.boundingBox()
    const key = name.replace(/\W+/g, '_')
    const clip = { x: box.x - 6, y: box.y - 6, width: box.width + 12, height: box.height + 16 }
    await page.screenshot({ path: `${OUT}/${key}-rest.png`, clip })
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await sleep(300)
    const st = await page.evaluate((s) => { const e = document.querySelector(s); const cs = getComputedStyle(e); return { tf: cs.transform, disabled: e.disabled === true } }, sel)
    await page.screenshot({ path: `${OUT}/${key}-pressed.png`, clip })
    await page.mouse.move(5, 5) // off the control: release must not click
    await page.mouse.up()
    await sleep(300)
    await page.screenshot({ path: `${OUT}/${key}-released.png`, clip })
    const d1 = pxdiff(`${OUT}/${key}-rest.png`, `${OUT}/${key}-pressed.png`)
    const d2 = pxdiff(`${OUT}/${key}-rest.png`, `${OUT}/${key}-released.png`)
    console.log(`${name.padEnd(13)} disabled=${st.disabled} transform=${st.tf.padEnd(26)} px rest->pressed=${String(d1).padStart(6)} rest->released=${String(d2).padStart(5)}  ${d1 > 200 && d2 < 200 ? 'PRESS OK (moves and returns)' : 'FAIL'}`)
    await page.close()
  }
} finally { await browser.close() }
