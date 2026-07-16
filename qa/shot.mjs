import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = process.argv[2] || 'turn.png';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1100, height: 720, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 400));
// START RUN via real button click
const bb = await (await page.$('#btn-action')).boundingBox();
await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
// wait until the status pill says YOUR TURN (the human's window)
let reached = false;
for (let i = 0; i < 250; i++) {
  await new Promise(r => setTimeout(r, 80));
  const s = await page.evaluate(() => (document.getElementById('turn-status')?.textContent || '') + '|' + (document.getElementById('turn-status')?.hidden));
  if (/YOUR TURN/i.test(s)) { reached = true; break; }
}
await new Promise(r => setTimeout(r, 120));
await page.screenshot({ path: OUT });
console.log('reached YOUR TURN:', reached, '→', OUT);
await browser.close();
