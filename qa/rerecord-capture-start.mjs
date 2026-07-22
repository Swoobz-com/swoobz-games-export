// [RERECORD COPY of qa/capture-start.mjs — port-adjusted ONLY (8178 -> 8393, my server for this
// session; original qa/capture-start.mjs is contractually UNMODIFIED and untouched). Everything
// else byte-identical, including the relative start-NN.png output path (run from qa/ as CWD).]
import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8393', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600)); await page.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 300)); // dismiss first-load help modal (build 16b auto-opens it)
await new Promise(r => setTimeout(r, 500));
async function clickSel(sel) { const b = await (await page.$(sel)).boundingBox(); if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }

// At run start ALL runners stand stacked on the START row (same cell) — the worst-case cluster.
// Capture the peek→shuffle→first-turn beats to prove the name-tags de-collide.
await clickSel('#btn-action');   // START RUN
const stamps = [250, 650, 1050, 1500, 2100, 2700, 3400, 4200];
let prev = 0, i = 0;
for (const t of stamps) {
  await new Promise(r => setTimeout(r, t - prev)); prev = t;
  await page.screenshot({ path: `start-${String(i).padStart(2, '0')}.png` }); i++;
}
console.log('captured', i, 'opening frames start-NN.png');
await browser.close();
