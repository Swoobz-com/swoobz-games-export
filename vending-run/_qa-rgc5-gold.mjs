// RG-C5 audit follow-up: properly hunt a real GOLD outcome (cutscene OFF,
// poll for settle instead of fixed sleep + naive substring match).
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5294/'
const OUT = 'shots-rgc5-audit'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EXE,
  headless: 'new',
  args: ['--autoplay-policy=no-user-gesture-required', '--window-size=1440,1100'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(500)

  const clickContains = async (needle) =>
    page.evaluate((t) => {
      const els = [...document.querySelectorAll('button')]
      const el = els.find((b) => b.textContent.replace(/\s+/g, ' ').trim().includes(t))
      if (el) {
        el.click()
        return el.textContent.trim()
      }
      return null
    }, needle)

  const setSelectByLabel = async (label, value) =>
    page.evaluate(
      ({ l, v }) => {
        const sel = document.querySelector(`select[aria-label="${l}"]`)
        if (!sel) return false
        sel.value = String(v)
        sel.dispatchEvent(new Event('change', { bubbles: true }))
        return true
      },
      { l: label, v: value },
    )

  const hasCollect = async () =>
    page.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'COLLECT'))

  const textDump = async () => page.evaluate(() => document.body.innerText)

  const cs = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('CUTSCENE'))
    return b ? b.textContent.trim() : null
  })
  if (cs && cs.includes('ON')) {
    await clickContains('CUTSCENE')
    await sleep(150)
  }
  await setSelectByLabel('Packs this vend', 1)
  await sleep(150)

  let goldFound = false
  let attempts = 0
  let lastText = ''
  while (!goldFound && attempts < 80) {
    attempts++
    await clickContains('VEND ')
    // poll for settle (COLLECT button appears) up to 3s
    let settled = false
    for (let i = 0; i < 30; i++) {
      await sleep(100)
      if (await hasCollect()) {
        settled = true
        break
      }
    }
    if (!settled) {
      console.log('attempt', attempts, 'did not settle in time, skipping')
      continue
    }
    const t = await textDump()
    lastText = t
    // Look for the receipt's explicit "N GOLD" (goldCount>0) marker, not the
    // always-present "1 IN 20 VENDS GOLD" odds text.
    const goldMatch = /(\d+)\s*GOLD\b/.exec(t.replace(/1 IN \d+ VENDS GOLD/g, ''))
    if (goldMatch) {
      goldFound = true
      await page.screenshot({ path: `${OUT}/14-GOLD-found-attempt${attempts}.png` })
      fs.writeFileSync(`${OUT}/gold-outcome-text.txt`, t)
      console.log('GOLD found at attempt', attempts, '-> match:', goldMatch[0])
    } else {
      await clickContains('COLLECT')
      await sleep(150)
    }
  }
  console.log('gold found:', goldFound, 'after attempts:', attempts)
  if (!goldFound) {
    fs.writeFileSync(`${OUT}/gold-not-found-last-text.txt`, lastText)
    await page.screenshot({ path: `${OUT}/14-no-gold-after-attempts.png` })
  }
} finally {
  await browser.close()
}
