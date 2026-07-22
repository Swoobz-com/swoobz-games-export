import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await page.goto('http://localhost:8303', { waitUntil: 'load' });
await sleep(2700);
const info = await page.evaluate(() => {
  const boss = document.querySelector('.entry-cine-boss');
  const veil = document.querySelector('.entry-cine-veil');
  const pane = document.querySelector('.entry-cine-abyss, .entry-panel');
  function r(el) { if (!el) return null; const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, w: b.width, h: b.height }; }
  return { boss: r(boss), veil: r(veil) };
});
console.log(JSON.stringify(info, null, 2));
await b.close();
