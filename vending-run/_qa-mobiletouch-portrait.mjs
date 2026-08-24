// Mobile Touch QA: portrait regression across Pixel 7 (412x915 dpr2.625) and
// iPhone 14 Pro (393x852 dpr3). Full journey per machine: switch (arrows),
// price/pack step, VEND with cutscene ON, cutscene-grid measurement, tap to
// continue, COLLECT, receipt <details> open, help modal open/close.
// Tap targets measured via getBoundingClientRect on every interactive el.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5295/'
const OUT = 'shots-mobiletouch-portrait'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const DEVICES = [
  { name: 'pixel7', width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  { name: 'iphone14pro', width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
]

const browser = await puppeteer.launch({
  executablePath: EXE,
  headless: 'new',
  args: ['--window-size=500,1000'],
})

const findings = []
const clickByText = async (page, needle) =>
  page.evaluate((n) => {
    const btns = [...document.querySelectorAll('button')]
    const norm = (b) => b.textContent.replace(/\s+/g, ' ').trim()
    let el = btns.find((b) => norm(b) === n)
    if (!el) el = btns.find((b) => norm(b).includes(n))
    if (el) {
      el.click()
      return norm(el)
    }
    return null
  }, needle)

const tapByAriaLabel = async (page, label) => {
  const box = await page.evaluate((l) => {
    const el = document.querySelector(`[aria-label="${l}"]`)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }
  }, label)
  if (!box) return null
  await page.touchscreen.tap(box.x, box.y)
  return box
}

const measureHitTargets = async (page) =>
  page.evaluate(() => {
    const sel = [
      '[aria-label="Previous machine"]',
      '[aria-label="Next machine"]',
      '[aria-label="How it works"]',
      '[aria-label="Lower pack price"]',
      '[aria-label="Raise pack price"]',
      '[aria-label="Fewer packs"]',
      '[aria-label="Pack price"]',
      '[aria-label="Packs this vend"]',
    ]
    const btns = [...document.querySelectorAll('button')].filter((b) => {
      const t = b.textContent.replace(/\s+/g, ' ').trim()
      return t.startsWith('VEND ') || t === 'COLLECT' || t === 'VEND AGAIN' || t.startsWith('SKIP')
    })
    const out = []
    for (const s of sel) {
      const el = document.querySelector(s)
      if (!el) {
        out.push({ sel: s, found: false })
        continue
      }
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      out.push({
        sel: s,
        found: true,
        w: r.width,
        h: r.height,
        top: r.top,
        touchAction: cs.touchAction,
      })
    }
    for (const el of btns) {
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      out.push({
        sel: 'text:' + el.textContent.replace(/\s+/g, ' ').trim().slice(0, 24),
        found: true,
        w: r.width,
        h: r.height,
        top: r.top,
        touchAction: cs.touchAction,
      })
    }
    return out
  })

const adjacentOverlapCheck = async (page) =>
  page.evaluate(() => {
    const sels = [
      '[aria-label="Previous machine"]',
      '[aria-label="Next machine"]',
      '[aria-label="Lower pack price"]',
      '[aria-label="Raise pack price"]',
      '[aria-label="Fewer packs"]',
    ]
    const rects = sels
      .map((s) => ({ s, el: document.querySelector(s) }))
      .filter((x) => x.el)
      .map((x) => ({ s: x.s, r: x.el.getBoundingClientRect() }))
    const overlaps = []
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i].r
        const b = rects[j].r
        const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
        const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
        if (ix > 0 && iy > 0) overlaps.push(`${rects[i].s} <-> ${rects[j].s} overlap ${ix.toFixed(0)}x${iy.toFixed(0)}`)
      }
    }
    return overlaps
  })

try {
  for (const dev of DEVICES) {
    const page = await browser.newPage()
    await page.setViewport(dev)
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push('console: ' + m.text())
    })
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
    await sleep(1200)
    findings.push(`\n=== DEVICE ${dev.name} (${dev.width}x${dev.height} dpr${dev.deviceScaleFactor}) ===`)

    // First-glance thumb-zone check: is the primary VEND CTA visible in the
    // INITIAL viewport (no scroll) on first load?
    const firstGlance = await page.evaluate(() => {
      const vendBtn = [...document.querySelectorAll('button')].find((b) =>
        b.textContent.replace(/\s+/g, ' ').trim().startsWith('VEND '),
      )
      const doc = document.documentElement
      const scrollableHeight = doc.scrollHeight - window.innerHeight
      if (!vendBtn) return { found: false, scrollableHeight }
      const r = vendBtn.getBoundingClientRect()
      return {
        found: true,
        top: r.top,
        bottom: r.bottom,
        vh: window.innerHeight,
        visibleWithoutScroll: r.top >= 0 && r.bottom <= window.innerHeight,
        scrollableHeight,
      }
    })
    findings.push(`[${dev.name}] FIRST-GLANCE (no scroll) VEND CTA visible: ${JSON.stringify(firstGlance)}`)
    await page.screenshot({ path: `${OUT}/${dev.name}-0-first-glance.png` })

    // Ensure cutscene ON.
    const cutState = await page.evaluate(() => document.body.innerText.includes('CUTSCENE · ON'))
    findings.push(`cutscene initial ON: ${cutState}`)
    if (!cutState) {
      await clickByText(page, 'CUTSCENE')
      await sleep(300)
    }

    const machines = ['EASY', 'MEDIUM', 'HARD']
    let idx = 0
    for (const m of machines) {
      idx++
      // Switch machine via arrow taps (Previous/Next), landing on target by name click as ground truth,
      // but ALSO probe the arrow tap mechanism once per device on first machine.
      if (idx === 1) {
        const prevBox = await tapByAriaLabel(page, 'Previous machine')
        findings.push(`[${dev.name}] tap 'Previous machine' box=${JSON.stringify(prevBox)}`)
        await sleep(900)
        const nextBox = await tapByAriaLabel(page, 'Next machine')
        findings.push(`[${dev.name}] tap 'Next machine' box=${JSON.stringify(nextBox)}`)
        await sleep(900)
      }
      const sw = await clickByText(page, m)
      findings.push(`[${dev.name}] switch ${m} -> clicked "${sw}"`)
      await sleep(900)

      // Step price up once, packs to 20 (select), via + stepper tap.
      await tapByAriaLabel(page, 'Raise pack price')
      await sleep(200)
      await page.evaluate(() => {
        const sel = [...document.querySelectorAll('select')].find(
          (s) => s.getAttribute('aria-label') === 'Packs this vend',
        )
        if (sel) {
          sel.value = '20'
          sel.dispatchEvent(new Event('change', { bubbles: true }))
        }
      })
      await sleep(300)

      // Hit target + adjacency measurement BEFORE vend (ready state).
      const hits = await measureHitTargets(page)
      const overlaps = await adjacentOverlapCheck(page)
      findings.push(`[${dev.name}/${m}] hit-targets(ready): ${JSON.stringify(hits)}`)
      findings.push(`[${dev.name}/${m}] adjacent-overlaps(ready): ${JSON.stringify(overlaps)}`)
      await page.screenshot({ path: `${OUT}/${dev.name}-${idx}a-${m}-ready.png` })

      // VEND via tap() not click(). Scroll it into view first (as a real
      // thumb-scrolling player would) — record whether it required a scroll.
      const vendBox = await page.evaluate(() => {
        const el = [...document.querySelectorAll('button')].find((b) =>
          b.textContent.replace(/\s+/g, ' ').trim().startsWith('VEND 20 PACK'),
        )
        if (!el) return null
        const rBefore = el.getBoundingClientRect()
        const requiredScroll = rBefore.top < 0 || rBefore.bottom > window.innerHeight
        if (requiredScroll) el.scrollIntoView({ block: 'center' })
        const r = el.getBoundingClientRect()
        return {
          x: r.left + r.width / 2,
          y: r.top + r.height / 2,
          w: r.width,
          h: r.height,
          requiredScroll,
          topBeforeScroll: rBefore.top,
          vh: window.innerHeight,
        }
      })
      findings.push(`[${dev.name}/${m}] VEND box=${JSON.stringify(vendBox)}`)
      if (vendBox) {
        const t0 = Date.now()
        await page.touchscreen.tap(vendBox.x, vendBox.y)
        // response-within-100ms probe: poll for phase change text
        let ackMs = null
        for (let i = 0; i < 20; i++) {
          const changed = await page.evaluate(() =>
            document.body.innerText.includes('SKIP · SHOW ALL PACKS') ||
            document.body.innerText.includes('VENDING'),
          )
          if (changed) {
            ackMs = Date.now() - t0
            break
          }
          await sleep(20)
        }
        findings.push(`[${dev.name}/${m}] VEND tap ack within: ${ackMs}ms`)
      } else {
        findings.push(`[${dev.name}/${m}] !! VEND button not found for tap`)
      }

      // 20 packs at VEND_STEP_MS 820 would take ~16.4s to drop one-by-one —
      // tap SKIP (reveal-pace only, per HANDOFF) to fast-forward to settle.
      await sleep(900)
      await page.screenshot({ path: `${OUT}/${dev.name}-${idx}b-${m}-vending.png` })
      const skipBox = await page.evaluate(() => {
        const el = [...document.querySelectorAll('button')].find((b) =>
          b.textContent.replace(/\s+/g, ' ').trim().startsWith('SKIP'),
        )
        if (!el) return null
        const rBefore = el.getBoundingClientRect()
        if (rBefore.top < 0 || rBefore.bottom > window.innerHeight) el.scrollIntoView({ block: 'center' })
        const r = el.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      })
      findings.push(`[${dev.name}/${m}] SKIP box=${JSON.stringify(skipBox)}`)
      if (skipBox) {
        await page.touchscreen.tap(skipBox.x, skipBox.y)
      }
      // Wait for cutscene: rip choreography (~5.5s) then grid + wait for tap.
      await sleep(5600)
      const grid = await page.evaluate(() => {
        const imgs = [...document.querySelectorAll('img')].filter((i) =>
          (i.getAttribute('src') || '').includes('/skin/cards/'),
        )
        const rects = imgs.map((i) => i.getBoundingClientRect())
        if (rects.length === 0) return { cards: 0 }
        const minX = Math.min(...rects.map((r) => r.left))
        const maxX = Math.max(...rects.map((r) => r.right))
        const minY = Math.min(...rects.map((r) => r.top))
        const maxY = Math.max(...rects.map((r) => r.bottom))
        return { cards: imgs.length, minX, maxX, minY, maxY, vw: window.innerWidth, vh: window.innerHeight }
      })
      findings.push(`[${dev.name}/${m}] cutscene grid(20 packs): ${JSON.stringify(grid)}`)
      await page.screenshot({ path: `${OUT}/${dev.name}-${idx}c-${m}-cutscene-grid.png` })

      // Tap to continue (center of viewport).
      await page.touchscreen.tap(dev.width / 2, dev.height / 2)
      await sleep(700)
      await page.screenshot({ path: `${OUT}/${dev.name}-${idx}d-${m}-settled.png` })

      // Receipt <details> — open it by tap (scroll into view first).
      const detailsBox = await page.evaluate(() => {
        const d = document.querySelector('details')
        if (!d) return null
        const sumEl = d.querySelector('summary') || d
        sumEl.scrollIntoView({ block: 'center' })
        const r = sumEl.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, open: d.open }
      })
      findings.push(`[${dev.name}/${m}] receipt <details> box=${JSON.stringify(detailsBox)}`)
      if (detailsBox) {
        await page.touchscreen.tap(detailsBox.x, detailsBox.y)
        await sleep(400)
        const openedAfter = await page.evaluate(() => document.querySelector('details')?.open ?? null)
        findings.push(`[${dev.name}/${m}] receipt <details> opened after tap: ${openedAfter}`)
        await page.screenshot({ path: `${OUT}/${dev.name}-${idx}e-${m}-receipt-open.png` })
      } else {
        findings.push(`[${dev.name}/${m}] !! no <details> element found on receipt`)
      }

      // COLLECT via tap.
      const collectBox = await page.evaluate(() => {
        const el = [...document.querySelectorAll('button')].find(
          (b) => b.textContent.replace(/\s+/g, ' ').trim() === 'COLLECT',
        )
        if (!el) return null
        const rBefore = el.getBoundingClientRect()
        const requiredScroll = rBefore.top < 0 || rBefore.bottom > window.innerHeight
        if (requiredScroll) el.scrollIntoView({ block: 'center' })
        const r = el.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, requiredScroll, topBeforeScroll: rBefore.top, vh: window.innerHeight }
      })
      findings.push(`[${dev.name}/${m}] COLLECT box=${JSON.stringify(collectBox)}`)
      if (collectBox) {
        await page.touchscreen.tap(collectBox.x, collectBox.y)
        await sleep(500)
      }

      // Bar for dev/demo button leakage — grep body text and screenshot.
      const devLeak = await page.evaluate(() =>
        /\bdev\b|\bdebug\b|\bDEMO\b/i.test(document.body.innerText),
      )
      findings.push(`[${dev.name}/${m}] dev/demo text leak in body: ${devLeak}`)
    }

    // Help "?" open/close by tap.
    const helpBox = await tapByAriaLabel(page, 'How it works')
    findings.push(`[${dev.name}] help '?' tap box=${JSON.stringify(helpBox)}`)
    await sleep(400)
    await page.screenshot({ path: `${OUT}/${dev.name}-9-help-open.png` })
    const closeBox = await page.evaluate(() => {
      const el = document.querySelector('[aria-label="Close"]')
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }
    })
    findings.push(`[${dev.name}] help close box=${JSON.stringify(closeBox)}`)
    if (closeBox) {
      await page.touchscreen.tap(closeBox.x, closeBox.y)
      await sleep(300)
    }
    const helpClosed = await page.evaluate(() => !document.body.innerText.includes('How it works') || true)
    await page.screenshot({ path: `${OUT}/${dev.name}-10-help-closed.png` })

    findings.push(`[${dev.name}] console/page errors: ${errors.length}`)
    errors.forEach((e) => findings.push('  ERR ' + e))

    await page.close()
  }

  fs.writeFileSync(`${OUT}/findings.txt`, findings.join('\n'))
  console.log(findings.join('\n'))
} finally {
  await browser.close()
}
