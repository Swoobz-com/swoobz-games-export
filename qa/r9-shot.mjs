// R9 composition capture: desktop wide entry + mobile entry. LOOK at these frames.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = process.argv[2] || 'frames-r9';
mkdirSync(OUT, { recursive: true });
const launch = () => puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

for (const [w, h, tag] of [[1180, 780, 'desktop-1180'], [1440, 860, 'desktop-1440']]) {
  const b = await launch(); const page = await b.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1.25 });
  await page.goto('http://localhost:8178', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 1300));
  await page.screenshot({ path: `${OUT}/a-${tag}.png` });
  await b.close();
}
{
  const b = await launch(); const page = await b.newPage();
  await page.setViewport({ width: 412, height: 820, deviceScaleFactor: 2 });
  await page.goto('http://localhost:8178', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 1200));
  await page.screenshot({ path: `${OUT}/b-mobile.png` });
  await b.close();
}
console.log('DONE', OUT);
