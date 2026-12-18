// Brand-cohesion QA r6 (2026-09-02) — AUTOMAT side-console per-tier skin.
// Font census + em-dash/slop scan + wordmark check + product-reactive 10-point
// checklist (own overlay-diff) across 1440x900 and 393x852, all 3 tiers.
import puppeteer from 'puppeteer-core'
import { PNG } from 'pngjs'
import fs from 'fs'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE || 'http://localhost:5297'
const OUT = 'shots-brandqa-r6'
fs.mkdirSync(OUT, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const TIERS = ['TIDE', 'STORM', 'OBSIDIAN']
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 393, height: 852 },
]

const grabText = () => document && null // placeholder (real fn injected via page.evaluate)

async function grabTextNodes(page) {
  return page.evaluate(() => {
    const out = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let n
    while ((n = walker.nextNode())) {
      const t = n.textContent.trim()
      if (!t) continue
      const el = n.parentElement
      if (!el || el.closest('style,script')) continue
      const cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden') continue
      out.push({ t, font: cs.fontFamily.split(',')[0].replace(/"/g, ''), size: cs.fontSize })
    }
    return out
  })
}

const tells = [
  [/—|–/, 'em/en dash'],
  [/[\u2018\u2019\u201C\u201D]/, 'curly quote'],
  [/\b(seamless|unleash|elevate|stunning|vibrant|immersive|journey|epic|delve|crucial|pivotal|showcase|testament|landscape|boasts?)\b/i, 'AI slop word'],
  [/!{1}/, 'exclamation'],
  [/\b(simply|just|very|really|amazing|exciting)\b/i, 'filler/hype'],
  [/\b(WIN|JACKPOT|LUCKY|HOT|MEGA|MASSIVE|EPIC|LEGENDARY)\b/, 'casino vocab'],
]

async function rectOf(page, sel) {
  return page.evaluate((s) => {
    const e = document.querySelector(s)
    if (!e) return null
    const r = e.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  }, sel)
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--force-color-profile=srgb', '--force-device-scale-factor=1'],
})

const report = { fonts: {}, flags: [], wordmark: {}, rects: {}, screenshots: {}, chrome: {}, notes: [] }

try {
  for (const vp of VIEWPORTS) {
    for (const [ti, tier] of TIERS.entries()) {
      const page = await browser.newPage()
      await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: 1 })
      await page.goto(BASE, { waitUntil: 'networkidle0' })
      // skip opening
      await page.mouse.click(Math.floor(vp.width / 2), Math.floor(vp.height / 2))
      await wait(1600)
      for (let k = 0; k < ti; k++) {
        await page.keyboard.press('ArrowRight')
        await wait(1150)
      }
      const key = `${vp.name}-${tier}`
      await page.screenshot({ path: `${OUT}/${key}-ready.png`, fullPage: false })
      report.screenshots[key] = `${OUT}/${key}-ready.png`

      // font census + slop on ready state
      const readyText = await grabTextNodes(page)
      for (const it of readyText) {
        report.fonts[it.font] = (report.fonts[it.font] || 0) + 1
        for (const [re, label] of tells) if (re.test(it.t)) report.flags.push({ key, state: 'ready', tell: label, text: it.t, font: it.font })
      }

      // help modal
      const helpOk = await page.evaluate(() => {
        const el = document.querySelector('[aria-label="How it works"]')
        if (el) { el.click(); return true }
        return false
      })
      if (helpOk) {
        await wait(500)
        const helpText = await grabTextNodes(page)
        for (const it of helpText) {
          report.fonts[it.font] = (report.fonts[it.font] || 0) + 1
          for (const [re, label] of tells) if (re.test(it.t)) report.flags.push({ key, state: 'help', tell: label, text: it.t, font: it.font })
        }
        await page.screenshot({ path: `${OUT}/${key}-help.png` })
        await page.keyboard.press('Escape')
        await wait(400)
      }

      // settled state (vend then reveal)
      const vendOk = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find((e) => /^VEND/.test(e.textContent.trim()))
        if (btn) { btn.click(); return true }
        return false
      })
      if (vendOk) {
        await wait(5200)
        await page.evaluate(() => { document.querySelector('summary')?.click() })
        await wait(700)
        await page.screenshot({ path: `${OUT}/${key}-settled.png` })
        const settledText = await grabTextNodes(page)
        for (const it of settledText) {
          report.fonts[it.font] = (report.fonts[it.font] || 0) + 1
          for (const [re, label] of tells) if (re.test(it.t)) report.flags.push({ key, state: 'settled', tell: label, text: it.t, font: it.font })
        }
      } else {
        report.notes.push(`${key}: VEND button not found (state probe skipped)`)
      }

      // rect capture for skeleton diff + money anchors + chrome material check
      const selectors = vp.name === 'desktop'
        ? {
            console: '.vend-console',
            balrow: '.vend-console-balrow',
            balLabel: '.vend-console-ballabel',
            tot: '.vend-console-totals',
            cta: '.vend-console .vend-cta',
            keypad: '.vend-keypad',
            codepanel: '.vend-codepanel',
            key0: '.vend-console-key',
          }
        : {
            topstrip: '.vend-topstrip',
            topstripBal: '.vend-topstrip-bal',
            keypad: '.vend-keypad',
            codepanel: '.vend-codepanel',
          }
      report.rects[key] = {}
      for (const [name, sel] of Object.entries(selectors)) {
        report.rects[key][name] = await rectOf(page, sel)
      }

      // chrome material colour probe (background-color of console/keypad/codepanel)
      const materialProbe = await page.evaluate(() => {
        const grab = (sel) => {
          const e = document.querySelector(sel)
          if (!e) return null
          const cs = getComputedStyle(e)
          return { bg: cs.backgroundColor, border: cs.borderColor, boxShadow: cs.boxShadow.slice(0, 60) }
        }
        return {
          console: grab('.vend-console'),
          topstrip: grab('.vend-topstrip'),
          keypad: grab('.vend-keypad'),
          codepanel: grab('.vend-codepanel'),
          ledwell: grab('.vend-ledwell'),
          cta: grab('.vend-cta'),
        }
      })
      report.chrome[key] = materialProbe

      // wordmark canvas presence: header marquee band should be present + logo drawn
      const wm = await page.evaluate(() => {
        const canvases = [...document.querySelectorAll('canvas')]
        return canvases.map((c) => ({ w: c.width, h: c.height, id: c.id, cls: c.className }))
      })
      report.wordmark[key] = wm

      await page.close()
    }
  }
} finally {
  await browser.close()
}

fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2))
console.log('=== FONT CENSUS (all states, all tiers/viewports) ===')
console.log(JSON.stringify(report.fonts, null, 1))
console.log('=== FLAGS ===')
if (!report.flags.length) console.log('NONE')
for (const f of report.flags) console.log(`[${f.key}][${f.state}] (${f.tell}) [${f.font}] "${f.text}"`)
console.log('=== NOTES ===')
for (const n of report.notes) console.log(n)
console.log('=== CHROME MATERIAL (bg per surface per tier) ===')
for (const [key, c] of Object.entries(report.chrome)) {
  console.log(key, JSON.stringify(c))
}
console.log('=== RECTS (skeleton check) ===')
for (const [key, r] of Object.entries(report.rects)) {
  console.log(key, JSON.stringify(r))
}
console.log('done. report written to', `${OUT}/report.json`)
