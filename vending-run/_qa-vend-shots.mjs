// AUTOMAT real-render QA probe: ready → vend 5 packs → mid-vend frames → settled.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5283/'
const OUT = 'shots-vend-qa'
fs.mkdirSync(OUT, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EXE,
  headless: 'new',
  args: ['--autoplay-policy=no-user-gesture-required', '--window-size=1440,1000'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(900)
  await page.screenshot({ path: `${OUT}/1-ready.png` })

  // Set 5 packs via the quick button, then VEND.
  const clickByText = async (needle, mode = 'exact') =>
    page.evaluate(
      ({ t, m }) => {
        const els = [...document.querySelectorAll('button')]
        const el = els.find((b) => {
          const txt = b.textContent.replace(/\s+/g, ' ').trim()
          return m === 'exact' ? txt === t : txt.startsWith(t)
        })
        if (el) {
          el.click()
          return true
        }
        return false
      },
      { t: needle, m: mode },
    )

  if (!(await clickByText('5'))) throw new Error('pack quick button not found')
  await sleep(200)
  if (!(await clickByText('VEND 5 PACK', 'prefix'))) throw new Error('VEND CTA not found')

  // Dense mid-vend frames (820ms cadence → sample at ~300ms).
  for (let i = 0; i < 12; i++) {
    await sleep(300)
    await page.screenshot({ path: `${OUT}/2-vending-${String(i).padStart(2, '0')}.png` })
  }
  // Settle hold + overlay.
  await sleep(2200)
  await page.screenshot({ path: `${OUT}/3-settled.png` })

  // Open the fairness receipt.
  await page.evaluate(() => {
    const d = document.querySelector('details')
    if (d) d.open = true
  })
  await sleep(250)
  await page.screenshot({ path: `${OUT}/4-receipt.png` })

  // Collect → back to ready.
  await clickByText('COLLECT')
  await sleep(500)
  await page.screenshot({ path: `${OUT}/5-after-collect.png` })

  const state = await page.evaluate(() => document.body.innerText.slice(0, 2000))
  fs.writeFileSync(`${OUT}/page-text.txt`, state)
  fs.writeFileSync(`${OUT}/errors.txt`, errors.join('\n') || '(none)')
  console.log('DONE. page errors:', errors.length)
} finally {
  await browser.close()
}
