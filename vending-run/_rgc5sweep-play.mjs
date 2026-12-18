import puppeteer from 'puppeteer-core'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })
  const page = await browser.newPage()
  await page.goto(URL, { waitUntil: 'load' })
  // Skip the opening immediately.
  await page.mouse.click(700, 450)
  await new Promise((r) => setTimeout(r, 300))
  await page.screenshot({ path: '_rgc5sweep-ready.png' })

  // Find and click the VEND button by text.
  const clicked = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'))
    const vend = btns.find((b) => /VEND/i.test(b.textContent || '') && !/SET LIMITS/i.test(b.textContent || ''))
    if (vend) { vend.click(); return vend.textContent }
    return null
  })
  console.log('clicked button:', clicked)
  await new Promise((r) => setTimeout(r, 800))
  await page.screenshot({ path: '_rgc5sweep-vending.png' })

  // Try clicking skip / wait for settle up to 8s.
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 500))
    const settled = await page.evaluate(() => document.body.innerText.includes('NET') )
    if (settled) break
  }
  await page.screenshot({ path: '_rgc5sweep-settled.png' })
  const text = await page.evaluate(() => document.body.innerText)
  console.log('has NET line:', text.includes('NET'))
  console.log('has NO RETURN:', text.includes('NO RETURN'))
  console.log('has PAID OUT:', text.includes('PAID OUT'))
  console.log('has GOLD VEND:', text.includes('GOLD VEND'))

  await browser.close()
}

run().catch((e) => { console.error(e); process.exit(1) })
