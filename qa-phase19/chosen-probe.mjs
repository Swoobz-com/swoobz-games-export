// Phase 19 — dedicated capture of the pick CHOSEN + DIM states (fresh match, click early on the
// 5s clock so the lock is captured well before resolve).
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'qa-phase19/shots/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function clickText(page, text) {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').includes(t));
    if (el) { el.click(); return true; } return false;
  }, text);
  if (!ok) throw new Error(`no button "${text}"`);
}
async function waitFor(page, pred, label, timeout = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if (await page.evaluate(pred)) return; await sleep(100); }
  throw new Error(`timeout ${label}`);
}
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
await page.goto('http://localhost:5340/', { waitUntil: 'networkidle2' });
await sleep(500);
await page.click('.fr-overlay');
await sleep(300);
await clickText(page, 'BRUTE');
await waitFor(page, () => !!document.querySelector('.fr-select-confirm'), 'charSelect');
await sleep(250);
await clickText(page, 'CONFIRM');
await waitFor(page, () => [...document.querySelectorAll('button')].some((b) => /\+ FIGHT/.test(b.textContent)), 'stake');
await sleep(250);
await clickText(page, '+ FIGHT');
// Wait for a picking phase with a FULL clock (timer shows 5 or 4), then click immediately.
await waitFor(page, () => {
  const pb = document.querySelector('.fr-pickbar');
  const d = document.querySelector('.fr-timer-digit');
  return pb && d && Number(d.textContent) >= 4;
}, 'fresh picking');
await page.evaluate(() => document.querySelectorAll('.fr-pick')[1].click()); // THROW (middle)
// Snapshot the instant the lock classes appear (before the resolve animation replaces the bar).
await waitFor(page, () => document.querySelectorAll('.fr-pick-chosen').length > 0, 'pick lock', 3000);
await page.screenshot({ path: `${OUT}fight-pick-chosen.png` });
const info = await page.evaluate(() => ({
  chosen: [...document.querySelectorAll('.fr-pick-chosen .fr-pick-label')].map((e) => e.textContent),
  dim: [...document.querySelectorAll('.fr-pick-dim .fr-pick-label')].map((e) => e.textContent),
  lockedTag: !!document.querySelector('.fr-locked-tag'),
}));
console.log('PICK LOCK:', JSON.stringify(info));
await browser.close();
console.log('DONE');
