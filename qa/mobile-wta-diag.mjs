import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const FRAMES = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\swoobz-games-export\\swoobz-games-export\\maze-runner\\qa\\frames-assess';

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
await page.goto('http://127.0.0.1:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 500));

// Fresh load, no round started. Tap WTA tab immediately via touchscreen.
const wta = await page.$('#mode-wta');
const bb = await wta.boundingBox();
console.log('mode-wta bbox (fresh, no round):', bb);
await page.touchscreen.tap(bb.x + bb.width/2, bb.y + bb.height/2);
await new Promise(r => setTimeout(r, 400));
const lobbyHidden = await page.evaluate(() => document.getElementById('lobby')?.hidden);
console.log('lobby hidden after touchscreen.tap (fresh):', lobbyHidden);
await page.screenshot({ path: `${FRAMES}\\mobile-diag-wta-after-touch-fresh.png` });

// Try click() instead
await page.reload({ waitUntil: 'load' });
await new Promise(r => setTimeout(r, 500));
await page.click('#mode-wta');
await new Promise(r => setTimeout(r, 400));
const lobbyHidden2 = await page.evaluate(() => document.getElementById('lobby')?.hidden);
console.log('lobby hidden after page.click (fresh):', lobbyHidden2);
await page.screenshot({ path: `${FRAMES}\\mobile-diag-wta-after-click-fresh.png` });

await browser.close();
