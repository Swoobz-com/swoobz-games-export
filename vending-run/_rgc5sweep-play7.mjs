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

async function playOnce(page, tier, label) {
  await page.goto(URL, { waitUntil: 'load' })
  await page.mouse.click(50, 50)
  await new Promise((r) => setTimeout(r, 400))
  if (tier !== 'easy') {
    await domClickExact(page, tier.toUpperCase())
    await new Promise((r) => setTimeout(r, 200))
  }
  await domClickExact(page, 'VEND 3 PACKS · 3.00')
  // let dispensing finish naturally (3 packs * ~880ms + margin)
  await new Promise((r) => setTimeout(r, 3600))
  await page.screenshot({ path: `_rgc5sweep-${label}-cutscene.png` })
  // now try the per-card skip button, else fall back to the CTA skip repeatedly
  for (let i = 0; i < 8; i++) {
    const done = await page.evaluate(() => document.body.innerText.includes('NET '))
    if (done) break
    const clicked = await domClickExact(page, 'SKIP · SHOW RESULT')
    if (!clicked) await domClickExact(page, 'SKIP · SHOW ALL PACKS')
    await new Promise((r) => setTimeout(r, 500))
  }
  await new Promise((r) => setTimeout(r, 400))
  await page.screenshot({ path: `_rgc5sweep-${label}-settled.png` })
  const text = await page.evaluate(() => document.body.innerText)
  return text
}

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const results = []
  for (let i = 0; i < 8; i++) {
    const page = await browser.newPage()
    const tier = i % 2 === 0 ? 'easy' : 'hard'
    const text = await playOnce(page, tier, 'y' + i)
    const netLine = text.split('\n').find((l) => l.startsWith('NET')) || 'NO NET LINE'
    const outcomeLine = /GOLD VEND|NO RETURN|PAID OUT/.exec(text)?.[0] || 'unknown'
    results.push({ i, tier, outcomeLine, netLine })
    await page.close()
  }
  console.log(JSON.stringify(results, null, 2))
  await browser.close()
}

run().catch((e) => { console.error(e); process.exit(1) })
