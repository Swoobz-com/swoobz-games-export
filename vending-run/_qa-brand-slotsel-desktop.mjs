// Brand-cohesion QA — slot-pick feature, desktop 1280x900. Fresh probe, own
// port 5299. Screenshots + computed-style census only.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const OUT = './shots-brand-slotsel-desktop'
fs.mkdirSync(OUT, { recursive: true })
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

function log(...a) { console.log(...a) }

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

  await page.goto('http://localhost:5299', { waitUntil: 'networkidle0' })
  await new Promise((r) => setTimeout(r, 1500))
  await page.screenshot({ path: `${OUT}/01-ready-noselect.png` })

  // Locate slot cells (aria-label "Select slot A1" etc)
  const cellCount = await page.evaluate(() => document.querySelectorAll('button[aria-label^="Select slot "]').length)
  log('slot cell count:', cellCount)

  // Click 3 cells: A1, A2, C4
  async function clickSlot(code) {
    return page.evaluate((code) => {
      const btn = Array.from(document.querySelectorAll('button[aria-label^="Select slot "]'))
        .find((b) => b.getAttribute('aria-label') === `Select slot ${code}`)
      if (btn) { btn.click(); return true }
      return false
    }, code)
  }
  log('click A1:', await clickSlot('A1'))
  await new Promise((r) => setTimeout(r, 150))
  log('click A2:', await clickSlot('A2'))
  await new Promise((r) => setTimeout(r, 150))
  log('click C4:', await clickSlot('C4'))
  await new Promise((r) => setTimeout(r, 900)) // let bloom finish, only breathe remains
  await page.screenshot({ path: `${OUT}/02-ready-3selected.png` })

  // ---- Cyan census: full page computed-style probe (DOM only, canvas excluded) ----
  const cyanCensus = await page.evaluate(() => {
    const hits = []
    document.querySelectorAll('*').forEach((el) => {
      const cs = getComputedStyle(el)
      const props = ['color', 'backgroundColor', 'borderColor', 'borderTopColor', 'borderLeftColor', 'boxShadow']
      for (const p of props) {
        const v = cs[p]
        if (v && (v.includes('0, 240, 255') || v.includes('#00F0FF') || v.includes('00f0ff'))) {
          const r = el.getBoundingClientRect()
          if (r.width > 0 && r.height > 0) {
            hits.push({
              tag: el.tagName,
              cls: el.className && el.className.toString().slice(0, 40),
              aria: el.getAttribute('aria-label'),
              text: (el.textContent || '').trim().slice(0, 30),
              prop: p,
              x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
            })
          }
        }
      }
    })
    return hits
  })
  fs.writeFileSync(`${OUT}/cyan-census-3selected.json`, JSON.stringify(cyanCensus, null, 2))
  log('cyan census (3 slots selected):', cyanCensus.length, 'elements')
  log(JSON.stringify(cyanCensus, null, 2))

  // ---- Typography probe on hint line + code tags ----
  const typo = await page.evaluate(() => {
    const out = {}
    const hint = Array.from(document.querySelectorAll('span')).find((s) => s.textContent.includes('PICK YOUR SLOTS'))
    if (hint) {
      const cs = getComputedStyle(hint)
      out.hintLabel = { fontFamily: cs.fontFamily, fontSize: cs.fontSize, letterSpacing: cs.letterSpacing, textContent: hint.textContent }
    }
    const selCount = Array.from(document.querySelectorAll('span')).find((s) => /SELECTED/.test(s.textContent))
    if (selCount) {
      const cs = getComputedStyle(selCount)
      out.selectedCount = { fontFamily: cs.fontFamily, fontSize: cs.fontSize, color: cs.color, fontWeight: cs.fontWeight, textContent: selCount.textContent }
    }
    const clearBtn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent.trim() === 'CLEAR')
    if (clearBtn) {
      const cs = getComputedStyle(clearBtn)
      out.clearBtn = { fontFamily: cs.fontFamily, fontSize: cs.fontSize, color: cs.color, border: cs.border }
    }
    const tag = document.querySelector('.vend-slot-tag')
    if (tag) {
      const cs = getComputedStyle(tag)
      out.codeTag = { fontFamily: cs.fontFamily, fontSize: cs.fontSize, letterSpacing: cs.letterSpacing, fontWeight: cs.fontWeight, textContent: tag.textContent }
    }
    return out
  })
  fs.writeFileSync(`${OUT}/typography-probe.json`, JSON.stringify(typo, null, 2))
  log('typography probe:', JSON.stringify(typo, null, 2))

  // ---- Phase-lock probe: two selected cells' animation-delay ----
  const phaseLock = await page.evaluate(() => {
    const glows = Array.from(document.querySelectorAll('.vend-slot-glow'))
    return glows.map((g) => {
      const cs = getComputedStyle(g)
      return { animationDelay: cs.animationDelay, animationDuration: cs.animationDuration, opacity: cs.opacity }
    })
  })
  fs.writeFileSync(`${OUT}/phase-lock-probe.json`, JSON.stringify(phaseLock, null, 2))
  log('phase-lock probe (all selected glow spans):', JSON.stringify(phaseLock, null, 2))

  // ---- Material register probe: cell bg/border vs machine plaque tokens ----
  const material = await page.evaluate(() => {
    const cell = Array.from(document.querySelectorAll('button[aria-label^="Select slot "]'))
      .find((b) => b.getAttribute('aria-pressed') === 'true')
    if (!cell) return null
    const cs = getComputedStyle(cell)
    return { background: cs.backgroundColor, border: cs.border, borderRadius: cs.borderRadius, boxShadow: cs.boxShadow }
  })
  fs.writeFileSync(`${OUT}/material-probe.json`, JSON.stringify(material, null, 2))
  log('material probe (a selected cell):', JSON.stringify(material, null, 2))

  // ---- Wordmark / RTP / play-safe line unobstructed check ----
  const bodyText = await page.evaluate(() => document.body.innerText)
  fs.writeFileSync(`${OUT}/body-text-dump.txt`, bodyText)
  const hasRTP = /RTP|96\.50/i.test(bodyText)
  const hasPlaySafe = /play\s*safe|18\+|responsib/i.test(bodyText)
  log('body text has RTP mention:', hasRTP, ' has play-safe mention:', hasPlaySafe)

  // Screenshot the header/footer zone specifically (top of stage + bottom of page)
  await page.screenshot({ path: `${OUT}/03-fullpage.png`, fullPage: true })

  // ---- CLEAR chip test ----
  await page.evaluate(() => {
    const clearBtn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent.trim() === 'CLEAR')
    if (clearBtn) clearBtn.click()
  })
  await new Promise((r) => setTimeout(r, 300))
  await page.screenshot({ path: `${OUT}/04-after-clear.png` })

  // ---- Dropdown popup material check (probe 6) ----
  const dropdownStyles = await page.evaluate(() => {
    const selects = Array.from(document.querySelectorAll('select'))
    return selects.map((s) => {
      const cs = getComputedStyle(s)
      const opt = s.querySelector('option')
      const ocs = opt ? getComputedStyle(opt) : null
      return {
        colorScheme: cs.colorScheme,
        selectBg: cs.backgroundColor,
        optionStyleAttr: opt ? opt.getAttribute('style') : null,
      }
    })
  })
  fs.writeFileSync(`${OUT}/dropdown-probe.json`, JSON.stringify(dropdownStyles, null, 2))
  log('dropdown probe:', JSON.stringify(dropdownStyles, null, 2))

  fs.writeFileSync(`${OUT}/console-errors.json`, JSON.stringify(errors, null, 2))
  log('console/page errors:', errors.length, JSON.stringify(errors))
} finally {
  await browser.close()
}
