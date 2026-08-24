// Mobile Touch QA: LANDSCAPE 915x412 (Pixel 7 rotated) and 852x393 (iPhone 14
// Pro rotated) — first landscape run ever for AUTOMAT. Full round on EASY and
// HARD: stage+panel layout, no vertical cutoff of VEND CTA, cutscene-grid fit,
// settled panel reachable, help-modal scroll.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5295/'
const OUT = 'shots-mobiletouch-landscape'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const DEVICES = [
  { name: 'pixel7-landscape', width: 915, height: 412, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, isLandscape: true },
  { name: 'iphone14pro-landscape', width: 852, height: 393, deviceScaleFactor: 3, isMobile: true, hasTouch: true, isLandscape: true },
]

const browser = await puppeteer.launch({
  executablePath: EXE,
  headless: 'new',
  args: ['--window-size=1000,600'],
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

const tapByAriaLabel = async (page, label, scrollFirst = true) => {
  const box = await page.evaluate(
    (l, doScroll) => {
      const el = document.querySelector(`[aria-label="${l}"]`)
      if (!el) return null
      const rBefore = el.getBoundingClientRect()
      const requiredScroll = rBefore.top < 0 || rBefore.bottom > window.innerHeight
      if (doScroll && requiredScroll) el.scrollIntoView({ block: 'center' })
      const r = el.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, requiredScroll }
    },
    label,
    scrollFirst,
  )
  if (!box) return null
  await page.touchscreen.tap(box.x, box.y)
  return box
}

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

    // Layout snapshot: is this single-column (media query <=940px) even
    // though the viewport is WIDE (915) but SHORT (412)? Media query is
    // width-only, so it will still stack -> check.
    const layout = await page.evaluate(() => {
      const shell = document.querySelector('.vend-shell')
      const cs = shell ? getComputedStyle(shell) : null
      return {
        shellGridTemplateColumns: cs?.gridTemplateColumns ?? null,
        docScrollHeight: document.documentElement.scrollHeight,
        vw: window.innerWidth,
        vh: window.innerHeight,
        mqMatches940: window.matchMedia('(max-width: 940px)').matches,
      }
    })
    findings.push(`[${dev.name}] layout snapshot: ${JSON.stringify(layout)}`)
    await page.screenshot({ path: `${OUT}/${dev.name}-0-first-glance.png` })

    // First-glance: is VEND CTA visible without scroll?
    const firstGlance = await page.evaluate(() => {
      const vendBtn = [...document.querySelectorAll('button')].find((b) =>
        b.textContent.replace(/\s+/g, ' ').trim().startsWith('VEND '),
      )
      if (!vendBtn) return { found: false }
      const r = vendBtn.getBoundingClientRect()
      return {
        found: true,
        top: r.top,
        bottom: r.bottom,
        vh: window.innerHeight,
        visibleWithoutScroll: r.top >= 0 && r.bottom <= window.innerHeight,
      }
    })
    findings.push(`[${dev.name}] FIRST-GLANCE VEND CTA: ${JSON.stringify(firstGlance)}`)

    // Is any part of the turntable / VEND CTA vertically CUT OFF (i.e.
    // content taller than a single screen with NO scroll possible — check
    // overflow is actually scrollable, not clipped by overflow:hidden).
    const clipCheck = await page.evaluate(() => {
      const root = document.body.firstElementChild // the outer div has overflow:hidden
      const cs = root ? getComputedStyle(root) : null
      return {
        rootOverflow: cs?.overflow,
        rootScrollHeight: root?.scrollHeight,
        rootClientHeight: root?.clientHeight,
        bodyOverflowY: getComputedStyle(document.body).overflowY,
        htmlOverflowY: getComputedStyle(document.documentElement).overflowY,
      }
    })
    findings.push(`[${dev.name}] clip/overflow check: ${JSON.stringify(clipCheck)}`)

    const machines = ['EASY', 'HARD']
    let idx = 0
    for (const m of machines) {
      idx++
      const sw = await clickByText(page, m)
      findings.push(`[${dev.name}] switch ${m} -> clicked "${sw}"`)
      await sleep(900)
      await page.screenshot({ path: `${OUT}/${dev.name}-${idx}a-${m}-ready.png` })

      // Set 20 packs.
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

      // VEND via tap (scroll into view first — record whether scroll needed).
      const vendBox = await page.evaluate(() => {
        const el = [...document.querySelectorAll('button')].find((b) =>
          b.textContent.replace(/\s+/g, ' ').trim().startsWith('VEND 20 PACK'),
        )
        if (!el) return null
        const rBefore = el.getBoundingClientRect()
        const requiredScroll = rBefore.top < 0 || rBefore.bottom > window.innerHeight
        if (requiredScroll) el.scrollIntoView({ block: 'center' })
        const r = el.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, requiredScroll, topBeforeScroll: rBefore.top, vh: window.innerHeight }
      })
      findings.push(`[${dev.name}/${m}] VEND box=${JSON.stringify(vendBox)}`)
      if (vendBox) {
        const t0 = Date.now()
        await page.touchscreen.tap(vendBox.x, vendBox.y)
        let ackMs = null
        for (let i = 0; i < 20; i++) {
          const changed = await page.evaluate(() =>
            document.body.innerText.includes('SKIP') || document.body.innerText.includes('VENDING'),
          )
          if (changed) {
            ackMs = Date.now() - t0
            break
          }
          await sleep(20)
        }
        findings.push(`[${dev.name}/${m}] VEND tap ack within: ${ackMs}ms`)
      } else {
        findings.push(`[${dev.name}/${m}] !! VEND button not found/tappable`)
      }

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
      if (skipBox) await page.touchscreen.tap(skipBox.x, skipBox.y)
      findings.push(`[${dev.name}/${m}] SKIP box=${JSON.stringify(skipBox)}`)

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

      await page.touchscreen.tap(dev.width / 2, dev.height / 2)
      await sleep(700)
      await page.screenshot({ path: `${OUT}/${dev.name}-${idx}d-${m}-settled.png` })

      // Settled panel / COLLECT reachability.
      const collectBox = await page.evaluate(() => {
        const el = [...document.querySelectorAll('button')].find(
          (b) => b.textContent.replace(/\s+/g, ' ').trim() === 'COLLECT',
        )
        if (!el) return null
        const rBefore = el.getBoundingClientRect()
        const requiredScroll = rBefore.top < 0 || rBefore.bottom > window.innerHeight
        return {
          found: true,
          top: rBefore.top,
          bottom: rBefore.bottom,
          vh: window.innerHeight,
          requiredScroll,
          vCenterPct: ((rBefore.top + rBefore.bottom) / 2 / window.innerHeight) * 100,
        }
      })
      findings.push(`[${dev.name}/${m}] COLLECT reachability: ${JSON.stringify(collectBox)}`)
      if (collectBox?.requiredScroll) {
        await page.evaluate(() => {
          const el = [...document.querySelectorAll('button')].find(
            (b) => b.textContent.replace(/\s+/g, ' ').trim() === 'COLLECT',
          )
          el?.scrollIntoView({ block: 'center' })
        })
        await sleep(200)
      }
      const collectBoxAfter = await page.evaluate(() => {
        const el = [...document.querySelectorAll('button')].find(
          (b) => b.textContent.replace(/\s+/g, ' ').trim() === 'COLLECT',
        )
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      })
      if (collectBoxAfter) {
        await page.touchscreen.tap(collectBoxAfter.x, collectBoxAfter.y)
        await sleep(400)
      }

      const devLeak = await page.evaluate(() => /\bdev\b|\bdebug\b|\bDEMO\b/i.test(document.body.innerText))
      findings.push(`[${dev.name}/${m}] dev/demo text leak: ${devLeak}`)
    }

    // Help modal open + scroll check in landscape (short viewport).
    await page.evaluate(() => window.scrollTo(0, 0))
    await sleep(200)
    const helpBox = await tapByAriaLabel(page, 'How it works')
    findings.push(`[${dev.name}] help '?' tap box=${JSON.stringify(helpBox)}`)
    await sleep(400)
    await page.screenshot({ path: `${OUT}/${dev.name}-9-help-open.png` })
    const helpScroll = await page.evaluate(() => {
      const card = [...document.querySelectorAll('*')].find(
        (el) => el.textContent?.trim().startsWith('HOW IT WORKS') && el.tagName !== 'BODY',
      )
      // find nearest scrollable ancestor card
      let node = document.querySelector('[aria-label="Close"]')?.closest('div')
      let scrollable = null
      while (node) {
        const cs = getComputedStyle(node)
        if (cs.overflowY === 'auto' || cs.overflowY === 'scroll') {
          scrollable = node
          break
        }
        node = node.parentElement
      }
      if (!scrollable) return { found: false }
      return {
        found: true,
        scrollHeight: scrollable.scrollHeight,
        clientHeight: scrollable.clientHeight,
        needsScroll: scrollable.scrollHeight > scrollable.clientHeight,
        maxHeight: getComputedStyle(scrollable).maxHeight,
      }
    })
    findings.push(`[${dev.name}] help modal scroll check: ${JSON.stringify(helpScroll)}`)
    // Try to scroll the help modal to bottom by wheel/touch drag and confirm content moves.
    if (helpScroll.found && helpScroll.needsScroll) {
      const before = await page.evaluate(() => {
        let node = document.querySelector('[aria-label="Close"]')?.closest('div')
        while (node && getComputedStyle(node).overflowY !== 'auto' && getComputedStyle(node).overflowY !== 'scroll')
          node = node.parentElement
        return node?.scrollTop ?? null
      })
      await page.evaluate(() => {
        let node = document.querySelector('[aria-label="Close"]')?.closest('div')
        while (node && getComputedStyle(node).overflowY !== 'auto' && getComputedStyle(node).overflowY !== 'scroll')
          node = node.parentElement
        if (node) node.scrollTop = node.scrollHeight
      })
      await sleep(200)
      const after = await page.evaluate(() => {
        let node = document.querySelector('[aria-label="Close"]')?.closest('div')
        while (node && getComputedStyle(node).overflowY !== 'auto' && getComputedStyle(node).overflowY !== 'scroll')
          node = node.parentElement
        return node?.scrollTop ?? null
      })
      findings.push(`[${dev.name}] help modal scrollTop before/after: ${before} -> ${after}`)
      await page.screenshot({ path: `${OUT}/${dev.name}-9b-help-scrolled.png` })
    }
    const closeBox = await page.evaluate(() => {
      const el = document.querySelector('[aria-label="Close"]')
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    })
    if (closeBox) {
      await page.touchscreen.tap(closeBox.x, closeBox.y)
      await sleep(300)
    }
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
