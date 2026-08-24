import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
const OUT = './shots-brand-cohesion-audit'
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--window-size=1280,900'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 900 })
  await page.goto('http://localhost:5294', { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 1200))
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'))
    const b = btns.find((x) => x.textContent.includes('VEND') && x.textContent.includes('PACK'))
    if (b) b.click()
  })
  await new Promise((r) => setTimeout(r, 800))
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'))
    const b = btns.find((x) => x.textContent.includes('SKIP'))
    if (b) b.click()
  })
  await new Promise((r) => setTimeout(r, 1500))
  await page.evaluate(() => document.body.click())
  await new Promise((r) => setTimeout(r, 1200))
  await page.screenshot({ path: `${OUT}/08-settled.png` })
  // expand receipt details
  await page.evaluate(() => {
    const s = Array.from(document.querySelectorAll('summary'))[0]
    if (s) s.click()
  })
  await new Promise((r) => setTimeout(r, 300))
  await page.screenshot({ path: `${OUT}/09-settled-receipt-open.png` })
  const bodyText = await page.evaluate(() => document.body.innerText)
  fs.writeFileSync(`${OUT}/settled-body-text.txt`, bodyText)
} finally {
  await browser.close()
}
