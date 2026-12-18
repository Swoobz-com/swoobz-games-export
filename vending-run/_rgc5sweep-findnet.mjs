import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function domClickExact(page, needle) {
  return await page.evaluate((n) => {
    const el = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').trim() === n && !b.disabled)
    if (!el) return null
    el.click()
    return el.textContent
  }, needle)
}

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const page = await browser.newPage()
  await page.goto(URL, { waitUntil: 'load' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'load' })
  await page.mouse.click(50, 50)
  await new Promise((r) => setTimeout(r, 400))
  await domClickExact(page, 'VEND 3 PACKS · 3.00')
  await new Promise((r) => setTimeout(r, 4200))
  const where = await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const hits = []
    let n
    while ((n = walker.nextNode())) {
      if (n.textContent.includes('NET')) {
        hits.push({ text: n.textContent, parentTag: n.parentElement?.tagName, parentClass: n.parentElement?.className })
      }
    }
    return hits
  })
  console.log(JSON.stringify(where, null, 2))
  await browser.close()
}
run().catch((e) => { console.error(e); process.exit(1) })
