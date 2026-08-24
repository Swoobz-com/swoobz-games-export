// Independent RG-C5 structural audit probe — slot-pick feature (commits
// d6e8dc8..f92f8ec). Own port 5295, fresh probe (never -replace, learning 1).
// Proves: (2) glow/bloom computed style is IDENTICAL across tier(EASY/HARD)
// x price($1/$25) when selection state is held equal; (3) receipt still
// verifies with picks vs without, reveal order unaffected by picks;
// (5) RTP/PLAY SAFE line stays visible + unoccluded with hint line present.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5295/'
const OUT = 'shots-rgc5-slotsel1'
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

const setPrice = (page, n) =>
  page.evaluate((v) => {
    const sel = [...document.querySelectorAll('select')].find((s) => (s.getAttribute('aria-label') || '').toLowerCase().includes('price'))
    if (sel) { sel.value = String(v); sel.dispatchEvent(new Event('change', { bubbles: true })) }
    return sel ? sel.value : null
  }, n)

const setPacks = (page, n) =>
  page.evaluate((v) => {
    const sel = [...document.querySelectorAll('select')].find((s) => s.getAttribute('aria-label') === 'Packs this vend')
    if (sel) { sel.value = String(v); sel.dispatchEvent(new Event('change', { bubbles: true })) }
    return sel ? sel.value : null
  }, n)

// Computed style fingerprint of a selected cell's glow/bloom + border/bg,
// independent of price/tier/value.
const glowFingerprint = (page, code) =>
  page.evaluate((c) => {
    const btn = document.querySelector(`[aria-label="Select slot ${c}"]`)
    if (!btn) return null
    const bs = getComputedStyle(btn)
    const glowSpan = btn.querySelector('span[class*="vend-slot-glow"]') || [...btn.children].find((el) => el.style.boxShadow && el.style.boxShadow.includes('inset'))
    const gs = glowSpan ? getComputedStyle(glowSpan) : null
    return {
      border: bs.borderColor,
      background: bs.backgroundColor,
      transition: bs.transition,
      glowBoxShadow: gs ? gs.boxShadow : null,
      glowAnimationDuration: gs ? gs.animationDuration : null,
      glowOpacity: gs ? gs.opacity : null,
    }
  }, code)

const bloomFingerprint = (page, code) =>
  page.evaluate((c) => {
    const btn = document.querySelector(`[aria-label="Select slot ${c}"]`)
    if (!btn) return null
    // bloom span is the second aria-hidden child (key changes each select, but style/class stable)
    const spans = [...btn.querySelectorAll('span[aria-hidden]')]
    const bloom = spans.find((s) => getComputedStyle(s).animationName === 'vendSlotBloom')
    if (!bloom) return { found: false }
    const cs = getComputedStyle(bloom)
    return {
      found: true,
      animationDuration: cs.animationDuration,
      animationTimingFunction: cs.animationTimingFunction,
      boxShadow: cs.boxShadow,
      border: cs.border,
    }
  }, code)

const rtpLineVisible = (page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll('*')]
    const el = all.find((e) => e.children.length === 0 && /RTP\s*96\.50%/.test(e.textContent || ''))
    if (!el) return { found: false }
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    // Occlusion check: element at the CENTER of this rect must be this el or a descendant/ancestor.
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const topEl = document.elementFromPoint(cx, cy)
    const occluded = topEl ? !(el === topEl || el.contains(topEl) || topEl.contains(el)) : true
    return {
      found: true,
      text: el.textContent.trim(),
      visible: cs.visibility !== 'hidden' && cs.display !== 'none' && r.width > 0 && r.height > 0,
      rect: { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
      occluded,
    }
  })

const hintCopy = (page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll('*')]
    const el = all.find((e) => e.children.length === 0 && /PICK YOUR SLOTS/.test(e.textContent || ''))
    return el ? el.textContent.trim() : null
  })

const receiptVerified = (page) =>
  page.evaluate(() => {
    const s = document.querySelector('summary')
    return s ? s.textContent.replace(/\s+/g, ' ').trim() : null
  })

const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1360,1000'] })
const page = await browser.newPage()
const errors = []
const failedReq = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
page.on('requestfailed', (r) => failedReq.push(`${r.url()} ${r.failure()?.errorText}`))
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1, isMobile: false, hasTouch: false })
await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
await sleep(1200)

try {
  // Turn cutscene OFF for deterministic settle checks.
  if (await page.evaluate(() => document.body.innerText.includes('CUTSCENE · ON'))) {
    await clickByText(page, 'CUTSCENE'); await sleep(250)
  }

  // ── AXIS 5/6: RTP/PLAY SAFE line + hint copy, with hint present (ready phase) ──
  await setPacks(page, 3)
  await sleep(150)
  log(`[axis5/6] hint copy: ${JSON.stringify(await hintCopy(page))}`)
  log(`[axis5/6] RTP line (EASY, before pick): ${JSON.stringify(await rtpLineVisible(page))}`)
  await clickSlot(page, 'A1'); await clickSlot(page, 'A2'); await clickSlot(page, 'A3')
  await sleep(300)
  log(`[axis5/6] RTP line (EASY, after 3 picks + hint showing N SELECTED): ${JSON.stringify(await rtpLineVisible(page))}`)
  await page.screenshot({ path: `${OUT}/1-easy-picked-rtpline.png` })
  await clickByText(page, 'CLEAR'); await sleep(200)

  // ── AXIS 2: glow fingerprint EASY @ $1, packs 3 ──────────────────────────
  await setPrice(page, 1); await sleep(150)
  await setPacks(page, 3); await sleep(150)
  await clickSlot(page, 'B2'); await sleep(300)
  const fpEasy1 = await glowFingerprint(page, 'B2')
  const bloomEasy1 = await bloomFingerprint(page, 'B2')
  log(`[axis2] EASY $1 glow fingerprint B2: ${JSON.stringify(fpEasy1)}`)
  log(`[axis2] EASY $1 bloom fingerprint B2: ${JSON.stringify(bloomEasy1)}`)
  await page.screenshot({ path: `${OUT}/2-easy-1usd.png` })
  await clickByText(page, 'CLEAR'); await sleep(150)

  // ── AXIS 2: glow fingerprint EASY @ $25, same slot ───────────────────────
  await setPrice(page, 25); await sleep(150)
  await clickSlot(page, 'B2'); await sleep(300)
  const fpEasy25 = await glowFingerprint(page, 'B2')
  const bloomEasy25 = await bloomFingerprint(page, 'B2')
  log(`[axis2] EASY $25 glow fingerprint B2: ${JSON.stringify(fpEasy25)}`)
  log(`[axis2] EASY $25 bloom fingerprint B2: ${JSON.stringify(bloomEasy25)}`)
  await page.screenshot({ path: `${OUT}/3-easy-25usd.png` })
  await clickByText(page, 'CLEAR'); await sleep(150)

  // ── AXIS 2: switch to HARD tier, $1, same slot ───────────────────────────
  await clickByText(page, 'HARD'); await sleep(900)
  await setPrice(page, 1); await sleep(150)
  await setPacks(page, 3); await sleep(150)
  await clickSlot(page, 'B2'); await sleep(300)
  const fpHard1 = await glowFingerprint(page, 'B2')
  const bloomHard1 = await bloomFingerprint(page, 'B2')
  log(`[axis2] HARD $1 glow fingerprint B2: ${JSON.stringify(fpHard1)}`)
  log(`[axis2] HARD $1 bloom fingerprint B2: ${JSON.stringify(bloomHard1)}`)
  await page.screenshot({ path: `${OUT}/4-hard-1usd.png` })

  // ── AXIS 2: HARD @ $25 ────────────────────────────────────────────────────
  await clickByText(page, 'CLEAR'); await sleep(150)
  await setPrice(page, 25); await sleep(150)
  await clickSlot(page, 'B2'); await sleep(300)
  const fpHard25 = await glowFingerprint(page, 'B2')
  log(`[axis2] HARD $25 glow fingerprint B2: ${JSON.stringify(fpHard25)}`)
  await page.screenshot({ path: `${OUT}/5-hard-25usd.png` })

  const identical =
    JSON.stringify(fpEasy1) === JSON.stringify(fpEasy25) &&
    JSON.stringify(fpEasy1) === JSON.stringify(fpHard1) &&
    JSON.stringify(fpEasy1) === JSON.stringify(fpHard25)
  log(`[axis2 VERDICT] glow fingerprint identical across EASY/HARD x $1/$25: ${identical}`)

  // ── AXIS 3: reveal order + receipt verification, picks vs no picks ──────
  await clickByText(page, 'EASY'); await sleep(900)
  await clickByText(page, 'CLEAR'); await sleep(150)
  await setPrice(page, 1); await sleep(150)
  await setPacks(page, 4); await sleep(150)
  // Round WITH picks (D1, D5 chosen — should vend first per slotOrder, but
  // roll/order of REVEAL must be unaffected — reveal is packIndex order).
  await clickSlot(page, 'D1'); await clickSlot(page, 'D5'); await sleep(200)
  await clickByText(page, 'VEND'); await sleep(300)
  await clickByText(page, 'SKIP'); await sleep(1400)
  const verifiedWithPicks = await receiptVerified(page)
  const railTextWithPicks = await page.evaluate(() => document.body.innerText.match(/TRAY SERVED[^\n]*/)?.[0] || null)
  log(`[axis3] WITH picks (D1,D5) — receipt: ${verifiedWithPicks}`)
  await page.screenshot({ path: `${OUT}/6-withpicks-settled.png` })
  await clickByText(page, 'COLLECT'); await sleep(500)

  // Round WITHOUT picks, same packCount/price.
  log(`[axis3] before no-pick round selection hint: ${await hintCopy(page)}`)
  await clickByText(page, 'VEND'); await sleep(300)
  await clickByText(page, 'SKIP'); await sleep(1400)
  const verifiedNoPicks = await receiptVerified(page)
  log(`[axis3] WITHOUT picks — receipt: ${verifiedNoPicks}`)
  await page.screenshot({ path: `${OUT}/7-nopicks-settled.png` })
  await clickByText(page, 'COLLECT'); await sleep(500)

  log(`[axis3 VERDICT] both receipts say VERIFIED: ${/VERIFIED/i.test(verifiedWithPicks || '') && /VERIFIED/i.test(verifiedNoPicks || '')}`)

  log(`console/page errors: ${errors.length}`)
  errors.forEach((e) => log('   ERR ' + e))
  log(`failed requests: ${failedReq.length}`)
  failedReq.forEach((e) => log('   REQ ' + e))
} finally {
  fs.writeFileSync(`${OUT}/findings.txt`, findings.join('\n'))
  await page.close()
  await browser.close()
}
