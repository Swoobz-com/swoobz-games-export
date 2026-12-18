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
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'load' })
  await page.mouse.click(50, 50)
  await new Promise((r) => setTimeout(r, 400))
  if (tier !== 'easy') { await domClickExact(page, tier.toUpperCase()); await new Promise((r) => setTimeout(r, 200)) }
  await domClickExact(page, `VEND ${packs} PACKS · ${packs}.00`)
  await new Promise((r) => setTimeout(r, 7000)) // generous fixed wait through cutscene auto-resolve
  await page.screenshot({ path: `_rgc5sweep-VIS-${label}.png` })
}

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const page = await browser.newPage()
  for (let i = 0; i < 6; i++) {
    await playOnce(page, 'easy', 3, 'easy-' + i)
  }
  await playOnce(page, 'hard', 3, 'hard-0')
  await browser.close()
}
run().catch((e) => { console.error(e); process.exit(1) })
