// RG-C5 audit follow-up: clean 20-pack + SKIP money-path check, properly
// sequenced (wait for COLLECT before each next action).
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
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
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

  const hasButtonWith = async (txt) =>
    page.evaluate((t) => [...document.querySelectorAll('button')].some((b) => b.textContent.includes(t)), txt)

  const waitFor = async (fn, timeoutMs) => {
    const steps = Math.ceil(timeoutMs / 100)
    for (let i = 0; i < steps; i++) {
      if (await fn()) return true
      await sleep(100)
    }
    return false
  }

  const textDump = async () => page.evaluate(() => document.body.innerText)
  const balance = async () =>
    page.evaluate(() => {
      const m = document.body.innerText.match(/BALANCE\s*\n?\s*([\d.]+)\s*USDC/)
      return m ? m[1] : null
    })

  // Make sure we start from 'ready' (collect any stray settled state first).
  if (await hasButtonWith('COLLECT')) await clickContains('COLLECT')
  await sleep(200)

  // Turn cutscene OFF for a plain settle-panel readout.
  const cs = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('CUTSCENE'))
    return b ? b.textContent.trim() : null
  })
  if (cs && cs.includes('ON')) {
    await clickContains('CUTSCENE')
    await sleep(150)
  }

  await setSelectByLabel('Packs this vend', 20)
  await sleep(150)
  const balBefore = await balance()
  console.log('balance before vend:', balBefore)
  await page.screenshot({ path: `${OUT}/s1-ready-20-before.png` })

  await clickContains('VEND ')
  // Wait until we're actually vending (SKIP button visible), then capture early.
  const vendingNow = await waitFor(() => hasButtonWith('SKIP · SHOW ALL PACKS'), 2000)
  console.log('reached vending (skip visible):', vendingNow)
  await page.screenshot({ path: `${OUT}/s2-vending-before-skip.png` })
  const dispensedBeforeSkip = await page.evaluate(() => {
    const m = document.body.innerText.match(/VENDING (\d+)\/(\d+)/)
    return m ? `${m[1]}/${m[2]}` : null
  })
  console.log('dispensed before skip:', dispensedBeforeSkip)

  const skipClicked = await clickContains('SKIP')
  console.log('skip clicked:', skipClicked)
  await sleep(150)
  await page.screenshot({ path: `${OUT}/s3-immediately-after-skip.png` })

  // Wait for settle (COLLECT to appear).
  const settled = await waitFor(() => hasButtonWith('COLLECT'), 3000)
  console.log('settled after skip:', settled)
  await page.screenshot({ path: `${OUT}/s4-settled-after-skip.png` })
  const settledText = await textDump()
  fs.writeFileSync(`${OUT}/skip-round-settled-text.txt`, settledText)

  // Expand the fairness receipt and sum the per-pack payouts to cross-check
  // against the displayed tray total (outcomes precomputed at commit).
  await page.evaluate(() => {
    const d = [...document.querySelectorAll('details')][0]
    if (d) d.open = true
  })
  await sleep(100)
  await page.screenshot({ path: `${OUT}/s5-settled-receipt-open.png` })
  const receiptText = await textDump()
  fs.writeFileSync(`${OUT}/skip-round-receipt-open-text.txt`, receiptText)

  const balAfter = await balance()
  console.log('balance after settle:', balAfter)

  fs.writeFileSync(`${OUT}/skip-errors.txt`, errors.join('\n') || '(none)')
  console.log('page errors:', errors.length)
} finally {
  await browser.close()
}
