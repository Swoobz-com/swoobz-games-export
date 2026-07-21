// F1 proof (a): WTA at 6 runners — the rail footer (pot/alive/Round/Fairness) must sit fully
// inside the rail panel and never spill over the bet bar. Desktop viewport so the rail is visible;
// modestly short height to stress the vertical fit. Measures DOM rects (device-truth) + screenshots.
import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames-f1';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1000, height: 660, deviceScaleFactor: 1.5 });   // >720 so rail shows; short to stress fit
await page.goto('http://127.0.0.1:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600)); await page.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 300));
async function clickSel(sel) { const h = await page.$(sel); const b = h && await h.boundingBox(); if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }
await clickSel('#mode-wta');            await new Promise(r => setTimeout(r, 350));
await clickSel('.stake-chip');          await new Promise(r => setTimeout(r, 250));
await clickSel('#lobby-join');          await new Promise(r => setTimeout(r, 350));  // + JOIN
await clickSel('#lobby-join');          await new Promise(r => setTimeout(r, 350));  // START (joined -> wtaStartRound)
// wait until a section is up and the rail-list is populated with the field
let runners = 0;
for (let i = 0; i < 140; i++) {
  await new Promise(r => setTimeout(r, 100));
  runners = await page.evaluate(() => document.querySelectorAll('#rail-list li').length);
  const t = await page.evaluate(() => document.getElementById('turn-status')?.textContent || '');
  if (runners >= 5 && /crossing|panel|spinning|YOUR TURN|steps out|first/i.test(t)) break;
}
await new Promise(r => setTimeout(r, 500));
const m = await page.evaluate(() => {
  const rect = el => { const r = el.getBoundingClientRect(); return { top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1), height: +r.height.toFixed(1) }; };
  const rail = document.getElementById('rail');
  const foot = rail.querySelector('.rail-foot');
  const list = document.getElementById('rail-list');
  const gauge = document.getElementById('depth-gauge');
  const controls = document.querySelector('.controls');
  const cs = getComputedStyle(rail);
  return {
    runners: document.querySelectorAll('#rail-list li').length,
    railOverflow: cs.overflow,
    rail: rect(rail), foot: rect(foot), list: rect(list), gauge: rect(gauge), controls: rect(controls),
    footInsidePanel: foot.getBoundingClientRect().bottom <= rail.getBoundingClientRect().bottom + 0.5,
    footAboveBetBar: foot.getBoundingClientRect().bottom <= controls.getBoundingClientRect().top + 0.5,
    footVisible: foot.getBoundingClientRect().height > 0 && foot.getBoundingClientRect().top < rail.getBoundingClientRect().bottom,
  };
});
console.log(JSON.stringify(m, null, 2));
await page.screenshot({ path: OUT + '/wta6-railfoot-full.png' });
// crop just the rail column
const railBox = await (await page.$('#rail')).boundingBox();
await page.screenshot({ path: OUT + '/wta6-railfoot-crop.png',
  clip: { x: railBox.x - 4, y: railBox.y - 4, width: railBox.width + 8, height: Math.min(660 - railBox.y, railBox.height + 60) } });
console.log('VERDICT footInsidePanel=' + m.footInsidePanel + ' footAboveBetBar=' + m.footAboveBetBar + ' runners=' + m.runners + ' railOverflow=' + m.railOverflow);
await browser.close();
