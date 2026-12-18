import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = 'http://localhost:5298'

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } })

  // 1. Reduced motion: no dark scrim frame should ever appear.
  const page1 = await browser.newPage()
  await page1.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page1.goto(URL, { waitUntil: 'load' })
  await new Promise((r) => setTimeout(r, 400))
  const rmClass = await page1.evaluate(() => document.querySelector('.vend-root')?.className || 'NOROOT')
  await page1.screenshot({ path: '_rgc5sweep-rm.png' })
  console.log('reduced-motion root class (should NOT contain vend-opening):', rmClass)

  // 2. Skip: tap immediately after load, verify it jumps to end state fast.
  const page2 = await browser.newPage()
  await page2.goto(URL, { waitUntil: 'load' })
  await new Promise((r) => setTimeout(r, 200))
  await page2.screenshot({ path: '_rgc5sweep-preskip.png' })
  await page2.mouse.click(700, 450)
  await new Promise((r) => setTimeout(r, 150))
  const skipClass = await page2.evaluate(() => document.querySelector('.vend-root')?.className || 'NOROOT')
  await page2.screenshot({ path: '_rgc5sweep-postskip.png' })
  console.log('post-skip root class (should NOT contain vend-opening):', skipClass)

  // 3. Safety copy present + reachable pre-skip and post-skip.
  const preSafety = await page2.evaluate(() => document.body.innerText.includes('PLAY SAFE'))
  console.log('safety text present in DOM pre-skip (may be visually faded):', preSafety)

  await browser.close()
}

run().catch((e) => { console.error(e); process.exit(1) })
