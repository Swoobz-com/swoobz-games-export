import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://localhost:5340/?dev=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function clickByText(page, sel, text) {
  const h = await page.evaluateHandle((sel, text) =>
    [...document.querySelectorAll(sel)].find((e) => (e.textContent || '').toUpperCase().includes(text.toUpperCase())) || null, sel, text);
  const el = h.asElement(); if (!el) throw new Error('no ' + text); await el.click(); return el;
}
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1.25 } });
const page = await browser.newPage();
await page.goto(URL, { waitUntil: 'networkidle2' }); await sleep(400);
await page.click('.fr-overlay'); await sleep(300);
await clickByText(page, 'button', 'BRUTE'); await page.waitForSelector('.fr-arena-tile'); await sleep(300);
// Ensure the CATHEDRAL (first tile, the one with the baked gold ring) is selected.
await page.evaluate(() => {
  const t = [...document.querySelectorAll('.fr-arena-tile')].find((el) => (el.querySelector('.fr-arena-name')?.textContent || '').includes('CATHEDRAL'));
  if (t && !t.classList.contains('fr-arena-selected')) t.click();
});
await sleep(200);
await clickByText(page, 'button', 'CONFIRM'); await sleep(300);
await clickByText(page, 'button', 'FIGHT'); await sleep(4600);
// play one pick so we are solidly mid-fight
for (let i = 0; i < 4; i++) {
  const has = await page.$('.fr-pickbar');
  if (has) { await page.evaluate(() => { const p = document.querySelector('.fr-pick:not([disabled])'); if (p) p.click(); }); await sleep(2300); }
  else await sleep(400);
}
const info = await page.evaluate(() => {
  const stage = document.querySelector('.fr-stage');
  const bg = stage ? getComputedStyle(stage).backgroundImage : '';
  const frames = [...document.querySelectorAll('.fr-portrait-frame')].map((f) => {
    const r = f.getBoundingClientRect();
    return { cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2), w: Math.round(r.width), h: Math.round(r.height) };
  });
  return { bg, frames };
});
await page.screenshot({ path: join(HERE, 'shots', 'c-cathedral-midfight.png') });
// Tight crops around each portrait frame to eyeball for a baked-gold sliver escaping the drawn ring.
for (let i = 0; i < info.frames.length; i++) {
  const f = info.frames[i];
  const pad = Math.round(f.w * 0.35);
  const x = Math.max(0, Math.round((f.cx * 1.25) - f.w / 2 * 1.25 - pad));
  // screenshot clip is in CSS px (not dpr-scaled) for clip; use logical coords
  await page.screenshot({
    path: join(HERE, 'shots', `c-cathedral-portrait-${i === 0 ? 'p1' : 'p2'}.png`),
    clip: { x: Math.max(0, f.cx - f.w / 2 - 20), y: Math.max(0, f.cy - f.h / 2 - 20), width: f.w + 40, height: f.h + 40 },
  });
}
console.log(JSON.stringify(info, null, 2));
await browser.close();
console.log('CATHEDRAL-DONE');
