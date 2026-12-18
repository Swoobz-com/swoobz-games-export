import { createRequire } from 'node:module';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/concept/s9-art-target/_work/r2/';
const profile = await mkdtemp(join(tmpdir(), 'keno-s9cap-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox'] });
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try {
  const g = await browser.newPage(); await g.setViewport({width:1920,height:1080,deviceScaleFactor:1});
  await g.goto('http://127.0.0.1:5341/?forceDraw=22,2,7,11,16,20,25,30,34,39', {waitUntil:'load'}); await sleep(2500);
  await g.evaluate(()=>document.fonts.ready);
  for (const n of [3,13,18,22,27,31,36]) { await g.evaluate((n)=>{ document.querySelectorAll('#board > *')[n-1].dispatchEvent(new MouseEvent('click',{bubbles:true})); }, n); await sleep(200); }
  await sleep(800);
  await g.click('#play');
  await sleep(9000);
  await g.screenshot({path: OUT+'game_after_draw.png'});
  console.log(JSON.stringify(await g.evaluate(() => ({ status: document.querySelector('#status').textContent, round: document.querySelector('#roundNo').textContent, plate: document.querySelector('.plate .big').textContent + ' / ' + document.querySelector('.plate .sub').textContent, thisRound: document.querySelector('#win').textContent, bal: document.querySelector('#balance').textContent, play: document.querySelector('#play').textContent, hit: document.querySelectorAll('.cell.hit').length, drawn: document.querySelectorAll('.cell.drawn').length }))));
  await g.evaluate(()=>{ const st=document.createElement('style'); st.textContent='html,body{background:transparent !important} .ground,.stage-wrap .stage,.fx-layer,.layout-drawer,.toast,.scrim,.ladder,.ladder-hint,.ladder-cap{visibility:hidden !important}'; document.head.appendChild(st); });
  await sleep(400);
  await g.screenshot({path: OUT+'game_ui_after_alpha.png', omitBackground:true});
} finally { await browser.close(); await rm(profile,{recursive:true,force:true}); }
