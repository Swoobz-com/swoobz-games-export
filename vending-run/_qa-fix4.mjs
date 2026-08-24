// Focused smoke for FIX 4 — cutscene overlay keyboard operability (5293).
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5293/'
const OUT = 'shots-fixes234'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = []
const log = (s) => {
  out.push(s)
  console.log(s)
}
const clickByText = (page, needle) =>
  page.evaluate((n) => {
    const btns = [...document.querySelectorAll('button')]
    const norm = (b) => b.textContent.replace(/\s+/g, ' ').trim()
    const el = btns.find((b) => norm(b) === n) || btns.find((b) => norm(b).includes(n))
    if (el && !el.disabled) {
      el.click()
      return norm(el)
    }
    return el ? 'DISABLED:' + norm(el) : null
  }, needle)
const phaseText = (page) =>
  page.evaluate(() => {
    if ([...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'COLLECT')) return 'settled'
    const t = document.body.innerText
    if (t.includes('SKIP') || t.includes('VENDING')) return 'vending'
    return 'ready'
  })

const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1400,900'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()))
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(900)

  await clickByText(page, 'HARD')
  await sleep(150)
  const cut = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('CUTSCENE'))
    return b ? b.textContent.replace(/\s+/g, ' ').trim() : null
  })
  if (cut && cut.includes('OFF')) await clickByText(page, 'CUTSCENE') // ensure ON
  await sleep(150)
  await page.evaluate(() => {
    for (const sel of document.querySelectorAll('select'))
      if (sel.getAttribute('aria-label') === 'Packs this vend') {
        sel.value = '5'
        sel.dispatchEvent(new Event('change', { bubbles: true }))
      }
  })
  await sleep(150)
  log('VEND -> ' + (await clickByText(page, 'VEND ')))
  await sleep(150)
  log('SKIP -> ' + (await clickByText(page, 'SKIP')))
  let overlayUp = false
  for (let i = 0; i < 120; i++) {
    overlayUp = await page.evaluate(() => !!document.querySelector('[aria-label="Reveal all cards"]'))
    if (overlayUp) break
    await sleep(80)
  }
  const info = await page.evaluate(() => {
    const el = document.querySelector('[aria-label="Reveal all cards"]')
    return el ? { tabIndex: el.tabIndex, role: el.getAttribute('role') } : null
  })
  log('rip overlay mounted=' + overlayUp + ' info=' + JSON.stringify(info))
  await page.screenshot({ path: `${OUT}/fix4-midrip.png` })

  // Focus overlay, press Enter -> fast-forward to full spread.
  await page.evaluate(() => document.querySelector('[aria-label="Reveal all cards"]')?.focus())
  const focused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Reveal all cards')
  const cardsBefore = await page.evaluate(
    () => [...document.querySelectorAll('img')].filter((i) => (i.src || '').includes('/skin/cards/')).length,
  )
  log('overlay focused=' + focused + ' cardsVisibleBefore=' + cardsBefore)
  await page.keyboard.press('Enter')
  await sleep(500)
  const cardsAfterEnter = await page.evaluate(
    () => [...document.querySelectorAll('img')].filter((i) => (i.src || '').includes('/skin/cards/')).length,
  )
  const stillUp = await page.evaluate(() => !!document.querySelector('[aria-label="Reveal all cards"]'))
  log(`Enter#1 -> cards ${cardsBefore}->${cardsAfterEnter} · overlay still present=${stillUp}`)
  await page.screenshot({ path: `${OUT}/fix4-after-enter.png` })

  // Space on the overlay when spread -> continue to receipt (onFinish).
  if (stillUp) {
    await page.evaluate(() => document.querySelector('[aria-label="Reveal all cards"]')?.focus())
    await page.keyboard.press(' ')
    await sleep(700)
  }
  const phase = await phaseText(page)
  const gone = await page.evaluate(() => !document.querySelector('[aria-label="Reveal all cards"]'))
  log(`Space#2 -> phase=${phase} · overlay gone=${gone}`)
  await page.screenshot({ path: `${OUT}/fix4-receipt.png` })
  log('errors: ' + errors.length)
  errors.forEach((e) => log('  ERR ' + e))
  fs.writeFileSync(`${OUT}/fix4-findings.txt`, out.join('\n'))
  await page.close()
} finally {
  await browser.close()
}
