import puppeteer from 'puppeteer-core';
const CHROME = String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`;
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('response', r => { if (r.status() === 404) console.log('404:', r.url()); });
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
await page.goto('http://127.0.0.1:8178', { waitUntil: 'networkidle0' });
await new Promise(r => setTimeout(r, 800));
await browser.close();
