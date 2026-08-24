// AUTOMAT: settled-card plaque check after the doodle-skin pass.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = 'shots-vend-qa4'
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
  await page.goto('http://localhost:5283/', { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(700)
  const clickPrefix = async (t) =>
    page.evaluate((needle) => {
      const el = [...document.querySelectorAll('button')].find((b) =>
        b.textContent.replace(/\s+/g, ' ').trim().startsWith(needle),
      )
      if (el) {
        el.click()
        return true
      }
      return false
    }, t)
  if (!(await clickPrefix('VEND 3 PACK'))) throw new Error('CTA not found')
  await sleep(1600)
  await page.screenshot({ path: `${OUT}/7-vend-mid.png` })
  await sleep(3200)
  await page.screenshot({ path: `${OUT}/8-settled-plaque.png` })
  fs.writeFileSync(`${OUT}/errors2.txt`, errors.join('\n') || '(none)')
  console.log('DONE. errors:', errors.length)
} finally {
  await browser.close()
}
