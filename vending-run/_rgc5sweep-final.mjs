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

async function playOnce(page, tier, packs, label) {
  await page.goto(URL, { waitUntil: 'load' })
  await page.mouse.click(50, 50)
  await new Promise((r) => setTimeout(r, 400))
  if (tier !== 'easy') { await domClickExact(page, tier.toUpperCase()); await new Promise((r) => setTimeout(r, 200)) }
  await domClickExact(page, `VEND ${packs} PACKS · ${packs}.00`)
  // Wait for the cutscene to auto-resolve to settled (generous margin).
  let netFound = false
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 500))
    netFound = await page.evaluate(() => document.body.innerText.includes('NET '))
    if (netFound) break
  }
  await new Promise((r) => setTimeout(r, 300))
  await page.screenshot({ path: `_rgc5sweep-FINAL-${label}.png` })
  const text = await page.evaluate(() => document.body.innerText)
  return { netFound, text }
}

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const page = await browser.newPage()
  const results = []
  // Sweep several rounds on EASY at a small wager to catch both win and loss classes.
  for (let i = 0; i < 10; i++) {
    const { netFound, text } = await playOnce(page, 'easy', 3, 'easy-' + i)
    const netLine = text.split('\n').find((l) => l.startsWith('NET')) || 'NO NET LINE'
    const outcomeLine = /GOLD VEND|NO RETURN|PAID OUT/.exec(text)?.[0] || 'unknown'
    results.push({ i, tier: 'easy', netFound, outcomeLine, netLine })
  }
  // One HARD tier round too, larger wager, for a cross-tier comparison.
  {
    const { netFound, text } = await playOnce(page, 'hard', 3, 'hard-0')
    const netLine = text.split('\n').find((l) => l.startsWith('NET')) || 'NO NET LINE'
    const outcomeLine = /GOLD VEND|NO RETURN|PAID OUT/.exec(text)?.[0] || 'unknown'
    results.push({ i: 'hard-0', tier: 'hard', netFound, outcomeLine, netLine })
  }
  console.log(JSON.stringify(results, null, 2))
  await browser.close()
}

run().catch((e) => { console.error(e); process.exit(1) })
