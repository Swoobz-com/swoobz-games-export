import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const page = await browser.newPage()
  await page.goto(URL, { waitUntil: 'load' })
  await page.mouse.click(50, 50)
  await new Promise((r) => setTimeout(r, 400))
  await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('button'))
    const el = els.find((b) => (b.textContent || '').trim() === 'VEND 3 PACKS · 3.00' && !b.disabled)
    if (el) el.click()
  })
  await new Promise((r) => setTimeout(r, 900))
  const buttons = await page.evaluate(() => Array.from(document.querySelectorAll('button')).map((b) => ({
    text: JSON.stringify(b.textContent),
    disabled: b.disabled,
    visible: b.getBoundingClientRect().width > 0,
  })))
  console.log(JSON.stringify(buttons, null, 2))
  await browser.close()
}
run().catch((e) => { console.error(e); process.exit(1) })
