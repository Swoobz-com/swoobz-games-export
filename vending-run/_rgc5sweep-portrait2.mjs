import puppeteer from 'puppeteer-core'
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'
async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 393, height: 852 } })
  const page = await browser.newPage()
  await page.goto(URL, { waitUntil: 'load' })
  await new Promise((r) => setTimeout(r, 3500)) // let opening finish naturally
  await page.screenshot({ path: '_rgc5sweep-portrait-natural.png' })
  const hasSafety = await page.evaluate(() => {
    const el = Array.from(document.querySelectorAll('*')).find(e => e.children.length === 0 && (e.textContent||'').includes('PLAY SAFE'))
    if (!el) return { found: false }
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return { found: true, rect: { x: r.x, y: r.y, w: r.width, h: r.height }, opacity: cs.opacity, visibility: cs.visibility }
  })
  console.log(JSON.stringify(hasSafety))
  await browser.close()
}
run().catch((e) => { console.error(e); process.exit(1) })
