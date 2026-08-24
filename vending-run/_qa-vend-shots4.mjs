// AUTOMAT QA round 3: 4-shelf machine â€” ready + mid-vend + settled frames.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5283/'
const OUT = 'shots-vend-qa4'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EXE,
  headless: 'new',
  args: ['--autoplay-policy=no-user-gesture-required', '--window-size=1440,1100'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(800)
  await page.screenshot({ path: `${OUT}/1-ready.png` })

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

  await clickByText('10 Â· MAX')
  await sleep(150)
  await clickByText('VEND 10 PACK', 'prefix')
  for (const at of [900, 2500, 4900, 7300]) {
    await sleep(at === 900 ? 900 : 2400 > at ? 0 : 2400)
  }
  // simpler: fixed samples
  await page.screenshot({ path: `${OUT}/2-vend-early.png` })
  await sleep(2400)
  await page.screenshot({ path: `${OUT}/3-vend-mid.png` })
  await sleep(2400)
  await page.screenshot({ path: `${OUT}/4-vend-late.png` })
  await sleep(3200)
  await page.screenshot({ path: `${OUT}/5-settled.png` })

  // Mobile ready check
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 })
  await clickByText('COLLECT')
  await sleep(500)
  await page.screenshot({ path: `${OUT}/6-mobile-ready.png` })

  fs.writeFileSync(`${OUT}/errors.txt`, errors.join('\n') || '(none)')
  console.log('DONE. page errors:', errors.length)
} finally {
  await browser.close()
}

