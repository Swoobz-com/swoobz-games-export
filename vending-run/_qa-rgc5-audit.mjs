// RG-C5 compliance QA audit run - AUTOMAT (vending). Own server on 5294.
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
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(600)
  await page.screenshot({ path: `${OUT}/01-ready-desktop.png` })

  // Click a button whose textContent CONTAINS needle (ascii-safe substring).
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

  const textDump = async () => page.evaluate(() => document.body.innerText)
  const cutsceneLabel = async () =>
    page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('CUTSCENE'))
      return b ? b.textContent.trim() : null
    })

  console.log('cutscene initial:', await cutsceneLabel())

  // ── Round 1: cutscene OFF, 3-pack staggered, watch through settle ──
  console.log('--- ROUND 1: cutscene OFF, 3-pack staggered ---')
  let cs = await cutsceneLabel()
  if (cs && cs.includes('ON')) {
    await clickContains('CUTSCENE')
    await sleep(150)
  }
  console.log('cutscene now:', await cutsceneLabel())
  await setSelectByLabel('Packs this vend', 3)
  await sleep(150)
  await page.screenshot({ path: `${OUT}/02-cutscene-off-3packs.png` })
  const vendClicked1 = await clickContains('VEND ')
  console.log('vend click 1:', vendClicked1)
  await sleep(400)
  await page.screenshot({ path: `${OUT}/03-vending-mid.png` })
  await sleep(3200)
  await page.screenshot({ path: `${OUT}/04-settled-nocutscene.png` })
  fs.writeFileSync(`${OUT}/round1-settled-text.txt`, await textDump())
  await clickContains('COLLECT')
  await sleep(300)

  // ── Round 2: cutscene ON, 5-pack rip cutscene ──
  console.log('--- ROUND 2: cutscene ON, 5-pack ---')
  await clickContains('CUTSCENE')
  await sleep(150)
  console.log('cutscene now:', await cutsceneLabel())
  await setSelectByLabel('Packs this vend', 5)
  await sleep(150)
  await page.screenshot({ path: `${OUT}/05-ready-cutsceneon-5packs.png` })
  await clickContains('VEND ')
  await sleep(200)
  await page.screenshot({ path: `${OUT}/06-vend-hidden-chips.png` })
  await sleep(2600)
  await page.screenshot({ path: `${OUT}/07-rip-mid.png` })
  await sleep(1500)
  await page.screenshot({ path: `${OUT}/08-rip-revealed.png` })
  await page.mouse.click(700, 400)
  await sleep(500)
  await page.screenshot({ path: `${OUT}/09-receipt-after-rip.png` })
  fs.writeFileSync(`${OUT}/round2-settled-text.txt`, await textDump())
  await clickContains('COLLECT')
  await sleep(300)

  // ── Round 3: max pack buy (20) + SKIP mid-vend (money-path check) ──
  console.log('--- ROUND 3: 20-pack + SKIP ---')
  await setSelectByLabel('Packs this vend', 20)
  await sleep(150)
  await page.screenshot({ path: `${OUT}/10-ready-20packs.png` })
  await clickContains('VEND ')
  await sleep(250)
  await page.screenshot({ path: `${OUT}/11-vending-20-early.png` })
  const skipClicked = await clickContains('SKIP')
  console.log('skip clicked:', skipClicked)
  await sleep(400)
  await page.screenshot({ path: `${OUT}/12-post-skip.png` })
  await sleep(2500)
  await page.screenshot({ path: `${OUT}/13-settled-after-skip.png` })
  fs.writeFileSync(`${OUT}/round3-settled-text.txt`, await textDump())
  await clickContains('COLLECT')
  await sleep(300)

  // ── Round 4: hunt for GOLD (EASY tier, 1-pack rounds, 1-in-20 odds) ──
  console.log('--- ROUND 4: hunting for a GOLD pack (EASY, 1-pack rounds) ---')
  await setSelectByLabel('Packs this vend', 1)
  await sleep(150)
  let goldFound = false
  let attempts = 0
  while (!goldFound && attempts < 60) {
    attempts++
    await clickContains('VEND ')
    await sleep(1300)
    const t = await textDump()
    if (t.includes('GOLD') && !t.includes('no gold')) {
      goldFound = true
      await page.screenshot({ path: `${OUT}/14-GOLD-found-attempt${attempts}.png` })
      fs.writeFileSync(`${OUT}/gold-outcome-text.txt`, t)
    } else {
      await clickContains('COLLECT')
      await sleep(200)
    }
  }
  console.log('gold found:', goldFound, 'after attempts:', attempts)
  if (!goldFound) await page.screenshot({ path: `${OUT}/14-no-gold-after-attempts.png` })
  await clickContains('COLLECT')
  await sleep(200)

  // ── Mobile viewport: disclosure visibility check (both phases + cutscene) ──
  console.log('--- MOBILE 412px checks ---')
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 })
  await sleep(300)
  await page.screenshot({ path: `${OUT}/15-mobile-ready-top.png` })
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await sleep(200)
  await page.screenshot({ path: `${OUT}/16-mobile-ready-scrolled-bottom.png` })
  fs.writeFileSync(`${OUT}/mobile-ready-text.txt`, await textDump())

  await page.evaluate(() => window.scrollTo(0, 0))
  cs = await cutsceneLabel()
  if (cs && cs.includes('ON')) {
    await clickContains('CUTSCENE')
    await sleep(150)
  }
  await clickContains('VEND ')
  await sleep(200)
  await page.screenshot({ path: `${OUT}/17-mobile-vending-top.png` })
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await sleep(100)
  await page.screenshot({ path: `${OUT}/18-mobile-vending-scrolled-bottom.png` })
  await sleep(2500)
  await page.evaluate(() => window.scrollTo(0, 0))
  await sleep(150)
  await page.screenshot({ path: `${OUT}/19-mobile-settled-top.png` })
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await sleep(150)
  await page.screenshot({ path: `${OUT}/20-mobile-settled-scrolled-bottom.png` })
  fs.writeFileSync(`${OUT}/mobile-settled-text.txt`, await textDump())

  fs.writeFileSync(`${OUT}/errors.txt`, errors.join('\n') || '(none)')
  console.log('DONE. page errors:', errors.length)
  console.log(errors.join('\n'))
} finally {
  await browser.close()
}
