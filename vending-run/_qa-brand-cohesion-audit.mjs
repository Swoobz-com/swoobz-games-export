// Brand-cohesion audit probe — AUTOMAT (fresh, port 5294). Screenshots only,
// no state mutation beyond normal play. Kills nothing but its own page.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const OUT = './shots-brand-cohesion-audit'
fs.mkdirSync(OUT, { recursive: true })

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

function log(...a) { console.log(...a) }

async function clickByText(page, text, tag = 'button') {
  return page.evaluate(
    (text, tag) => {
      const els = Array.from(document.querySelectorAll(tag))
      let el = els.find((e) => e.textContent.trim() === text)
      if (!el) el = els.find((e) => e.textContent.includes(text))
      if (el) { el.click(); return true }
      return false
    },
    text,
    tag,
  )
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--window-size=1280,900'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 900 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

  await page.goto('http://localhost:5294', { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 1500))
  await page.screenshot({ path: `${OUT}/01-idle-easy.png` })

  // Step to medium + hard via next-arrow to shoot all 3 machines' active panel.
  await clickByText(page, '▶')
  await new Promise((r) => setTimeout(r, 900))
  await page.screenshot({ path: `${OUT}/02-idle-medium.png` })
  await clickByText(page, '▶')
  await new Promise((r) => setTimeout(r, 900))
  await page.screenshot({ path: `${OUT}/03-idle-hard.png` })
  // back to easy
  await clickByText(page, '▶')
  await new Promise((r) => setTimeout(r, 900))

  // Help modal
  await clickByText(page, '?')
  await new Promise((r) => setTimeout(r, 400))
  await page.screenshot({ path: `${OUT}/04-help-modal.png` })
  await page.keyboard.press('Escape')
  await new Promise((r) => setTimeout(r, 300))

  // Cyan element census on the idle screen (computed style probe).
  const cyanCensus = await page.evaluate(() => {
    const hits = []
    document.querySelectorAll('*').forEach((el) => {
      const cs = getComputedStyle(el)
      const props = ['color', 'backgroundColor', 'borderColor', 'borderTopColor', 'borderLeftColor']
      for (const p of props) {
        const v = cs[p]
        if (v && v.includes('0, 240, 255')) {
          const r = el.getBoundingClientRect()
          if (r.width > 0 && r.height > 0) {
            hits.push({ tag: el.tagName, text: (el.textContent || '').trim().slice(0, 30), prop: p, x: Math.round(r.x), y: Math.round(r.y) })
          }
        }
      }
    })
    return hits
  })
  fs.writeFileSync(`${OUT}/cyan-census-idle.json`, JSON.stringify(cyanCensus, null, 2))
  log('cyan census (idle, DOM only, excludes canvas):', cyanCensus.length, 'elements')
  log(JSON.stringify(cyanCensus, null, 2))

  // VEND flow -> cutscene -> settled
  await clickByText(page, /VEND/i.test('') ? '' : '') // no-op placeholder
  const vendClicked = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'))
    const b = btns.find((x) => x.textContent.includes('VEND') && x.textContent.includes('PACK'))
    if (b) { b.click(); return true }
    return false
  })
  log('vend clicked:', vendClicked)
  await new Promise((r) => setTimeout(r, 1200))
  await page.screenshot({ path: `${OUT}/05-vending.png` })

  // Skip to reveal
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'))
    const b = btns.find((x) => x.textContent.includes('SKIP'))
    if (b) b.click()
  })
  await new Promise((r) => setTimeout(r, 1500))
  await page.screenshot({ path: `${OUT}/06-cutscene-or-settled.png` })

  // If cutscene showing cards, tap to continue / finish
  await page.evaluate(() => document.body.click())
  await new Promise((r) => setTimeout(r, 800))
  await page.screenshot({ path: `${OUT}/07-after-tap.png` })

  const bodyText = await page.evaluate(() => document.body.innerText)
  fs.writeFileSync(`${OUT}/body-text-dump.txt`, bodyText)

  fs.writeFileSync(`${OUT}/console-errors.json`, JSON.stringify(errors, null, 2))
  log('console/page errors:', errors.length)
  log(JSON.stringify(errors, null, 2))

  const title = await page.title()
  log('page title:', title)
} finally {
  await browser.close()
}
