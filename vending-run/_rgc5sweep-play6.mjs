import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function domClick(page, text) {
  return await page.evaluate((needle) => {
    const els = Array.from(document.querySelectorAll('button'))
    const el = els.find((b) => (b.textContent || '').trim() === needle && !b.disabled)
    if (!el) return null
    el.click()
    return el.textContent
  }, text)
}

async function playOnce(page, tier, label) {
  await page.goto(URL, { waitUntil: 'load' })
  await page.mouse.click(50, 50)
  await new Promise((r) => setTimeout(r, 400))
  if (tier !== 'easy') {
    await domClick(page, tier.toUpperCase())
    await new Promise((r) => setTimeout(r, 200))
  }
  const vendText = await domClick(page, 'VEND 3 PACKS · 3.00')
  await new Promise((r) => setTimeout(r, 700))
  const skipText = await domClick(page, 'SKIP · SHOW RESULT')
  await new Promise((r) => setTimeout(r, 700))
  await page.screenshot({ path: `_rgc5sweep-${label}-settled.png` })
  const text = await page.evaluate(() => document.body.innerText)
  return { vendText, skipText, text }
}

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const results = []
  for (let i = 0; i < 8; i++) {
    const page = await browser.newPage()
    const tier = i % 2 === 0 ? 'easy' : 'hard'
    const { vendText, skipText, text } = await playOnce(page, tier, 'z' + i)
    const netLine = text.split('\n').find((l) => l.startsWith('NET')) || 'NO NET LINE'
    const outcomeLine = /GOLD VEND|NO RETURN|PAID OUT/.exec(text)?.[0] || 'unknown'
    results.push({ i, tier, vendText, skipText, outcomeLine, netLine })
    await page.close()
  }
  console.log(JSON.stringify(results, null, 2))
  await browser.close()
}

run().catch((e) => { console.error(e); process.exit(1) })
