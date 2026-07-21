// R6 proof: background clicks must NOT skip the intro; Escape must. Fresh profile.
import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
const visible = () => page.evaluate(() => {
  const el = document.getElementById('intro-overlay');
  return !!el && !el.hidden;
});
await new Promise(r => setTimeout(r, 1500));
const beforeClick = await visible();
await page.mouse.click(590, 390);                       // background click mid-intro
await new Promise(r => setTimeout(r, 400));
const afterClick = await visible();
await page.mouse.click(590, 390);                       // second click for good measure
await new Promise(r => setTimeout(r, 400));
const afterClick2 = await visible();
await page.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 400));
const afterEscape = await visible();
const flags = await page.evaluate(() => ({ i3: localStorage.getItem('mr_seen_intro3'), help: localStorage.getItem('mr_seen_help') }));
console.log('intro visible at 1.5s:', beforeClick);
console.log('still visible after bg click:', afterClick, '· after 2nd click:', afterClick2);
console.log('hidden after Escape:', !afterEscape);
console.log('flags:', JSON.stringify(flags));
await browser.close();
