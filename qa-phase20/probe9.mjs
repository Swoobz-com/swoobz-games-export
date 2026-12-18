import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function clickByText(page, sel, text) {
  const h = await page.evaluateHandle((sel, text) =>
    [...document.querySelectorAll(sel)].find((e)=>(e.textContent||'').toUpperCase().includes(text.toUpperCase()))||null, sel, text);
  const el = h.asElement(); if(!el) throw new Error('no '+text); await el.click(); return el;
}
for (const [tag,w,h,dsf] of [['a',1600,900,1.25],['b',1280,720,1]]) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless:'new',
    args:['--autoplay-policy=no-user-gesture-required','--no-sandbox',`--window-size=${w},${h}`],
    defaultViewport:{width:w,height:h,deviceScaleFactor:dsf}});
  const page = await browser.newPage();
  await page.goto('http://localhost:5340/?dev=1',{waitUntil:'networkidle2'}); await sleep(400);
  await page.click('.fr-overlay'); await sleep(400);
  await clickByText(page,'button','CONQUEST'); await page.waitForSelector('.fr-map-node'); await sleep(400);
  for(let i=0;i<9;i++){ await clickByText(page,'button','CONQUER NEXT'); await sleep(220); }
  await sleep(900);
  await page.waitForSelector('.fr-map-frontier',{timeout:8000});
  const r = await page.evaluate(()=>{
    const fr=document.querySelector('.fr-map-frontier');
    const sil=fr.querySelector('.fr-map-sil'), disc=fr.querySelector('.fr-map-disc');
    const frame=document.querySelector('.fr-map-frame');
    const sr=sil.getBoundingClientRect(), fRect=frame.getBoundingClientRect(), dr=disc.getBoundingClientRect();
    // neighbor DISC + label overlaps with sil bbox
    const ov=[...document.querySelectorAll('.fr-map-node')].filter(n=>n!==fr).flatMap(n=>{
      const out=[];
      for(const cls of ['.fr-map-disc','.fr-map-label']){
        const e=n.querySelector(cls); if(!e) continue; const er=e.getBoundingClientRect();
        if(!(er.right<sr.left||er.left>sr.right||er.bottom<sr.top||er.top>sr.bottom))
          out.push({node:n.className.replace('fr-map-node','').trim(),part:cls,txt:(e.textContent||'').trim().slice(0,16)});
      }
      return out;
    });
    return { silTop:Math.round(sr.top), frameInnerTop:Math.round(fRect.top), topClipMargin:Math.round(sr.top-fRect.top),
      rightClip:Math.round(fRect.right-sr.right), silW:Math.round(sr.width), silH:Math.round(sr.height),
      silBaseVsDiscCY:Math.round(sr.bottom-(dr.top+dr.height/2)), overlaps:ov };
  });
  console.log(JSON.stringify({pass:tag,state:9,...r}));
  await browser.close();
}
console.log('DONE9');
