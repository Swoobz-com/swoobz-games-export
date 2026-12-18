// Focused re-verify of the node-10 wire: WHY the requestfailed entries fire, and whether ir48's
// clips reach readyState>=2 and actually advance currentTime (mounted != played).
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const URL = 'http://localhost:5340/?dev=1';
async function clickByText(page, sel, text) {
  const h = await page.evaluateHandle((sel, text) => [...document.querySelectorAll(sel)]
    .find((e) => (e.textContent || '').toUpperCase().includes(text.toUpperCase())) || null, sel, text);
  const el = h.asElement(); if (!el) throw new Error('no ' + sel + ' :: ' + text); await el.click(); return el;
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--window-size=1360,900','--mute-audio'] });
  const page = await browser.newPage(); await page.setViewport({ width: 1360, height: 860 });
  const fails = [];
  page.on('requestfailed', (r) => { if (/\.webm/.test(r.url())) fails.push(((r.failure()||{}).errorText||'?') + '  ' + (r.url().split('/assets/')[1]||'')); });
  await page.goto(URL, { waitUntil: 'networkidle2' }); await page.evaluate(() => localStorage.clear());
  await page.goto(URL, { waitUntil: 'networkidle2' }); await sleep(1200);
  await clickByText(page, 'button', 'PRESS TO BEGIN'); await sleep(1200);
  await clickByText(page, 'button', 'CONQUEST'); await sleep(1500);
  for (let i=0;i<9;i++){ try{ await clickByText(page,'button','CONQUER NEXT'); }catch(e){} await sleep(700); }
  await clickByText(page, 'button', 'ZERO CITADEL'); await sleep(900);
  await clickByText(page, 'button', 'FIGHT'); await sleep(3500);
  const seen = new Map();
  for (let i=0;i<40;i++){
    const s = await page.evaluate(() => [...document.querySelectorAll('video')].map(v=>({
      src:(v.currentSrc||'').split('/assets/')[1]||'', t:v.currentTime, rs:v.readyState, paused:v.paused })));
    for (const v of s) if (v.src.includes('ir48-hex-paper-lord/')) {
      const k=v.src.split('/').pop();
      const p=seen.get(k)||{maxT:0,rs:0};
      seen.set(k,{maxT:Math.max(p.maxT,v.t), rs:Math.max(p.rs,v.rs)});
    }
    if (await page.$('.fr-pickbar')) await page.evaluate(()=>{const p=[...document.querySelectorAll('.fr-pick:not([disabled])')];if(p.length)p[0].click();});
    await sleep(700);
  }
  console.log('=== ir48 clip PLAYBACK (currentTime advanced == really played) ===');
  [...seen.entries()].sort().forEach(([k,v])=>console.log(`  ${k.padEnd(22)} maxCurrentTime=${v.maxT.toFixed(2)}s readyState=${v.rs} ${v.maxT>0.05?'PLAYED':'(mounted only)'}`));
  console.log('=== webm request failures, with reason ===');
  [...new Set(fails)].slice(0,10).forEach(f=>console.log('  '+f));
  await browser.close();
})();
