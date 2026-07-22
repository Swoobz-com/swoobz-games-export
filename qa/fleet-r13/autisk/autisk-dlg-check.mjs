// Checks the intro dialogue box (.intro-dlg) children aren't collapsed (the documented mockup
// gotcha: ".stage *{position:absolute}" needs an explicit position:static override for flex children).
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage();
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
await page.goto('http://localhost:8303', { waitUntil: 'load' });
await sleep(2700);
const startBtn = await page.$('#entry-start');
const t0 = Date.now();
await startBtn.click();
await sleep(11600 - (Date.now() - t0)); // land in the LINE2 dialogue window
const info = await page.evaluate(() => {
  const dlg = document.querySelector('.intro-dlg');
  const who = document.querySelector('.intro-who');
  const line = document.querySelector('.intro-line');
  function d(el) { if (!el) return null; const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    return { position: cs.position, display: cs.display, w: r.width, h: r.height, top: r.top, left: r.left }; }
  return { dlg: d(dlg), who: d(who), line: d(line) };
});
console.log(JSON.stringify(info, null, 2));
await b.close();
