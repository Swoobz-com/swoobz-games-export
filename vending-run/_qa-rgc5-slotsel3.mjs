// Re-run of axis 2 (glow fingerprint invariance) with CORRECT price option
// values (micro-units: 100000=$0.10 .. 10000000=$10). Fresh probe file
// (learning 1: never -replace a probe, write fresh).
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5295/'
const OUT = 'shots-rgc5-slotsel3'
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

const setSelectByLabel = (page, label, value) =>
  page.evaluate((l, v) => {
    const sel = [...document.querySelectorAll('select')].find((s) => s.getAttribute('aria-label') === l)
    if (!sel) return null
    const nsetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set
    nsetter.call(sel, String(v))
    sel.dispatchEvent(new Event('change', { bubbles: true }))
    return sel.value
  }, label, value)

const glowFingerprint = (page, code) =>
  page.evaluate((c) => {
    const btn = document.querySelector(`[aria-label="Select slot ${c}"]`)
    if (!btn) return null
    const bs = getComputedStyle(btn)
    const spans = [...btn.querySelectorAll('span[aria-hidden]')]
    const glowSpan = spans.find((s) => getComputedStyle(s).animationName === 'vendSlotBreathe')
    const gs = glowSpan ? getComputedStyle(glowSpan) : null
    return {
      border: bs.borderColor,
      background: bs.backgroundColor,
      transition: bs.transition,
      glowBoxShadow: gs ? gs.boxShadow : null,
      glowAnimationDuration: gs ? gs.animationDuration : null,
      glowAnimationName: gs ? gs.animationName : null,
    }
  }, code)

const browser = await puppeteer.launch({ executablePath: EXE, headless: 'new', args: ['--window-size=1360,1000'] })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 })
await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
await sleep(1200)

try {
  if (await page.evaluate(() => document.body.innerText.includes('CUTSCENE · ON'))) {
    await clickByText(page, 'CUTSCENE'); await sleep(250)
  }

  async function sample(tag, tierBtn, priceMicro) {
    if (tierBtn) { await clickByText(page, tierBtn); await sleep(900) }
    const setPrice = await setSelectByLabel(page, 'Pack price', priceMicro)
    await sleep(150)
    const totalText = await page.evaluate(() => document.body.innerText.match(/TOTAL\s*\n?\s*([\d.]+)/)?.[1] || null)
    await clickSlot(page, 'B2'); await sleep(300)
    const fp = await glowFingerprint(page, 'B2')
    log(`[axis2] ${tag} price=${setPrice} total=${totalText} B2 glow: ${JSON.stringify(fp)}`)
    await page.screenshot({ path: `${OUT}/${tag}.png` })
    await clickByText(page, 'CLEAR'); await sleep(150)
    return fp
  }

  const easyCheap = await sample('easy-010', 'EASY', 100000)
  const easyExpensive = await sample('easy-10', null, 10000000)
  const hardCheap = await sample('hard-010', 'HARD', 100000)
  const hardExpensive = await sample('hard-10', null, 10000000)

  const norm = (fp) => fp ? { ...fp } : null
  // Strip nothing — compare everything except we know opacity isn't captured here (only boxShadow/duration/name/border/bg/transition).
  const same = (a, b) =>
    a.border === b.border && a.background === b.background && a.transition === b.transition &&
    a.glowBoxShadow === b.glowBoxShadow && a.glowAnimationDuration === b.glowAnimationDuration &&
    a.glowAnimationName === b.glowAnimationName

  const allSame = same(easyCheap, easyExpensive) && same(easyCheap, hardCheap) && same(easyCheap, hardExpensive)
  log(`[axis2 VERDICT] structural glow style identical across EASY/HARD x $0.10/$10: ${allSame}`)

  log(`console/page errors: ${errors.length}`)
  errors.forEach((e) => log('   ERR ' + e))
} finally {
  fs.writeFileSync(`${OUT}/findings.txt`, findings.join('\n'))
  await page.close()
  await browser.close()
}
