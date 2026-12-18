import { createRequire } from 'node:module';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/concept/s9-art-target/_work/';
const profile = await mkdtemp(join(tmpdir(), 'keno-s9cap-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox'] });
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try {
  const g = await browser.newPage(); await g.setViewport({width:1920,height:1080,deviceScaleFactor:1});
  await g.goto('http://127.0.0.1:5341/', {waitUntil:'load'}); await sleep(2500);
  const info = await g.evaluate(()=>{ const cells=[...document.querySelectorAll('#board > *')]; return {n:cells.length, first: cells[0]&&cells[0].outerHTML.slice(0,200)}; });
  console.log(info);
  for (const n of [3,13,18,22,27,31,36]) { await g.evaluate((n)=>{ const cells=[...document.querySelectorAll('#board > *')]; cells[n-1].dispatchEvent(new MouseEvent('click',{bubbles:true})); }, n); await sleep(200); }
  await sleep(1500);
  await g.screenshot({path: OUT+'game_picked.png'});
  await g.evaluate(()=>{ const st=document.createElement('style'); st.textContent='html,body{background:transparent !important} .ground,.stage-wrap .stage,.fx-layer,.layout-drawer,.toast,.scrim,.ladder,.ladder-hint,.ladder-cap{visibility:hidden !important} body::before,body::after,html::before,html::after{display:none !important}'; document.head.appendChild(st); });
  await sleep(500);
  await g.screenshot({path: OUT+'game_ui_alpha.png', omitBackground:true});
} finally { await browser.close(); await rm(profile,{recursive:true,force:true}); }
