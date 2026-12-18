import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function playOnce(page, tier, packs, price) {
  await page.goto(URL, { waitUntil: 'load' })
  await page.mouse.click(700, 450)
  await new Promise((r) => setTimeout(r, 300))
  if (tier !== 'easy') {
    await page.evaluate((t) => {
      const btns = Array.from(document.querySelectorAll('button'))
      const b = btns.find((el) => new RegExp('^' + t + '$', 'i').test((el.textContent || '').trim()))
      if (b) b.click()
    }, tier)
    await new Promise((r) => setTimeout(r, 200))
  }
  // set pack price / count via + buttons roughly: skip precise config, just vend defaults.
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'))
    const vend = btns.find((b) => /^VEND/i.test((b.textContent || '').trim()))
    if (vend) vend.click()
  })
  await new Promise((r) => setTimeout(r, 400))
  // click skip/show result repeatedly until settled
  for (let i = 0; i < 20; i++) {
    const done = await page.evaluate(() => document.body.innerText.includes('NET '))
    if (done) break
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'))
      const skip = btns.find((b) => /SKIP/i.test(b.textContent || ''))
      if (skip) skip.click()
    })
    await new Promise((r) => setTimeout(r, 300))
  }
  await new Promise((r) => setTimeout(r, 300))
  const text = await page.evaluate(() => document.body.innerText)
  return text
}

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const results = []
  for (let i = 0; i < 6; i++) {
    const page = await browser.newPage()
    const text = await playOnce(page, i % 2 === 0 ? 'easy' : 'hard', 3, 1)
    const netLine = text.split('\n').find((l) => l.startsWith('NET')) || 'NO NET LINE'
    const outcomeLine = /GOLD VEND|NO RETURN|PAID OUT/.exec(text)?.[0] || 'unknown'
    await page.screenshot({ path: `_rgc5sweep-run${i}.png` })
    results.push({ i, outcomeLine, netLine })
    await page.close()
  }
  console.log(JSON.stringify(results, null, 2))
  await browser.close()
}

run().catch((e) => { console.error(e); process.exit(1) })
