// Supplement: (1) cutscene-ON vend to capture the "Opening your packs." aria
// line, (2) cyan census after keypad slot-code entry, (3) code-panel close-up
// shots desktop + portrait for the cohesion judgement.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://localhost:5297';
const SHOTS = 'shots-brand-0831b';
fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.goto(URL, { waitUntil: 'networkidle2' });
await sleep(2500);

// (2) keypad entry: press A then 1, then B then 3
for (const label of ['Shelf A', '1', 'Shelf B', '3']) {
  await page.evaluate((label) => {
    const b = [...document.querySelectorAll('button.vend-key')].find((e) =>
      e.getAttribute('aria-label') === label || e.textContent.trim() === label);
    b?.click();
  }, label);
  await sleep(200);
}
const led = await page.evaluate(() => document.querySelector('.vend-led')?.textContent.trim());
console.log('LED readout after A1 + B3:', JSON.stringify(led));
const cyan = await page.evaluate(() => {
  const hits = [];
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const probe = [cs.color, cs.borderTopColor, cs.backgroundColor, cs.boxShadow].join('|');
    if (/0,\s*240,\s*255/.test(probe)) hits.push(`<${el.tagName.toLowerCase()} class="${typeof el.className === 'string' ? el.className.slice(0, 30) : ''}"> "${el.textContent.trim().slice(0, 28)}"`);
  }
  return hits;
});
console.log(`CYAN ELEMENTS with codes entered: ${cyan.length}`);
for (const c of cyan) console.log(' ', c);

// code panel close-up
const panel = await page.$('.vend-codepanel');
if (panel) await panel.screenshot({ path: `${SHOTS}/desktop-codepanel.png` });
await page.screenshot({ path: `${SHOTS}/desktop-codes-entered.png` });

// (1) cutscene-ON vend, sample aria-live for "Opening your packs."
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((e) => /CUTSCENE\s*·\s*OFF/.test(e.textContent));
  b?.click();
});
await sleep(300);
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((e) => /^VEND\b/.test(e.textContent.trim()));
  b?.click();
});
const ariaLines = new Set();
for (let i = 0; i < 40; i += 1) {
  await sleep(400);
  const live = await page.evaluate(() =>
    [...document.querySelectorAll('[aria-live]')].map((e) => e.textContent.trim()).filter(Boolean));
  live.forEach((l) => ariaLines.add(l));
  if ([...ariaLines].some((l) => /Opening your packs/.test(l))) break;
}
console.log('ARIA lines (cutscene-on):');
for (const l of ariaLines) console.log(' ', JSON.stringify(l.slice(0, 110)));
const hit = [...ariaLines].find((l) => /Opening your packs/.test(l));
console.log('OPENING-LINE:', hit ? JSON.stringify(hit) : 'NOT SEEN');
await page.screenshot({ path: `${SHOTS}/desktop-cutscene.png` });

// (3) portrait code rail close-up
const p2 = await browser.newPage();
await p2.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await p2.goto(URL, { waitUntil: 'networkidle2' });
await sleep(2500);
const bar = await p2.$('.vend-codebar');
if (bar) await bar.screenshot({ path: `${SHOTS}/portrait-codebar.png` });
const hasKeypad = await p2.$('.vend-keypad');
console.log('Portrait keypad present:', !!hasKeypad, '| codebar present:', !!bar);
await p2.screenshot({ path: `${SHOTS}/portrait-full.png` });

await browser.close();
console.log('DONE');
