// Before-baseline: current portrait scroll state at Pixel 7 + iPhone 14 Pro.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'shots-portrait-before';
fs.mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: 'pixel7', width: 412, height: 915 },
  { name: 'iphone14pro', width: 390, height: 844 },
];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
try {
  for (const vp of VIEWPORTS) {
    const page = await browser.newPage();
    await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.goto('http://localhost:5283', { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 2500));

    const metrics = await page.evaluate(() => ({
      innerW: innerWidth, innerH: innerHeight,
      docH: document.documentElement.scrollHeight,
      bodyH: document.body.scrollHeight,
    }));
    console.log(vp.name, JSON.stringify(metrics), `scrollScreens=${(metrics.docH / metrics.innerH).toFixed(2)}`);

    // full-page capture + per-screen captures of the scroll column
    await page.screenshot({ path: `${OUT}/${vp.name}-fullpage.png`, fullPage: true });
    const screens = Math.min(6, Math.ceil(metrics.docH / vp.height));
    for (let i = 0; i < screens; i++) {
      await page.evaluate(y => window.scrollTo(0, y), i * vp.height);
      await new Promise(r => setTimeout(r, 400));
      await page.screenshot({ path: `${OUT}/${vp.name}-screen${i}.png` });
    }
    await page.close();
  }
} finally {
  await browser.close();
}
console.log('done');
