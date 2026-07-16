import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1100, height: 720, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600)); await page.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 300)); // dismiss first-load help modal (build 16b auto-opens it)
await new Promise(r => setTimeout(r, 400));
async function clickSel(sel) { const b = await (await page.$(sel)).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }
await clickSel('#mode-wta');
await new Promise(r => setTimeout(r, 300));
await clickSel('.stake-chip');                 // pick a stake
await new Promise(r => setTimeout(r, 200));
await clickSel('#btn-action');                 // JOIN
await new Promise(r => setTimeout(r, 300));
await clickSel('#btn-action');                 // START NOW
// wait until a section is up (spin/turn) so tiles are on screen
for (let i = 0; i < 120; i++) {
  await new Promise(r => setTimeout(r, 100));
  const t = await page.evaluate(() => document.getElementById('turn-status')?.textContent || '');
  if (/crossing|panel|spinning|YOUR TURN/i.test(t)) break;
}
await new Promise(r => setTimeout(r, 400));
await page.screenshot({ path: process.argv[2] || 'wta.png' });
console.log('done');
await browser.close();
