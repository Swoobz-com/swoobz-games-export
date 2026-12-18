import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function domClick(page, re) {
  return await page.evaluate((reStr) => {
    const re2 = new RegExp(reStr, 'i')
    const els = Array.from(document.querySelectorAll('button'))
    const el = els.find((b) => re2.test((b.textContent || '').trim()) && !b.disabled)
    if (!el) return null
    el.click()
    return el.textContent
  }, re.source)
}

async function playOnce(page, tier, label) {
  await page.goto(URL, { waitUntil: 'load' })
  await page.mouse.click(50, 50) // skip opening, corner tap away from machine/slots
  await new Promise((r) => setTimeout(r, 400))
  if (tier !== 'easy') {
    await domClick(page, new RegExp('^' + tier + '$'))
    await new Promise((r) => setTimeout(r, 200))
  }
  const vendText = await domClick(page, /^VEND/)
  await new Promise((r) => setTimeout(r, 700))
  for (let i = 0; i < 20; i++) {
    const done = await page.evaluate(() => document.body.innerText.includes('NET '))
    if (done) break
    await domClick(page, /SKIP/)
    await new Promise((r) => setTimeout(r, 400))
  }
  await new Promise((r) => setTimeout(r, 400))
  await page.screenshot({ path: `_rgc5sweep-${label}-settled.png` })
  const text = await page.evaluate(() => document.body.innerText)
  return { vendText, text }
}

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const results = []
  for (let i = 0; i < 8; i++) {
    const page = await browser.newPage()
    const tier = i % 2 === 0 ? 'easy' : 'hard'
    const { vendText, text } = await playOnce(page, tier, 'q' + i)
    const netLine = text.split('\n').find((l) => l.startsWith('NET')) || 'NO NET LINE'
    const outcomeLine = /GOLD VEND|NO RETURN|PAID OUT/.exec(text)?.[0] || 'unknown'
    results.push({ i, tier, vendText, outcomeLine, netLine })
    await page.close()
  }
  console.log(JSON.stringify(results, null, 2))
  await browser.close()
}

run().catch((e) => { console.error(e); process.exit(1) })
