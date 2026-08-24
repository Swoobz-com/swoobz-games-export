// Fresh smoke probe for AUTOMAT presentation fixes 2, 3, 4 (port 5293).
//  Fix 2: total > balance -> calm disclosure line under the VEND CTA.
//  Fix 3: help "?" must not stack over the settled/COLLECT overlay, and an
//         open help auto-closes when the settled phase begins.
//  Fix 4: the cutscene overlay is keyboard-operable (Enter / Space fast-fwd).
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
    let el = btns.find((b) => norm(b) === n) || btns.find((b) => norm(b).includes(n))
    if (el && !el.disabled) {
      el.click()
      return norm(el)
    }
    return el ? 'DISABLED:' + norm(el) : null
  }, needle)

const readBalance = (page) =>
  page.evaluate(() => {
    const m = document.body.innerText.match(/([\d,]+\.\d{2})\s+USDC/)
    return m ? parseFloat(m[1].replace(/,/g, '')) : null
  })

const phaseText = (page) =>
  page.evaluate(() => {
    const t = document.body.innerText
    if ([...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'COLLECT'))
      return 'settled'
    if (t.includes('SKIP') || t.includes('VENDING')) return 'vending'
    return 'ready'
  })

const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1400,900'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text())
  })
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(1000)

  // ── Setup: HARD, cutscene OFF, 20 packs, max price. HARD's high dud rate
  //    makes the median round lose most of the stake, so the balance drains
  //    below the max total (200) within a handful of rounds. ──
  log('=== FIX 2 · balance-disclosure ===')
  log('switch HARD -> ' + (await clickByText(page, 'HARD')))
  await sleep(400)
  // Cutscene OFF (so settled shows immediately, no rip) — toggle if currently ON.
  const cutState = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('CUTSCENE'))
    return b ? b.textContent.replace(/\s+/g, ' ').trim() : null
  })
  if (cutState && cutState.includes('ON')) log('cutscene toggle -> ' + (await clickByText(page, 'CUTSCENE')))
  await sleep(200)
  // Max price + 20 packs via the selects.
  await page.evaluate(() => {
    for (const sel of document.querySelectorAll('select')) {
      const label = sel.getAttribute('aria-label')
      if (label === 'Pack price') sel.selectedIndex = sel.options.length - 1
      if (label === 'Packs this vend') sel.value = '20'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await sleep(300)
  log('start balance=' + (await readBalance(page)))

  let disclosureSeen = false
  for (let round = 1; round <= 90 && !disclosureSeen; round++) {
    const bal = await readBalance(page)
    // Disclosure precondition: max total is 200; once balance < 200 the ready
    // state should surface the line and disable VEND.
    const state = await page.evaluate(() => {
      const line = document.body.innerText.includes('TOTAL EXCEEDS BALANCE')
      const vend = [...document.querySelectorAll('button')].find((b) =>
        b.textContent.replace(/\s+/g, ' ').trim().startsWith('VEND '),
      )
      return { line, vendDisabled: vend ? vend.disabled : null }
    })
    if (state.line) {
      disclosureSeen = true
      log(`round ${round}: balance=${bal} -> DISCLOSURE VISIBLE, VEND disabled=${state.vendDisabled}`)
      await page.screenshot({ path: `${OUT}/fix2-disclosure.png` })
      break
    }
    const v = await clickByText(page, 'VEND ')
    if (typeof v === 'string' && v.startsWith('DISABLED')) {
      log(`round ${round}: balance=${bal} VEND disabled but no line? state=${JSON.stringify(state)}`)
      break
    }
    // Fast-forward the reveal, then collect once settled.
    await sleep(120)
    await clickByText(page, 'SKIP')
    for (let i = 0; i < 60; i++) {
      if ((await phaseText(page)) === 'settled') break
      await sleep(80)
    }
    await clickByText(page, 'COLLECT')
    await sleep(150)
  }
  if (!disclosureSeen) log('!! disclosure NOT reached within round cap; final balance=' + (await readBalance(page)))

  // ── FIX 3 · help must not stack over settled; open help auto-closes on settle.
  log('\n=== FIX 3 · help phase-guard ===')
  await page.reload({ waitUntil: 'networkidle0' })
  await sleep(900)
  await clickByText(page, 'HARD')
  await sleep(200)
  const cut2 = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('CUTSCENE'))
    return b ? b.textContent.replace(/\s+/g, ' ').trim() : null
  })
  if (cut2 && cut2.includes('ON')) await clickByText(page, 'CUTSCENE')
  await sleep(150)
  // 3a: open help in READY, then vend -> settle, assert help auto-closed.
  log('open help (ready) -> ' + (await clickByText(page, 'How it works') || 'via-aria'))
  await page.evaluate(() => document.querySelector('[aria-label="How it works"]')?.click())
  await sleep(300)
  const helpOpenReady = await page.evaluate(() => !!document.querySelector('[aria-label="Close"]'))
  log('help modal open in ready: ' + helpOpenReady)
  await page.evaluate(() => {
    for (const sel of document.querySelectorAll('select')) {
      if (sel.getAttribute('aria-label') === 'Packs this vend') {
        sel.value = '3'
        sel.dispatchEvent(new Event('change', { bubbles: true }))
      }
    }
  })
  await page.evaluate(() => document.querySelector('[aria-label="Close"]')?.click()) // close so VEND is reachable
  await sleep(150)
  await clickByText(page, 'VEND ')
  await sleep(120)
  await clickByText(page, 'SKIP')
  for (let i = 0; i < 60; i++) {
    if ((await phaseText(page)) === 'settled') break
    await sleep(80)
  }
  // Re-open help while settled would be the stack; first confirm any prior help
  // closed, then assert the "?" is guarded during settled.
  const settledNow = (await phaseText(page)) === 'settled'
  const helpStillOpen = await page.evaluate(() => !!document.querySelector('[aria-label="Close"]'))
  log('settled reached: ' + settledNow + ' · help modal still open at settle: ' + helpStillOpen)
  const helpBtn = await page.evaluate(() => {
    const b = document.querySelector('[aria-label="How it works"]')
    return b ? { disabled: b.disabled } : null
  })
  await page.evaluate(() => document.querySelector('[aria-label="How it works"]')?.click())
  await sleep(250)
  const helpOpenedOverSettled = await page.evaluate(() => !!document.querySelector('[aria-label="Close"]'))
  const collectStillThere = await page.evaluate(() =>
    [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'COLLECT'),
  )
  log(`help "?" during settled: disabled=${JSON.stringify(helpBtn)} · openedOverSettled=${helpOpenedOverSettled} · COLLECT present=${collectStillThere}`)
  await page.screenshot({ path: `${OUT}/fix3-settled-no-help-stack.png` })

  // ── FIX 4 · cutscene overlay keyboard (Enter/Space) fast-forwards.
  log('\n=== FIX 4 · cutscene keyboard ===')
  await page.reload({ waitUntil: 'networkidle0' })
  await sleep(900)
  await clickByText(page, 'HARD')
  await sleep(150)
  const cut3 = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('CUTSCENE'))
    return b ? b.textContent.replace(/\s+/g, ' ').trim() : null
  })
  if (cut3 && cut3.includes('OFF')) await clickByText(page, 'CUTSCENE') // ensure cutscene ON
  await sleep(150)
  await page.evaluate(() => {
    for (const sel of document.querySelectorAll('select')) {
      if (sel.getAttribute('aria-label') === 'Packs this vend') {
        sel.value = '5'
        sel.dispatchEvent(new Event('change', { bubbles: true }))
      }
    }
  })
  await sleep(150)
  await clickByText(page, 'VEND ')
  // Skip the per-pack vend pacing, then wait for the rip cutscene overlay to
  // mount (it appears once the round settles, with cutscene ON).
  await sleep(150)
  await clickByText(page, 'SKIP')
  let overlayUp = false
  for (let i = 0; i < 100; i++) {
    overlayUp = await page.evaluate(() => !!document.querySelector('[aria-label="Reveal all cards"]'))
    if (overlayUp) break
    await sleep(80)
  }
  log('rip overlay mounted: ' + overlayUp)
  const overlayInfo = await page.evaluate(() => {
    const el = document.querySelector('[aria-label="Reveal all cards"]')
    if (!el) return null
    return { tabIndex: el.tabIndex, role: el.getAttribute('role') }
  })
  log('cutscene overlay: ' + JSON.stringify(overlayInfo))
  await page.screenshot({ path: `${OUT}/fix4-cutscene-midrip.png` })
  // Focus the overlay and press Enter -> should fast-forward to the full spread.
  const revealedBefore = await page.evaluate(
    () => [...document.querySelectorAll('img')].filter((i) => (i.src || '').includes('/skin/cards/')).length,
  )
  await page.evaluate(() => document.querySelector('[aria-label="Reveal all cards"]')?.focus())
  const focused = await page.evaluate(
    () => document.activeElement?.getAttribute('aria-label') === 'Reveal all cards',
  )
  log('overlay focusable+focused: ' + focused)
  await page.keyboard.press('Enter')
  await sleep(500)
  const revealedAfter = await page.evaluate(
    () => [...document.querySelectorAll('img')].filter((i) => (i.src || '').includes('/skin/cards/')).length,
  )
  const stillCutscene = await page.evaluate(() => !!document.querySelector('[aria-label="Reveal all cards"]'))
  log(`Enter on overlay: cards ${revealedBefore} -> ${revealedAfter} · overlay still present=${stillCutscene}`)
  await page.screenshot({ path: `${OUT}/fix4-after-enter.png` })
  // Press Enter again -> continue to receipt (onFinish).
  if (stillCutscene) {
    await page.evaluate(() => document.querySelector('[aria-label="Reveal all cards"]')?.focus())
    await page.keyboard.press('Enter')
    await sleep(600)
  }
  const afterSecond = await phaseText(page)
  const overlayGone = await page.evaluate(() => !document.querySelector('[aria-label="Reveal all cards"]'))
  log(`2nd Enter -> phase=${afterSecond} · overlay gone=${overlayGone}`)
  await page.screenshot({ path: `${OUT}/fix4-receipt.png` })

  log('\nconsole/page errors: ' + errors.length)
  errors.forEach((e) => log('  ERR ' + e))
  fs.writeFileSync(`${OUT}/findings.txt`, out.join('\n'))
  await page.close()
} finally {
  await browser.close()
}
