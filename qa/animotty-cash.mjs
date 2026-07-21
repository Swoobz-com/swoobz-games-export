import puppeteer from 'puppeteer-core';
import fs from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUTDIR = process.argv[2] || 'frames-animotty/cash';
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

let shot = 0; let cb = await canvasBox();
const clip = { x: Math.round(cb.x), y: Math.round(cb.y), width: Math.round(cb.width), height: Math.round(cb.height) };
const log = [];
async function grab(tag) {
  const t = await btnText();
  await page.screenshot({ path: `${OUTDIR}/f${String(shot).padStart(3,'0')}.jpg`, type: 'jpeg', quality: 82, clip });
  log.push(`f${String(shot).padStart(3,'0')} ${tag} btn="${t}"`);
  shot++;
}
async function burst(n, tag, gap=35) { for (let i=0;i<n;i++){ await grab(tag); await new Promise(r=>setTimeout(r,gap)); } }

await clickSel('#btn-action'); // START
await new Promise(r=>setTimeout(r,500));

const cols = [0.5,0.15,0.85,0.32,0.68,0.5,0.15,0.85];
let ci=0, picks=0, cashed=false;
for (let i=0;i<300 && !cashed;i++){
  const t = await btnText();
  if (/CASH OUT/i.test(t)){
    picks++;
    if (picks>=2){
      await burst(3,'pre-cash');
      await clickSel('#btn-action');   // CASH OUT -> win beat
      await burst(44,'WINBEAT',30);
      cashed=true; break;
    }
    // one more pioneer to build multiplier, dense-capture the reveal
    await tapCol(cols[ci++ % cols.length]);
    await burst(22,'PIONEER-REVEAL');
  } else if (/TAP A GLOWING/i.test(t)){
    await tapCol(cols[ci++ % cols.length]);
    await burst(22,'PIONEER-REVEAL');
  } else if (/START RUN|PLAY AGAIN/i.test(t)){
    await clickSel('#btn-action'); await new Promise(r=>setTimeout(r,400)); picks=0;
  } else {
    await new Promise(r=>setTimeout(r,80));
  }
}
await burst(6,'settle');
fs.writeFileSync(`${OUTDIR}/log.txt`, log.join('\n'));
console.log('cashed:', cashed, 'shots:', shot);
await browser.close();
