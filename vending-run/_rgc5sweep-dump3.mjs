import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const page = await browser.newPage()
  page.on('console', (m) => console.log('PAGE:', m.text()))
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  await page.goto(URL, { waitUntil: 'load' })
  await page.mouse.click(50, 50)
  await new Promise((r) => setTimeout(r, 400))
  await page.evaluate(() => {
    const el = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').trim() === 'VEND 3 PACKS · 3.00')
    el.click()
  })
  await new Promise((r) => setTimeout(r, 3600))
  const clickResult = await page.evaluate(() => {
    const el = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').trim() === 'SKIP · SHOW RESULT')
    if (!el) return 'NOT FOUND'
    el.click()
    return 'clicked idx present, disabled=' + el.disabled
  })
  console.log('click attempt result:', clickResult)
  await new Promise((r) => setTimeout(r, 600))
  const hasNet = await page.evaluate(() => document.body.innerText.includes('NET '))
  console.log('has NET after click:', hasNet)
  await page.screenshot({ path: '_rgc5sweep-dump3.png' })
  await browser.close()
}
run().catch((e) => { console.error(e); process.exit(1) })
