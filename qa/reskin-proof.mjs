// TRAP CASTLE reskin proof driver (R1+R2+R3).
// Fresh profile: capture intro beats, then prove ONE Escape lands in a playable game,
// then START RUN and capture the hatch board + castle scene. Logs console errors.
import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = process.argv[2] || 'frames-reskin';
import { mkdirSync } from 'fs';
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });

// --- Phase 1: fresh profile -> intro auto-plays. Capture its beats (no Escape yet).
const introStamps = [[1000, 'intro-exterior'], [3600, 'intro-trapline'], [5200, 'intro-fall'],
  [7800, 'intro-land'], [10500, 'intro-boss-line1'], [12500, 'intro-boss-line2']];
let prev = 0;
for (const [t, name] of introStamps) {
  await new Promise(r => setTimeout(r, t - prev)); prev = t;
  await page.screenshot({ path: `${OUT}/${name}.png` });
}
// --- Phase 2: Escape mid-intro must land in a playable game (driver contract).
await page.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 500));
await page.screenshot({ path: `${OUT}/after-escape.png` });
const introHidden = await page.evaluate(() => {
  const el = document.getElementById('intro-overlay') || document.querySelector('[id^="intro"]');
  return !el || el.offsetParent === null || getComputedStyle(el).display === 'none' || getComputedStyle(el).visibility === 'hidden';
});
const flags = await page.evaluate(() => ({ intro: localStorage.getItem('mr_seen_intro'), help: localStorage.getItem('mr_seen_help') }));

// --- Phase 3: START RUN -> hatch board + castle scene through peek/shuffle/first turn.
const b = await (await page.$('#btn-action')).boundingBox();
await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
const gameStamps = [[400, 'game-peek'], [1300, 'game-shuffle'], [2400, 'game-board'], [4200, 'game-turn']];
prev = 0;
for (const [t, name] of gameStamps) {
  await new Promise(r => setTimeout(r, t - prev)); prev = t;
  await page.screenshot({ path: `${OUT}/${name}.png` });
}
// --- Phase 4: reload as veteran profile (both flags set) -> nothing should block.
await page.reload({ waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));
await page.screenshot({ path: `${OUT}/veteran-load.png` });
const actionable = await page.evaluate(() => { const el = document.getElementById('btn-action'); return !!el && el.offsetParent !== null; });

console.log('intro hidden after Escape:', introHidden);
console.log('flags after skip:', JSON.stringify(flags));
console.log('veteran load btn-action visible:', actionable);
console.log('console errors:', errors.length ? errors.join(' | ') : 'NONE');
await browser.close();
