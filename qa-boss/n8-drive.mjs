// NODE 8 live-drive: ir56-lion-serpent (RED MIST GORGE). Conquer 7 -> node 8, fight, probe
// that ir56's own clips mount+play, p2 nameplate, money. Model: wire3-drive.mjs.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdirSync } from 'fs';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = join(HERE, 'n8-shots'); mkdirSync(SHOTS, { recursive: true });
const URL = 'http://localhost:5340/?dev=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function clickByText(page, sel, text) {
  const h = await page.evaluateHandle((sel, text) => [...document.querySelectorAll(sel)]
    .find((e) => (e.textContent || '').toUpperCase().includes(text.toUpperCase())) || null, sel, text);
  const el = h.asElement(); if (!el) throw new Error('no ' + sel + ' :: ' + text); await el.click(); return el;
}
const shot = (page, n) => page.screenshot({ path: join(SHOTS, n + '.png') });
function probe(page) {
  return page.evaluate(() => {
    const vids = [...document.querySelectorAll('video')].map((v) => ({ src: (v.currentSrc||v.src||'').split('/assets/')[1]||'', playing: !v.paused && !v.ended && v.readyState>=2 }));
    const np = document.querySelector('.fr-nameplate-p2 .fr-nameplate-name');
    return { vids, p2Name: np ? np.textContent.trim() : null };
  });
}
const outcome = (page) => page.evaluate(() => { const m = document.body.textContent.match(/(VICTORY|DEFEAT|WIN|LOSS)/i); return m?m[0].toUpperCase():null; });
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--window-size=1360,900','--mute-audio'] });
  const page = await browser.newPage(); await page.setViewport({ width: 1360, height: 860 });
  await page.goto(URL, { waitUntil: 'networkidle2' }); await page.evaluate(() => localStorage.clear());
  await page.goto(URL, { waitUntil: 'networkidle2' }); await sleep(1200);
  await clickByText(page, 'button', 'PRESS TO BEGIN'); await sleep(1200);
  await clickByText(page, 'button', 'CONQUEST'); await sleep(1500);
  for (let i=0;i<7;i++){ try{ await clickByText(page,'button','CONQUER NEXT'); }catch(e){} await sleep(700); }
  await sleep(700); await shot(page,'n8-map');
  await clickByText(page, 'button', 'RED MIST GORGE'); await sleep(900); await shot(page,'n8-nodecard');
  await clickByText(page, 'button', 'FIGHT'); await sleep(3500); await shot(page,'n8-intro');
  const probes=[]; let settled=false;
  for (let i=0;i<48 && !settled;i++){
    if (await page.$('.fr-pickbar')) {
      probes.push(await probe(page));
      await page.evaluate(()=>{ const p=[...document.querySelectorAll('.fr-pick:not([disabled])')]; if(p.length)p[Math.floor(Math.random()*p.length)].click(); });
      await sleep(2600); if(probes.length===2||probes.length===4) await shot(page,'n8-midfight'+probes.length);
    } else { const oc=await outcome(page); if(oc && !(await page.$('.fr-pickbar'))){settled=true;break;} await sleep(1500); }
  }
  await shot(page,'n8-end');
  const srcs=[...new Set(probes.flatMap(p=>p.vids.map(v=>v.src).filter(Boolean)))];
  const own=srcs.filter(s=>s.includes('characters/ir56-lion-serpent/'));
  console.log('=== NODE 8 RED MIST GORGE ===');
  console.log('p2 names:', JSON.stringify([...new Set(probes.map(p=>p.p2Name).filter(Boolean))]));
  console.log('OWN ir56 clips played:', JSON.stringify(own));
  console.log('outcome:', await outcome(page));
  await browser.close();
})();
