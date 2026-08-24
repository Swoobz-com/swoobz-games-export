// AUTOMAT: ONE-rip spread cutscene â€” 5 packs, natural vend, dense frames.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-rip4'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EXE,
  headless: 'new',
  args: ['--window-size=1440,1100'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('http://localhost:5283/', { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(1000)
  await page.evaluate(() => {
    const sel = [...document.querySelectorAll('select')].find(
      (s) => s.getAttribute('aria-label') === 'Packs this vend',
    )
    if (sel) {
      sel.value = '5'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await sleep(200)
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.replace(/\s+/g, ' ').trim().startsWith('VEND 5 PACK'),
    )
    el?.click()
  })
  // Natural vend: 5Ã—820ms + settle hold 1000ms â‰ˆ 5.1s, then the cutscene.
  await sleep(5000)
  for (let i = 0; i < 16; i++) {
    await page.screenshot({
      path: `${OUT}/r-${String(i).padStart(2, '0')}.png`,
      clip: { x: 267, y: 0, width: 560, height: 820 },
    })
    await sleep(190)
  }
  fs.writeFileSync(`${OUT}/errors.txt`, errors.join('\n') || '(none)')
  console.log('DONE. errors:', errors.length)
} finally {
  await browser.close()
}

