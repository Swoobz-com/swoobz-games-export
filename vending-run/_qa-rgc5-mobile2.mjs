// RG-C5 audit follow-up: clean mobile (412px) disclosure-visibility check
// across ready / vending / cutscene / settled, driven with proper polling.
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
  args: ['--autoplay-policy=no-user-gesture-required'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 })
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

  const phaseButtonText = async () =>
    page.evaluate(() => {
      const btns = [...document.querySelectorAll('button')]
      const b = btns.find((x) => /^(VEND|SKIP)/.test(x.textContent.trim()))
      return b ? b.textContent.trim() : null
    })

  const scrollBottom = async () => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const scrollTop = async () => page.evaluate(() => window.scrollTo(0, 0))
  const disclosureVisible = async () =>
    page.evaluate(() => {
      const all = [...document.querySelectorAll('div')]
      const el = all.find((d) => d.textContent.includes('PLAY SAFE'))
      if (!el) return { found: false }
      const r = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return {
        found: true,
        rect: { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height },
        display: style.display,
        visibility: style.visibility,
        opacity: style.opacity,
      }
    })

  // Ensure cutscene ON (default) for the cutscene-phase capture later.
  let csLabel = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('CUTSCENE'))
    return b ? b.textContent.trim() : null
  })
  console.log('cutscene label at start:', csLabel)
  if (csLabel && csLabel.includes('OFF')) {
    await clickContains('CUTSCENE')
    await sleep(150)
  }

  // 1) READY phase, top of page.
  await page.screenshot({ path: `${OUT}/m1-ready-top.png` })
  console.log('READY top disclosure:', JSON.stringify(await disclosureVisible()))
  await scrollBottom()
  await sleep(150)
  await page.screenshot({ path: `${OUT}/m2-ready-bottom.png` })
  console.log('READY bottom disclosure:', JSON.stringify(await disclosureVisible()))
  await scrollTop()

  // 2) VENDING phase (catch it mid-flight): click VEND, then poll for the
  // button label to actually flip to SKIP before capturing.
  await clickContains('VEND ')
  let sawVending = false
  for (let i = 0; i < 20; i++) {
    await sleep(50)
    const t = await phaseButtonText()
    if (t && t.startsWith('SKIP')) {
      sawVending = true
      break
    }
  }
  console.log('caught vending phase:', sawVending)
  await page.screenshot({ path: `${OUT}/m3-vending-top.png` })
  console.log('VENDING top disclosure:', JSON.stringify(await disclosureVisible()))
  await scrollBottom()
  await sleep(100)
  await page.screenshot({ path: `${OUT}/m4-vending-bottom.png` })
  console.log('VENDING bottom disclosure:', JSON.stringify(await disclosureVisible()))
  await scrollTop()

  // 3) Wait for settle -> cutscene should be showing (cutscene ON, 1 pack).
  let settled = false
  for (let i = 0; i < 40; i++) {
    await sleep(100)
    const hasCollect = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'COLLECT'),
    )
    const hasSkipShowResult = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some((b) => b.textContent.includes('SHOW RESULT')),
    )
    if (hasCollect || hasSkipShowResult) {
      settled = true
      break
    }
  }
  console.log('settled/cutscene reached:', settled)
  await page.screenshot({ path: `${OUT}/m5-cutscene-or-settled-top.png` })
  console.log('CUTSCENE/SETTLED top disclosure:', JSON.stringify(await disclosureVisible()))
  await scrollBottom()
  await sleep(100)
  await page.screenshot({ path: `${OUT}/m6-cutscene-or-settled-bottom.png` })
  console.log('CUTSCENE/SETTLED bottom disclosure:', JSON.stringify(await disclosureVisible()))
  fs.writeFileSync(`${OUT}/m-text-cutscene-settled.txt`, await page.evaluate(() => document.body.innerText))
} finally {
  await browser.close()
}
