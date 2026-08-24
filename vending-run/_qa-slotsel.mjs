// Slot-selection OPTIONAL feature probe. Desktop (1280x900) + portrait
// (412x915). Proves: codes A1..D5 visible; select 3 -> 3 glows + "3 SELECTED";
// FIFO drop of oldest at packCount cap; VEND routes drops from chosen slots
// first; zero-selected == baseline; inert mid-vend; cleared after settle +
// machine rotate; computed cell rects; 0 console errors / 0 failed requests.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5296/'
const OUT = 'shots-slotsel'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const findings = []
const log = (s) => { findings.push(s); console.log(s) }

const clickByText = (page, needle) =>
  page.evaluate((n) => {
    const btns = [...document.querySelectorAll('button')]
    const norm = (b) => b.textContent.replace(/\s+/g, ' ').trim()
    let el = btns.find((b) => norm(b) === n)
    if (!el) el = btns.find((b) => norm(b).includes(n))
    if (el) { el.click(); return norm(el) }
    return null
  }, needle)

const clickSlot = (page, code) =>
  page.evaluate((c) => {
    const el = document.querySelector(`[aria-label="Select slot ${c}"]`)
    if (!el) return null
    el.click()
    return { pressed: el.getAttribute('aria-pressed') }
  }, code)

const slotState = (page, codes) =>
  page.evaluate((cs) => {
    const out = {}
    for (const c of cs) {
      const el = document.querySelector(`[aria-label="Select slot ${c}"]`)
      out[c] = el ? el.getAttribute('aria-pressed') : 'MISSING'
    }
    return out
  }, codes)

const selectedText = (page) =>
  page.evaluate(() => {
    const m = document.body.innerText.match(/(\d+)\s+SELECTED/)
    return m ? m[0] : null
  })

const setPacks = (page, n) =>
  page.evaluate((v) => {
    const sel = [...document.querySelectorAll('select')].find((s) => s.getAttribute('aria-label') === 'Packs this vend')
    if (sel) { sel.value = String(v); sel.dispatchEvent(new Event('change', { bubbles: true })) }
    return sel ? sel.value : null
  }, n)

const cellRects = (page) =>
  page.evaluate(() => {
    const codes = ['A1', 'A5', 'B1', 'C3', 'D1', 'D5']
    const out = []
    for (const c of codes) {
      const el = document.querySelector(`[aria-label="Select slot ${c}"]`)
      if (!el) { out.push({ c, found: false }); continue }
      const r = el.getBoundingClientRect()
      out.push({ c, w: +r.width.toFixed(1), h: +r.height.toFixed(1), x: +r.left.toFixed(1), y: +r.top.toFixed(1) })
    }
    return out
  })

const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1360,1000'] })

async function run(dev, tag) {
  const page = await browser.newPage()
  await page.setViewport(dev)
  const errors = []
  const failedReq = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
  page.on('requestfailed', (r) => failedReq.push(`${r.url()} ${r.failure()?.errorText}`))
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(1200)
  log(`\n======== ${tag} (${dev.width}x${dev.height} dpr${dev.deviceScaleFactor}) ========`)

  // Turn cutscene OFF for direct receipt checks (faster, deterministic).
  if (await page.evaluate(() => document.body.innerText.includes('CUTSCENE · ON'))) {
    await clickByText(page, 'CUTSCENE'); await sleep(250)
  }

  // (1) Codes visible + count + rects.
  const count = await page.evaluate(() => document.querySelectorAll('[aria-label^="Select slot "]').length)
  log(`[${tag}] slot cells present: ${count} (expect 20)`)
  const codeList = await page.evaluate(() =>
    [...document.querySelectorAll('[aria-label^="Select slot "]')].map((e) => e.getAttribute('aria-label').replace('Select slot ', '')))
  log(`[${tag}] codes: ${codeList.join(' ')}`)
  log(`[${tag}] computed cell rects: ${JSON.stringify(await cellRects(page))}`)
  await page.screenshot({ path: `${OUT}/${tag}-1-codes.png` })

  // (2) Select 3 -> "3 SELECTED"; 4th with packCount 3 drops OLDEST (FIFO).
  log(`[${tag}] setPacks(3) -> ${await setPacks(page, 3)}`)
  await sleep(150)
  await clickSlot(page, 'A1'); await clickSlot(page, 'A2'); await clickSlot(page, 'A3')
  await sleep(200)
  log(`[${tag}] after 3 picks: ${await selectedText(page)} · states ${JSON.stringify(await slotState(page, ['A1', 'A2', 'A3', 'A4']))}`)
  await page.screenshot({ path: `${OUT}/${tag}-2a-three-selected.png` })
  await clickSlot(page, 'A4'); await sleep(250)
  const fifo = await slotState(page, ['A1', 'A2', 'A3', 'A4'])
  log(`[${tag}] after 4th pick (cap 3): ${await selectedText(page)} · states ${JSON.stringify(fifo)} (expect A1=false, A2/A3/A4=true)`)
  await page.screenshot({ path: `${OUT}/${tag}-2b-fifo-oldest-dropped.png` })

  // clear
  await clickByText(page, 'CLEAR'); await sleep(200)
  log(`[${tag}] after CLEAR: ${await selectedText(page)}`)

  // (3) VEND with 2 chosen (bottom-row corners D1,D5) + packCount 4.
  const balBefore = await page.evaluate(() => document.body.innerText.match(/([\d.]+)\s*USDC/)?.[1])
  log(`[${tag}] setPacks(4) -> ${await setPacks(page, 4)}`)
  await sleep(150)
  await clickSlot(page, 'D1'); await clickSlot(page, 'D5'); await sleep(200)
  log(`[${tag}] chosen D1,D5: ${await selectedText(page)} · states ${JSON.stringify(await slotState(page, ['D1', 'D5']))}`)
  await page.screenshot({ path: `${OUT}/${tag}-3a-two-chosen.png` })
  await clickByText(page, 'VEND')
  // Dense frames through the first two vends (chosen slots vend first).
  for (let i = 0; i < 14; i++) { await page.screenshot({ path: `${OUT}/${tag}-3b-vend-f${String(i).padStart(2, '0')}.png` }); await sleep(130) }
  // Inert mid-vend: a slot click must NOT change selection while vending.
  const midSel = await selectedText(page)
  await clickSlot(page, 'A1').catch(() => {})
  await sleep(120)
  const midSel2 = await selectedText(page)
  log(`[${tag}] mid-vend inert: selected before=${midSel} after A1 click=${midSel2} (no change expected; A1 may be null once overlay inert)`)
  // SKIP to settle.
  await clickByText(page, 'SKIP'); await sleep(1400)
  const verified = await page.evaluate(() => {
    const s = document.querySelector('summary')
    return s ? s.textContent.replace(/\s+/g, ' ').trim() : null
  })
  const balAfter = await page.evaluate(() => document.body.innerText.match(/([\d.]+)\s*USDC/)?.[1])
  const payout = await page.evaluate(() => document.body.innerText.match(/TRAY SERVED\s*([\d.]+)/)?.[1])
  log(`[${tag}] settled receipt summary: ${verified}`)
  log(`[${tag}] balance before=${balBefore} after=${balAfter} payout(trayServed)=${payout}`)
  await page.screenshot({ path: `${OUT}/${tag}-3c-settled.png` })
  // Selection cleared after settle?
  const settledSel = await page.evaluate(() => {
    const m = document.body.innerText.match(/(\d+)\s+SELECTED/); return m ? m[0] : 'no-hint(settled)'
  })
  log(`[${tag}] selection hint at settled: ${settledSel}`)
  // COLLECT -> back to ready, selection must read 0.
  await clickByText(page, 'COLLECT'); await sleep(500)
  log(`[${tag}] after COLLECT (ready): ${await selectedText(page)} (expect 0 SELECTED)`)
  await page.screenshot({ path: `${OUT}/${tag}-3d-after-collect.png` })

  // (4) Zero-selected baseline vend (packCount 3) — drops from A1.. as today.
  log(`[${tag}] setPacks(3) -> ${await setPacks(page, 3)}`); await sleep(150)
  log(`[${tag}] zero selected before baseline vend: ${await selectedText(page)}`)
  await clickByText(page, 'VEND')
  for (let i = 0; i < 8; i++) { await page.screenshot({ path: `${OUT}/${tag}-4-baseline-f${String(i).padStart(2, '0')}.png` }); await sleep(130) }
  await clickByText(page, 'SKIP'); await sleep(1400)
  await clickByText(page, 'COLLECT'); await sleep(400)

  // (5) Cleared on machine rotate: select 2, rotate, expect 0.
  await clickSlot(page, 'B1'); await clickSlot(page, 'B2'); await sleep(200)
  log(`[${tag}] before rotate: ${await selectedText(page)}`)
  await clickByText(page, 'MEDIUM'); await sleep(900)
  log(`[${tag}] after rotate to MEDIUM: ${await selectedText(page)} (expect 0 SELECTED)`)
  await page.screenshot({ path: `${OUT}/${tag}-5-after-rotate.png` })
  await clickByText(page, 'EASY'); await sleep(800)

  log(`[${tag}] console/page errors: ${errors.length}`)
  errors.forEach((e) => log('   ERR ' + e))
  log(`[${tag}] failed requests: ${failedReq.length}`)
  failedReq.forEach((e) => log('   REQ ' + e))
  await page.close()
}

try {
  await run({ width: 1280, height: 900, deviceScaleFactor: 1, isMobile: false, hasTouch: false }, 'desktop')
  await run({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, 'portrait')
  fs.writeFileSync(`${OUT}/findings.txt`, findings.join('\n'))
} finally {
  await browser.close()
}
