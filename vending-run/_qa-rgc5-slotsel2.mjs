import puppeteer from 'puppeteer-core'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new' })
const page = await browser.newPage()
await page.goto('http://localhost:5295/', { waitUntil: 'networkidle0' })
await new Promise(r => setTimeout(r, 1200))
const info = await page.evaluate(() => {
  const sel = [...document.querySelectorAll('select')].find(s => s.getAttribute('aria-label') === 'Pack price')
  return sel ? { options: [...sel.options].map(o => o.value), value: sel.value } : null
})
console.log(JSON.stringify(info))
await browser.close()
