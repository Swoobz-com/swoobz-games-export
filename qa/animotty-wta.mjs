import puppeteer from 'puppeteer-core';
import fs from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUTDIR = process.argv[2] || 'frames-animotty/wta';
fs.mkdirSync(OUTDIR, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600)); await page.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 400));
async function clickSel(sel){ const h=await page.$(sel); if(!h) return false; const b=await h.boundingBox(); if(!b) return false; await page.mouse.click(b.x+b.width/2,b.y+b.height/2); return true; }
async function canvasBox(){ return await (await page.$('#maze')).boundingBox(); }
const status = () => page.evaluate(()=>document.getElementById('turn-status')?.textContent||'');
const btnText = () => page.evaluate(()=>(document.getElementById('btn-action')?.textContent||'').trim());

await clickSel('#mode-wta'); await new Promise(r=>setTimeout(r,300));
await clickSel('.stake-chip'); await new Promise(r=>setTimeout(r,200));
await clickSel('#btn-action'); await new Promise(r=>setTimeout(r,300));
await clickSel('#btn-action'); await new Promise(r=>setTimeout(r,300));

let cb = await canvasBox();
const clip={x:Math.round(cb.x),y:Math.round(cb.y),width:Math.round(cb.width),height:Math.round(cb.height)};
let shot=0; const log=[];
async function grab(tag){ const s=await status(); await page.screenshot({path:`${OUTDIR}/f${String(shot).padStart(3,'0')}.jpg`,type:'jpeg',quality:82,clip}); log.push(`f${String(shot).padStart(3,'0')} ${tag} status="${s}"`); shot++; return s; }

// dense capture the whole spin + first section + as far as we get
for (let i=0;i<160;i++){
  const s = await grab('WTA');
  const b = await btnText();
  const cb2 = await canvasBox();
  // if it's our turn to pick a panel, tap center of active row
  if (/YOUR TURN|pick|choose/i.test(s) || /PICK|PANEL/i.test(b)){
    await page.mouse.click(cb2.x+cb2.width*0.5, cb2.y+cb2.height*0.5);
  }
  if (/PLAY AGAIN|START RUN|takes the pot|eliminated|you win|you lose/i.test(s+b)) { await grab('END'); break; }
  await new Promise(r=>setTimeout(r,55));
}
fs.writeFileSync(`${OUTDIR}/log.txt`, log.join('\n'));
console.log('shots:',shot);
await browser.close();
