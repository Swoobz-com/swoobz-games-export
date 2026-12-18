// One-off: conquer 9, open node 10 card, screenshot + assert boss identity lines.
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function clickText(page, t) {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').includes(t));
    if (el) { el.click(); return true; } return false;
  }, t);
  if (!ok) throw new Error(`no button "${t}"`);
}
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
await page.goto('http://localhost:5340/?dev=1', { waitUntil: 'networkidle2' });
await sleep(500);
await page.click('.fr-overlay');
await sleep(300);
await clickText(page, 'CONQUEST');
await sleep(700);
for (let i = 0; i < 9; i += 1) { await clickText(page, 'CONQUER NEXT'); await sleep(150); }
await sleep(400);
// click node 10 (frontier)
await page.evaluate(() => [...document.querySelectorAll('.fr-map-node')].find((n) => n.textContent.includes('10'))?.click());
await sleep(900);
const card = await page.evaluate(() => ({
  node: document.querySelector('.fr-nodecard-node')?.textContent.trim(),
  title: document.querySelector('.fr-nodecard-title')?.textContent.trim(),
  lore: document.querySelector('.fr-nodecard-lore')?.textContent.trim(),
  sil: !!document.querySelector('.fr-nodecard-sil'),
}));
console.log(JSON.stringify(card));
await page.screenshot({ path: 'qa-phase20/shots/nodecard-boss.png' });
// reset progress for a clean exit
await clickText(page, 'BACK');
await sleep(500);
await clickText(page, 'CONQUEST');
await sleep(500);
await clickText(page, 'RESET PROGRESS');
await sleep(300);
await browser.close();
const ok = card.title === 'IR-48 HEX PAPER LORD' && card.lore === 'Lord of the Zero Citadel' && card.sil;
console.log(ok ? 'BOSS CARD OK' : 'BOSS CARD MISMATCH');
process.exit(ok ? 0 : 1);
