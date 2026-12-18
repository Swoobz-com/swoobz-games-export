import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function clickByText(page, sel, text) {
  const h = await page.evaluateHandle((sel, text) => {
    return [...document.querySelectorAll(sel)].find((e) => (e.textContent||'').toUpperCase().includes(text.toUpperCase())) || null;
  }, sel, text);
  const el = h.asElement(); if (!el) throw new Error('no '+sel+' '+text); await el.click(); return el;
}
async function goState(page, s) {
  await page.goto('http://localhost:5340/?dev=1', { waitUntil: 'networkidle2' });
  await sleep(300);
  await page.click('.fr-overlay'); await sleep(300);
  await clickByText(page, 'button', 'CONQUEST');
  await page.waitForSelector('.fr-map-node'); await sleep(300);
  for (let i=0;i<s;i++){ await clickByText(page,'button','CONQUER NEXT'); await sleep(120); }
  await sleep(600);
}
for (const [tag,w,h,dsf] of [['a',1600,900,1.25],['b',1280,720,1]]) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless:'new',
    args:['--autoplay-policy=no-user-gesture-required','--no-sandbox',`--window-size=${w},${h}`],
    defaultViewport:{width:w,height:h,deviceScaleFactor:dsf}});
  const page = await browser.newPage();
  for (const s of [0,2,7,9]) {
    await goState(page, s);
    const r = await page.evaluate(() => {
      const fr = document.querySelector('.fr-map-frontier');
      const sil = fr.querySelector('.fr-map-sil');
      const disc = fr.querySelector('.fr-map-disc');
      const lbl = fr.querySelector('.fr-map-label');
      const frame = document.querySelector('.fr-map-frame') || document.querySelector('.fr-map-overlay');
      const sr = sil.getBoundingClientRect(), dr = disc.getBoundingClientRect();
      const fRect = frame.getBoundingClientRect();
      const csSil = getComputedStyle(sil), csLbl = getComputedStyle(lbl), csNode = getComputedStyle(fr);
      // neighbor labels overlapping the silhouette rect
      const neigh = [...document.querySelectorAll('.fr-map-node')].filter(n=>n!==fr).map(n=>{
        const l = n.querySelector('.fr-map-label'); if(!l) return null;
        const lr = l.getBoundingClientRect();
        const ov = !(lr.right<sr.left||lr.left>sr.right||lr.bottom<sr.top||lr.top>sr.bottom);
        return ov ? { name:(l.textContent||'').trim(), z:getComputedStyle(l).zIndex } : null;
      }).filter(Boolean);
      return {
        silTop: Math.round(sr.top), silBottom: Math.round(sr.bottom), silLeft:Math.round(sr.left), silRight:Math.round(sr.right),
        silW: Math.round(sr.width), silH: Math.round(sr.height),
        discCX: Math.round(dr.left+dr.width/2), discCY: Math.round(dr.top+dr.height/2),
        silBaseVsDiscCY: Math.round(sr.bottom - (dr.top+dr.height/2)),
        frameInnerTop: Math.round(fRect.top), topClipMargin: Math.round(sr.top - fRect.top),
        frameLeft: Math.round(fRect.left), frameRight: Math.round(fRect.right),
        leftClip: Math.round(sr.left - fRect.left), rightClip: Math.round(fRect.right - sr.right),
        silZ: csSil.zIndex, lblZ: csLbl.zIndex, nodeZ: csNode.zIndex, nodePos: csNode.position,
        neighborLabelsOverSil: neigh,
      };
    });
    console.log(JSON.stringify({ pass:tag, state:s, ...r }));
  }
  await browser.close();
}
console.log('PROBE-DONE');
