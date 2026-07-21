import puppeteer from 'puppeteer-core';
import fs from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUTDIR = process.argv[2] || 'frames-animotty/death';
fs.mkdirSync(OUTDIR, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600)); await page.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 400));

const btnText = () => page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
async function clickSel(sel) { const b = await (await page.$(sel)).boundingBox(); if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }
async function canvasBox() { return await (await page.$('#maze')).boundingBox(); }
async function tapCol(f) { const b = await canvasBox(); await page.mouse.click(b.x + b.width * f, b.y + b.height * 0.5); }

let cb = await canvasBox();
const clip = { x: Math.round(cb.x), y: Math.round(cb.y), width: Math.round(cb.width), height: Math.round(cb.height) };
let shot = 0; const log = [];
async function grab(tag) {
  const t = await btnText();
  await page.screenshot({ path: `${OUTDIR}/f${String(shot).padStart(3,'0')}.jpg`, type: 'jpeg', quality: 82, clip });
  log.push(`f${String(shot).padStart(3,'0')} ${tag} btn="${t}"`); shot++; return t;
}

await clickSel('#btn-action');
await new Promise(r=>setTimeout(r,500));
const cols=[0.5,0.85,0.15,0.68,0.32];
let ci=0, died=false;
for (let attempt=0; attempt<400 && !died; attempt++){
  const t = await btnText();
  if (/TAP A GLOWING|CASH OUT/i.test(t)){
    await tapCol(cols[ci++ % cols.length]);   // pioneer a fresh tile — may detonate
    // dense-capture this reveal window; watch for death
    for (let i=0;i<26;i++){
      const bt = await grab('REVEAL');
      if (/START RUN|PLAY AGAIN/i.test(bt)){ died=true; }
      await new Promise(r=>setTimeout(r,30));
    }
    if (died){ for (let i=0;i<10;i++){ await grab('POST-DEATH'); await new Promise(r=>setTimeout(r,50)); } }
  } else if (/START RUN|PLAY AGAIN/i.test(t)){
    await clickSel('#btn-action'); await new Promise(r=>setTimeout(r,400));
  } else { await new Promise(r=>setTimeout(r,70)); }
}
fs.writeFileSync(`${OUTDIR}/log.txt`, log.join('\n'));
console.log('died:', died, 'shots:', shot);
await browser.close();
