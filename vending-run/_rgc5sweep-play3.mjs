import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function clickByText(page, re) {
  const box = await page.evaluate((reStr) => {
    const re2 = new RegExp(reStr, 'i')
    const els = Array.from(document.querySelectorAll('button'))
    const el = els.find((b) => re2.test((b.textContent || '').trim()))
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, text: el.textContent }
  }, re.source)
  if (!box) return false
  await page.mouse.click(box.x, box.y)
  return box.text
}

async function playOnce(page, tier) {
  await page.goto(URL, { waitUntil: 'load' })
  await page.mouse.click(700, 450) // skip opening
  await new Promise((r) => setTimeout(r, 300))
  if (tier !== 'easy') {
    await clickByText(page, new RegExp('^' + tier + '$'))
    await new Promise((r) => setTimeout(r, 200))
  }
  const vendText = await clickByText(page, /^VEND/)
  await new Promise((r) => setTimeout(r, 500))
  // real-mouse click SKIP repeatedly (fast-forward through cutscene beats)
  for (let i = 0; i < 15; i++) {
    const done = await page.evaluate(() => document.body.innerText.includes('NET '))
    if (done) break
    await clickByText(page, /SKIP/)
    await new Promise((r) => setTimeout(r, 400))
  }
  await new Promise((r) => setTimeout(r, 400))
  const text = await page.evaluate(() => document.body.innerText)
  return { vendText, text }
}

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const results = []
  for (let i = 0; i < 6; i++) {
    const page = await browser.newPage()
    const tier = i % 2 === 0 ? 'easy' : 'hard'
    const { vendText, text } = await playOnce(page, tier)
    const netLine = text.split('\n').find((l) => l.startsWith('NET')) || 'NO NET LINE'
    const outcomeLine = /GOLD VEND|NO RETURN|PAID OUT/.exec(text)?.[0] || 'unknown'
    await page.screenshot({ path: `_rgc5sweep-r${i}.png` })
    results.push({ i, tier, vendText, outcomeLine, netLine })
    await page.close()
  }
  console.log(JSON.stringify(results, null, 2))
  await browser.close()
}

run().catch((e) => { console.error(e); process.exit(1) })
