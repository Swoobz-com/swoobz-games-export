import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = process.argv[2] || 'fix';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600)); await page.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 300)); // dismiss first-load help modal (build 16b auto-opens it)
await new Promise(r => setTimeout(r, 500));

async function clickSel(sel) { const b = await (await page.$(sel)).boundingBox(); if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }
async function canvasBox() { return await (await page.$('#maze')).boundingBox(); }

// START RUN
await clickSel('#btn-action');
await new Promise(r => setTimeout(r, 400));

let shot = 0;
// play ~34 turns; each turn tap the 5 column centres on the active row (~vertical middle).
// The forgiving hit-test snaps to the nearest pickable tile; NPCs follow onto proven tiles,
// so 2+ runners cluster on one panel within a few turns — exactly the frame we want to verify.
for (let turn = 0; turn < 34; turn++) {
  const b = await canvasBox();
  const cy = b.y + b.height * 0.5;
  const xs = [0.5, 0.28, 0.72, 0.16, 0.84].map(f => b.x + b.width * (0.10 + 0.80 * f));
  for (const x of xs) { await page.mouse.click(x, cy); await new Promise(r => setTimeout(r, 40)); }
  await new Promise(r => setTimeout(r, 520));
  if (turn % 3 === 1) { await page.screenshot({ path: `${OUT}-${String(shot).padStart(2, '0')}.png` }); shot++; }
}
// one more after things settle
await new Promise(r => setTimeout(r, 500));
await page.screenshot({ path: `${OUT}-${String(shot).padStart(2, '0')}.png` });
console.log('captured', shot + 1, 'frames as', OUT + '-NN.png');
await browser.close();
