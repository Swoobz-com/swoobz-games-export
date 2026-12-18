import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function domClickExact(page, needle) {
  return await page.evaluate((n) => {
    const els = Array.from(document.querySelectorAll('button'))
    const el = els.find((b) => (b.textContent || '').trim() === n && !b.disabled)
    if (!el) return null
    el.click()
    return el.textContent
  }, needle)
}

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const page = await browser.newPage()
  await page.goto(URL, { waitUntil: 'load' })
  await page.mouse.click(50, 50)
  await new Promise((r) => setTimeout(r, 400))
  await domClickExact(page, 'VEND 3 PACKS · 3.00')
  await new Promise((r) => setTimeout(r, 3600))
  const buttons = await page.evaluate(() => Array.from(document.querySelectorAll('button')).map((b, idx) => ({
    idx, text: JSON.stringify(b.textContent), disabled: b.disabled,
  })))
  console.log(JSON.stringify(buttons.filter(b => /SKIP|RESULT/i.test(b.text)), null, 2))
  await browser.close()
}
run().catch((e) => { console.error(e); process.exit(1) })
