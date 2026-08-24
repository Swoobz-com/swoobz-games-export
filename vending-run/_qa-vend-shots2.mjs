// AUTOMAT QA round 2: 10-pack MAX vend (regrow fix), gold hunt, mobile viewport.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5283/'
const OUT = 'shots-vend-qa2'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EXE,
  headless: 'new',
  args: ['--autoplay-policy=no-user-gesture-required', '--window-size=1440,1000'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(700)

  const clickByText = async (needle, mode = 'exact') =>
    page.evaluate(
      ({ t, m }) => {
        const els = [...document.querySelectorAll('button')]
        const el = els.find((b) => {
          const txt = b.textContent.replace(/\s+/g, ' ').trim()
          return m === 'exact' ? txt === t : txt.startsWith(t)
        })
        if (el) {
          el.click()
          return true
        }
        return false
      },
      { t: needle, m: mode },
    )
  const bodyText = () => page.evaluate(() => document.body.innerText)

  // ── A: staggered 10-pack MAX vend, dense frames (regrow check late-vend) ──
  if (!(await clickByText('10 · MAX'))) throw new Error('MAX button not found')
  await sleep(150)
  if (!(await clickByText('VEND 10 PACK', 'prefix'))) throw new Error('VEND CTA not found')
  for (let i = 0; i < 14; i++) {
    await sleep(600)
    await page.screenshot({ path: `${OUT}/a-max-${String(i).padStart(2, '0')}.png` })
  }
  await sleep(1600)
  await page.screenshot({ path: `${OUT}/a-max-settled.png` })
  await clickByText('COLLECT')
  await sleep(400)

  // ── B: gold hunt on instant pace (10 packs → ~40% gold chance per vend) ──
  await clickByText('PACE · PACK BY PACK', 'prefix') // → ALL AT ONCE
  await sleep(150)
  let goldFound = false
  for (let round = 0; round < 20 && !goldFound; round++) {
    if (!(await clickByText('VEND 10 PACK', 'prefix'))) break
    await sleep(1300) // instant batch + hold + settle
    const txt = await bodyText()
    if (/\d GOLD/.test(txt)) {
      goldFound = true
      await page.screenshot({ path: `${OUT}/b-gold-settled.png` })
    }
    await clickByText('COLLECT')
    await sleep(350)
  }
  console.log('gold found:', goldFound)

  // ── C: one staggered vend to catch a GOLD mid-fall (only if B found gold
  //       fast — otherwise skip; the class cue is proven by B's chip) ──

  // ── D: mobile viewport (Pixel 7) ──
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 })
  await sleep(500)
  await page.screenshot({ path: `${OUT}/d-mobile-ready.png` })
  await clickByText('PACE · ALL AT ONCE', 'prefix') // back to staggered
  await sleep(150)
  await clickByText('5')
  await sleep(150)
  await clickByText('VEND 5 PACK', 'prefix')
  await sleep(2500)
  await page.screenshot({ path: `${OUT}/d-mobile-vending.png` })
  await sleep(3500)
  await page.screenshot({ path: `${OUT}/d-mobile-settled.png` })

  const finalTxt = await bodyText()
  fs.writeFileSync(`${OUT}/final-text.txt`, finalTxt)
  fs.writeFileSync(`${OUT}/errors.txt`, errors.join('\n') || '(none)')
  console.log('DONE. page errors:', errors.length)
} finally {
  await browser.close()
}
