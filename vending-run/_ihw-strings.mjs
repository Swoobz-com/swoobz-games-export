// The rendered strings that gates assert, before/after the material change.
import puppeteer from 'puppeteer-core'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1500,1000'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
  await page.goto('http://localhost:5294/', { waitUntil: 'networkidle2', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 3400))
  const s = await page.evaluate(() => ({
    cta: document.querySelector('.vend-cta').innerText.replace(/\s+/g, ' ').trim(),
    balanceRow: document.querySelector('.vend-id-balance').innerText.replace(/\s+/g, ' ').trim(),
    balanceRegexOldForm: /BALANCE\s*\n?\s*([\d.]+)\s*USDC/.test(document.body.innerText),
    ctaLiteral: /VEND 3 PACKS · 3\.00/.test(document.querySelector('.vend-cta').innerText.replace(/\s+/g, ' ')),
  }))
  console.log(JSON.stringify(s, null, 1))
  await page.close()
} finally { await browser.close() }
