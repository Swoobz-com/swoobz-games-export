import puppeteer from 'puppeteer-core'
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'
async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 393, height: 852 } })
  const page = await browser.newPage()
  await page.goto(URL, { waitUntil: 'load' })
  await page.mouse.click(50, 50)
  await new Promise((r) => setTimeout(r, 500))
  await page.screenshot({ path: '_rgc5sweep-portrait-ready.png' })
  const hasSafety = await page.evaluate(() => document.body.innerText.includes('PLAY SAFE'))
  console.log('portrait safety text present:', hasSafety)
  await browser.close()
}
run().catch((e) => { console.error(e); process.exit(1) })
