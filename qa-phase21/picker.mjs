import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function clickByText(page, sel, text){const h=await page.evaluateHandle((s,t)=>[...document.querySelectorAll(s)].find(e=>(e.textContent||'').toUpperCase().includes(t.toUpperCase()))||null,sel,text);const el=h.asElement();if(!el)throw new Error('no '+text);await el.click();}
const browser = await puppeteer.launch({ executablePath: CHROME, headless:'new', args:['--no-sandbox','--window-size=1600,900'], defaultViewport:{width:1600,height:900,deviceScaleFactor:1.25} });
const page = await browser.newPage();
await page.goto('http://localhost:5340/?dev=1',{waitUntil:'networkidle2'}); await sleep(400);
await page.click('.fr-overlay'); await sleep(300);
await clickByText(page,'button','BRUTE'); await page.waitForSelector('.fr-arena-tile'); await sleep(400);
const info = await page.evaluate(()=>{
  const row=document.querySelector('.fr-arena-row'); const r=row.getBoundingClientRect();
  const tiles=[...document.querySelectorAll('.fr-arena-tile')];
  const rows=new Set(tiles.map(t=>Math.round(t.getBoundingClientRect().top)));
  const vp=document.querySelector('.fr-viewport')||document.body; const vr=vp.getBoundingClientRect();
  return {tileCount:tiles.length, rowWidth:Math.round(r.width), rowsUsed:rows.size, overflowRight: Math.round(r.right-vr.right), rowLeft:Math.round(r.left), rowRight:Math.round(r.right), vpRight:Math.round(vr.right)};
});
await page.screenshot({ path: join(HERE,'shots','arena-picker.png') });
console.log(JSON.stringify(info));
await browser.close();
