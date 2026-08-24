// AUTOMAT: post-ronin-removal 3-machine restore probe.
// Cycles EASY/MEDIUM/HARD on the turntable, vends one round each (cutscene OFF
// so it lands straight on the receipt), asserts ROUND VERIFIED, and records
// console errors + failed requests. Screenshots to shots-3machine-restore/.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5293/'
const OUT = 'shots-3machine-restore'
fs.mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: EXE,
  headless: 'new',
  args: ['--window-size=1440,1100'],
})
const findings = []
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 })
  const errors = []
  const failed = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text())
  })
  page.on('requestfailed', (r) => failed.push(r.url() + ' :: ' + (r.failure()?.errorText || '?')))
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await sleep(1000)

  // exact-trim match first, contains fallback (HANDOFF lesson 11).
  const clickText = async (needle) =>
    page.evaluate((n) => {
      const btns = [...document.querySelectorAll('button')]
      const norm = (b) => b.textContent.replace(/\s+/g, ' ').trim()
      let el = btns.find((b) => norm(b) === n)
      if (!el) el = btns.find((b) => norm(b).includes(n))
      if (el) { el.click(); return norm(el) }
      return null
    }, needle)

  const bodyHas = async (needle) =>
    page.evaluate((n) => document.body.innerText.includes(n), needle)

  // Turn the cutscene OFF so each vend lands on the receipt directly.
  const cut = await clickText('CUTSCENE')
  findings.push('cutscene toggle -> ' + cut)
  await sleep(400)

  const machines = ['EASY', 'MEDIUM', 'HARD']
  let idx = 0
  for (const m of machines) {
    idx++
    const sw = await clickText(m)
    findings.push(`switch ${m} -> clicked "${sw}"`)
    await sleep(1000) // turntable rotation settle
    await page.screenshot({ path: `${OUT}/${idx}a-${m}-turntable.png` })

    // VEND button text starts with "VEND ".
    const vend = await clickText('VEND ')
    findings.push(`  vend ${m} -> clicked "${vend}"`)
    // vend pacing + settle (1 pack ~= 1 step; give it margin)
    await sleep(3000)
    await page.screenshot({ path: `${OUT}/${idx}b-${m}-receipt.png` })
    const verified = await bodyHas('ROUND VERIFIED')
    findings.push(`  ${m} receipt ROUND VERIFIED: ${verified}`)
    if (!verified) findings.push(`  !! ${m} MISSING ROUND VERIFIED`)

    // acknowledge/collect back to ready for next machine
    await clickText('COLLECT')
    await clickText('VEND AGAIN')
    await sleep(600)
  }

  // Confirm exactly three machine chips exist (no 4th).
  const chipCount = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].map((b) =>
      b.textContent.replace(/\s+/g, ' ').trim(),
    )
    return ['EASY', 'MEDIUM', 'HARD', 'RONIN'].map((t) => btns.filter((x) => x === t).length)
  })
  findings.push(`chip counts [EASY,MEDIUM,HARD,RONIN] = ${JSON.stringify(chipCount)}`)

  findings.push(`console/page errors: ${errors.length}`)
  errors.forEach((e) => findings.push('  ERR ' + e))
  findings.push(`failed requests: ${failed.length}`)
  failed.forEach((f) => findings.push('  REQFAIL ' + f))

  fs.writeFileSync(`${OUT}/findings.txt`, findings.join('\n'))
  console.log(findings.join('\n'))
} finally {
  await browser.close()
}
