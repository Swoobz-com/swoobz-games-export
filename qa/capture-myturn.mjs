import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600)); await page.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 300)); // dismiss first-load help modal (build 16b auto-opens it)
await new Promise(r => setTimeout(r, 500));
const btnText = () => page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
async function clickSel(sel) { const b = await (await page.$(sel)).boundingBox(); if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }
async function tapRow(colFrac) { const b = await (await page.$('#maze')).boundingBox(); await page.mouse.click(b.x + b.width * colFrac, b.y + b.height * 0.5); }

let gotHint = false, gotCash = false;
await clickSel('#btn-action');   // START
for (let i = 0; i < 260 && !(gotHint && gotCash); i++) {
  await new Promise(r => setTimeout(r, 140));
  const t = await btnText();
  if (!gotHint && /TAP A GLOWING/i.test(t)) { await page.screenshot({ path: 'myturn-hint.png' }); gotHint = true; }
  if (!gotCash && /CASH OUT/i.test(t)) { await page.screenshot({ path: 'myturn-cash.png' }); gotCash = true; }
  if (/TAP A GLOWING/i.test(t)) { await tapRow(0.5); }                 // my turn, nothing banked → pick center
  else if (/START RUN|PLAY AGAIN/i.test(t)) { await clickSel('#btn-action'); }  // restart on death
}
console.log('hint frame:', gotHint, '| cash frame:', gotCash);
await browser.close();
