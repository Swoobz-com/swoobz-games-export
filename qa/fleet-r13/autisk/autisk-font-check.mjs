// Confirms Anton (Google Fonts) actually loads for the entry title, checks for FOIT/FOUT flash,
// and captures the watermark + title area for crop inspection.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
mkdirSync('crops', { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
const fontReqs = [];
page.on('response', res => { const u = res.url(); if (u.includes('fonts.g') || u.includes('Anton')) fontReqs.push(u + ' -> ' + res.status()); });
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
await page.goto('http://localhost:8303', { waitUntil: 'load' });
// rapid early screenshots to catch a fallback-font flash before webfont swaps in
await sleep(150); await page.screenshot({ path: 'crops/font-flash-check-150ms.png' });
await sleep(400); await page.screenshot({ path: 'crops/font-flash-check-550ms.png' });
await sleep(2200); // doors open
await page.screenshot({ path: 'crops/font-flash-check-2750ms.png' });
const info = await page.evaluate(() => {
  const el = document.querySelector('.entry-title, .e-title, h1');
  const cs = el ? getComputedStyle(el) : null;
  return { fontFamily: cs && cs.fontFamily, fontsReady: document.fonts ? document.fonts.status : 'n/a', text: el && el.textContent };
});
console.log('font info:', JSON.stringify(info));
console.log('font requests:', fontReqs.length ? fontReqs.join(' | ') : 'NONE (check <link> tag)');
await b.close();
